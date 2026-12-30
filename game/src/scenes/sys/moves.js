// Combat moves (fan design): a combo of basic attacks per weapon, a heavy attack (Alt + attack), a weapon skill
// (Alt + right button; E.G.O skills cost SP), magazines and reloading for guns (R). The numbers live in
// rules.MOVESETS; every hit is looked up there by its move key, so a guest only ever names a move.
import { WEAPONS, MOVESETS, weaponDmg, maxHp, maxSp, attackCd } from "../../game/rules.js";
import { areaOf } from "../layout.js";

const HUD_KO = { heavy: "강공격", skill: "스킬" };
export class Moves {
  moveset(m) { return MOVESETS[m?.weapon || "baton"] || MOVESETS.baton; }
  // one fighter's combat state (combo step, cooldowns, ammunition, effects): the player's on the scene, an agent's on itself
  cs(a) { const o = !a || a === "me" || a.isPlayer ? this : a; return (o._cs ||= { step: 0, last: 0, heavyAt: 0, skillAt: 0, ammo: null, wp: null, reloadUntil: 0, guardUntil: 0, stanceUntil: 0, blessUntil: 0, blessT: 0 }); }
  fighterOf(a) { return !a || a === "me" || a.isPlayer ? this.G.employee : a.m; }
  // ---- magazines ----
  ammoOf(a = "me") { const m = this.fighterOf(a), am = this.moveset(m).ammo, c = this.cs(a); if (!am) return null; if (c.wp !== m.weapon) { c.wp = m.weapon; c.ammo = am.mag; c.reloadUntil = 0; } return c; }
  reload() {
    const c = this.ammoOf("me"), am = this.moveset(this.G?.employee).ammo; if (!c || !am || !this.canAct() || c.reloadUntil || c.ammo >= am.mag) return;
    c.reloadUntil = this.time.now + am.reload; this.sfx("ui_click", "ui", 0.6); this.floatText("장전", "#c8c4b8");
    this.time.delayedCall(am.reload, () => { c.reloadUntil = 0; c.ammo = am.mag; });
  }
  // true when a shot may be fired (takes the round); empty → reloads instead
  takeRound() { const c = this.ammoOf("me"); if (!c) return true; if (c.reloadUntil) return false; if (c.ammo <= 0) { this.reload(); return false; } c.ammo--; return true; }
  // ---- basic combo: the next step when attacks follow each other, else back to the first ----
  nextCombo(a = "me") { const ms = this.moveset(this.fighterOf(a)), c = this.cs(a), now = this.time.now; c.step = now - c.last < attackCd(this.fighterOf(a)) * ((c.gap || 1) + 0.9) ? (c.step + 1) % ms.combo.length : 0; c.last = now; c.gap = ms.combo[c.step].gap || 1; return { key: `c${c.step}`, mv: ms.combo[c.step] }; }
  // the wait before the next attack: the weapon's interval × the last step's gap
  swingGap(a = "me") { return attackCd(this.fighterOf(a)) * (this.cs(a).gap || 1); }
  moveSrc(a, key, dir) {
    const me = !a || a === "me", m = this.fighterOf(a), ms = this.moveset(m), mv = key === "heavy" && ms.heavy ? ms.heavy : ms.combo[+String(key).slice(1)] || ms.combo[0], base = weaponDmg(m), k = mv.mul || 1, p = me ? this.player : a;
    return { x: p.x, y: p.y, facing: me ? this.facing : a.facing, wp: WEAPONS[m.weapon || "baton"], dmg: [Math.max(1, Math.round(base[0] * k)), Math.max(1, Math.round(base[1] * k))], murder: me ? this.state.panic?.type === "fortitude" : false,
      self: me ? this.playerTarget() : a, name: m.name, who: me ? "me" : undefined, dir: dir || (me ? this.fpDir?.() : null), reachMul: mv.reach || 1, side: mv.side, around: !!mv.around, anim: mv.anim, trail: ms.trail, big: !!mv.fin || key === "heavy" };
  }
  doMove(key) { if (this.isClient) return this.net?.send("host", { t: "swing", x: this.player.x + this.facing * 10, d: this.fpDir?.() || undefined, k: key }); this.hitsFrom(this.moveSrc("me", key)); }
  // ---- heavy attack: a wind-up, then the weapon's big move ----
  startHeavy() {
    const ms = this.moveset(this.G?.employee), h = ms.heavy, c = this.cs("me"), now = this.time.now;
    if (!h || !this.canAct() || this.state.working || this.heavy || now < c.heavyAt || now < c.stanceUntil) return;
    if (ms.ammo && (this.ammoOf("me").reloadUntil || this.ammoOf("me").ammo <= 0)) { this.reload(); return; }
    c.heavyAt = now + h.cd; this.heavy = { start: now, wind: h.wind, anim: h.anim };
    this.time.delayedCall(h.wind, () => {
      this.heavy = null; if (!this.canAct()) return;
      if (h.burst) { const n = this.ammoOf("me").ammo; for (let i = 0; i < n; i++) this.time.delayedCall(i * 95, () => { if (this.canAct() && this.takeRound()) { this.shotFx(); this.doMove("c0"); } }); return; }
      const t = this.time.now; this.swing = { start: t - (h.hits > 1 ? 80 : 150), dur: h.hits > 1 ? 720 : 520, dir: this.facing, anim: h.anim, heavy: true };   // the wind-up was the gather: the track starts part-way in
      this.swingN = (this.swingN || 0) + 1; this.lastSwing = t; c.gap = 1; c.step = -1; this.sfx("swing", "sfx", 1);
      for (let i = 0; i < (h.hits || 1); i++) this.time.delayedCall((h.hits > 1 ? 150 : 95) + i * 190, () => this.canAct() && this.doMove("heavy"));
      if (h.pillar) { const d = this.fpDir?.() || { x: this.facing, y: 0 }; this.time.delayedCall(260, () => this.lightPillar("me", this.player.x + d.x * 18, this.player.y + d.y * 18, 1)); }
      if (h.shake && this.view3d) this.view3d.kick = 1;
    });
  }
  shotFx() { const d = this.fpDir?.() || { x: this.facing, y: 0 }; this.swing = { start: this.time.now, dur: 160, dir: this.facing, anim: "shot" }; this.swingN = (this.swingN || 0) + 1; this.sfx("swing", "sfx", 0.5); this.playFx("shot", this.player.x + d.x * 8, this.player.y + d.y * 8, { flip: d.x < 0 }); }
  // a pillar of light (참회): WHITE damage to abnormalities in it, SP back to employees in it
  lightPillar(a, x, y, mul) {
    if (this.isClient) return; const m = this.fighterOf(a), base = weaponDmg(m), self = !a || a === "me" ? this.playerTarget() : a;
    this.fx3("pillar", x, y);
    this.time.delayedCall(260, () => { for (const br of this.breachers) if (br.alive && Math.hypot(br.x - x, br.y - y) < 18) br.hit(Math.round(((base[0] + base[1]) / 2) * mul), "WHITE", self);
      if (mul >= 2) for (const o of this.everyone()) if (Math.hypot(o.x - x, o.y - y) < 20) (o.isPlayer ? this.heal(0, 8) : o.heal?.(0, 8)); });
  }
  // an effect only the 3D view draws (pillar, burst, guard …); mirrored to guests
  fx3(kind, x, y, o = {}) { (this._fx3 ||= []).push({ kind, x, y, at: this.time.now, ...o }); if (this.net?.role === "host") this.net.broadcast({ t: "fx3", k: kind, x: Math.round(x), y: Math.round(y), x2: o.x2, y2: o.y2, c: o.c }); }
  // ---- weapon skill ----
  useSkill(a = "me", dir = null) {
    const me = !a || a === "me", m = this.fighterOf(a), sk = this.moveset(m).skill, c = this.cs(a), now = this.time.now; if (!sk || now < c.skillAt) return false;
    if (me && (!this.canAct() || this.state.working)) return false; if (!me && (!a.alive || a.panic)) return false;
    const sp = me ? m.sp ?? this.G.employee.sp : a.sp; if (sk.sp && sp <= sk.sp) { if (me) this.ui.log("정신력이 부족해 스킬을 쓸 수 없다.", "dim"); return false; }
    if (me && this.isClient) { c.skillAt = now + sk.cd; this.skillAnim = { id: sk.id, start: now }; this.net?.send("host", { t: "skill", d: this.fpDir?.() || undefined }); return true; }
    const p = me ? this.player : a, self = me ? this.playerTarget() : a, d = dir || (me ? this.fpDir?.() : null) || { x: me ? this.facing : a.facing, y: 0 }, base = weaponDmg(m);
    const front = (br, r) => { const dx = br.x - p.x, dy = br.y - p.y, n = Math.hypot(dx, dy); return n < r && (n < 6 || (dx * d.x + dy * d.y) / n > 0.25); };
    if (sk.id === "can") { const ac = this.ammoOf(a === "me" || !a ? "me" : a); if (!ac || ac.ammo < 4 || ac.reloadUntil) { if (me) this.ui.log("탄창이 모자라다.", "dim"); return false; } ac.ammo -= 4; me ? this.heal(6, 0) : a.heal(6, 0); }
    c.skillAt = now + sk.cd; if (sk.sp) { if (me) { this.G.employee.sp -= sk.sp; this.ui.renderHud(); } else a.sp -= sk.sp; }
    if (sk.id === "shove") { for (const br of this.breachers) if (br.alive && front(br, 26)) { br.hit(1, "RED", self); const nx = br.x + d.x * 10, ny = br.y + d.y * 10; if (areaOf({ x: nx, y: ny }) === areaOf(br)) { br.x = nx; br.y = ny; } if (br.phase === "windup" || br.phase === "lwind") { br.phase = "recover"; br.t = 0.6; br.tele?.setAlpha?.(0); } else br.freeze = Math.max(br.freeze || 0, 0.5); } this.fx3("burst", p.x + d.x * 12, p.y + d.y * 12, { c: 0xe8e6e0 }); }
    else if (sk.id === "atone") this.lightPillar(a, p.x + d.x * 22, p.y + d.y * 22, 2);
    else if (sk.id === "web") { const br = this.breachers.filter((b) => b.alive && front(b, 64)).sort((x, y) => Math.hypot(x.x - p.x, x.y - p.y) - Math.hypot(y.x - p.x, y.y - p.y))[0]; if (br) { br.slowUntil = br.vulnUntil = now + 4500; br.hit(Math.round(base[0] * 0.6), "RED", self); this.fx3("burst", br.x, br.y, { c: 0x9a3ae8 }); } else this.fx3("burst", p.x + d.x * 20, p.y + d.y * 20, { c: 0x9a3ae8 }); }
    else if (sk.id === "guard") { c.guardUntil = now + 6000; this.fx3("burst", p.x, p.y, { c: 0xb0acc0 }); }
    else if (sk.id === "sheathe") c.stanceUntil = now + 2500;
    else if (sk.id === "bless") { c.blessUntil = now + 6000; c.blessT = now; this.fx3("burst", p.x, p.y, { c: 0x8af8c8 }); }
    this.sfx("swing", "sfx", 0.6); if (me) { this.skillAnim = { id: sk.id, start: now }; this.ui.log(`스킬 — ${sk.name}`, "dim"); } else if (this.visibleToMe?.(a)) this.floatTextAt(a.x, a.y - 22, sk.name, "#f0b429");
    return true;
  }
  // 납도: struck while the sword is sheathed → the blow is turned and answered at once
  stanceCounter(o) {
    const c = o.isPlayer ? this._cs : o._cs; if (!c || this.time.now >= c.stanceUntil) return false;
    c.stanceUntil = 0; const m = o.isPlayer ? this.G.employee : o.m, base = weaponDmg(m), br = this.breachers.filter((b) => b.alive && Math.hypot(b.x - o.x, b.y - o.y) < 40)[0];
    if (br) { br.hit(Math.round(base[1] * 3), WEAPONS[m.weapon || "baton"].type, o); this.fx3("burst", br.x, br.y, { c: 0xd8e4ff }); }
    if (o.isPlayer) { this.swing = { start: this.time.now - 60, dur: 460, dir: this.facing, anim: "iai", heavy: true }; this.hitAt = this.time.now; this.swingN = (this.swingN || 0) + 1; } else { o.swingT = this.time.now; o.swingAnim = "iai"; }
    this.floatTextAt(o.x, o.y - 22, "발도!", "#d8e4ff"); this.sfx("swing", "sfx", 1);
    return true;
  }
  guardMul(o) { const c = o === "me" || o?.isPlayer ? this._cs : o?._cs; return c && this.time.now < c.guardUntil ? 0.6 : 1; }
  // per frame: lasting effects and the small combat read-out
  tickMoves(time) {
    if (!this.isClient) for (const o of [this, ...this.agents]) { const c = o._cs; if (!c || time >= c.blessUntil || time - c.blessT < 1000) continue; c.blessT = time; o === this ? this.heal(1, 0) : o.alive && o.heal(1, 0); }
    if (time < (this._mvHud || 0)) return; this._mvHud = time + 120;
    const el = (this._mvEl ||= (() => { const d = document.createElement("div"); d.id = "combatHud"; d.className = "combatHud"; document.getElementById("stage").appendChild(d); return d; })());
    if (!this.started || !this.G || this.state.dead) { el.innerHTML = ""; return; }
    const ms = this.moveset(this.G.employee), c = this.cs("me"), ac = this.ammoOf("me"), cd = (at, total) => (time < at ? `<i style="width:${Math.round((1 - (at - time) / total) * 100)}%"></i>` : '<i class="rdy" style="width:100%"></i>');
    el.innerHTML = (ac ? `<span class="am">${ac.reloadUntil ? "장전 중…" : `탄 ${ac.ammo}/${ms.ammo.mag}`}</span>` : "")
      + (ms.heavy ? `<span><b>${HUD_KO.heavy}</b><u>${cd(c.heavyAt, ms.heavy.cd)}</u></span>` : "") + (ms.skill ? `<span><b>${ms.skill.name}${ms.skill.sp ? ` · SP ${ms.skill.sp}` : ""}</b><u>${cd(c.skillAt, ms.skill.cd)}</u></span>` : "")
      + (time < c.stanceUntil ? '<span class="st">납도 — 맞으면 반격</span>' : time < c.guardUntil ? '<span class="st">자책 — 피해 감소</span>' : time < c.blessUntil ? '<span class="st">요정의 가호</span>' : "");
  }
  // ---- NPCs: basic combo, sometimes the heavy move, the skill when it fits ----
  npcAttack(ag, br, time) {
    const ms = this.moveset(ag.m), c = this.cs(ag), sk = ms.skill;
    if (sk && time > c.skillAt && ag.sp > maxSp(ag.m) * 0.5 && Math.random() < 0.3) {
      const hurt = ag.hp < maxHp(ag.m) * 0.7, wind = br.phase === "windup" || br.phase === "lwind";
      if ({ shove: wind, atone: true, web: true, guard: hurt, sheathe: wind, bless: hurt, can: hurt }[sk.id] && this.useSkill(ag, { x: Math.sign(br.x - ag.x) || 1, y: 0 })) { c.skillAt = time + sk.cd * 1.5; return; }
    }
    if (!ag.canSwing(time) || time < c.stanceUntil) return;
    if (ms.heavy && !ms.heavy.burst && time > c.heavyAt && Math.random() < 0.25) {
      c.heavyAt = time + ms.heavy.cd * 1.5; ag.swing(time, br.x); ag.lastSwing = time + ms.heavy.wind; ag.swingT = time + ms.heavy.wind; ag.swingAnim = ms.heavy.anim; ag.swingDur = 520; c.gap = 1;
      this.time.delayedCall(ms.heavy.wind, () => { if (ag.alive && !ag.panic && br.alive) { this.hitsFrom(this.moveSrc(ag, "heavy")); if (ms.heavy.pillar) this.lightPillar(ag, br.x, br.y, 1); } });
      return;
    }
    const { mv } = this.nextCombo(ag); ag.swing(time, br.x); ag.swingAnim = mv.anim; ag.swingDur = mv.ms || 380; this.npcHitBreacher(ag, br);
  }
}
