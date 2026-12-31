// Guest side of co-op: draws what the host simulates, moves its own employee locally (sending the
// position), does its own work actions, and sends every other action to the host as a command.
import { Net } from "./net.js";
import { Agent } from "../scenes/staff.js";
import { ClerkAgent } from "../scenes/clerk.js";
import { LAYOUT } from "../scenes/FacilityScene.js";
import { saveGuestChar } from "../game/save.js";

const sigOf = (r) => JSON.stringify([r.look, r.suit, r.gifts, r.armorStage, r.weapon]);

export const clientMethods = {
  async joinRoom(code, ch) {
    const net = new Net();
    await net.join(code);
    this.net = net; this.isClient = true; this.myChar = ch; this.G = null; this.puppets = new Map(); this.npcs = []; this.brPuppets = new Map(); this.breachers = [];
    net.on("msg", (_, d) => this.onClientMsg(d)).on("leave", () => this.hostLost("호스트와 연결이 끊어졌습니다.", true));
    net.send("host", { t: "hello", char: ch });
    return new Promise((res, rej) => {
      this._joinWait = { res, rej };
      setTimeout(() => { if (this._joinWait) { this._joinWait = null; this.leaveRoom(true); rej(new Error("호스트 응답이 없습니다.")); } }, 10000);
    });
  },

  cmd(c, a) { this.net?.send("host", { t: "cmd", c, a }); },
  hostOnly() { this.ui.log("고용·해고·배치 같은 관리 업무는 호스트만 할 수 있습니다.", "dim"); return false; },

  onClientMsg(d) {
    if (!d || typeof d !== "object") return;
    const now = this.time.now;
    switch (d.t) {
      case "welcome": this.myKey = d.key; this._spawn = { x: d.x, y: d.y }; this.roomCode = d.code; return;
      case "reject": case "full": {
        const why = d.why || "방이 가득 찼습니다 (최대 8명).";
        if (this._joinWait) { const w = this._joinWait; this._joinWait = null; this.leaveRoom(true); w.rej(new Error(why)); }
        return;
      }
      case "closed": return this.hostLost("호스트가 방을 닫았습니다.");
      case "state": return this.applyState(d, now);
      case "roster": return this.applyRoster(d.list);
      case "snap": return this.applySnap(d, now);
      case "log": return this.ui.log(d.m, d.c);
      case "result": return this.ui.result(d.html);
      case "intro": this.workAct.intro(1200); return;
      case "round":
        this.workAct.play(d.workId, d.diff, d.label, d.phrase, d.melt, null, typeof d.subj === "string" && /^assets\/[\w-]+\.png$/.test(d.subj) ? d.subj : null).then((ok) => this.net?.send("host", { t: "roundRes", id: d.id, ok, acc: this.workAct.lastAcc ?? 0 }));
        return;
      case "verdict": return this.workAct.verdict(d.text, false);
      case "miniHide": return this.workAct.hide();
      case "abort": this.workAct.abort(); this.workAct.hide(); return;
      case "workEnd": return;
      case "dead": this.sfx("result_bad"); this.ui.openDeathMP(); return;
      case "retry": this.ui.forceClose(); return;
      case "tally": return this.ui.renderVote(d.tally);
      case "say": return this.onSayMsg(d);
      case "talkReply": return this.ui.onTalkReply?.(d.k, d.text);
      case "fx3": (this._fx3 ||= []).push({ kind: d.k, x: d.x, y: d.y, x2: d.x2, y2: d.y2, c: d.c, at: this.time.now }); return;
      case "fx": this.playFx(d.n, d.x, d.y, { v: d.v, flip: d.f, depth: d.d, sight: !!d.sg, local: true, c: d.c, r: d.r, k: d.k, h: d.h }); return;
      case "dayEnd": {
        Object.assign(this.G.employee, d.me);
        Object.assign(this.myChar, { stats: d.me.stats, weapon: d.me.weapon, suit: d.me.suit, gifts: d.me.gifts, armorStage: d.me.armorStage });
        saveGuestChar(this.myChar);
        this.started = false; this.workAct.hide();
        this.sfx("result_good");
        this.ui.openDayEnd(d.sum, { wait: true });
        return;
      }
      case "dayStart":
        this.ui.forceClose(); this.ui.hideResult();
        this.state = { working: false, panic: null, dead: false };
        this.player.body.enable = true; this.player.body.reset(d.x, d.y);
        this.started = true; this.sfx("day_start");
        return;
    }
  },

  applyState(d, now) {
    const first = !this.G;
    const prevSig = this.G ? sigOf(this.G.employee) : "", prevUnits = this.G ? JSON.stringify(this.G.units) : "", prevFloors = this.G ? JSON.stringify(this.G.floors) : "";
    this.G = d.G;
    this.dayEnergy = d.energy;
    this.meltdown = d.meltdown;
    this.deployDone = d.deployDone; this.regen = d.regen; this.netCorpses = d.corpses || []; this.hostAi = !!d.ai;
    if (this.netSpeed !== d.speed) { this.netSpeed = d.speed || 1; this.applySpeed(); } this.hostName = d.hostName; this.playerCount = d.players;
    if (first || JSON.stringify(this.G.units) !== prevUnits || !this.units.length) this.buildUnits();
    if (first || JSON.stringify(this.G.floors) !== prevFloors) this.refreshFloors();
    this.syncRadioZones(d.radio || []);
    d.units.forEach((x, i) => {
      const u = this.units[i]; if (!u) return;
      u.cd = now + x.cd; u.lock = now + x.lock; u.busy = x.busy; u.melt = x.melt; u.breach = x.breach; u.qli = x.qli; u.penalty = x.penalty; u.overload = x.ov || 0; if (u.st) u.st.autoManage = !!x.am; u.takeable = x.takeable;
      u.workInfo = x.work; if (x.work) u.workEnd = now + x.work.left;
      u.cocoons = x.cocoons || 0; u.vis = x.vs || null; u.tool = x.tl ? { who: x.tl.mine ? "me" : { name: x.tl.name, alive: true }, since: now - x.tl.since, full: x.tl.full } : null;
    });
    this.heartHeld = d.heart ? { who: d.heart.mine ? "me" : { name: d.heart.name }, mine: d.heart.mine, since: now - d.heart.since, attacked: d.heart.attacked, name: d.heart.name } : null;
    if (first) {
      this.state = { working: false, panic: null, dead: false, unit: null };
      this.player.body.enable = true;
      this.player.body.reset(this._spawn?.x ?? LAYOUT.SPAWN.x, this._spawn?.y ?? LAYOUT.SPAWN.y);
      this.ui.hideTitle(); this.ui.forceClose();
      this.started = d.started;
      this.ui.log(`<b class="amber">${this.G.day}일차</b> — ${this.hostName}의 시설에 합류했습니다. 관리 업무는 호스트가 맡습니다.`);
      this.ui.renderHud();
      if (this._joinWait) { const w = this._joinWait; this._joinWait = null; w.res(); }
    }
    this.ui.renderHud();
  },

  applyRoster(list) {
    const seen = new Set();
    for (const r of list) {
      if (r.i === this.myKey) continue;
      seen.add(r.i);
      let p = this.puppets.get(r.i);
      if (p && p._sig !== sigOf(r)) { p.destroy(); p = null; }
      if (!p) {
        const m = { id: r.i, name: r.name, look: r.look, suit: r.suit, gifts: r.gifts, armorStage: r.armorStage, weapon: r.weapon, stats: r.stats, effects: r.effects };
        // clerks share their look textures (built once per look, as on the host)
        if (r.kind === "clerk") Object.assign(m, { clerk: true, lookIdx: r.lk ?? 0, pistol: !!r.pi });
        p = r.kind === "clerk" ? new ClerkAgent(this, m, { x: LAYOUT.SPAWN.x, y: LAYOUT.SPAWN.y }) : new Agent(this, m, { x: LAYOUT.SPAWN.x, y: LAYOUT.SPAWN.y });
        p._sig = sigOf(r); p.tx = p.x; p.ty = p.y; p.kind = r.kind;
        p.isHost = r.kind === "host"; p.isRemote = r.kind === "guest";
        if (r.kind === "npc") p.id = +r.i.slice(1);
        if (r.kind === "clerk") { p.isClerk = true; p.id = r.i.slice(1); }
        this.puppets.set(r.i, p);
      }
      p.m.name = r.name; p.m.stats = r.stats; p.m.effects = r.effects;
    }
    for (const [i, p] of this.puppets) if (!seen.has(i)) { p.destroy(); this.puppets.delete(i); }
    this.npcs = [...this.puppets.values()];
  },

  applySnap(d, now) {
    for (const s of d.ents) {
      const p = this.puppets.get(s.i); if (!p) continue;
      p.tx = s.x; p.ty = s.y; p.facing = s.f; p.mv = s.mv; p.rn = s.rn; p.disposed = !!s.dp; p.hp = s.hp; p.sp = s.sp; p.task = s.tk ? { kind: s.tk } : null;
      p._st = s.st; p.resN = s.rs || 0; p.drawn = !!s.dr;
      p.state = s.st === "dead" ? "dead" : s.wk ? "work" : s.mv ? "move" : "idle";
      p.panic = s.pn ? { type: s.pn } : null; p.captive = s.cp ? { data: { special: s.cp === 2 ? "shoes" : "cherry" } } : null; p.asleep = !!s.sl; p.bombMark = !!s.bm;
      if (p._sw !== undefined && s.sw !== p._sw) p.swing(now);
      p._sw = s.sw;
    }
    // breaching abnormalities
    const seen = new Set();
    this.orbs = (d.orbs || []).map(([x, y]) => ({ x, y }));
    for (const b of d.brs || []) {
      seen.add(b.i);
      let p = this.brPuppets.get(b.i);
      if (!p) {
        p = { an: b.an, host: b.hm, x: b.x, y: b.y, alive: true, isBreacher: true };
        this.brPuppets.set(b.i, p);
      }
      Object.assign(p, { angry: !!b.ag, hidden: !!b.hd, tx: b.x, ty: b.y, f: b.f, hp: b.hp, hpM: b.hpM, bleed: b.bl || 0, sink: b.sk || 0, tremor: b.tr || 0, ph: b.ph, mv: b.mv, box: b.box, tl: b.tl, tt: b.tt, dir: b.dir, tlAt: this.time.now });
    }
    for (const [i, p] of this.brPuppets) if (!seen.has(i)) { this.brPuppets.delete(i); }
    this.breachers = [...this.brPuppets.values()];
    const y = d.you, e = this.G?.employee; if (!y || !e) return;
    { const c = this.resOf("me"); c.res = y.rs || 0; c.shield = y.sh || 0; (this._pst ||= {}).bleed = y.bl || 0; this._pst.sink = y.sk || 0; this._pst.tremor = y.tr || 0; }
    e.hp = y.hp; e.sp = y.sp;
    const st = y.st;
    if (st !== this._mySt) { this._mySt = st; if (st === "panic") { this.sfx("panic"); this.workAct.abort(); } }
    this.state.panic = y.pn ? { type: y.pn } : null;
    this.state.dead = st === "dead";
    this.state.working = y.working === "entering" ? "entering" : !!y.working;
    this.state.unit = y.unit >= 0 ? this.units[y.unit] : null;
    this.netCarry = !!y.carry;
    this.remoteCtl = y.ctl === "host" ? { x: y.x, y: y.y, mv: y.mv } : null;
  },

  clientUpdate(time, delta) {
    if (!this.G) return;
    const rc = this.remoteCtl;
    if (rc) this.player.body.reset(rc.x, rc.y);
    const { px, py, moving } = this.movePlayer(time, rc ? { mv: rc.mv } : null);
    if (!rc) this.resolveSolids();
    for (const p of this.puppets.values()) {
      p.x += (p.tx - p.x) * 0.35; p.y += (p.ty - p.y) * 0.35;
      if (p.rn && p.mv) this.runDust(p, p.x, p.y, p.facing);
    }
    for (const p of this.brPuppets.values()) {
      p.x += (p.tx - p.x) * 0.35; p.y += (p.ty - p.y) * 0.35;
    }
    if (!rc && time - (this._posT || 0) > 50) {
      this._posT = time;
      this.net?.send("host", { t: "pos", x: Math.round(this.player.x * 10) / 10, y: Math.round(this.player.y * 10) / 10, f: this.facing, mv: !!moving, rn: !!this._running });
    }
    this.regen = (Array.isArray(this.regen) ? this.regen : [0, 0, 0, 0]).map((v) => v + delta);
    this.updateWorld(time, delta, px, py);
  },

  // the alarm tint, and the meltdown clocks ticking between the host's updates
  clientVisuals(time) {
    document.getElementById("stage").classList.toggle("alarm", this.units.some((u) => u.melt) || this.brPuppets.size > 0);
    const dms = this.game.loop.delta || 16; for (const u of this.units) if (u.melt && u.lock <= time) u.melt.left = Math.max(0, u.melt.left - dms);
  },

  leaveRoom(silent) {
    this.net?.close(); this.net = null;
    for (const p of this.puppets?.values() || []) p.destroy();
    this.puppets = new Map(); this.npcs = []; this.brPuppets = new Map(); this.breachers = [];
    this.isClient = false; this.started = false; this.G = null; this.remoteCtl = null; this.netSpeed = 1; this.applySpeed?.();
    this.workAct.abort(); this.workAct.hide();
    document.getElementById("stage").classList.remove("alarm");
    if (!silent) { this.ui.forceClose(); this.showTitle(); }
  },
  // an unexpected disconnect retries the same room a few times; the host restores where we were (host.addGuest)
  hostLost(msg, retry = false) {
    if (!this.isClient && !this._reconnecting) return;
    const code = this.roomCode, ch = this.myChar, n = (this._retries || 0) + 1;
    if (retry && code && ch && n <= 3) {
      this._retries = n; this._reconnecting = true;
      if (this.isClient) this.leaveRoom(true);
      this.ui.result(`<div class="big amber">재접속 중… (${n}/3)</div><span class="small9 dim">${msg}</span>`, 2500);
      setTimeout(() => this.joinRoom(code, ch).then(() => { this._retries = 0; this._reconnecting = false; this.ui.log("호스트에 다시 접속했습니다.", "good"); })
        .catch(() => { this.hostLost(msg, true); }), 1200 * n);
      return;
    }
    this._retries = 0; this._reconnecting = false;
    this.leaveRoom(true); this.ui.forceClose(); this.showTitle();
    this.ui.notice(msg);
  },
};
