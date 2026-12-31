import { sanitizeLook } from "../game/sprites.js";
// Host side of co-op: the host's browser simulates everything. Guests are GuestAgents in the
// facility; their own browser sends position/attacks/commands and does their work actions.
import { Net } from "./net.js";
import { GuestAgent } from "../scenes/staff.js";
import { LAYOUT } from "../scenes/FacilityScene.js";
import { maxHp, maxSp, WEAPONS, weaponDmg } from "../game/rules.js";
import { getSpeed } from "../game/clock.js";

const r1 = (v) => Math.round(v * 10) / 10;
const clean = (s, n = 12) => String(s ?? "").replace(/[<>&"'`]/g, "").slice(0, n) || "직원";
const SNAP_MS = 66, STATE_MS = 400;

const unitDir = (d) => { const x = +d?.x, y = +d?.y, n = Math.hypot(x, y); return n > 0.5 && n < 2 ? { x: x / n, y: y / n } : null; };   // a guest's look direction (first person)

export const hostMethods = {
  async openRoom() {
    if (this.isClient) return null;
    if (this.net) return this.net.code;
    const net = new Net();
    const code = await net.host();
    this.net = net; this.guestMap = new Map(); this.pendingRounds = new Map(); this.roundSeq = 0;
    if (!this.G.guests) this.G.guests = {};
    net.on("msg", (peer, d) => this.onHostMsg(peer, d)).on("leave", (peer) => this.removeGuest(peer)).on("error", (e) => console.warn("net", e));
    if (!this._logWrapped) {
      const orig = this.ui.log.bind(this.ui);
      this.ui.log = (m, c) => { orig(m, c); if (this.net?.role === "host") this.net.broadcast({ t: "log", m, c }); };
      this._logWrapped = true;
    }
    this.ui.log(`멀티플레이 방을 열었습니다. 참가 코드 <b class="amber">${code}</b>`, "amber");
    return code;
  },
  closeRoom() {
    if (!this.net || this.isClient) return;
    this.net.broadcast({ t: "closed" });
    for (const p of [...this.guestMap.keys()]) this.removeGuest(p, true);
    const net = this.net; setTimeout(() => net.close(), 300);
    this.net = null; this.guestMap = null;
    this.ui.log("멀티플레이 방을 닫았습니다.", "dim");
  },
  guestByChar(id) { for (const g of this.guestMap?.values() || []) if (g.m.id === id) return g; return null; },
  players() { return 1 + (this.guestMap?.size || 0); },

  onHostMsg(peer, d) {
    if (!d || typeof d !== "object") return;
    const ga = this.guestMap?.get(peer);
    switch (d.t) {
      case "hello": return this.addGuest(peer, d.char);
      case "pos": if (ga) ga.netPos = { x: +d.x || ga.x, y: +d.y || ga.y, f: d.f < 0 ? -1 : 1, mv: !!d.mv, rn: !!d.rn }; return;
      case "swing":
        if (ga && ga.alive && !ga.hostDriven()) {
          ga.swing(this.time.now, +d.x);
          if (d.k === "heavy" && this.time.now - (ga._cs?.parried || -1e9) < 1200) return;   // the parry already made this cut
          const key = d.k === "heavy" || /^c[0-5]$/.test(d.k) ? d.k : "c0"; ga.swingAnim = (key === "heavy" ? this.moveset(ga.m).heavy : this.moveset(ga.m).combo[+key.slice(1)])?.anim;
          this.time.delayedCall(key === "heavy" ? 0 : 90, () => ga.alive && this.hitsFrom(this.moveSrc(ga, key, unitDir(d.d))));
        }
        return;
      case "parry": if (ga && ga.alive && !ga.hostDriven()) { const h = this.moveset(ga.m).heavy, c = this.cs(ga); if (h?.parry) { c.parryUntil = this.time.now + (h.parryGuest || h.parry); c.openUntil = h.open ? this.time.now + h.wind : 0; c.heavyBonus = 0; c.parried = 0; } } return;
      case "skill": if (ga && ga.alive && !ga.hostDriven()) this.useSkill(ga, unitDir(d.d)); return;
      case "dash": if (ga && ga.alive) { ga.dodgeUntil = this.time.now + 260; this.playFx("dash", ga.x, ga.y, { flip: d.f < 0, depth: ga.y - 1, local: true }); } return;
      case "roundRes": {
        const r = this.pendingRounds.get(d.id);
        if (r && r.peer === peer) { this.pendingRounds.delete(d.id); r.resolve({ cleared: !!d.ok, acc: Math.max(0, Math.min(1, +d.acc || 0)) }); }
        return;
      }
      case "cmd": if (ga) { this.guestCmd(ga, d.c, d.a || {}); this.sendState(peer); } return;
    }
  },

  addGuest(peer, ch) {
    const reject = (why) => { this.net.send(peer, { t: "reject", why }); };
    if (!this.started) return reject("호스트가 아직 근무 중이 아닙니다.");
    if (!ch || typeof ch.id !== "string") return reject("캐릭터 정보가 없습니다.");
    if (this.guestByChar(ch.id)) return reject("같은 캐릭터가 이미 접속해 있습니다.");
    const id = ch.id.slice(0, 24);
    let m = this.G.guests[id];
    const st = ch.stats || {};
    const stat = (v) => Math.max(15, Math.min(45, +v || 20)); // a new guest's stats follow the creation rules
    if (!m) m = this.G.guests[id] = { id, name: clean(ch.name), look: sanitizeLook(ch.look), stats: { fortitude: stat(st.fortitude), prudence: stat(st.prudence), temperance: stat(st.temperance), justice: stat(st.justice) }, weapon: "baton", suit: "standard", gift: null, pending: {} };
    else { m.name = clean(ch.name); m.look = sanitizeLook(ch.look || m.look); }
    // reconnecting the same day: back where they were, with the HP/SP they had (and still dead if they were)
    const away = this.awayGuests?.get(id); this.awayGuests?.delete(id);
    const back = away && away.day === this.G.day && away.started === this.dayToken ? away : null;
    m.dead = !!back?.dead;
    const spot = back ? { x: Math.round(back.x), y: Math.round(back.y) } : { x: LAYOUT.SPAWN.x + Math.round(Math.random() * 20 - 10), y: LAYOUT.SPAWN.y + Math.round(Math.random() * 8) };
    this.seatPlayer?.(m);        // 지휘팀 first, else a department with room
    this.refreshDeptBuffs?.();   // department buff (and ×1.5 for a returning 팀장)
    const ga = new GuestAgent(this, m, peer, spot);
    this.guestMap.set(peer, ga);
    if (back) {
      ga.hp = Math.min(ga.hp, back.hp); ga.sp = Math.min(ga.sp, back.sp);
      if (back.dead) { ga.state = "dead"; ga.hp = 0; }   // no second corpse/death count
      else if (back.panic) ga.startPanic(back.panic);
    }
    this.net.send(peer, { t: "welcome", key: `g${m.id}`, x: spot.x, y: spot.y, code: this.net.code });
    this._rosterSig = null;
    this.sendState(peer);
    this.ui.log(back ? `${m.name} 직원이 다시 접속했다. (${this.players()}명)` : `${m.name} 직원이 합류했다. (${this.players()}명)`, "good");
    this.ui.renderHud();
    this.save();
  },
  removeGuest(peer, silent) {
    const ga = this.guestMap?.get(peer); if (!ga) return;
    for (const [id, r] of this.pendingRounds) if (r.peer === peer) { this.pendingRounds.delete(id); r.resolve({ cleared: false, acc: 0 }); }
    this.guestMap.delete(peer);
    // remember where they were for a reconnect later the same day
    (this.awayGuests ||= new Map()).set(ga.m.id, { day: this.G.day, started: this.dayToken, x: ga.x, y: ga.y, hp: ga.hp, sp: ga.sp, dead: !ga.alive, panic: ga.panic?.type || null });
    for (const u of this.units) if (u.user === ga && !ga.gjob) { u.user = null; u.workInfo = null; }   // left while walking in
    if (this.heartHeld?.who === ga) this.returnHeart(ga, true);
    for (const u of this.units) if (u.tool?.who === ga) this.toolReturn(u, ga, "death");   // a tool they wore or ran goes back (nothing is charged for leaving)
    ga.destroy();
    if (!silent) this.ui.log(`${ga.name} 직원이 나갔다.`, "dim");
    this._rosterSig = null;
    this.ui.renderHud();
    this.checkWipe();
  },

  guestRound(ga, payload) {
    return new Promise((resolve) => {
      const id = ++this.roundSeq;
      this.pendingRounds.set(id, { resolve, peer: ga.peer });
      this.net.send(ga.peer, { t: "round", id, ...payload });
      this.time.delayedCall(60000, () => { if (this.pendingRounds.delete(id)) resolve({ cleared: false, acc: 0 }); });
    });
  },

  guestCmd(ga, c, a) {
    const key = `g:${ga.m.id}`;
    const u = this.units[+a.unit];
    switch (c) {
      case "work": return u && this.startGuestWork(ga, u, a.workId);
      case "unlock": return u?.data && this.unlockInfo(u, a.kind, a.key);
      case "extract": return u?.data && this.extract(u, a.kind);
      case "equip": return this.equip(a.slot, a.id, key);
      case "order": return u && this.orderNpc(u, a.id, a.workId);
      case "takeover": return u?.data && this.takeOver(u, ga);
      case "autoM": return u?.data && this.toggleAutoManage(u);
      case "talk": {   // a guest talks to an NPC or clerk next to them
        const ag = this.agents.find((x) => !x.peer && `n${x.id}` === a.k);
        if (!ag || Math.hypot(ag.x - ga.x, ag.y - ga.y) > 24) return;
        const text = typeof a.text === "string" ? a.text.replace(/[<>&]/g, "").slice(0, 120) : null;
        this.talkTo(ag, String(a.topic || "greet"), ga, text && this.aiAllowGuests?.() !== false ? text : null).then((reply) => reply && this.net.send(ga.peer, { t: "talkReply", k: a.k, text: reply }));
        return;
      }
      case "carry": { const c = this.corpses.find((x) => x.id === +a.id); return c && Math.hypot(c.x - ga.x, c.y - ga.y) < 20 && this.pickCorpse(c, ga); }
      case "drop": return this.dropCorpse(ga);
      case "dispose": return this.disposeCorpse(ga);
      case "tool": if (a.op === "tuse" || a.op === "tret") { const u = this.units[+a.u]; return u?.data ? (a.op === "tuse" ? this.toolUse(u, ga) : this.toolReturn(u, ga)) : null; } return a.op === "faith" ? this.useFaith(ga) : a.op === "use" ? this.useHeart(ga) : this.returnHeart(ga);
      case "vote": return this.castVote(key, +a.r || 0, a.id);
      case "upg": return this.upgradeStat(key, a.statId);
      case "look": if (a.look && typeof a.look === "object") this.setLook(key, a.look, a.name); return;
      case "tryEnd":
        if (this.dayEnergy >= this.quota() && this.started) { this.ui.forceClose(); this.ui.log(`${ga.name} 직원이 업무를 종료했다.`, "amber"); this.endDay(); }
        else this.net.send(ga.peer, { t: "log", m: `에너지 목표 미달 (${this.dayEnergy}/${this.quota()}).`, c: "bad" });
        return;
    }
  },

  startGuestWork(ga, u, workId) {
    if (!this.started || !this.workable(u) || !ga.alive || ga.panic || !["instinct", "insight", "attachment", "repression"].includes(workId)) return;
    u.user = ga; this.deployDone = true; this.ui.renderHud();
    if (!u.melt) this.bumpMeltdown();
    ga.entering = true; ga.task = { kind: "work" };
    this.sfx("work_start", "sfx", 0.6);
    ga.go(u.slot.workSpot, () => {
      ga.entering = false; ga.task = null;
      if (!ga.alive || ga.panic || !this.guestMap?.has(ga.peer)) { if (u.user === ga) u.user = null; return; }
      if (this.onEnterUnit(u, ga, workId)) return;
      ga.state = "work"; ga.netPos = { x: ga.x, y: ga.y, f: 1, mv: false };
      this.runWork(u, workId, ga);
    });
  },
  voteChanged() {
    const tally = this.voteTally();
    this.ui.renderVote(tally);
    this.net?.broadcast({ t: "tally", tally });
  },

  // called from the scene when a guest agent panics or dies
  guestEvent(ga, ev) {
    if (!ga.isGuest || !this.net) return;
    if (ev === "panic" || ev === "dead") this.net.send(ga.peer, { t: "abort" });
    if (ev === "dead") { this.net.send(ga.peer, { t: "dead" }); this.checkWipe(); }
  },

  // multiplayer death: the day goes on; the dead watch until it ends. Everyone dead → the day restarts.
  dieInRoom(reason) {
    this.state.dead = true;
    this.workAct.abort(); this.workAct.hide();
    this.player.body.setVelocity(0, 0);
    this.sfx("result_bad");
    this.ui.log(`<b>${this.G.employee.name} 직원 사망</b>${reason ? ` (${reason})` : ""} — 날이 끝날 때까지 관전합니다. 상호작용으로 관전 대상을 바꿀 수 있습니다.`, "bad");
    this.ui.result(`<div class="big bad">사망</div>다른 직원들이 업무를 이어갑니다.<br><span class="small9 dim">날이 끝나면 다시 출근합니다. 모두 사망하면 하루를 다시 시작합니다.</span>`, 5000);
    this.checkWipe();
  },
  checkWipe() {
    if (!this.started || !this.state.dead) return;
    if ([...(this.guestMap?.values() || [])].some((g) => g.alive)) return;
    this.ui.log("전원 사망 — 하루를 처음부터 다시 시작합니다.", "bad");
    this.started = false;
    this.time.delayedCall(2500, () => { this.net?.broadcast({ t: "retry" }); this.retryDay(); });
  },

  resetGuestsForDay() {
    for (const ga of this.guestMap?.values() || []) {
      const m = this.G.guests[ga.m.id] || (this.G.guests[ga.m.id] = ga.m);
      ga.m = m; m.dead = false;
      ga.panic = null; ga.state = "idle"; ga.disposed = false; ga.entering = false; ga.task = null; ga.gjob = null; ga.path = []; ga.onArrive = null;
      ga.hp = maxHp(m); ga.sp = maxSp(m);
      const x = LAYOUT.SPAWN.x + Math.round(Math.random() * 20 - 10), y = LAYOUT.SPAWN.y + Math.round(Math.random() * 8);
      ga.x = x; ga.y = y; ga.netPos = { x, y, f: 1, mv: false };
      this.net.send(ga.peer, { t: "dayStart", x, y });
    }
    this._rosterSig = null;
  },
  guestsDayEnd(lobSum, deadNames, report) {
    for (const ga of this.guestMap?.values() || []) {
      const m = ga.m, gains = { ...(m.pending || {}) };
      const before = Object.fromEntries(Object.entries(m.stats).map(([k, v]) => [k, v - (gains[k] || 0)]));
      m.pending = {}; m.dead = false;
      this.net.send(ga.peer, { t: "dayEnd", sum: { day: this.G.day, energy: this.dayEnergy, quota: this.quota(), works: this.dayStats.works, results: this.dayStats.results, gains, before, after: { ...m.stats }, lob: lobSum, dead: deadNames, sel: this.selectionView(), report }, me: { stats: m.stats, weapon: m.weapon, suit: m.suit, gifts: m.gifts, armorStage: m.armorStage || 0 } });
    }
  },

  // ---------- periodic sync ----------
  hostTick(time) {
    if (!this.net || !this.guestMap?.size) return;
    if (time - (this._snapT || 0) >= SNAP_MS) { this._snapT = time; this.sendSnapshots(); }
    if (time - (this._stateT || 0) >= STATE_MS) { this._stateT = time; for (const p of this.guestMap.keys()) this.sendState(p); }
  },
  entitySnap(o) {
    if (o.isPlayer) {
      const e = this.G.employee, b = this.player.body;
      return { i: "h", x: r1(this.player.x), y: r1(this.player.y), f: this.facing, st: this.state.dead ? "dead" : this.state.panic ? "panic" : "normal",
        mv: this.state.working === "entering" || Math.abs(b.velocity.x) + Math.abs(b.velocity.y) > 1, sw: this.swingN || 0,
        hp: r1(e.hp), sp: r1(e.sp), pn: this.state.panic?.type || null, bm: this.bombMarkOn(this.playerTarget()) ? 1 : 0, cp: this.state.captive ? (this.state.captive.data?.special === "shoes" ? 2 : 1) : 0, sl: this.state.asleep ? 1 : 0, wk: this.state.working === true, rn: !!this._running, rs: this._cs?.res || 0 };
    }
    return { i: o.isGuest ? `g${o.m.id}` : `n${o.id}`, x: r1(o.x), y: r1(o.y), f: o.facing, st: o.state === "dead" ? "dead" : o.panic ? "panic" : "normal",
      mv: o.isGuest && !o.hostDriven() ? o.netPos.mv : o.path.length > 0, sw: o.swingN || 0, hp: r1(o.hp), sp: r1(o.sp), pn: o.panic?.type || null, cp: o.captive ? (o.captive.data?.special === "shoes" ? 2 : 1) : 0, sl: o.asleep ? 1 : 0, bm: this.bombMarkOn(o) ? 1 : 0, rs: o._cs?.res || 0, dr: o.drawn ? 1 : 0,
      wk: o.state === "work", tk: o.task?.kind || null, dp: !!o.disposed, rn: !!(o.isGuest && !o.hostDriven() && o.netPos.rn) };
  },
  sendSnapshots() {
    const all = [this.playerTarget(), ...this.agents];
    const snaps = all.map((o) => [o, this.entitySnap(o)]);
    const brs = this.breachers.filter((b) => b.alive).map((b) => ({ i: `b${b.unit.i}`, an: b.data.id, hm: b.host || undefined, ag: b.angry ? 1 : 0, hd: b.hidden ? 1 : 0, x: r1(b.x), y: r1(b.y), f: b.facing, hp: b.hp, hpM: b.hpMax, bl: b.bleed || 0, sk: b.sink || 0, tr: b.tremor || 0, ph: b.phase, mv: b.path.length > 0, box: b.phase === "windup" ? b.strikeBox() : b.phase === "lwind" ? b.lungeBox() : b.phase === "fuse" || b.phase === "snap" || b.phase === "flurry" || b.phase === "aim" || b.phase === "swarm" || b.phase === "saw" ? b.threat()?.box || null : null, tl: Math.round((b.t || 0) * 100) / 100, tt: b.phase === "lwind" ? b.b.lunge?.windup : b.phase === "fuse" ? b.fuseT : b.phase === "snap" ? b.b.trap.wind : b.b.attack?.windup, dir: b.lunge?.dir || null }));
    const roster = this.rosterList();
    const sig = JSON.stringify(roster);
    const rosterChanged = sig !== this._rosterSig; this._rosterSig = sig;
    for (const [peer, ga] of this.guestMap) {
      if (rosterChanged) this.net.send(peer, { t: "roster", list: roster });
      const ents = snaps.filter(([o]) => o !== ga).map(([, s]) => s);
      this.net.send(peer, { t: "snap", ents, brs, orbs: (this.orbs || []).map((o) => [r1(o.x), r1(o.y)]), you: { x: r1(ga.x), y: r1(ga.y), ctl: ga.hostDriven() ? "host" : "me", mv: ga.path.length > 0,
        st: ga.state === "dead" ? "dead" : ga.panic ? "panic" : "normal", pn: ga.panic?.type || null, hp: r1(ga.hp), sp: r1(ga.sp), rs: ga._cs?.res || 0, sh: ga._cs?.shield || 0, bl: ga.bleed || 0, sk: ga.sink || 0, tr: ga.tremor || 0,
        working: ga.entering ? "entering" : ga.state === "work", unit: this.units.findIndex((u) => u.user === ga), carry: !!this.carrierOf(ga) } });
    }
  },
  rosterList() {
    const e = this.G.employee;
    const pick = (i, kind, m) => ({ i, kind, name: m.name, look: m.look, suit: m.suit || "standard", gifts: m.gifts || {}, armorStage: m.armorStage || 0, weapon: m.weapon || "baton", stats: m.stats, effects: m.effects || [] });
    return [pick("h", "host", e), ...(this.npcs || []).filter((a) => a.state !== "gone").map((a) => pick(`n${a.id}`, "npc", a.m)), ...(this.clerks || []).filter((a) => a.state !== "gone").map((a) => ({ ...pick(`n${a.id}`, "clerk", a.m), lk: a.m.lookIdx, pi: !!a.m.pistol })), ...[...this.guestMap.values()].map((g) => pick(`g${g.m.id}`, "guest", g.m))];
  },
  sendState(peer) {
    const ga = this.guestMap?.get(peer); if (!ga) return;
    const G = this.G, now = this.time.now;
    const units = this.units.map((u) => ({
      id: u.id, cd: Math.max(0, u.cd - now), lock: Math.max(0, u.lock - now), busy: u.breach ? "탈출 중" : !u.user || u.user === ga ? null : u.user === "me" ? G.employee.name : u.user.name,
      melt: u.melt ? { left: u.melt.left } : null, breach: !!u.breach && !u.breach.hidden, takeable: u.user !== ga && this.canTakeOver(u), qli: u.qli, vs: u.vis || null, tl: u.tool ? { mine: u.tool.who === ga, name: u.tool.who === "me" ? this.G.employee.name : u.tool.who.name, since: now - u.tool.since, full: u.tool.full || 0 } : null, penalty: u.penalty, am: !!u.st?.autoManage, ov: u.overload || 0, cocoons: u.cocoons,
      work: u.workInfo ? { ...u.workInfo, left: u.workEnd - now } : null,
    }));
    const h = this.heartHeld;
    this.net.send(peer, {
      t: "state",
      G: { day: G.day, lob: G.lob, stock: G.stock, abno: G.abno, totals: G.totals, units: G.units, floors: G.floors.map((fl, i) => ({ ...fl, leaderName: this.leaderName(i), count: this.deptCount(i), clerks: this.clerkCount(i), clerkTier: this.clerkTier(i) })),
        staff: G.staff.map((m) => ({ id: m.id, dept: m.dept || 0, name: m.name, look: m.look, stats: m.stats, hiredDay: m.hiredDay, auto: m.auto, dead: m.dead, gifts: m.gifts, armorStage: m.armorStage, effects: m.effects })),
        employee: { ...ga.m, hp: ga.hp, sp: ga.sp }, pendingGains: ga.m.pending || {}, guests: {} },
      energy: this.dayEnergy, meltdown: { gauge: this.meltdown.gauge, max: this.meltdown.max, level: this.meltdown.level },
      units, radio: this.radioZoneIds(), heart: h ? { name: h.who === "me" ? G.employee.name : h.who.name, mine: h.who === ga, since: now - h.since, attacked: h.attacked } : null,
      deployDone: this.deployDone, regen: this.regen, speed: getSpeed(),
      corpses: (this.corpses || []).filter((c) => this.canCarry(c)).map((c) => ({ id: c.id, x: Math.round(c.x), y: Math.round(c.y), name: c.name, carried: !!c.carrier })), started: this.started, hostName: G.employee.name, ai: this.aiGuestTalkOn(), players: this.players(), code: this.net.code,
    });
  },
};
