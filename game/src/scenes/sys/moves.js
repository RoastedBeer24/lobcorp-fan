// Combat moves (fan design): a combo of basic attacks per weapon, a heavy attack (Alt + attack), a weapon skill
// (Alt + right button; E.G.O skills cost SP), magazines and reloading for guns (R). The numbers live in
// rules.MOVESETS; every hit is looked up there by its move key, so a guest only ever names a move.
import { WEAPONS, MOVESETS, RESOURCES, BLEED, SINK, TREMOR, resStage, weaponDmg, maxHp, maxSp, attackCd } from "../../game/rules.js";
import { areaOf } from "../layout.js";

const HUD_KO = { heavy: "강공격", skill: "스킬" };
// cue → [sfx key, volume]; null until the sound exists
const CUES = { tremor: null, tremorBurst: null, bleed: null, sink: null, parry: null, chiburi: null, drink: null, hit: null, finisher: null, stage: null, devour: null, confess: null, shieldBreak: null, draw: null, holster: null };
export class Moves {
  moveset(m) { return MOVESETS[m?.weapon || "baton"] || MOVESETS.baton; }
  // one fighter's combat state (combo step, cooldowns, ammunition, effects): the player's on the scene, an agent's on itself
  cs(a) { const o = !a || a === "me" || a.isPlayer ? this : a; return (o._cs ||= { step: 0, last: 0, heavyAt: 0, skillAt: 0, ammo: null, wp: null, reloadUntil: 0, guardUntil: 0, stanceUntil: 0, blessUntil: 0, blessT: 0 }); }
  fighterOf(a) { return !a || a === "me" || a.isPlayer ? this.G.employee : a.m; }
  // ---- the weapon's own resource (rules.RESOURCES): stacks, stage, gain on hit, decay ----
  resDef(a = "me") { return RESOURCES[this.fighterOf(a)?.weapon] || null; }
  resOf(a = "me") { const c = this.cs(a), w = this.fighterOf(a)?.weapon; if (c.resWp !== w) { c.resWp = w; c.res = 0; c.resAt = 0; } return c; }
  stageOf(a = "me") { const def = this.resDef(a); return def ? resStage(def, this.resOf(a).res || 0) : 0; }
  // ---- 출혈 · 침잠 on anything that can be hit: an escaped abnormality carries them itself, an agent too, the player on the scene
  stHolder(o) { return !o || o === "me" || o.isPlayer ? (this._pst ||= {}) : o; }
  addStatus(o, kind, n, by) {
    if (this.isClient || !(n > 0)) return; const h = this.stHolder(o), R = { bleed: BLEED, sink: SINK, tremor: TREMOR }[kind], p = !o || o === "me" || o.isPlayer ? this.player : o;
    if (!(h[kind] > 0)) h[kind + "T"] = this.time.now;   // the first tick a full interval after it starts
    h[kind] = Math.min(R.max, (h[kind] || 0) + n); if (by) h[kind + "By"] = by;
    if (kind === "tremor") h.tremorAt = this.time.now;
    this.playFx(kind, p.x, p.y, kind === "tremor" ? { h: 15, c: 0xd0cce8 } : { h: 15 }); this.cue(kind);
  }
  // what a weapon puts on whatever it just hit (MOVESETS.onHit, and 적안's stage table), each by its own chance
  statusOnHit(a, targets, stage = 0) {
    if (this.isClient || !targets.length) return; const m = this.fighterOf(a), oh = this.moveset(m).onHit || {}, def = this.resDef(a), by = !a || a === "me" || a.isPlayer ? this.playerTarget() : a;
    const roll = (kind, chance, n) => { for (const t of targets) if (Math.random() < chance) this.addStatus(t, kind, n, by); };
    if (def?.bleed) roll("bleed", def.bleed.chance[stage], def.bleed.n[stage]);
    if (oh.bleed) roll("bleed", oh.bleed.chance, oh.bleed.n); if (oh.sink) roll("sink", oh.sink.chance, oh.sink.n);
    if (oh.tremor) { let got = false; for (const t of targets) if (Math.random() < oh.tremor.chance) { this.addStatus(t, "tremor", oh.tremor.n, by); got = true; } if (got) this.addStatus(a, "tremor", oh.tremor.self, null); }   // the shake runs back up the haft
  }
  // 진동폭발: every shake let go at once (rules.TREMOR)
  tremorBurst(a, brs) {
    if (this.isClient) return; const me = !a || a === "me" || a.isPlayer, h = this.stHolder(a), own = h.tremor || 0, m = this.fighterOf(me ? "me" : a), self = me ? this.playerTarget() : a, p = me ? this.player : a; let any = false;
    for (const br of brs) { const t = br.tremor || 0; if (t + own <= 0 || !br.alive) continue; any = true; br.tremor = 0;
      const ip = this.impactPoint(p, br, me); this.playFx("tremorburst", ip.x, ip.y, { h: ip.h, a: me ? 0.5 : 0, k: 1.3 }); this.floatTextAt(br.x, br.y - 40, "진동폭발", "#d0cce8", 1.2);
      br.hit((t + own) * TREMOR.per, WEAPONS[m.weapon].type, self, { big: true, dot: true }); if (t >= TREMOR.stagger && br.alive) { if (br.startStagger && br.phase !== "stagger" && br.b?.stagger) br.startStagger(); else br.freeze = Math.max(br.freeze || 0, TREMOR.freeze); } }
    if (any && own > 0) { h.tremor = 0; if (me) this.hurt("sp", own, "WHITE", "진동", true); else a.applyRaw?.("sp", own, "WHITE", "진동"); }
    if (any) { this.cue("tremorBurst"); if (me) { this.shake(1); this.view3d?.flash("#d0cce8", 0.4); } }
  }
  // a swing of `a` landed on these escaped abnormalities
  onWeaponHit(a, brs, big) {
    this.statusOnHit(a, brs, this.stageOf(a));
    const def = this.resDef(a); if (!def || this.isClient) return;
    const me = !a || a === "me" || a.isPlayer, c = this.resOf(a), before = resStage(def, c.res), p = me ? this.player : a, now = this.time.now;
    c.res = Math.min(def.max, (c.res || 0) + (big ? 2 : 1)); c.resAt = now; c.resTick = now;
    const st = resStage(def, c.res);
    if (st > before) { this.playFx("stage", p.x, p.y, { c: parseInt(def.color.slice(1), 16) }); this.floatTextAt(p.x, p.y - 30, `${def.name} — ${def.stages[st - 1].name}`, def.color, 1.3); this.cue("stage"); if (me && this.view3d) this.view3d.flash(def.color, 0.35); }
    if ((def.sp?.[st] || def.hp?.[st]) && brs.length) (me ? this.heal(def.hp?.[st] || 0, def.sp?.[st] || 0) : a.heal?.(def.hp?.[st] || 0, def.sp?.[st] || 0));   /* per hit at this stage: 참회 SP, 적안 HP */
  }
  // 고해's shield: takes RED / WHITE damage before the body does; returns what is left of the blow
  shieldAbsorb(o, amount, type) {
    const c = o === "me" || o?.isPlayer ? this._cs : o?._cs; if (!c || !c.shield || amount <= 0) return amount;
    if (this.time.now > c.shieldUntil) { c.shield = 0; return amount; }
    if (!(c.shieldTypes || []).includes(type)) return amount;
    const take = Math.min(c.shield, amount); if (take >= amount) this._shieldBlocked = true;   /* the whole blow stopped: nothing it carries (출혈 · 침잠) gets through */
    const p = o === "me" || o?.isPlayer ? this.player : o; c.shield = Math.round((c.shield - take) * 10) / 10;
    this.floatTextAt(p.x, p.y - 30, `보호막 -${Math.round(take * 10) / 10}`, "#ffd060"); if (c.shield <= 0) { this.playFx("shield", p.x, p.y, {}); this.cue("shieldBreak"); }
    return amount - take;
  }
  // presentation cues with no sound yet (효과음은 추후): one place to hang them on
  cue(name) { const k = CUES[name]; if (k) this.sfx(k[0], "sfx", k[1]); }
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
  // MOVESETS.desperate (필사즉생): the lower the HP, the harder every blow
  desperateMul(a) { const me = !a || a === "me" || a.isPlayer, m = this.fighterOf(me ? "me" : a), D = this.moveset(m).desperate; if (!D) return 1; const f = (me ? this.G.employee.hp : a.hp) / maxHp(m); return 1 + (D.max - 1) * Math.min(1, Math.max(0, (1 - f) / (1 - D.below))); }
  moveSrc(a, key, dir) {
    const me = !a || a === "me", m = this.fighterOf(a), ms = this.moveset(m), mv = key === "heavy" && ms.heavy ? ms.heavy : ms.combo[+String(key).slice(1)] || ms.combo[0], base = weaponDmg(m), c0 = this.cs(a), k = (mv.mul || 1) * (key === "heavy" && c0.heavyBonus ? c0.heavyBonus : 1) * this.desperateMul(a), p = me ? this.player : a;
    const alt = ms.altType && ((c0.altN = (c0.altN || 0) + 1) % 2 === 0);   // 엄숙한 애도: every other shot is the other pistol's
    return { x: p.x, y: p.y, facing: me ? this.facing : a.facing, wp: alt ? { ...WEAPONS[m.weapon], type: ms.altType } : WEAPONS[m.weapon || "baton"], dmg: [Math.max(1, Math.round(base[0] * k)), Math.max(1, Math.round(base[1] * k))], murder: me ? this.state.panic?.type === "fortitude" : false,
      burst: key === "heavy" && !!ms.heavy?.tremorBurst, self: me ? this.playerTarget() : a, name: m.name, who: me ? "me" : undefined, dir: dir || (me ? this.fpDir?.() : null), reachMul: (mv.reach || 1) * (me && this.aiming && ms.ammo ? 1.35 : 1), side: me && this.aiming && ms.ammo ? 5 : mv.side,   // aimed shots reach further, in a tighter line
       around: !!mv.around, anim: mv.anim, trail: alt ? ms.altTrail ?? ms.trail : ms.trail, big: !!mv.fin || key === "heavy" };
  }
  doMove(key) { if (this.isClient) return this.net?.send("host", { t: "swing", x: this.player.x + this.facing * 10, d: this.fpDir?.() || undefined, k: key }); this.hitsFrom(this.moveSrc("me", key));
    // a move that lands more than once (분쇄기 Mk4): the rest follow at `hitGap`
    const mv = key !== "heavy" ? this.moveset(this.G.employee).combo[+String(key).slice(1)] : null;
    for (let i = 1; i < (mv?.hits || 1); i++) this.time.delayedCall(i * (mv.hitGap || 110), () => { if (this.canAct()) this.hitsFrom({ ...this.moveSrc("me", key), trail: null }); });
  }
  // ---- heavy attack: a wind-up, then the weapon's big move ----
  startHeavy() {
    const ms = this.moveset(this.G?.employee), h = ms.heavy, c = this.cs("me"), now = this.time.now;
    if (!h || !this.canAct() || this.state.working || this.heavy || now < c.heavyAt || now < c.stanceUntil) return;
    if (ms.ammo && (this.ammoOf("me").reloadUntil || this.ammoOf("me").ammo <= 0)) { this.reload(); return; }
    c.heavyAt = now + h.cd; c.heavyBonus = 0; const hv = (this.heavy = { start: now, wind: h.wind, anim: h.anim });
    if (h.parry) { c.parryUntil = now + h.parry; c.openUntil = h.open ? now + h.wind : 0; if (this.isClient) this.net?.send("host", { t: "parry" }); }   // 거합: the first instants of sheathing turn a blow aside
    this.time.delayedCall(h.wind, () => { if (this.heavy === hv) this.releaseHeavy(h); });
  }
  // the heavy move itself (after its wind-up, or at once when a parry answers a blow)
  releaseHeavy(h) {
    const c = this.cs("me"); this.heavy = null; if (!this.canAct()) return;
    if (h.burst) { const n = this.ammoOf("me").ammo; for (let i = 0; i < n; i++) this.time.delayedCall(i * 95, () => { if (this.canAct() && this.takeRound()) { this.shotFx(); this.doMove("c0"); } }); return; }
    const t = this.time.now; this.swing = { start: t - (h.hits > 1 ? 80 : 150), dur: h.hits > 1 ? 720 : 520, dir: this.facing, anim: h.anim, heavy: true };   // the wind-up was the gather: the track starts part-way in
    this.swingN = (this.swingN || 0) + 1; this.lastSwing = t; c.gap = 1; c.step = -1; this.sfx("swing", "sfx", 1);
    for (let i = 0; i < (h.hits || 1); i++) this.time.delayedCall((h.hits > 1 ? 150 : 95) + i * 190, () => this.canAct() && this.doMove("heavy"));
    if (h.pillar) { const d = this.fpDir?.() || { x: this.facing, y: 0 }; this.time.delayedCall(260, () => this.lightPillar("me", this.player.x + d.x * 18, this.player.y + d.y * 18, 1)); }
    if (h.shake && this.view3d) this.view3d.kick = 1;
  }
  shotFx() { const d = this.fpDir?.() || { x: this.facing, y: 0 }; this.swing = { start: this.time.now, dur: 160, dir: this.facing, anim: "shot" }; this.swingN = (this.swingN || 0) + 1; this.sfx("swing", "sfx", 0.5); this.playFx("shot", this.player.x + d.x * 8, this.player.y + d.y * 8, { flip: d.x < 0, mine: true }); }
  // a pillar of light (참회 heavy): WHITE damage to abnormalities in it
  lightPillar(a, x, y, mul) {
    if (this.isClient) return; const m = this.fighterOf(a), base = weaponDmg(m), self = !a || a === "me" ? this.playerTarget() : a;
    this.fx3("pillar", x, y);
    this.time.delayedCall(260, () => { for (const br of this.breachers) if (br.alive && Math.hypot(br.x - x, br.y - y) < 18) br.hit(Math.round(((base[0] + base[1]) / 2) * mul), "WHITE", self); });
  }
  // an effect only the 3D view draws (pillar, burst, guard …); mirrored to guests
  fx3(kind, x, y, o = {}) { if (!o.mine) (this._fx3 ||= []).push({ kind, x, y, at: this.time.now, ...o }); if (this.net?.role === "host") this.net.broadcast({ t: "fx3", k: kind, x: Math.round(x), y: Math.round(y), x2: o.x2, y2: o.y2, c: o.c }); }
  // ---- weapon skill ----
  useSkill(a = "me", dir = null) {
    const me = !a || a === "me", m = this.fighterOf(a), sk = this.moveset(m).skill, c = this.cs(a), now = this.time.now; if (!sk || now < c.skillAt) return false;
    if (me && (!this.canAct() || this.state.working)) return false; if (!me && (!a.alive || a.panic)) return false;
    const def = sk.res ? this.resDef(a) : null, rc = def ? this.resOf(a) : null;
    if (sk.res && !(rc?.res > 0) && !(me && this.isClient)) { if (me) this.ui.log(`${def?.name || "자원"}이 없어 ${sk.name}을(를) 쓸 수 없다.`, "dim"); return false; }
    const sp = me ? m.sp ?? this.G.employee.sp : a.sp; if (sk.sp && sp <= sk.sp) { if (me) this.ui.log("정신력이 부족해 스킬을 쓸 수 없다.", "dim"); return false; }
    if (me && this.isClient) { c.skillAt = now + sk.cd; this.skillAnim = { id: sk.id, start: now }; this.net?.send("host", { t: "skill", d: this.fpDir?.() || undefined }); return true; }
    const p = me ? this.player : a, self = me ? this.playerTarget() : a, d = dir || (me ? this.fpDir?.() : null) || { x: me ? this.facing : a.facing, y: 0 }, base = weaponDmg(m);
    const front = (br, r) => { const dx = br.x - p.x, dy = br.y - p.y, n = Math.hypot(dx, dy); return n < r && (n < 6 || (dx * d.x + dy * d.y) / n > 0.25); };
    let tgt = null;
    if (sk.id === "devour") { tgt = this.breachers.filter((b) => b.alive && front(b, 40)).sort((x, y) => Math.hypot(x.x - p.x, x.y - p.y) - Math.hypot(y.x - p.x, y.y - p.y))[0]; if (!tgt) { if (me) this.ui.log("삼킬 대상이 앞에 없다.", "dim"); return false; } }
    if (sk.id === "can") {   // 뚜껑 따인 음료수: the full magazine in the gun is the drink
      const ac = this.ammoOf(me ? "me" : a), am = this.moveset(m).ammo; if (!ac || ac.reloadUntil || ac.ammo < am.mag) { if (me) this.ui.log("탄창이 가득 차 있어야 한다.", "dim"); return false; }
      ac.ammo = 0; me ? this.heal(sk.heal[0], sk.heal[1]) : a.heal(sk.heal[0], sk.heal[1]); this.cue("drink"); this.time.delayedCall(me ? 900 : 0, () => this.playFx("drink", p.x, p.y, {}));
      const near = this.everyone().filter((o) => o !== self && o.alive !== false && !(o.isPlayer && this.state.dead) && Math.hypot(o.x - p.x, o.y - p.y) <= sk.share.range).sort((x, y) => Math.hypot(x.x - p.x, x.y - p.y) - Math.hypot(y.x - p.x, y.y - p.y)).slice(0, sk.share.n);
      for (const o of near) { o.isPlayer ? this.heal(0, sk.share.sp) : o.heal?.(0, sk.share.sp); this.floatTextAt(o.x, o.y - 26, `+${sk.share.sp} SP`, "#e090ff"); this.playFx("drink", o.x, o.y, {}); }
    }
    if (sk.id === "chiburi") { tgt = this.breachers.filter((b) => b.alive && front(b, WEAPONS[m.weapon].reach * 1.6) && this.pathClear(p, b)).sort((x, y) => Math.hypot(x.x - p.x, x.y - p.y) - Math.hypot(y.x - p.x, y.y - p.y))[0] || null; }   // it asks for nothing (no stacks): the blade is flicked whether or not anything stands before it
    c.skillAt = now + sk.cd; if (sk.sp) { if (me) { this.G.employee.sp -= sk.sp; this.ui.renderHud(); } else a.sp -= sk.sp; }
    if (sk.id === "shove") { for (const br of this.breachers) if (br.alive && front(br, 26)) { br.hit(1, "RED", self); const nx = br.x + d.x * 10, ny = br.y + d.y * 10; if (areaOf({ x: nx, y: ny }) === areaOf(br)) { br.x = nx; br.y = ny; } if (br.phase === "windup" || br.phase === "lwind") { br.phase = "recover"; br.t = 0.6; br.tele?.setAlpha?.(0); } else br.freeze = Math.max(br.freeze || 0, 0.5); } this.fx3("burst", p.x + d.x * 12, p.y + d.y * 12, { c: 0xe8e6e0 }); }
    else if (sk.id === "devour") {   // 포식: every stack and the target's bleeding into one bite; part of it comes back as HP
      const D = def.devour, n = rc.res, bl = tgt.bleed || 0, hv = this.moveset(m).heavy, raw = ((base[0] + base[1]) / 2) * (hv?.mul || 1) * (hv?.hits || 1) * (1 + n * D.perStack) + bl * D.perBleed;
      rc.res = 0; tgt.bleed = 0; const dealt = tgt.hit(Math.round(raw), WEAPONS[m.weapon].type, self, { big: true }), heal = Math.round(dealt * D.heal * 10) / 10;
      me ? this.heal(heal, 0) : a.heal?.(heal, 0); { const ip = this.impactPoint(p, tgt, me); this.playFx("devour", ip.x, ip.y, { h: ip.h, a: me ? 0.62 : 0 }); } this.floatTextAt(p.x, p.y - 30, `+${heal}`, "#4fd17a", 1.2); this.cue("devour");
      if (me) { this.hitAt = now; this.shake(0.8); this.view3d?.flash(def.color, 0.5); }
    } else if (sk.id === "confess") {   // 고해: every stack into a shield against RED and WHITE
      const C = def.confess; c.shield = rc.res * C.perStack; c.shieldUntil = now + C.last; c.shieldTypes = C.types; rc.res = 0;
      this.playFx("shield", p.x, p.y, {}); this.floatTextAt(p.x, p.y - 30, `보호막 ${c.shield}`, def.color, 1.2); this.cue("confess"); if (me) this.view3d?.flash(def.color, 0.4);
    }
    else if (sk.id === "guard") { c.guardUntil = now + 6000; this.playFx("stage", p.x, p.y, { c: 0xb0acc0 }); }
    else if (sk.id === "chiburi") {   // 치부리: through oneself and the target; the target's bleeding goes into the cut
      const hv = this.moveset(m).heavy, bl = tgt?.bleed || 0, raw = ((base[0] + base[1]) / 2) * (hv?.mul || 1) * this.desperateMul(me ? "me" : a) + bl * sk.perBleed, mhp = maxHp(m), cur = me ? this.G.employee.hp : a.hp, cost = Math.max(0, Math.min(cur - 1, Math.round(mhp * sk.self * 10) / 10));
      if (me) { this.G.employee.hp = Math.round((cur - cost) * 10) / 10; this.ui.renderHud(); this.floatText(`-${cost}`, "#e8574a"); } else a.hp = Math.round((cur - cost) * 10) / 10;
      if (Math.random() < sk.selfBleed.chance) this.addStatus(me ? "me" : a, "bleed", sk.selfBleed.n, null);
      if (tgt) { tgt.bleed = 0; tgt.hit(Math.round(raw), WEAPONS[m.weapon].type, self, { big: true }); const ip = this.impactPoint(p, tgt, me); this.playFx("slash", ip.x, ip.y, { c: 0xe8302a, r: -0.5, k: 1.6, h: ip.h, a: me ? 0.36 : 0 }); this.playFx("finisher", ip.x, ip.y, { c: 0xe8302a, k: 1.4, h: ip.h, a: me ? 0.46 : 0 }); } this.playFx("bleed", p.x, p.y, {}); this.cue("chiburi");
      if (me && tgt) { this.hitAt = now; this.hitBig = true; this.shake(0.8); } if (me) this.view3d?.flash("#e8302a", tgt ? 0.45 : 0.25);
    }
    else if (sk.id === "whirl") {   // 회전 타격: turning with the hammer out — blows all around, each a sure shake on what it hits and on the wielder
      const total = sk.lead + sk.hits * sk.gap; c.whirlUntil = now + total; if (me) this.lastSwing = now + total - 200; else { a.swingT = now; a.swingAnim = "spin"; a.swingDur = total; a.lastSwing = now + total; }
      for (let i = 0; i < sk.hits; i++) this.time.delayedCall(sk.lead + i * sk.gap, () => { if (me ? this.state.dead || !!this.state.panic : !a.alive || a.panic) return;
        const src = this.moveSrc(me ? "me" : a, "c0"), k = sk.mul * this.desperateMul(me ? "me" : a); this.sfx("swing", "sfx", 0.8);
        this.hitsFrom({ ...src, dmg: [Math.max(1, Math.round(base[0] * k)), Math.max(1, Math.round(base[1] * k))], around: true, anim: "spin", reachMul: sk.reach, big: i === sk.hits - 1, burst: false, tremorHit: sk.tremor }); });
    }
    else if (sk.id === "bless") { c.blessUntil = now + 6000; c.blessT = now; this.playFx("stage", p.x, p.y, { c: 0x8af8c8 }); }
    this.sfx("swing", "sfx", 0.6); if (me) { this.skillAnim = { id: sk.id, start: now }; this.ui.log(`스킬 — ${sk.name}`, "dim"); } else if (this.visibleToMe?.(a)) this.floatTextAt(a.x, a.y - 22, sk.name, "#f0b429");
    return true;
  }
  // 거합: a melee blow that lands in the first instants of sheathing is turned aside and answered at once
  stanceCounter(o) {
    const me = !!o.isPlayer, c = me ? this._cs : o._cs, now = this.time.now; if (!c || !(now < (c.parryUntil || 0))) return false;
    c.parryUntil = 0; c.openUntil = 0; const m = me ? this.G.employee : o.m, h = this.moveset(m).heavy; if (!h) return false;
    c.heavyBonus = h.parryMul || 1.5; this.floatTextAt(o.x, o.y - 24, "반격!", "#d8e4ff", 1.3); this.cue("parry"); this.playFx("parry", o.x, o.y, { c: 0xd8e4ff });
    if (me) { this.view3d?.flash("#d8e4ff", 0.3); this.releaseHeavy(h); }
    else { o.swingT = now; o.swingAnim = h.anim; o.swingDur = 520; c.parried = now; this.time.delayedCall(95, () => { if (o.alive && !o.panic) this.hitsFrom(this.moveSrc(o, "heavy")); }); }
    return true;
  }
  guardMul(o) { const me = o === "me" || o?.isPlayer, c = me ? this._cs : o?._cs, now = this.time.now; if (!c) return 1;
    let k = now < c.guardUntil ? 0.6 : 1;
    // 거합: the parry's instant has passed and the sword is still going home — a blow now lands harder (heavy.open)
    if (now >= (c.parryUntil || 0) && now < (c.openUntil || 0)) k *= this.moveset(me ? this.G.employee : o.m).heavy?.open || 1;
    return k; }
  // per frame: lasting effects and the small combat read-out
  tickMoves(time) {
    if (!this.isClient) for (const o of [this, ...this.agents]) { const c = o._cs; if (!c || time >= c.blessUntil || time - c.blessT < 1000) continue; c.blessT = time; o === this ? this.heal(1, 0) : o.alive && o.heal(1, 0); }
    if (!this.isClient) {
      for (const o of [this, ...this.agents]) { const c = o._cs; if (!c) continue; if (c.shield && time > c.shieldUntil) c.shield = 0;
        if (c.res > 0) { const def = RESOURCES[c.resWp]; if (!def) { c.res = 0; continue; } if (time - c.resAt > def.idle && time - (c.resTick || 0) > def.decay) { c.res--; c.resTick = time; } } }
      for (const br of this.breachers) if (br.alive && br.bleed > 0 && time - (br.bleedT || 0) >= BLEED.tick) { br.bleedT = time; const d = Math.max(1, Math.floor(br.bleed / BLEED.per)); br.bleed--; br.hit(d, "RED", null, { dot: true }); }
      for (const o of [...this.breachers, this.stHolder("me"), ...this.agents]) if (o.tremor > 0 && time - (o.tremorAt || 0) > TREMOR.idle && time - (o.tremorTick || 0) > TREMOR.decay) { o.tremor--; o.tremorTick = time; }
      // on employees: bleeding takes HP, 침잠 takes SP, each tick one stack less
      for (const o of [this.playerTarget(), ...this.agents]) { const h = this.stHolder(o), me = !!o.isPlayer; if (me ? this.state.dead || !this.started : !o.alive) { h.bleed = h.sink = 0; continue; }
        for (const [kind, R, stat] of [["bleed", BLEED, "hp"], ["sink", SINK, "sp"]]) { if (!(h[kind] > 0) || time - (h[kind + "T"] || 0) < R.tick) continue; h[kind + "T"] = time; const d = Math.max(1, Math.floor(h[kind] / R.per)); h[kind]--;
          if (me) this.hurt(stat, d, kind === "bleed" ? "RED" : "WHITE", kind === "bleed" ? "출혈" : "침잠", true); else o.applyRaw(stat, d, kind === "bleed" ? "RED" : "WHITE", kind === "bleed" ? "출혈" : "침잠"); } }
    }
    if (time < (this._mvHud || 0)) return; this._mvHud = time + 120;
    const el = (this._mvEl ||= (() => { const d = document.createElement("div"); d.id = "combatHud"; d.className = "combatHud"; document.getElementById("stage").appendChild(d); return d; })());
    if (!this.started || !this.G || this.state.dead) { el.innerHTML = ""; return; }
    { const hb = document.getElementById("tHeavy"); if (hb) hb.style.display = this.moveset(this.G.employee).heavy ? "" : "none"; }   // no heavy attack to press with a gun
    const ms = this.moveset(this.G.employee), c = this.cs("me"), ac = this.ammoOf("me"), cd = (at, total) => (time < at ? `<i style="width:${Math.round((1 - (at - time) / total) * 100)}%"></i>` : '<i class="rdy" style="width:100%"></i>');
    const def = this.resDef("me"), rc = def ? this.resOf("me") : null, st = def ? resStage(def, rc.res || 0) : 0, nx = def ? def.stages[st]?.at ?? def.max : 0;
    el.innerHTML = (def ? `<span class="rs s${st}" style="--rc:${def.color}"><b>${def.name} ${rc.res || 0}${st ? ` · ${def.stages[st - 1].name}` : ""}</b><u><i style="width:${Math.round(((rc.res || 0) / def.max) * 100)}%"></i>${def.stages.map((x) => `<em style="left:${(x.at / def.max) * 100}%"></em>`).join("")}</u></span>` : "")
      + (c.shield > 0 ? `<span class="st" style="color:#ffd060;border-color:#ffd060">보호막 ${Math.round(c.shield)}</span>` : "") + (ac ? `<span class="am">${ac.reloadUntil ? "장전 중…" : `탄 ${ac.ammo}/${ms.ammo.mag}`}</span>` : "")
      + (ms.heavy ? `<span><b>${HUD_KO.heavy}</b><u>${cd(c.heavyAt, ms.heavy.cd)}</u></span>` : "") + (ms.skill ? `<span><b>${ms.skill.name}${ms.skill.sp ? ` · SP ${ms.skill.sp}` : ""}</b><u>${cd(c.skillAt, ms.skill.cd)}</u></span>` : "")
      + (this._pst?.tremor > 0 ? `<span class="st" style="color:#d0cce8;border-color:#d0cce8">진동 ${this._pst.tremor}</span>` : "") + (this._pst?.bleed > 0 ? `<span class="st" style="color:#ff5a50;border-color:#ff5a50">출혈 ${this._pst.bleed}</span>` : "") + (this._pst?.sink > 0 ? `<span class="st" style="color:#a890f0;border-color:#a890f0">침잠 ${this._pst.sink}</span>` : "")
      + (this.desperateMul("me") > 1.04 ? `<span class="st">필사 ×${this.desperateMul("me").toFixed(2)}</span>` : "")
      + (time < (c.parryUntil || 0) ? '<span class="st">거합 — 받아친다</span>' : time < (c.openUntil || 0) ? '<span class="st bad">거합 — 빈틈</span>' : time < c.guardUntil ? '<span class="st">자책 — 피해 감소</span>' : time < c.blessUntil ? '<span class="st">요정의 가호</span>' : "");
  }
  // ---- NPCs: basic combo, sometimes the heavy move, the skill when it fits ----
  npcAttack(ag, br, time) {
    const ms = this.moveset(ag.m), c = this.cs(ag), sk = ms.skill;
    if (sk && time > c.skillAt && ag.sp > maxSp(ag.m) * 0.5 && Math.random() < 0.3) {
      const hurt = ag.hp < maxHp(ag.m) * 0.7, wind = br.phase === "windup" || br.phase === "lwind";
      const n = this.resOf(ag).res || 0;
      if ({ whirl: Math.hypot(br.x - ag.x, br.y - ag.y) < 30, shove: wind, devour: n >= 16 || (n >= 8 && hurt), confess: n >= 8 && (hurt || wind || n >= 16), guard: hurt, chiburi: (br.bleed || 0) >= 8 && ag.hp > maxHp(ag.m) * 0.5, bless: hurt, can: hurt }[sk.id] && this.useSkill(ag, { x: Math.sign(br.x - ag.x) || 1, y: 0 })) { c.skillAt = time + sk.cd * 1.5; return; }
    }
    if (!ag.canSwing(time) || time < c.stanceUntil) return;
    // 거합: sheathe as the blow is about to land (now and then: a colleague is no master of it)
    const parryNow = ms.heavy?.parry && br.phase === "windup" && br.t <= 0.25 && time > c.heavyAt && Math.random() < 0.5;
    if (ms.heavy && !ms.heavy.burst && time > c.heavyAt && (parryNow || Math.random() < 0.25)) {
      c.heavyAt = time + ms.heavy.cd * 1.5; c.heavyBonus = 0; c.parried = 0; if (ms.heavy.parry) { c.parryUntil = time + ms.heavy.parry; c.openUntil = ms.heavy.open ? time + ms.heavy.wind : 0; } ag.swing(time, br.x); ag.lastSwing = time + ms.heavy.wind; ag.swingT = time + ms.heavy.wind; ag.swingAnim = ms.heavy.anim; ag.swingDur = 520; c.gap = 1;
      this.time.delayedCall(ms.heavy.wind, () => { if (c.parried) return; if (ag.alive && !ag.panic && br.alive) { this.hitsFrom(this.moveSrc(ag, "heavy")); if (ms.heavy.pillar) this.lightPillar(ag, br.x, br.y, 1); } });
      return;
    }
    const { mv } = this.nextCombo(ag); ag.swing(time, br.x); ag.swingAnim = mv.anim; ag.swingDur = mv.ms || 380; this.npcHitBreacher(ag, br); this.onWeaponHit(ag, [br], !!mv.fin);
  }
}
