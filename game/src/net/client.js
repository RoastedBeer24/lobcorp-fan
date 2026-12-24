// Guest side of co-op: draws what the host simulates, moves its own employee locally (sending the
// position), plays its own work minigames, and sends every other action to the host as a command.
import { Net } from "./net.js";
import { Agent } from "../scenes/staff.js";
import { LAYOUT } from "../scenes/FacilityScene.js";
import { saveGuestChar } from "../game/save.js";

const sigOf = (r) => JSON.stringify([r.look, r.suit, r.gift, r.weapon]);

export const clientMethods = {
  async joinRoom(code, ch) {
    const net = new Net();
    await net.join(code);
    this.net = net; this.isClient = true; this.myChar = ch; this.G = null; this.puppets = new Map(); this.npcs = [];
    net.on("msg", (_, d) => this.onClientMsg(d)).on("leave", () => this.hostLost("호스트와 연결이 끊어졌습니다."));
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
      case "intro": this.mini.intro(1200); return;
      case "round":
        this.mini.play(d.workId, d.diff, d.label, d.phrase, d.melt).then((ok) => this.net?.send("host", { t: "roundRes", id: d.id, ok, acc: this.mini.lastAcc ?? 0 }));
        return;
      case "verdict": return this.mini.verdict(d.text, false);
      case "miniHide": return this.mini.hide();
      case "abort": this.mini.abort(); this.mini.hide(); return;
      case "workEnd": return;
      case "dead": this.sfx("result_bad"); this.ui.openDeathMP(); return;
      case "retry": this.ui.forceClose(); return;
      case "dayEnd": {
        Object.assign(this.G.employee, d.me);
        Object.assign(this.myChar, { stats: d.me.stats, weapon: d.me.weapon, suit: d.me.suit, gift: d.me.gift });
        saveGuestChar(this.myChar);
        this.started = false; this.mini.hide();
        this.sfx("result_good");
        this.ui.openDayEnd(d.sum, { wait: true });
        return;
      }
      case "dayStart":
        this.ui.forceClose(); this.ui.hideResult();
        this.state = { working: false, panic: null, dead: false };
        this.player.body.enable = true; this.player.body.reset(d.x, d.y);
        this.emp.setTexture("emp_normal");
        this.started = true; this.sfx("day_start");
        return;
    }
  },

  applyState(d, now) {
    const first = !this.G;
    const prevSig = this.G ? sigOf(this.G.employee) : "";
    this.G = d.G; this.abno = this.G.abno.one_sin;
    this.dayEnergy = d.energy;
    this.meltdown = d.meltdown;
    this.dayPenalty = { rate: d.penalty };
    this.lockdownUntil = now + d.lockLeft;
    this.abnoCooldownUntil = now + d.cdLeft;
    this.workInfo = d.workInfo; if (d.workInfo) this.workEnd = now + d.workInfo.left;
    this.deployDone = d.deployDone; this._busy = d.busy; this.regen = d.regen; this.hostName = d.hostName; this.playerCount = d.players;
    if (first) {
      this.state = { working: false, panic: null, dead: false };
      this.player.body.enable = true;
      this.player.body.reset(this._spawn?.x ?? LAYOUT.SPAWN.x, this._spawn?.y ?? LAYOUT.SPAWN.y);
      this.refreshLook();
      this.ui.hideTitle(); this.ui.forceClose();
      this.started = d.started;
      this.ui.log(`<b class="amber">${this.G.day}일차</b> — ${this.hostName}의 시설에 합류했습니다. 관리 업무는 호스트가 맡습니다.`);
      this.ui.renderHud();
      if (this._joinWait) { const w = this._joinWait; this._joinWait = null; w.res(); }
    } else if (sigOf(this.G.employee) !== prevSig) this.refreshLook();
    this._gaugeSig = null;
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
        const m = { id: r.i, name: r.name, look: r.look, suit: r.suit, gift: r.gift, weapon: r.weapon, stats: r.stats };
        p = new Agent(this, m, { x: LAYOUT.SPAWN.x, y: LAYOUT.SPAWN.y });
        p._sig = sigOf(r); p.tx = p.x; p.ty = p.y; p.kind = r.kind;
        p.isHost = r.kind === "host"; p.isRemote = r.kind === "guest";
        if (r.kind === "npc") p.id = +r.i.slice(1);
        if (r.kind !== "npc") p.mark.setColor("#4fc8d0");
        this.puppets.set(r.i, p);
      }
      p.m.name = r.name; p.m.stats = r.stats;
    }
    for (const [i, p] of this.puppets) if (!seen.has(i)) { p.destroy(); this.puppets.delete(i); }
    this.npcs = [...this.puppets.values()];
  },

  applySnap(d, now) {
    for (const s of d.ents) {
      const p = this.puppets.get(s.i); if (!p) continue;
      p.tx = s.x; p.ty = s.y; p.facing = s.f; p.mv = s.mv; p.hp = s.hp; p.sp = s.sp; p.task = s.tk ? { kind: s.tk } : null;
      if (p._st !== s.st) {
        p._st = s.st;
        p.img.setTexture(`${p.key}_${s.st}`).setAngle(s.st === "dead" ? 90 : 0);
        p.wpn.setVisible(s.st !== "dead"); if (s.st === "dead") { p.bars.clear(); p.mark.setText(""); }
      }
      p.state = s.st === "dead" ? "dead" : s.wk ? "work" : s.mv ? "move" : "idle";
      p.panic = s.pn ? { type: s.pn } : null;
      if (p._sw !== undefined && s.sw !== p._sw) p.swing(now);
      p._sw = s.sw;
    }
    const y = d.you, e = this.G?.employee; if (!y || !e) return;
    e.hp = y.hp; e.sp = y.sp;
    const st = y.st;
    if (st !== this._mySt) { this._mySt = st; this.emp.setTexture(`emp_${st}`); if (st === "panic") { this.sfx("panic"); this.mini.abort(); } }
    this.state.panic = y.pn ? { type: y.pn } : null;
    this.state.dead = st === "dead";
    this.state.working = y.working === "entering" ? "entering" : !!y.working;
    this.remoteCtl = y.ctl === "host" ? { x: y.x, y: y.y, mv: y.mv } : null;
  },

  clientUpdate(time, delta) {
    if (!this.G) return;
    const rc = this.remoteCtl;
    if (rc) this.player.body.reset(rc.x, rc.y);
    const { px, py, moving } = this.movePlayer(time, rc ? { mv: rc.mv } : null);
    for (const p of this.puppets.values()) {
      p.x += (p.tx - p.x) * 0.35; p.y += (p.ty - p.y) * 0.35;
      p.draw(time, p.mv, p.panic?.type === "prudence" ? (Math.sin(time / 30) > 0 ? 0.5 : -0.5) : 0);
    }
    if (!rc && time - (this._posT || 0) > 50) {
      this._posT = time;
      this.net?.send("host", { t: "pos", x: Math.round(this.player.x * 10) / 10, y: Math.round(this.player.y * 10) / 10, f: this.facing, mv: !!moving });
    }
    this.regen = (this.regen || 0) + delta;
    this.updateWorld(time, delta, px, py);
  },

  // alarms, lights and the PE gauge from the host's state
  clientVisuals(time) {
    const a = this.meltdown?.active, stage = document.getElementById("stage");
    stage.classList.toggle("alarm", !!a);
    const blink = Math.floor(time / 300) % 2 === 0, locked = this.lockdownUntil > time;
    this.lamps.forEach((l, i) => l.setFillStyle((a && blink) || (locked && Math.floor(time / 700) % 2 === 0) ? (i % 2 ? 0xff6050 : 0xe8302a) : 0x3a1a1a));
    this.lampGlow.setFillStyle(0xd8282c, a ? (blink ? 0.14 : 0.04) : 0);
    if (locked) this.meltFx.setFillStyle(0x101018, 0.45);
    else if (a) { this.meltFx.setFillStyle(0xd8282c, Math.random() < 0.06 ? 0.38 : 0.16 + 0.1 * Math.sin(time / 140)); this.halo.setTint(0xff5040); }
    else { this.meltFx.setFillStyle(0xd8282c, 0); this.halo.clearTint(); }
    if (a) a.left = Math.max(0, a.left - (this.game.loop.delta || 16));
    const cells = this.workInfo?.cells || null, sig = cells ? cells.join("") : "";
    if (sig !== this._gaugeSig) { this._gaugeSig = sig; this.drawGauge(cells); }
  },

  leaveRoom(silent) {
    this.net?.close(); this.net = null;
    for (const p of this.puppets?.values() || []) p.destroy();
    this.puppets = new Map(); this.npcs = [];
    this.isClient = false; this.started = false; this.G = null; this.remoteCtl = null;
    this.mini.abort(); this.mini.hide();
    document.getElementById("stage").classList.remove("alarm");
    if (!silent) { this.ui.forceClose(); this.showTitle(); }
  },
  hostLost(msg) {
    if (!this.isClient) return;
    this.leaveRoom();
    this.ui.notice(msg);
  },
};
