// Damage, panic and death of the local player, weapon swings, and the shared damage rules for employees.
// Mixed into FacilityScene (see scenes/mixin.js); `this` is the scene.
import Phaser from "phaser";
import { WorkAction, pickPhrase, START_PHRASE } from "../../game/workact.js";
import { newGame, loadGame, saveGame, clearGame, loadSettings, saveSettings, randomName } from "../../game/save.js";
import { drawEmployee, previewURL, randomLook } from "../../game/sprites.js";
import { Agent } from "../staff.js";
import { Breacher } from "../breach.js";
import { T, MAP, UNIT_SLOTS, SPAWN, END_TERM, areaOf, randomPointIn, pathTo, FLOORS, FLOOR_H, DEPTS, ELEVATORS, FLOOR_RECT, MAIN_F, CTRL_F, IDLE_F, REGEN_POS,
  floorOf, isToolSlot, randomSpotOnFloor, FLOOR_UP, CMD_UP, INFO_UP, upTable, unitOfArea, DEPT_BUFF, LEADER_MULT, deptCapBase, canSee, sightPolygon } from "../layout.js";
import { setSpeed, getSpeed, setBackgroundKeep } from "../../game/clock.js";
import { employeeSight, abnoSight } from "../../game/sight.js";
import { ABNOS, EXTRACT_POOL, GIFT_DEFS } from "../../data/abnos.js";
import {
  WORKS, WEAPONS, SUITS, RESULT_KO, RISK_LV, maxHp, maxSp, successRate, tickMs, obsLevel, resultOf, statGain,
  damageTaken, moveSpeed, attackCd, panicType, PANIC, quotaFor, meltdownMax, rankOf, rankNum, meetsReq,
  STATS, rankIndex, workDifficulty, overloadPenalty, NPC_BOX_TICKS, lobBase, dayGrade,
  DASH, HIRE_COST, CUSTOM_COST, DEPT_MAX, LEVEL_MIN, levelUpCost, eff, lvOf, ranksOf, RANKS, BREACH_PENALTY, giftDef, perksOf, egoUnlockLevel, weaponDmg,
} from "../../game/rules.js";
import { REGEN_MS, REGEN_AMOUNT, MELTDOWN_MS, LOCKDOWN_MS, AUTO_DELAY, HEART_MIN_MS, SFX, inRect, ROMAN, FXDEF, HIT_TYPES, AURAS } from "../consts.js";

export class Combat {
  // ================= damage / panic / death =================
  hurt(kind, amount, type, label = "") {
    const e = this.G.employee;
    if (this.state.panic?.type === "justice") amount *= 1 - 0.1 * this.state.panic.lv;
    if (kind === "hp") amount *= this.guardMul("me");   // 자책 (후회)   // 격리실 개방 panic: tougher (original)
    if (amount > 0) {
      e[kind] = Math.max(0, e[kind] - amount);
      if (kind === "hp") this.hurtPerks(this.playerTarget(), type);
      this.emp.setTintFill(0xffffff); this.time.delayedCall(80, () => this.emp.clearTint());
      if (this.settings.damageNumbers) this.floatText(`-${Math.round(amount * 10) / 10}${label ? ` ${label}` : ""}`, type === "WHITE" ? "#f4f1e8" : type === "PALE" ? "#4fc8d0" : "#e8574a");
      this.sfx("pe_fail", "sfx", 0.6);
    }
    if (kind === "sp" && e.sp <= 0 && !this.state.panic) this.startPanic();
    if (e.hp <= 0 && !this.state.dead) this.die();
    this.ui.renderHud();
  }

  heal(hp, sp) {
    const e = this.G.employee;
    e.hp = Math.min(maxHp(e), e.hp + hp); if (!this.state.panic) e.sp = Math.min(maxSp(e), e.sp + sp);
    if (this.settings.damageNumbers) this.floatText(`+${hp}`, "#4fd17a");
    this.ui.renderHud();
  }

  floatText(s, color) { this.floatTextAt(this.player.x, this.player.y - 20, s, color); }
  floatTextAt(x, y, s, color) {
    if (/^[+-]\d/.test(s) && !this.infoLevel("dmgnorm")) return;   // damage/heal numbers need 정보팀 '피해 정규화' research
    if (!this.visibleToMe({ x, y: y + 20 })) return;                // nothing pops up outside your sight
    const t = this.add.text(x, y, s, { fontFamily: "Galmuri7", fontSize: "8px", color, stroke: "#0c0c12", strokeThickness: 2 }).setOrigin(0.5).setDepth(10003);
    this.tweens.add({ targets: t, y: t.y - 10, alpha: 0, duration: 800, onComplete: () => t.destroy() });
  }

  startPanic(forceType) {
    if (this.state.working && this.state.unit) this.onWorkerPanic(this.state.unit);
    const type = forceType || panicType(this.G.employee), lv = lvOf(this.G.employee), now = this.time.now;
    this.state.panic = { type, lv, dir: new Phaser.Math.Vector2(), next: 0, start: now,
      suicideAt: now + Phaser.Math.Between(30000, 60000), recoverAt: this.settings.soloPanicRecover ? now + 20000 : Infinity };
    this.emp.setTexture("emp_panic");
    this.workAct.abort();
    this.sfx("panic");
    if (this.settings.shake) this.cameras.main.shake(300, 0.004);
    this.ui.log(`정신력 붕괴 — ${this.ui.panicText(type)}`, "bad");
    this.remark(this.playerTarget(), "break", type);
    this.tally("panic", this.G.employee, type);
    this.ui.result(`<div class="big bad">패닉: ${PANIC[type].ko}</div>${PANIC[type].desc}<br><span class="small9 dim">${this.settings.soloPanicRecover ? "혼자 할 때는 20초 뒤 정신을 차립니다." : "다른 직원이 WHITE·BLACK 공격으로 정신력을 채워줘야 합니다."}</span>`, 4500);
  }

  endPanic() {
    const e = this.G.employee;
    e.sp = maxSp(e); // original: a suppressed panic fills SP to max
    this.state.panic = null;
    this.emp.setTexture("emp_normal");
    this.ui.log("정신을 차렸다.", "normal");
    this.ui.renderHud();
  }

  die(reason) {
    if (this.state.dead) return;
    if (this.heartHeld?.who === "me") this.returnHeart("me", true);
    this.addCorpse(this.playerTarget()); this.tally("death", this.G.employee);
    if (this.guestMap?.size) { this.loseEgoOnDeath(this.G.employee); this.time.delayedCall(0, () => this.checkDeptWipe(this.G.employee.dept)); }   // solo: the day restarts anyway (retry restores it)
    if (this.guestMap?.size) return this.dieInRoom(reason);
    this.state.dead = true; this.started = false;
    this.workAct.abort(); this.workAct.hide();
    this.player.body.setVelocity(0, 0);
    this.emp.setTexture("emp_dead");
    this.sfx("result_bad");
    this.time.delayedCall(700, () => this.ui.openDeath(reason));
  }

  // "격리실 개방" panic (original): the nearest unit on this floor whose abnormality has a Qliphoth counter left
  panicDoorTarget(p, visited = new Set()) {
    let best = null, bd = Infinity;
    for (const u of this.units) if (u.data && !u.data.tool && u.qli > 0 && !u.breach && !visited.has(u.i) && u.slot.floor === floorOf(p)) { const d = Math.hypot(u.slot.door.x - p.x, u.slot.door.y - p.y); if (d < bd) { bd = d; best = u; } }
    return best;
  }
  unitSlotOf(area) { return unitOfArea(area); }
  exitOf(area) { const u = unitOfArea(area); return u ? u.out : SPAWN; }

  updatePanic(time) {
    const p = this.state.panic;
    if (time > p.recoverAt) { this.endPanic(); return { vx: 0, vy: 0, mul: 1 }; }
    if (p.type === "prudence") {
      if (time > p.suicideAt) { this.onSuicide(this.playerTarget()); this.G.employee.hp = 0; this.die("자살 패닉으로"); }
      this.emp.x += Math.sin(time / 30) > 0 ? 0.5 : -0.5; // shivering
      return { vx: 0, vy: 0, mul: 1 };
    }
    if (p.type === "justice") {
      p.visited ||= new Set();
      if (!p.unit) { p.unit = this.panicDoorTarget(this.player, p.visited); p.hits = 0; }
      const u = p.unit;
      if (u) {
        const door = { x: u.slot.door.x, y: u.slot.door.y + (u.slot.top ? 12 : -12) }, v = new Phaser.Math.Vector2(door.x - this.player.x, door.y - this.player.y);
        if (v.length() < 8) {
          if (time - this.lastSwing > attackCd(this.G.employee)) {
            this.lastSwing = time; this.beginSwing(u.slot.door.x, true); p.hits++; this.onDoorBreak(this.playerTarget(), u);
            if (p.hits >= 5 || !(u.qli > 0) || u.breach) { p.visited.add(u.i); p.unit = null; }
          }
          return { vx: 0, vy: 0, mul: 1 };
        }
        v.normalize(); return { vx: v.x, vy: v.y, mul: 1 + p.lv * 0.1 };
      }
    }
    if (p.type === "temperance" && time > (p.nextAura || 0)) { p.nextAura = time + 1000; this.wandererAura(this.playerTarget(), p.lv); }
    if (time > p.next) { p.next = time + 900; p.dir.setToPolar(Math.random() * Math.PI * 2, 1); }
    if (p.type === "fortitude") this.autoSwing(time, this.player.x + p.dir.x * 10, 1 + p.lv * 0.1);
    return { vx: p.dir.x, vy: p.dir.y, mul: p.type === "temperance" ? 1 + p.lv * 0.1 : 1 };
  }

  autoSwing(time, tx, spd = 1) {
    if (time - this.lastSwing > attackCd(this.G.employee) / spd) { this.lastSwing = time; this.beginSwing(tx); }
  }

  // ================= dodge dash (fan combat) =================
  // ALT / the touch button: a short burst in the walking direction (or where you face) with a moment of invulnerability
  startDash() {
    const now = this.time.now;
    if (!this.canAct() || this.state.working || now < (this.dashReady || 0)) return;
    const d = this.moveDir && (this.moveDir.x || this.moveDir.y) && !this.fpDir?.() ? this.moveDir : this.dashDir(), n = Math.hypot(d.x, d.y) || 1;
    const mul = this.isCarrying() ? 0.6 : 1;
    this.dash = { until: now + DASH.ms, vx: (d.x / n) * DASH.speed * mul, vy: (d.y / n) * DASH.speed * mul, ghostT: 0 };
    this.dodgeUntil = now + DASH.iframes; this.dashReady = now + DASH.cd;
    if (d.x) this.facing = d.x > 0 ? 1 : -1;
    this.playFx("dash", this.player.x, this.player.y, { flip: d.x < 0 || (!d.x && this.facing < 0), depth: this.player.y - 1, local: true });
    this.sfx("swing", "sfx", 0.35);
    if (this.isClient) this.net?.send("host", { t: "dash", f: this.facing });
  }
  // dash direction: the last walking direction; in first person the keys held right now, else straight ahead
  dashDir() {
    const fd = this.fpDir?.(); if (!fd) return { x: this.facing, y: 0 };
    const v = this.player.body.velocity; return Math.hypot(v.x, v.y) > 5 ? { x: v.x, y: v.y } : fd;
  }
  // fading after-images while dashing
  dashGhost(time) {
    if (time < this.dash.ghostT) return;
    this.dash.ghostT = time + 45;
    const g = this.add.image(this.emp.x, this.emp.y, this.emp.texture.key, this.emp.frame.name).setOrigin(this.emp.originX, this.emp.originY)
      .setFlipX(this.emp.flipX).setDepth(this.emp.depth - 1).setAlpha(0.45).setTint(0x9fc4ff);
    this.tweens.add({ targets: g, alpha: 0, duration: 220, onComplete: () => g.destroy() });
  }

  // ================= weapon =================
  startSwing(targetX) {
    if (!this.canAct() || this.state.working === "entering") return;
    if (this.time.now - this.lastSwing < attackCd(this.G.employee) || this.heavy || this.time.now < (this._cs?.stanceUntil || 0)) return;
    if (!this.takeRound()) return;   // guns: a round from the magazine
    this.lastSwing = this.time.now;
    this.beginSwing(targetX);
  }
  beginSwing(targetX, doorOnly = false) {
    if (targetX !== undefined) this.facing = targetX >= this.player.x ? 1 : -1;
    const cb = doorOnly ? { key: "c0", mv: { anim: "diagR" } } : this.nextCombo("me");
    this.swing = { start: this.time.now, dur: cb.mv.anim === "shot" ? 160 : 240, dir: this.facing, anim: cb.mv.anim };
    if (cb.mv.anim === "shot" && !doorOnly) { const d = this.fpDir?.() || { x: this.facing, y: 0 }; this.playFx("shot", this.player.x + d.x * 8, this.player.y + d.y * 8, { flip: d.x < 0 }); }
    this.swingN = (this.swingN || 0) + 1;
    this.sfx("swing", "sfx", 0.7);
    if (doorOnly) return;   // a 격리실 개방 panicker bashing a door hits nobody
    this.time.delayedCall(90, () => this.doMove(cb.key));
  }

  updateWeapon(time) {
    const cx = this.player.x, cy = this.player.y - 8;
    if (this.swing) {
      const p = (time - this.swing.start) / this.swing.dur;
      if (p >= 1) this.swing = null;
      else {
        const e = p < 0.2 ? -0.08 * Math.sin((p / 0.2) * Math.PI) : Phaser.Math.Easing.Cubic.Out((p - 0.2) / 0.8);
        const th = Phaser.Math.DegToRad(-110 + 170 * e), f = this.swing.dir, dx = f * Math.cos(th), dy = Math.sin(th);
        this.weapon.setPosition(cx + dx * 7, cy + dy * 7).setRotation(Math.atan2(dx, -dy));
        this.weapon.setDepth(this.emp.depth + (dy < -0.3 ? -1 : 1));
        this.wpos = { x: this.weapon.x, y: this.weapon.y };
        return;
      }
    }
    const tx = cx + this.facing * 9, ty = cy - 1 + Math.sin(time / 380) * 1.2;
    this.wpos = this.wpos || { x: tx, y: ty };
    this.wpos.x += (tx - this.wpos.x) * 0.25; this.wpos.y += (ty - this.wpos.y) * 0.25;
    this.weapon.setPosition(Math.round(this.wpos.x), Math.round(this.wpos.y));
    this.weapon.setRotation(this.weapon.rotation * 0.7).setDepth(this.emp.depth + 1);
  }

  // ---- damage to employees (original rules) ----
  // resistance word shown with damage numbers (정보팀 피해 정규화): 면역/내성/견딤/보통/약점/취약
  resistWord(m, type) {
    const r = (SUITS[m?.suit || "standard"] || SUITS.standard).resist[type] ?? 1;
    return r <= 0 ? "면역" : r < 0.6 ? "내성" : r < 1 ? "견딤" : r === 1 ? "보통" : r < 2 ? "약점" : "취약";
  }
  healsSp(m) { const t = WEAPONS[m?.weapon || "baton"].type; return t === "WHITE" || t === "BLACK"; }
  hostilePanic(t) { const p = t.isPlayer ? this.state.panic : t.panic; return !!p && p.type !== "prudence" && !t.isClerk; }   // a wandering clerk harms no one
  // one hit on an employee. A sane attacker hitting a panicking employee: WHITE restores SP, BLACK restores SP and hurts HP,
  // RED/PALE just hurt HP. Otherwise RED→HP, WHITE→SP, BLACK→both, PALE→% of max HP.
  hitEmployee(o, type, amt, risk = "ZAYIN", suppress = false, byName = "") {
    const me = !!o.isPlayer, m = me ? this.G.employee : o.m;
    if (me ? this.state.dead : !o.alive) return;
    let d = damageTaken(m, type, amt, risk);
    if (type === "PALE") d = Math.round(maxHp(m) * d) / 100;
    const label = this.resistWord(m, type), panicking = me ? !!this.state.panic : !!o.panic;
    if (suppress && panicking && (type === "WHITE" || type === "BLACK")) {
      this.playFx("calm", o.x, o.y);
      if (me) {
        const e = this.G.employee; e.sp = Math.min(maxSp(e), e.sp + d);
        if (this.settings.damageNumbers) this.floatText(`+${d}`, "#a0d8ff");
        if (e.sp >= maxSp(e)) { this.ui.log(`${byName ? `${byName} 직원이 ` : ""}당신을 제압해 정신을 차리게 했다.`, "good"); this.endPanic(); }
        this.ui.renderHud();
      } else { const was = !!o.panic; o.suppressHit(d); if (was && !o.panic && byName) this.ui.log(`${byName}: ${o.name} 직원을 제압했다.`, "good"); }
      if (type === "BLACK") { if (me) this.hurt("hp", d, type, label); else o.applyRaw("hp", d, type, label); }
      return;
    }
    const kinds = suppress && panicking ? ["hp"] : type === "WHITE" ? ["sp"] : type === "BLACK" ? ["hp", "sp"] : ["hp"];
    this.playFx("hit", o.x, o.y - 8, { v: type, flip: false });
    for (const k of kinds) { if (me) this.hurt(k, d, type, label); else o.applyRaw(k, d, type, label); }
  }
  // ---- E.G.O equipment perks (rules.perksOf): one place for "on attack" / "when hurt" / "while suppressing" ----
  suppressing() {
    if (this.breachers.some((b) => b.alive !== false)) return true;
    if (this.state.panic) return true;
    return (this.isClient ? [...(this.puppets?.values() || [])] : this.agents).some((a) => a.panic && !a.isClerk && a.state !== "dead");   // a wandering clerk is not a suppression
  }
  perkSp(o, sp) {
    const me = !!o.isPlayer, m = this.personM(o);
    if (me ? this.state.panic || this.state.dead : o.panic || !o.alive) return;
    if (me) { m.sp = Math.min(maxSp(m), m.sp + sp); this.ui.renderHud(); } else o.sp = Math.min(maxSp(m), o.sp + sp);
    if (this.settings.damageNumbers) this.floatTextAt(o.x, o.y - 20, `+${sp}`, "#a0d8ff");
  }
  attackPerks(o) {
    if (this.isClient || !o) return;
    for (const p of perksOf(this.personM(o))) if (p.onAttack && Math.random() < p.onAttack.chance) this.perkSp(o, p.onAttack.sp);
  }
  hurtPerks(o, type) {
    if (this.isClient || !o) return;
    for (const p of perksOf(this.personM(o))) if (p.onHurt?.types.includes(type) && Math.random() < p.onHurt.chance) this.perkSp(o, p.onHurt.sp);
  }
  npcSuppress(ag, tg) {
    const w = WEAPONS[ag.m.weapon || "baton"], amt = Phaser.Math.Between(...weaponDmg(ag.m));
    this.sfx("swing", "sfx", 0.35); this.markAttack(ag);
    this.hitEmployee(tg, w.type, amt, w.risk, true, ag.name); this.attackPerks(ag);
  }
  npcMurderHit(ag, tg) {
    const w = WEAPONS[ag.m.weapon || "baton"], amt = Phaser.Math.Between(...weaponDmg(ag.m));
    this.sfx("swing", "sfx", 0.5); this.markAttack(ag);
    this.hitEmployee(tg, w.type, amt, w.risk, false); this.attackPerks(ag);
  }
  // 배회 panic (original): constant WHITE damage = level (risk = level) to everyone in the same room
  wandererAura(ag, lv = 1) {
    const risk = ["ZAYIN", "TETH", "HE", "WAW", "ALEPH"][Math.min(5, Math.max(1, lv)) - 1];
    for (const o of this.everyone()) if (o !== ag && o.alive && this.sameArea(ag, o)) this.hitEmployee(o, "WHITE", lv, risk, false);
  }
  onNpcPanic(ag) {
    this.sfx("panic", "sfx", 0.7);
    this.ui.log(`${ag.name} 직원 패닉 — ${PANIC[ag.panic.type].ko}. WHITE·BLACK 무기로 공격해 정신력을 채우면 돌아옵니다 (RED·PALE은 체력만 깎음).`, "bad");
    this.guestEvent?.(ag, "panic"); this.tally("panic", ag.m, ag.panic.type); this.hint("panic");
    this.remark(ag, "break", ag.panic.type);
  }
  onNpcRecover(ag, bySuppress) { this.ui.log(`${ag.name} 직원이 ${bySuppress ? "제압되어 " : ""}정신을 차렸다.`, "good"); }
  onNpcDeath(ag) {
    if (ag.isClerk) {   // clerks: a body (witness fear) and a line, nothing else
      this.addCorpse(ag); this.tally("death", ag.m); if (this.carrierOf(ag)) this.dropCorpse(ag);
      if (this.visibleToMe(ag)) this.ui.log(`사무직 ${ag.name} 사망.`, "bad");
      this.clerkDied(ag); return;
    }
    this.time.delayedCall(0, () => this.checkDeptWipe(ag.m.dept));
    if (this.heartHeld?.who === ag) this.returnHeart(ag, true);
    this.addCorpse(ag); this.tally("death", ag.m); this.loseEgoOnDeath(ag.m);
    if (this.carrierOf(ag)) this.dropCorpse(ag);
    for (const u of this.units) if (u.user === ag) { u.user = null; u.workInfo = null; this.drawGauge(u, null); }
    this.sfx("result_bad", "sfx", 0.7);
    this.ui.log(`<b>${ag.name} 직원 사망.</b>`, "bad");
    this.guestEvent?.(ag, "dead");
    if (this.settings.shake) this.cameras.main.shake(200, 0.003);
    this.ui.renderHud();
  }
  // one bash on a unit door by a 격리실 개방 panicker: 15% × level (max 75%) to lower the counter (original)
  onDoorBreak(ag, u) {
    if (!u?.data || !(u.qli > 0)) return;
    const lv = ag.isPlayer ? lvOf(this.G.employee) : lvOf(ag.m);
    if (Math.random() < Math.min(0.75, 0.15 * lv)) { this.ui.log(`${ag.name} 직원이 ${u.data.name_ko} 격리실 문을 내리쳤다!`, "bad"); this.lowerQliphoth(u, 1, "격리실 개방 패닉"); }
  }

}
