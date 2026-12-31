// NPC employees: walking, working on the abnormality, panicking, suppressing panicked colleagues.
// The scene owns the shared work/meltdown logic; an Agent only moves, decides and holds its HP/SP.
import Phaser from "phaser";
import { maxHp, maxSp, moveSpeed, attackCd, panicType, lvOf, damageTaken, WEAPONS, RISK_LV, DASH, dodgeChance } from "../game/rules.js";

import { T, IDLE_SPOTS, areaOf, pathTo, floorOf, ELEVATORS, wanderPoint, ABNO_RADIUS } from "./layout.js";
import { cherrySpot } from "../abnos/cherry.js";
import { unitInside } from "../game/workact.js";
export { T, IDLE_SPOTS, areaOf, pathTo };

const rnd = (a, b) => a + Math.random() * (b - a);

export class Agent {
  constructor(scene, m, spot) {
    this.s = scene; this.m = m; this.id = m.id; this.home = spot;
    if (!m.weapon) m.weapon = "baton";   // NPCs carry the default 제압봉 / 정장
    if (!m.suit) m.suit = "standard";
    this.bobPhase = [...String(m.id)].reduce((h, c) => h + c.charCodeAt(0), 0) % 7;
    this.x = spot.x; this.y = spot.y; this.facing = Math.random() < 0.5 ? 1 : -1;
    this.hp = maxHp(m); this.sp = maxSp(m);
    this.state = "idle";        // idle | move | work | panic | dead
    this.path = []; this.onArrive = null;
    this.panic = null; this.lastSwing = 0; this.nextThink = 0; this.lastWork = 0;
    this.swingT = -1;
  }
  destroy() { this.work?.ev?.remove(); this.work = null; this.state = "gone"; }
  get name() { return this.m.name; }
  get alive() { return this.state !== "dead"; }
  get busy() { return this.state === "work" || this.state === "panic" || this.state === "dead" || this.task; }
  area() { return areaOf(this); }
  speed() { return (this.captive ? 0.45 : 1) * (this.s.time.now < (this.slowUntil || 0) ? 0.6 : 1) * moveSpeed(this.m, !!this.s.suppressing?.()) * (this.panic?.type === "temperance" || this.panic?.type === "justice" ? 1 + lvOf(this.m) * 0.1 : 1) * (this.s.carrierOf?.(this) ? 0.6 : 1); }

  go(target, onArrive, direct = false) {
    this.wandering = false; this.chat = null;
    // another floor (합동 지휘 work, or going home afterwards): walk to the nearer elevator, ride it, then go on
    const f0 = floorOf(this), f1 = floorOf(target);
    if (!direct && f0 !== f1) {
      const here = ELEVATORS.filter((e) => e.floor === f0).sort((a, b) => Math.abs(a.x - this.x) - Math.abs(b.x - this.x))[0];
      const there = ELEVATORS.find((e) => e.floor === f1 && e.side === here.side);
      this.path = pathTo(this, { x: here.x, y: here.y });
      this.onArrive = () => { this.x = there.x + (there.side ? -4 : 4); this.y = there.y; this.go(target, onArrive); };
      if (this.state !== "panic") this.state = "move";
      return;
    }
    this.path = direct ? [target] : pathTo(this, target);
    this.onArrive = onArrive || null;
    if (this.state !== "panic") this.state = "move";
  }

  // ---------- damage / panic ----------
  takeDamage(kind, amount, type, attackerRisk = "ZAYIN") {
    if (!this.alive) return;
    let dmg = damageTaken(this.m, type, amount, attackerRisk); if (kind === "hp") dmg *= this.s.guardMul?.(this) ?? 1; dmg = this.s.shieldAbsorb?.(this, dmg, type) ?? dmg; if (dmg <= 0) return;
    if (type === "PALE") dmg = Math.round(maxHp(this.m) * dmg) / 100;   // original: PALE takes 1% of max HP per point from employees
    this.applyRaw(kind, dmg, type, this.s.resistWord?.(this.m, type));
  }
  // damage after resistances (격리실 개방 panic: takes ×(1 − 0.1×level), original)
  applyRaw(kind, dmg, type, label = "") {
    if (!this.alive) return;
    if (this.asleep && dmg > 0) this.s.wake(this);
    if (this.panic?.type === "justice") dmg *= 1 - 0.1 * this.panic.lv;
    dmg = Math.round(dmg * 10) / 10;
    if (kind === "hp") { this.hp = Math.max(0, this.hp - dmg); if (dmg > 0) this.s.hurtPerks?.(this, type); }
    else this.sp = Math.max(0, this.sp - dmg);
    this.hitT = this.s.time.now;   // the 3D view flashes the model
    if (this.s.settings.damageNumbers) this.s.floatTextAt(this.x, this.y - 20, `-${dmg}${label ? ` ${label}` : ""}`, type === "WHITE" ? "#f4f1e8" : type === "PALE" ? "#4fc8d0" : "#e8574a");
    if (this.hp <= 0) return this.die();
    if (kind === "sp" && this.sp <= 0 && !this.panic) this.startPanic();
  }
  // suppression (original): WHITE/BLACK hits from sane colleagues refill a panicking employee's SP
  suppressHit(amount) {
    if (!this.panic) return;
    this.sp = Math.min(maxSp(this.m), this.sp + amount);
    if (this.s.settings.damageNumbers) this.s.floatTextAt(this.x, this.y - 20, `+${amount}`, "#a0d8ff");
    if (this.sp >= maxSp(this.m)) this.endPanic(true);
  }
  heal(hp, sp) { if (!this.alive) return; this.hp = Math.min(maxHp(this.m), this.hp + hp); if (!this.panic) this.sp = Math.min(maxSp(this.m), this.sp + sp); }

  // whatever they were on their way to do is given up and released: a work ordered (the unit is free again), a body
  // claimed or carried
  dropErrand() {
    const s = this.s;
    if (this.state !== "work") for (const u of s.units || []) if (u.user === this) { u.user = null; u.workInfo = null; }
    if (this.task?.kind === "corpse") { this.task.c.claimed = null; if (s.carrierOf?.(this)) s.dropCorpse(this); }
    this.task = null; this.onArrive = null; this.wandering = false; this.chat = null;
  }
  startPanic(forceType) {
    if (this.captive) { this.captive = null; this.task = null; }
    if (this.s.toolsOnPanic?.(this)) return;
    this.asleep = false; this.s.onAnyPanic?.(this);
    const type = forceType || panicType(this.m), now = this.s.time.now;
    this.panic = { type, lv: lvOf(this.m), dir: new Phaser.Math.Vector2(), next: 0, start: now,
      suicideAt: now + rnd(30000, 60000), opened: false, atDoorSince: 0, nextAura: now + 1000 };
    if (this.state === "work") this.s.onWorkerPanic?.(this.s.units?.find((u) => u.user === this));
    if (this.task?.kind === "corpse") { this.task.c.claimed = null; if (this.s.carrierOf?.(this)) this.s.dropCorpse(this); }
    this.task = null;
    if (this.state === "work") this.s.npcWorkInterrupted(this);
    this.task = null;
    this.state = "panic"; this.path = []; this.onArrive = null;
    this.s.onNpcPanic(this);
    // leave the containment unit first; a suicidal one stops at the unit's door (original)
    const ar = this.area();
    if (ar[0] === "u") { const sl = this.s.unitSlotOf?.(ar); this.path = type === "prudence" && sl ? [{ x: sl.door.x, y: sl.door.y + (sl.top ? -12 : 12) }] : pathTo(this, this.s.exitOf(ar)); }
    this.panicSeen = new Set();   // who has witnessed this panic (fear once per panic)
  }
  endPanic(bySuppress) {
    this.panic = null; this.sp = maxSp(this.m);
    this.state = "idle"; this.path = [];
    this.s.onNpcRecover(this, bySuppress);
    this.goHome();
  }
  die() {
    if (this.state === "dead") return;
    if (this.state === "work") this.s.npcWorkInterrupted(this);
    this.state = "dead"; this.panic = null; this.task = null; this.path = []; this.onArrive = null;
    this.m.dead = true;
    this.s.onNpcDeath(this);
  }
  goHome() { this.go(this.home, () => { this.state = "idle"; }); }

  // ---------- attacks ----------
  canSwing(time) { return time - this.lastSwing > attackCd(this.m) * (this._cs?.gap || 1); }
  swing(time, targetX) {
    this.lastSwing = time; this.swingT = time; this.swingN = (this.swingN || 0) + 1;
    if (targetX !== undefined) this.facing = targetX >= this.x ? 1 : -1;
  }

  // ---------- per frame ----------
  // while working, an NPC acts the work out in the unit: tending (walks from spot to spot), observing (stands),
  // staying close (circles the abnormality), suppressing (strikes at it)
  actWork(time, dt) {
    const u = this.s.units.find((x) => x.user === this), wid = u?.workInfo?.wid; if (!u || !wid) return;
    const A = u.slot.abno, R = (ABNO_RADIUS[u.data?.id] || 11) + 15, go = (x, y, sp) => { const dx = x - this.x, dy = y - this.y, d = Math.hypot(dx, dy); if (d < 1.5) return true; const k = Math.min(1, (sp * dt) / d); this.x += dx * k; this.y += dy * k; if (Math.abs(dx) > 0.5) this.facing = dx > 0 ? 1 : -1; return false; };
    if (wid === "instinct") { const I = unitInside(u.slot); if (!this.wk || go(this.wk.x, this.wk.y, 30)) { let x, y, n = 0; do { x = I.x1 + Math.random() * (I.x2 - I.x1); y = I.y1 + Math.random() * (I.y2 - I.y1); } while (Math.hypot(x - A.x, y - A.y) < R && ++n < 20); this.wk = { x, y }; } }
    else if (wid === "attachment") { this.wkA = (this.wkA ?? Math.atan2(this.y - A.y, this.x - A.x)) + 0.5 * dt; go(A.x + Math.cos(this.wkA) * Math.min(R, 36), A.y + Math.sin(this.wkA) * Math.min(R, 36), 40); }
    else if (wid === "repression") { const a = Math.atan2(u.slot.workSpot.y - A.y, u.slot.workSpot.x - A.x); if (go(A.x + Math.cos(a) * (R + 4), A.y + Math.sin(a) * (R + 4), 30) && time - (this.swingT || 0) > 1100) { this.swingT = time; this.swingN = (this.swingN || 0) + 1; } }
    else go(u.slot.workSpot.x, u.slot.workSpot.y, 30);
  }
  update(time, dt) {
    const s = this.s;
    if (this.state === "gone") return;
    if (time < (this.heldUntil || 0) && this.alive && !this.panic) { this.moving = false; return; }
    if (this.asleep && this.alive) { if (this.panic) this.asleep = false; else { this.moving = false; return; } }   /* asleep on a cloud (공허한 꿈) */   // seized (늙은 여인's solitude): stands where they are
    if (this.state !== "work") this.wk = this.wkA = null;
    if (this.state === "dead") { return; }
    let moving = false;
    if (this.sidestep) {   // dodge dash: overrides everything for a moment
      const d = this.sidestep, nx = this.x + d.vx * dt, ny = this.y + d.vy * dt;
      if (areaOf({ x: nx, y: ny }) === d.area) { this.x = nx; this.y = ny; }
      if (time > d.until) this.sidestep = null;
      return;
    }
    if (this.state === "work" && !this.isGuest && !this.panic) { this.actWork(time, dt); return; }
    const bomb = !this.panic && !this.captive && this.alive && !this.isGuest ? this.s.blastIn?.(this) : null;
    if (bomb) { if (time > (this._bombT || 0)) { this._bombT = time + 600; if (this.state !== "work") { this.dropErrand(); this.state = "idle"; } this.runFrom(bomb); } }   /* the match is lit in this room: out, whatever I was doing */
    else if (this.panic) this.updatePanic(time, dt);
    else if (this.captive) { if (!this.path.length && time > (this._capT || 0)) { this._capT = time + 500; this.go(cherrySpot(this.captive)); } }   /* drawn to 벚꽃의 무덤: nothing else on their mind */
    else if (this.state === "idle" || (this.state === "move" && this.wandering)) this.think(time);
    if (!this.panic && !this.captive && this.alive && (this.task?.kind === "fight" || this.task?.kind === "flee" || this.isClerk)) this.tryDodge(time);

    // follow path
    if (this.path.length) {
      const t = this.path[0], dx = t.x - this.x, dy = t.y - this.y, d = Math.hypot(dx, dy), step = this.speed() * dt;
      if (d <= step) { this.x = t.x; this.y = t.y; this.path.shift(); if (!this.path.length && this.onArrive) { const f = this.onArrive; this.onArrive = null; f(); } }
      else { this.x += (dx / d) * step; this.y += (dy / d) * step; if (Math.abs(dx) > 0.5) this.facing = dx > 0 ? 1 : -1; }
      moving = true;
    }
    if (!moving && !this.panic && this.state === "idle" && !this.task && s.time.now > (this.lookT || Infinity)) {
      if (this.chat && s.time.now < this.chat.until) this.facing = this.chat.with.x >= this.x ? 1 : -1;   // keep facing the colleague
      else { this.facing = -this.facing; this.chat = null; }
      this.lookT = s.time.now + rnd(700, 1900);
    }
    // shiver (suicide panic)
      }

  // idle: suppress a panicking colleague in the same area, otherwise wait
  think(time) {
    if (this.task?.kind === "fight") return this.doFight(time);
    if (this.task?.kind === "flee") return this.doFlee(time);
    if (time < this.nextThink || time < (this.s.recallUntil || 0)) return;   // 소집 호출: heading home, no new tasks
    this.nextThink = time + 400;
    // original: agents go after hostile panickers with whatever they hold; others only if their weapon restores SP (WHITE/BLACK)
    const target = this.s.panickedNear(this);
    const cap = this.isClerk ? null : this.s.captiveNear(this);
    if (target && (this.s.healsSp(this.m) || this.s.hostilePanic(target))) this.task = { kind: "suppress", target };
    else if (cap) this.task = { kind: "wake", target: cap };   /* a blossom over a colleague's head: go and strike them awake */
    else if (this.m.auto !== false && this.hp > maxHp(this.m) * (this.healing ? 0.75 : 0.4)) { const br = this.s.breacherFor?.(this); if (br) { this.healing = false; this.task = { kind: "fight", target: br, repath: 0, since: time }; } }
    if (!this.task && this.m.auto !== false) { const c = this.s.corpseFor?.(this); if (c) return this.takeCorpse(c); }
    // worn out: back to the main room (regenerator) to recover
    if (!this.task && (this.sp < maxSp(this.m) * 0.5 || this.hp < maxHp(this.m) * 0.5) && !this.area().startsWith("main") && !this.path.length) this.goHome();
    if (this.task && this.wandering) { this.wandering = false; this.path = []; this.onArrive = null; this.state = "idle"; }   // something to do: stop strolling
    if (this.task?.kind === "suppress") this.doSuppress(time);
    if (this.task?.kind === "wake") this.doWake(time);
    if (!this.task && this.state === "idle") this.wander(time);
  }
  // ---------- idle life (fan): stroll around the department, stop and look around, stand and chat with a colleague ----------
  dept() { return this.m.dept ?? floorOf(this.home); }
  wander(time) {
    if (this.peer || this.isGuest) return;   // players are not wandered around
    const s = this.s, now = s.time.now;
    if (this.path.length || now < (this.idleUntil || 0) || now < (s.recallUntil || 0)) return;
    const f = this.dept();
    if (floorOf(this) !== f) { this.goHome(); return; }   // back from another department first
    const low = this.hp < maxHp(this.m) * 0.6 || this.sp < maxSp(this.m) * 0.6, r = Math.random();
    if (!this.isClerk && !low && r < 0.25) { const mate = s.chatPartner?.(this); if (mate) return this.startChat(mate); }
    if (r < 0.55) { this.idleUntil = now + rnd(1800, 4800); this.lookT = now + rnd(500, 1400); return; }   // stand, look around
    const k = Math.random(), area = low ? `main@${f}` : k < 0.5 ? `main@${f}` : k < 0.8 ? `corridor@${f}` : `ctrl@${f}`;
    this.go(wanderPoint(area), () => { this.state = "idle"; this.wandering = false; this.idleUntil = this.s.time.now + rnd(900, 3600); this.lookT = this.s.time.now + rnd(400, 1200); });
    this.wandering = true;
  }
  // two colleagues meet halfway and stand facing each other for a few seconds (dialogue hooks in here)
  startChat(mate) {
    const now = this.s.time.now, mx = (this.x + mate.x) / 2, my = (this.y + mate.y) / 2, until = now + rnd(3500, 7000);
    const meet = (a, side) => {
      const spot = { x: mx + side * 7, y: my };
      const ok = areaOf(spot) === areaOf(a) ? spot : { x: a.x, y: a.y };
      a.go(ok, () => { a.state = "idle"; a.facing = -side; a.idleUntil = Math.max(a.idleUntil || 0, until); if (a.chat) a.chat.ready = true; }, true);
      a.wandering = true; a.chat = { with: a === this ? mate : this, until };
    };
    const side = this.x <= mate.x ? -1 : 1;
    meet(this, side); meet(mate, -side);
    this.idleUntil = mate.idleUntil = until;
    this.s.onIdleChat?.(this, mate);
  }

  // suppress a breaching abnormality (fan combat AI): hold back while weak and alone, close in on a free side (behind
  // it if possible, spread out from the others), swing at the weapon's reach, dodge telegraphs (tryDodge), retreat to
  // the regenerator when badly hurt and come back once healed
  doFight(time) {
    const br = this.task.target, s = this.s;
    if (!br.alive) { this.task = null; this.goHome(); return; }
    if (this.hp < maxHp(this.m) * 0.3) { this.task = { kind: "flee", target: br, repath: 0 }; this.healing = true; s.ui.log(`${this.name} 직원이 부상으로 후퇴했다.`, "dim"); return; }
    const mates = s.fightersOn(br).filter((a) => a !== this);
    const weak = lvOf(this.m) <= (RISK_LV[br.data.risk] || 1), playerNear = s.playerFighting?.(br);
    if (weak && !mates.length && !playerNear && time - this.task.since < 6000) {   // wait for help (a few seconds) at a distance
      const d = Math.hypot(br.x - this.x, br.y - this.y);
      if (d < 60 && s.sameArea(this, br) && time > this.task.repath) { this.task.repath = time + 600; this.path = [{ x: this.x + Math.sign(this.x - br.x || 1) * 24, y: this.y }].filter((p) => areaOf(p) === this.area()); }
      return;
    }
    const w = WEAPONS[this.m.weapon || "baton"], reach = Math.min(br.b.meleeOnly ? br.b.meleeOnly - 6 : Infinity, Math.max(11, (w.reach || 16) - 3));
    const dx = br.x - this.x, dy = br.y - this.y;
    if (s.sameArea(this, br) && Math.abs(dx) <= reach && Math.abs(dy) <= 7 && br.phase !== "lunge") {
      this.path = [];
      s.npcAttack(this, br, time);
      return;
    }
    if (time > this.task.repath) {
      this.task.repath = time + 450;
      // a slot around it: behind it first (its strike goes forward), then the front; rows spread up/down
      const idx = [this, ...mates].sort((a, b) => String(a.id).localeCompare(String(b.id))).indexOf(this);
      const side = (idx % 2 === 0 ? -br.facing : br.facing) || 1, row = [0, -5, 5][Math.floor(idx / 2) % 3];
      const spot = { x: br.x + side * (reach - 2), y: br.y + row };
      this.path = s.sameArea(this, br) ? [spot].filter((p) => areaOf(p) === areaOf(br)) : pathTo(this, spot);
      if (!this.path.length) this.path = [{ x: br.x - Math.sign(dx || 1) * (reach - 2), y: br.y }];
    }
  }
  // badly hurt: get away from it (another part of the floor), still dodging; back to the regenerator once it is clear
  doFlee(time) {
    const br = this.task.target, s = this.s;
    const clear = !br.alive || !s.sameArea(this, br) && Math.hypot(br.x - this.x, br.y - this.y) > 60;
    if (clear) { this.task = null; if (!br.alive || areaOf(br) !== `main@${floorOf(this)}`) this.goHome(); return; }
    if (time < this.task.repath) return;
    this.task.repath = time + 700;
    this.runFrom(br);
  }
  // to another part of the floor, as far from it as there is
  runFrom(br) {
    const s = this.s, f = floorOf(this), far = [`corridor@${f}`, `ctrl@${f}`, `main@${f}`].filter((a) => a !== areaOf(br))
      .map((a) => s.randomPointIn(a)).filter(Boolean).sort((p, q) => Math.hypot(q.x - br.x, q.y - br.y) - Math.hypot(p.x - br.x, p.y - br.y))[0];
    if (far) { this.path = pathTo(this, far); this.onArrive = null; }
  }
  // sees a telegraphed attack it stands in: after a short reaction, maybe sidesteps out (chance by Justice)
  tryDodge(time) {
    const th = this.s.threatTo?.(this); if (!th || th.room || th.id === this._dodgeId) return;   /* (a whole room about to go up is not sidestepped: see runFrom) */
    const full = th.lunge ? th.br.b.lunge.windup : th.br.b.attack.windup;
    if (full - th.left < 0.15) return;   // reaction time
    this._dodgeId = th.id;
    if (Math.random() >= dodgeChance(this.m, !!this.isClerk)) return;
    const b = th.box; let vx, vy;
    if (th.lunge) { vx = -th.lunge.y; vy = th.lunge.x; if ((this.y - b.y) * vy < 0) { vx = -vx; vy = -vy; } if (!vx && !vy) vy = 1; }
    else { vx = 0; vy = this.y >= b.y ? 1 : -1; if (areaOf({ x: this.x, y: this.y + vy * 16 }) !== this.area()) { vy = 0; vx = Math.sign(this.x - th.br.x) || 1; } }
    const n = Math.hypot(vx, vy) || 1;
    this.sidestep = { vx: (vx / n) * DASH.speed, vy: (vy / n) * DASH.speed, until: time + DASH.ms, area: this.area() };
    this.dodgeUntil = this.s.time.now + DASH.iframes; this.path = [];
    this.s.playFx("dash", this.x, this.y, { flip: vx < 0, depth: this.y - 1 });
  }
  // carry a colleague's body to the nearest elevator and send it down (fan rule)
  takeCorpse(c) {
    const s = this.s; c.claimed = this; this.task = { kind: "corpse", c };
    this.go({ x: c.x, y: c.y }, () => {
      if (!this.alive || this.panic || c.carrier || !s.corpses.includes(c)) { c.claimed = null; this.task = null; return this.goHome(); }
      s.pickCorpse(c, this);
      const el = s.nearestElevator(this);
      this.go({ x: el.x + (el.side ? -4 : 4), y: el.y }, () => { s.disposeCorpse(this); c.claimed = null; this.task = null; this.goHome(); });
    });
  }
  doWake(time) {
    const tg = this.task.target;
    if (!this.s.spellbound(tg) || !tg.alive) { this.task = null; this.path = []; this.state = "idle"; return; }
    const d = Math.hypot(tg.x - this.x, tg.y - this.y);
    if (d > 12) { if (time > (this._wakeT || 0)) { this._wakeT = time + 350; this.path = this.s.sameArea(this, tg) ? [{ x: tg.x - Math.sign(tg.x - this.x || 1) * 9, y: tg.y }] : pathTo(this, { x: tg.x, y: tg.y }); } this.state = "idle"; return; }
    this.path = [];
    if (this.canSwing(time)) { this.swing(time, tg.x); this.s.rouse(tg, this.name); }
  }
  doSuppress(time) {
    const tg = this.task.target;
    if (!tg.isPanicking() || !this.s.sees(this, tg)) { this.task = null; this.goHome(); return; }
    const d = Math.hypot(tg.x - this.x, tg.y - this.y);
    if (d > 11) { this.path = [{ x: tg.x - Math.sign(tg.x - this.x || 1) * 9, y: tg.y }]; this.state = "idle"; return; }
    this.path = [];
    if (this.canSwing(time)) { this.swing(time, tg.x); this.s.npcSuppress(this, tg); }
  }

  updatePanic(time, dt) {
    const p = this.panic, s = this.s;
    if (this.path.length && this.area()[0] === "u") return; // still walking out of the unit
    if (p.type === "prudence") { if (time > p.suicideAt) { s.ui.log(`${this.name} 직원이 스스로 목숨을 끊었다.`, "bad"); this.hp = 0; this.die(); } return; }
    // 격리실 개방 (original): bash the door of a unit with a Qliphoth counter; each hit has 15%×level to lower it;
    // after 5 hits or when the counter is 0, move on to the next such unit
    if (p.type === "justice") {
      p.visited ||= new Set();
      if (!p.unit) { p.unit = s.panicDoorTarget(this, p.visited); p.hits = 0; if (!p.unit) { p.type2 = "roam"; } }
      if (p.unit) {
        const u = p.unit, door = { x: u.slot.door.x, y: u.slot.door.y + (u.slot.top ? 12 : -12) };
        if (Math.hypot(door.x - this.x, door.y - this.y) > 6) { if (!this.path.length) this.go(door); return; }
        if (this.canSwing(time)) {
          this.swing(time, u.slot.door.x); s.sfx("swing", "sfx", 0.4);
          p.hits++; s.onDoorBreak(this, u);
          if (p.hits >= 5 || !(u.qli > 0) || u.breach) { p.visited.add(u.i); p.unit = null; }
        }
        return;
      }
    }
    if (p.type === "fortitude") {
      const tg = s.victimNear(this, 48);
      if (tg) {
        const d = Math.hypot(tg.x - this.x, tg.y - this.y);
        if (d > 11) this.path = [{ x: tg.x - Math.sign(tg.x - this.x || 1) * 9, y: tg.y }];
        else if (this.canSwing(time / (1 + p.lv * 0.1))) { this.path = []; this.swing(time, tg.x); s.npcMurderHit(this, tg); }
        return;
      }
    }
    if (p.type === "temperance" && time > p.nextAura) { p.nextAura = time + 1000; s.wandererAura(this, p.lv); }   // original: constant WHITE = level
    // wander inside the current area (wanderers also roam between areas)
    if (!this.path.length && time > p.next) {
      p.next = time + rnd(600, 1600);
      if (p.type === "temperance" && Math.random() < 0.3) { this.go(s.randomSpotAnywhere(this)); return; }
      const ar = this.area();
      if (ar.startsWith("main")) this.go(s.randomPointIn(ar)); else this.path = [s.randomPointIn(ar)];
    }
  }

  isPanicking() { return !!this.panic; }
}

// A remote player on the host. Moves where its client says, except while the host drives it
// (walking into the unit, panicking, dead). Never takes work on its own.
export class GuestAgent extends Agent {
  constructor(scene, m, peer, spot) {
    super(scene, m, spot);
    this.peer = peer; this.isGuest = true; this.netPos = { x: spot.x, y: spot.y, f: 1, mv: false };
  }
  get name() { return this.m.name; }
  hostDriven() { return !!this.panic || this.state === "dead" || this.entering; }
  think() { /* players decide for themselves */ }
  goHome() { this.state = "idle"; this.path = []; }
  update(time, dt) {
    if (this.state === "gone") return;
    if (!this.hostDriven() && this.state !== "dead") {
      const n = this.netPos;
      this.x += (n.x - this.x) * 0.5; this.y += (n.y - this.y) * 0.5; this.facing = n.f;
      if (n.rn && n.mv) this.s.runDust(this, this.x, this.y, this.facing);   // a remote player running (host screen)
            return;
    }
    super.update(time, dt);
  }
}
