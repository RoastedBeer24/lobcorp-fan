// NPC employees: walking, working on the abnormality, panicking, suppressing panicked colleagues.
// The scene owns the shared work/meltdown logic; an Agent only moves, decides and holds its HP/SP.
import Phaser from "phaser";
import { drawEmployee } from "../game/sprites.js";
import { maxHp, maxSp, moveSpeed, attackCd, panicType, lvOf, damageTaken, WEAPONS } from "../game/rules.js";

export const T = 16;
const P = (x, y) => ({ x: x * T, y: y * T });

// navigation: a few safe nodes so NPCs never walk through walls or furniture
export const NAV = {
  mainCol: 25.4 * T,                    // free vertical lane in the main room (benches left, table right)
  mainExitIn: P(23.5, 7.6), mainExitOut: P(23.5, 9.6),
  ctrlIn: P(5.5, 7.4), ctrlOut: P(5.5, 9.6),
  roomOut: P(15.5, 9.6), roomDoor: P(15.5, 8.5),
};
export const IDLE_SPOTS = [P(25.4, 2.6), P(22.5, 4.6), P(27.8, 5.6), P(27.8, 2.8), P(25.4, 5.2)];
export const AREAS = {
  main: { x1: 21 * T, x2: 29 * T, y1: 1 * T, y2: 8 * T },
  room: { x1: 11 * T, x2: 20 * T, y1: 1 * T, y2: 8.4 * T },
  ctrl: { x1: 1 * T, x2: 10 * T, y1: 1 * T, y2: 8 * T },
  corridor: { x1: 1 * T, x2: 29 * T, y1: 8 * T, y2: 13 * T },
};
export function areaOf(p) {
  for (const k of ["main", "room", "ctrl"]) { const r = AREAS[k]; if (p.x > r.x1 && p.x < r.x2 && p.y > r.y1 && p.y < r.y2) return k; }
  return "corridor";
}

// path from a point to a target (both on safe spots) through the room doors
export function pathTo(from, to, workSpot) {
  const a = areaOf(from), b = areaOf(to), pts = [];
  const leave = (area, p) => {
    if (area === "main") pts.push({ x: NAV.mainCol, y: p.y }, { x: NAV.mainCol, y: 7.4 * T }, NAV.mainExitIn, NAV.mainExitOut);
    if (area === "ctrl") pts.push(NAV.ctrlIn, NAV.ctrlOut);
    if (area === "room") pts.push(NAV.roomDoor, NAV.roomOut);
  };
  const enter = (area, p) => {
    if (area === "main") pts.push(NAV.mainExitOut, NAV.mainExitIn, { x: NAV.mainCol, y: 7.4 * T }, { x: NAV.mainCol, y: p.y });
    if (area === "ctrl") pts.push(NAV.ctrlOut, NAV.ctrlIn);
    if (area === "room") pts.push(NAV.roomOut, NAV.roomDoor, workSpot);
  };
  if (a === b) {
    if (a === "main") pts.push({ x: NAV.mainCol, y: from.y }, { x: NAV.mainCol, y: to.y });
  } else { leave(a, from); enter(b, to); }
  pts.push(to);
  return pts;
}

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
    this.key = this.texKey();
    for (const st of ["normal", "panic", "dead"]) {
      const k = `${this.key}_${st}`;
      if (scene.textures.exists(k)) scene.textures.remove(k); // ids can repeat after a day retry
      scene.textures.addCanvas(k, drawEmployee(m.look, m.suit || "standard", m.gift || null, st));
    }
    this.img = scene.add.image(this.x, this.y, `${this.key}_normal`).setOrigin(0.5, 1);
    this.wpn = scene.add.image(this.x, this.y, WEAPONS[m.weapon].sprite).setOrigin(0.5, m.weapon === "penitence" ? 0.9 : 0.85);
    this.mark = scene.add.text(0, 0, "", { fontFamily: "Galmuri7", fontSize: "8px", color: "#e8574a", stroke: "#0c0c12", strokeThickness: 2 }).setOrigin(0.5, 1).setDepth(10002);
    this.bars = scene.add.graphics().setDepth(10002);
    this.swingT = -1;
  }
  texKey() { return `npc_${this.m.id}`; }
  relook() {
    if (this.state === "gone") return;
    for (const st of ["normal", "panic", "dead"]) {
      const k = `${this.key}_${st}`;
      if (this.s.textures.exists(k)) this.s.textures.remove(k);
      this.s.textures.addCanvas(k, drawEmployee(this.m.look, this.m.suit || "standard", this.m.gift || null, st));
    }
    this.img.setTexture(`${this.key}_${this.state === "dead" ? "dead" : this.panic ? "panic" : "normal"}`);
    this.wpn.setTexture(WEAPONS[this.m.weapon || "baton"].sprite).setOrigin(0.5, this.m.weapon === "penitence" ? 0.9 : 0.85);
  }
  destroy() { this.work?.ev?.remove(); this.work = null; this.state = "gone"; this.img.destroy(); this.wpn.destroy(); this.mark.destroy(); this.bars.destroy(); }
  get name() { return this.m.name; }
  get alive() { return this.state !== "dead"; }
  get busy() { return this.state === "work" || this.state === "panic" || this.state === "dead" || this.task; }
  area() { return areaOf(this); }
  speed() { return moveSpeed(this.m) * (this.panic?.type === "temperance" ? 1 + lvOf(this.m) * 0.1 : 1); }

  go(target, onArrive, direct = false) {
    this.path = direct ? [target] : pathTo(this, target, this.s.workSpot);
    this.onArrive = onArrive || null;
    if (this.state !== "panic") this.state = "move";
  }

  // ---------- damage / panic ----------
  takeDamage(kind, amount, type, attackerRisk = "ZAYIN") {
    if (!this.alive) return;
    const dmg = damageTaken(this.m, type, amount, attackerRisk);
    if (kind === "hp") this.hp = Math.max(0, this.hp - dmg);
    else this.sp = Math.max(0, this.sp - dmg);
    this.img.setTintFill(0xffffff); this.s.time.delayedCall(80, () => this.img.clearTint());
    if (this.s.settings.damageNumbers) this.s.floatTextAt(this.x, this.y - 20, `-${dmg}`, type === "WHITE" ? "#f4f1e8" : "#e8574a");
    if (this.hp <= 0) return this.die();
    if (kind === "sp" && this.sp <= 0 && !this.panic) this.startPanic();
  }
  // suppression: hits from colleagues refill a panicking employee's SP (fan rule for 제압봉; WHITE weapons as in the original)
  suppressHit(amount) {
    if (!this.panic) return;
    this.sp = Math.min(maxSp(this.m), this.sp + amount);
    this.img.setTintFill(0xa0d8ff); this.s.time.delayedCall(80, () => this.img.clearTint());
    if (this.s.settings.damageNumbers) this.s.floatTextAt(this.x, this.y - 20, `+${amount}`, "#a0d8ff");
    if (this.sp >= maxSp(this.m)) this.endPanic(true);
  }
  heal(hp, sp) { if (!this.alive) return; this.hp = Math.min(maxHp(this.m), this.hp + hp); if (!this.panic) this.sp = Math.min(maxSp(this.m), this.sp + sp); }

  startPanic() {
    const type = panicType(this.m), now = this.s.time.now;
    this.panic = { type, lv: lvOf(this.m), dir: new Phaser.Math.Vector2(), next: 0, start: now,
      suicideAt: now + rnd(30000, 60000), opened: false, atDoorSince: 0, nextAura: now + 3000 };
    this.task = null;
    if (this.state === "work") this.s.npcWorkInterrupted(this);
    this.state = "panic"; this.path = []; this.onArrive = null;
    this.img.setTexture(`${this.key}_panic`);
    this.s.onNpcPanic(this);
    // leave the containment unit first
    if (this.area() === "room") { this.path = [NAV.roomDoor, NAV.roomOut]; }
  }
  endPanic(bySuppress) {
    this.panic = null; this.sp = maxSp(this.m);
    this.state = "idle"; this.path = [];
    this.img.setTexture(`${this.key}_normal`);
    this.s.onNpcRecover(this, bySuppress);
    this.goHome();
  }
  die() {
    if (this.state === "dead") return;
    if (this.state === "work") this.s.npcWorkInterrupted(this);
    this.state = "dead"; this.panic = null; this.task = null; this.path = []; this.onArrive = null;
    this.m.dead = true;
    this.img.setTexture(`${this.key}_dead`).setAngle(90);
    this.wpn.setVisible(false); this.bars.clear(); this.mark.setText("");
    this.s.onNpcDeath(this);
  }
  goHome() { this.go(this.home, () => { this.state = "idle"; }); }

  // ---------- attacks ----------
  canSwing(time) { return time - this.lastSwing > attackCd(this.m); }
  swing(time, targetX) {
    this.lastSwing = time; this.swingT = time; this.swingN = (this.swingN || 0) + 1;
    if (targetX !== undefined) this.facing = targetX >= this.x ? 1 : -1;
  }

  // ---------- per frame ----------
  update(time, dt) {
    const s = this.s;
    if (this.state === "gone") return;
    if (this.state === "dead") { this.draw(time, false); return; }
    let moving = false;
    if (this.panic) this.updatePanic(time, dt);
    else if (this.state === "idle") this.think(time);

    // follow path
    if (this.path.length) {
      const t = this.path[0], dx = t.x - this.x, dy = t.y - this.y, d = Math.hypot(dx, dy), step = this.speed() * dt;
      if (d <= step) { this.x = t.x; this.y = t.y; this.path.shift(); if (!this.path.length && this.onArrive) { const f = this.onArrive; this.onArrive = null; f(); } }
      else { this.x += (dx / d) * step; this.y += (dy / d) * step; if (Math.abs(dx) > 0.5) this.facing = dx > 0 ? 1 : -1; }
      moving = true;
    }
    // shiver (suicide panic)
    this.draw(time, moving, this.panic?.type === "prudence" ? (Math.sin(time / 30) > 0 ? 0.5 : -0.5) : 0);
  }

  // idle: suppress a panicking colleague in the same area, otherwise wait
  think(time) {
    if (time < this.nextThink) return;
    this.nextThink = time + 400;
    const target = this.s.panickedNear(this);
    if (target) this.task = { kind: "suppress", target };
    if (this.task?.kind === "suppress") this.doSuppress(time);
  }
  doSuppress(time) {
    const tg = this.task.target;
    if (!tg.isPanicking() || !this.s.sameArea(this, tg)) { this.task = null; this.goHome(); return; }
    const d = Math.hypot(tg.x - this.x, tg.y - this.y);
    if (d > 11) { this.path = [{ x: tg.x - Math.sign(tg.x - this.x || 1) * 9, y: tg.y }]; this.state = "idle"; return; }
    this.path = [];
    if (this.canSwing(time)) { this.swing(time, tg.x); this.s.npcSuppress(this, tg); }
  }

  updatePanic(time, dt) {
    const p = this.panic, s = this.s;
    if (this.path.length && this.area() === "room") return; // still walking out of the unit
    if (p.type === "prudence") { if (time > p.suicideAt) { s.ui.log(`${this.name} 직원이 스스로 목숨을 끊었다.`, "bad"); this.hp = 0; this.die(); } return; }
    if (p.type === "justice") {
      const door = { x: s.consolePos.x, y: s.consolePos.y - 4 };
      if (Math.hypot(door.x - this.x, door.y - this.y) > 6) { if (!this.path.length) this.go(door); return; }
      if (!p.atDoorSince) p.atDoorSince = time;
      if (this.canSwing(time)) { this.swing(time, s.consolePos.x + 4); s.sfx("swing", "sfx", 0.4); }
      if (!p.opened && time - p.atDoorSince > 10000) { p.opened = true; s.onDoorBreak(this); }
      return;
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
    if (p.type === "temperance" && time > p.nextAura) { p.nextAura = time + 3000; s.wandererAura(this); }
    // wander inside the current area (wanderers also roam between areas)
    if (!this.path.length && time > p.next) {
      p.next = time + rnd(600, 1600);
      if (p.type === "temperance" && Math.random() < 0.3) { this.go(s.randomSpotAnywhere()); return; }
      const ar = this.area();
      if (ar === "main") this.go(s.randomPointIn("main")); else this.path = [s.randomPointIn(ar)];
    }
  }

  isPanicking() { return !!this.panic; }

  draw(time, moving, shake = 0) {
    const bob = moving ? (Math.floor(time / 170) % 2 ? -1 : 0) : 0;
    const px = Math.round(this.x + shake), py = Math.round(this.y + 3 + bob);
    this.img.setPosition(px, py).setFlipX(this.facing < 0).setDepth(this.y + 2);
    if (this.state === "dead") return;
    // floating baton, quick arc when swinging
    const sp = this.swingT >= 0 ? (time - this.swingT) / 240 : 1;
    if (sp < 1) {
      const th = Phaser.Math.DegToRad(-110 + 170 * Phaser.Math.Easing.Cubic.Out(sp)), dx = this.facing * Math.cos(th), dy = Math.sin(th);
      this.wpn.setPosition(px + dx * 7, py - 8 + dy * 7).setRotation(Math.atan2(dx, -dy)).setDepth(this.y + (dy < -0.3 ? 1 : 3));
    } else {
      this.wpn.setPosition(px + this.facing * 9, Math.round(py - 9 + Math.sin(time / 380 + this.bobPhase) * 1.2)).setRotation(0).setDepth(this.y + 3);
    }
    this.mark.setPosition(px, py - 16).setText(this.panic ? "!" : "");
    // tiny HP/SP bars when hurt
    const g = this.bars.clear(), hpM = maxHp(this.m), spM = maxSp(this.m);
    if (this.hp < hpM || this.sp < spM || this.panic) {
      const x0 = px - 6, y0 = py + 1;
      g.fillStyle(0x0c0c12).fillRect(x0 - 1, y0 - 1, 14, 5);
      g.fillStyle(0xd8443c).fillRect(x0, y0, Math.round(12 * this.hp / hpM), 1);
      g.fillStyle(this.panic ? 0x7a52b8 : 0xe8e6e0).fillRect(x0, y0 + 2, Math.round(12 * this.sp / spM), 1);
    }
  }
}

// A remote player on the host. Moves where its client says, except while the host drives it
// (walking into the unit, panicking, dead). Never takes work on its own.
export class GuestAgent extends Agent {
  constructor(scene, m, peer, spot) {
    super(scene, m, spot);
    this.peer = peer; this.isGuest = true; this.netPos = { x: spot.x, y: spot.y, f: 1, mv: false };
    this.mark.setColor("#4fc8d0");
  }
  texKey() { return `guest_${this.m.id}`; }
  get name() { return this.m.name; }
  hostDriven() { return !!this.panic || this.state === "dead" || this.entering; }
  think() { /* players decide for themselves */ }
  goHome() { this.state = "idle"; this.path = []; }
  relook() {
    if (this.state === "gone") return;
    for (const st of ["normal", "panic", "dead"]) {
      const k = `${this.key}_${st}`;
      if (this.s.textures.exists(k)) this.s.textures.remove(k);
      this.s.textures.addCanvas(k, drawEmployee(this.m.look, this.m.suit, this.m.gift, st));
    }
    this.img.setTexture(`${this.key}_${this.state === "dead" ? "dead" : this.panic ? "panic" : "normal"}`);
    this.wpn.setTexture(WEAPONS[this.m.weapon].sprite).setOrigin(0.5, this.m.weapon === "penitence" ? 0.9 : 0.85);
  }
  update(time, dt) {
    if (this.state === "gone") return;
    if (!this.hostDriven() && this.state !== "dead") {
      const n = this.netPos;
      this.x += (n.x - this.x) * 0.5; this.y += (n.y - this.y) * 0.5; this.facing = n.f;
      this.draw(time, n.mv);
      return;
    }
    super.update(time, dt);
  }
}
