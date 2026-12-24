// Host side of co-op: the host's browser simulates everything. Guests are GuestAgents in the
// facility; their own browser sends position/attacks/commands and plays their work minigames.
import { Net } from "./net.js";
import { GuestAgent } from "../scenes/staff.js";
import { LAYOUT } from "../scenes/FacilityScene.js";
import { maxHp, maxSp, WEAPONS } from "../game/rules.js";

const r1 = (v) => Math.round(v * 10) / 10;
const clean = (s, n = 12) => String(s ?? "").replace(/[<>&"'`]/g, "").slice(0, n) || "직원";
const SNAP_MS = 66, STATE_MS = 400;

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
      case "pos": if (ga) ga.netPos = { x: +d.x || ga.x, y: +d.y || ga.y, f: d.f < 0 ? -1 : 1, mv: !!d.mv }; return;
      case "swing":
        if (ga && ga.alive && !ga.hostDriven()) {
          ga.swing(this.time.now, +d.x);
          this.time.delayedCall(90, () => ga.alive && this.hitsFrom({ x: ga.x, y: ga.y, facing: ga.facing, wp: WEAPONS[ga.m.weapon], murder: false, self: ga, name: ga.name }));
        }
        return;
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
    if (!m) m = this.G.guests[id] = { id, name: clean(ch.name), look: ch.look || {}, stats: { fortitude: stat(st.fortitude), prudence: stat(st.prudence), temperance: stat(st.temperance), justice: stat(st.justice) }, weapon: "baton", suit: "standard", gift: null, pending: {} };
    else { m.name = clean(ch.name); m.look = ch.look || m.look; }
    m.dead = false;
    const spot = { x: LAYOUT.SPAWN.x + Math.round(Math.random() * 20 - 10), y: LAYOUT.SPAWN.y + Math.round(Math.random() * 8) };
    const ga = new GuestAgent(this, m, peer, spot);
    this.guestMap.set(peer, ga);
    this.net.send(peer, { t: "welcome", key: `g${m.id}`, x: spot.x, y: spot.y, code: this.net.code });
    this._rosterSig = null;
    this.sendState(peer);
    this.ui.log(`${m.name} 직원이 합류했다. (${this.players()}명)`, "good");
    this.ui.renderHud();
    this.save();
  },
  removeGuest(peer, silent) {
    const ga = this.guestMap?.get(peer); if (!ga) return;
    for (const [id, r] of this.pendingRounds) if (r.peer === peer) { this.pendingRounds.delete(id); r.resolve({ cleared: false, acc: 0 }); }
    this.guestMap.delete(peer);
    if (this.roomUser === ga && !ga.gjob) this.roomUser = null;   // left while walking in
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
    switch (c) {
      case "work": return this.startGuestWork(ga, a.workId);
      case "unlock": return this.unlockInfo(a.kind, a.key);
      case "extract": return this.extract(a.kind);
      case "equip": return this.equip(a.slot, a.id, key);
      case "order": return this.orderNpc(a.id, a.workId);
      case "upg": return this.upgradeStat(key, a.statId);
      case "look": if (a.look && typeof a.look === "object") this.setLook(key, a.look, a.name); return;
      case "tryEnd":
        if (this.dayEnergy >= this.quota() && this.started) { this.ui.forceClose(); this.ui.log(`${ga.name} 직원이 업무를 종료했다.`, "amber"); this.endDay(); }
        else this.net.send(ga.peer, { t: "log", m: `에너지 목표 미달 (${this.dayEnergy}/${this.quota()}).`, c: "bad" });
        return;
    }
  },

  startGuestWork(ga, workId) {
    if (!this.started || this.roomUser || this.cooldownLeft() > 0 || !ga.alive || ga.panic || !["instinct", "insight", "attachment", "repression"].includes(workId)) return;
    this.roomUser = ga; this.deployDone = true; this.ui.renderHud();
    if (!this.meltdown.active) this.bumpMeltdown();
    ga.entering = true; ga.task = { kind: "work" };
    this.sfx("work_start", "sfx", 0.6);
    ga.go(LAYOUT.WORK_SPOT, () => {
      ga.entering = false; ga.task = null;
      if (!ga.alive || ga.panic || !this.guestMap?.has(ga.peer)) { if (this.roomUser === ga) this.roomUser = null; return; }
      ga.state = "work"; ga.netPos = { x: ga.x, y: ga.y, f: 1, mv: false };
      this.runWork(workId, ga);
    });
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
    this.mini.abort(); this.mini.hide();
    this.player.body.setVelocity(0, 0);
    this.emp.setTexture("emp_dead");
    this.sfx("result_bad");
    this.ui.log(`<b>${this.G.employee.name} 직원 사망</b>${reason ? ` (${reason})` : ""} — 날이 끝날 때까지 관전합니다.`, "bad");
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
      ga.panic = null; ga.state = "idle"; ga.entering = false; ga.task = null; ga.gjob = null; ga.path = []; ga.onArrive = null;
      ga.hp = maxHp(m); ga.sp = maxSp(m);
      ga.relook(); ga.img.setAngle(0); ga.wpn.setVisible(true);
      const x = LAYOUT.SPAWN.x + Math.round(Math.random() * 20 - 10), y = LAYOUT.SPAWN.y + Math.round(Math.random() * 8);
      ga.x = x; ga.y = y; ga.netPos = { x, y, f: 1, mv: false };
      this.net.send(ga.peer, { t: "dayStart", x, y });
    }
    this._rosterSig = null;
  },
  guestsDayEnd(lobSum, deadNames) {
    for (const ga of this.guestMap?.values() || []) {
      const m = ga.m, gains = { ...(m.pending || {}) };
      const before = Object.fromEntries(Object.entries(m.stats).map(([k, v]) => [k, v - (gains[k] || 0)]));
      m.pending = {}; m.dead = false;
      this.net.send(ga.peer, { t: "dayEnd", sum: { day: this.G.day, energy: this.dayEnergy, quota: this.quota(), works: this.dayStats.works, results: this.dayStats.results, gains, before, after: { ...m.stats }, lob: lobSum, dead: deadNames }, me: { stats: m.stats, weapon: m.weapon, suit: m.suit, gift: m.gift } });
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
        hp: r1(e.hp), sp: r1(e.sp), pn: this.state.panic?.type || null, wk: this.state.working === true };
    }
    return { i: o.isGuest ? `g${o.m.id}` : `n${o.id}`, x: r1(o.x), y: r1(o.y), f: o.facing, st: o.state === "dead" ? "dead" : o.panic ? "panic" : "normal",
      mv: o.isGuest && !o.hostDriven() ? o.netPos.mv : o.path.length > 0, sw: o.swingN || 0, hp: r1(o.hp), sp: r1(o.sp), pn: o.panic?.type || null,
      wk: o.state === "work", tk: o.task?.kind || null };
  },
  sendSnapshots() {
    const all = [this.playerTarget(), ...this.agents];
    const snaps = all.map((o) => [o, this.entitySnap(o)]);
    const roster = this.rosterList();
    const sig = JSON.stringify(roster);
    const rosterChanged = sig !== this._rosterSig; this._rosterSig = sig;
    for (const [peer, ga] of this.guestMap) {
      if (rosterChanged) this.net.send(peer, { t: "roster", list: roster });
      const ents = snaps.filter(([o]) => o !== ga).map(([, s]) => s);
      this.net.send(peer, { t: "snap", ents, you: { x: r1(ga.x), y: r1(ga.y), ctl: ga.hostDriven() ? "host" : "me", mv: ga.path.length > 0,
        st: ga.state === "dead" ? "dead" : ga.panic ? "panic" : "normal", pn: ga.panic?.type || null, hp: r1(ga.hp), sp: r1(ga.sp),
        working: ga.entering ? "entering" : ga.state === "work" } });
    }
  },
  rosterList() {
    const e = this.G.employee;
    const pick = (i, kind, m) => ({ i, kind, name: m.name, look: m.look, suit: m.suit || "standard", gift: m.gift || null, weapon: m.weapon || "baton", stats: m.stats });
    return [pick("h", "host", e), ...(this.npcs || []).filter((a) => a.state !== "gone").map((a) => pick(`n${a.id}`, "npc", a.m)), ...[...this.guestMap.values()].map((g) => pick(`g${g.m.id}`, "guest", g.m))];
  },
  sendState(peer) {
    const ga = this.guestMap?.get(peer); if (!ga) return;
    const G = this.G, now = this.time.now, a = this.meltdown.active;
    const busy = !this.roomUser || this.roomUser === ga ? null : this.roomUser === "me" ? G.employee.name : this.roomUser.name;
    this.net.send(peer, {
      t: "state",
      G: { day: G.day, lob: G.lob, stock: G.stock, abno: G.abno, totals: G.totals,
        staff: G.staff.map((m) => ({ id: m.id, name: m.name, look: m.look, stats: m.stats, hiredDay: m.hiredDay, auto: m.auto, dead: m.dead })),
        employee: { ...ga.m, hp: ga.hp, sp: ga.sp }, pendingGains: ga.m.pending || {}, guests: {} },
      energy: this.dayEnergy, meltdown: { gauge: this.meltdown.gauge, max: this.meltdown.max, level: this.meltdown.level, active: a ? { left: a.left } : null },
      penalty: this.dayPenalty.rate, lockLeft: Math.max(0, this.lockdownUntil - now), cdLeft: this.cooldownLeft(),
      workInfo: this.workInfo ? { ...this.workInfo, left: this.workEnd - now } : null, deployDone: this.deployDone, busy,
      regen: this.regen, started: this.started, hostName: G.employee.name, players: this.players(), code: this.net.code,
    });
  },
};
