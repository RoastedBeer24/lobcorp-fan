// Effects, fear, witnessing and corpses, sight (per entity) and its on-screen fog, G.O rings.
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
  HIRE_COST, CUSTOM_COST, DEPT_MAX, LEVEL_MIN, levelUpCost, eff, lvOf, ranksOf, RANKS, BREACH_PENALTY, giftDef, perksOf, egoUnlockLevel, weaponDmg,
} from "../../game/rules.js";
import { pickLine } from "../../data/lines.js";
import { REGEN_MS, REGEN_AMOUNT, MELTDOWN_MS, LOCKDOWN_MS, AUTO_DELAY, HEART_MIN_MS, SFX, inRect, ROMAN, FXDEF, HIT_TYPES, AURAS, FX_VARIANTS, PANIC_FX } from "../consts.js";

export class Perception {
  // ================= effects (PixelFX) =================
  // plays a one-shot effect; on a host it is mirrored to every guest
  playFx(name, x, y, opts = {}) {
    const def = FXDEF[name]; if (!def) return null;
    const vs = FX_VARIANTS[name], v = vs ? (vs.includes(String(opts.v)) ? String(opts.v) : vs[0]) : null, key = v ? `fx_${name}_${v}` : `fx_${name}`;
    const [, w, h, px, py] = def;
    if (this.net?.role === "host" && !opts.local) this.net.broadcast({ t: "fx", n: name, x: Math.round(x), y: Math.round(y), v, f: !!opts.flip, d: opts.depth, sg: opts.sight ? 1 : 0 });
    if (opts.sight && !this.visibleToMe({ x, y })) return null;     // status effects only show inside your own sight
    const sp = this.add.sprite(Math.round(x), Math.round(y), key).setOrigin(px / w, py / h).setDepth(opts.depth ?? y + 6).setFlipX(!!opts.flip);
    sp.play(key); sp.once("animationcomplete", () => sp.destroy());
    return sp;
  }

  // running: dust puffs + speed streaks at the heels (PixelFX moves/lc-run-dust), local to each screen
  runDust(holder, x, y, facing) {
    const now = this.time.now; if (now < (holder._dustT || 0)) return;
    holder._dustT = now + 150;
    this.playFx("run", x, y + 4, { flip: facing < 0, depth: y - 1, local: true });
  }
  // ---- fear (original): meeting an abnormality of a higher risk level than one's employee level costs SP once ----
  // contained: once a day per abnormality (at the start of a work); breaching: once per breach (when seen in the same room)
  applyFear(who, D, tag) {
    if (!D || D.tool || !this.started) return;
    const me = who === "me", m = me ? this.G.employee : who.m, key = me ? "me" : who.isGuest ? `g:${who.m.id}` : String(who.id);
    const id = `${key}|${tag}`; if (this.feared?.has(id)) return; this.feared?.add(id);
    if (who.isClerk && this.clerkFearPanics(D)) {   // clerks: panic almost at once (sys/clerks.js)
      if (who.alive && !who.panic) { who.sp = 0; who.startPanic(); this.tally("fear"); }
      return;
    }
    const diff = (RISK_LV[D.risk] || 1) - lvOf(m); if (diff < 1) return;
    let pct = [0, 0.1, 0.3, 0.6, 1][Math.min(4, diff)];
    // (환상체 대응 매뉴얼 only steadies clerks — original; see clerkFearPanics)
    const word = ["", "긴장", "공포", "절망", "압도"][Math.min(4, diff)], dmg = maxSp(m) * pct;
    if (me) { if (this.state.panic || this.state.dead) return; m.sp = Math.max(0, m.sp - dmg); if (m.sp <= 0) this.startPanic(); this.ui.renderHud(); }
    else { if (!who.alive || who.panic) return; who.sp = Math.max(0, who.sp - dmg); if (who.sp <= 0) who.startPanic(); }
    const x = me ? this.player.x : who.x, y = me ? this.player.y : who.y;
    this.tally("fear"); if (me) this.hint("fear");
    this.playFx("fear", x, y - 14, { v: Math.min(4, diff), sight: true, depth: y + 20 });
    this.floatTextAt(x, y - 22, word, diff >= 3 ? "#e8574a" : diff === 2 ? "#fcc93a" : "#ffffa1");
    this.ui.log(`${me ? "" : `${who.name} `}— ${D.name_ko}: ${word} (정신력 −${Math.round(pct * 100)}%)`, diff >= 3 ? "bad" : "dim");
    this.remark(me ? this.playerTarget() : who, "abno", Math.min(4, diff));
  }
  updateFear() {
    for (const b of this.breachers) {
      if (!b.alive) continue;
      b.fearTag ||= `br${b.unit.i}:${Math.round(this.time.now)}`;
      if (!this.state.dead && this.sees(this.playerTarget(), b)) this.applyFear("me", b.data, b.fearTag);
      for (const a of this.agents) if (a.alive && this.sees(a, b)) this.applyFear(a, b.data, b.fearTag);
    }
  }
  // ---- witnessing (original): a colleague's death or panic in sight costs SP by
  //      (their level + 1) − own level → 10/30/60/100%; same department ×1.5 (fan rule). A corpse keeps causing it
  //      to anyone who sees it until it is carried to an elevator and disposed of. Suicide also deals WHITE 20×level.
  personKey(o) { return o.isPlayer ? (this.isClient ? this.selfKey() : "me") : o.isGuest ? `g:${o.m.id}` : String(o.id); }
  personM(o) { return o.isPlayer ? this.G.employee : o.m; }
  personFear(obs, vLv, vDept, kind, name) {
    const m = this.personM(obs), diff = vLv + 1 - lvOf(m); if (diff < 1) return;
    const same = vDept != null && m.dept === vDept;
    let pct = [0, 0.1, 0.3, 0.6, 1][Math.min(4, diff)]; if (same) pct = Math.min(1, pct * 1.5);
    const word = ["", "긴장", "공포", "절망", "압도"][Math.min(4, diff)], dmg = maxSp(m) * pct;
    if (obs.isPlayer) { if (this.state.panic || this.state.dead) return; m.sp = Math.max(0, m.sp - dmg); if (m.sp <= 0) this.startPanic(); this.ui.renderHud(); }
    else { if (!obs.alive || obs.panic) return; obs.sp = Math.max(0, obs.sp - dmg); if (obs.sp <= 0) obs.startPanic(); }
    this.tally("fear");
    this.playFx("fear", obs.x, obs.y - 14, { v: Math.min(4, diff), sight: true, depth: obs.y + 20 });
    this.floatTextAt(obs.x, obs.y - 22, word, diff >= 3 ? "#e8574a" : diff === 2 ? "#fcc93a" : "#ffffa1");
    this.ui.log(`${obs.isPlayer ? "" : `${obs.name} `}— ${name}의 ${kind === "death" ? "죽음" : "광기"}을 목격: ${word} (정신력 −${Math.round(pct * 100)}%${same ? ", 같은 부서" : ""})`, diff >= 3 ? "bad" : "dim");
    this.remark(obs, kind, Math.min(4, diff), { name });
  }
  // an employee's remark in the log (data/lines.js), only for people the local player can see
  // an employee's remark (data/lines.js): said aloud — a bubble and a log line for whoever hears it (sys/dialogue.js)
  remark(o, kind, key, vars) {
    if (!o) return;
    const line = pickLine(kind, key, vars); if (!line) return;
    this.say(o, line, { clerk: !!o.isClerk });
  }
  onSuicide(v) {
    const m = this.personM(v), lv = lvOf(m), risk = ["ZAYIN", "TETH", "HE", "WAW", "ALEPH"][lv - 1];
    for (const o of this.everyone()) {
      if (o === v || !o.alive || !this.sees(o, v)) continue;
      this.hitEmployee(o, "WHITE", 20 * lv * (this.personM(o).dept === m.dept ? 1.5 : 1), risk, false);
    }
  }
  addCorpse(v) {
    if (this.isClient || this.corpses?.some((c) => c.who === v)) return;
    const m = this.personM(v);
    this.corpses.push({ id: (this._corpseSeq = (this._corpseSeq || 0) + 1), who: v, name: m.name, lv: lvOf(m), dept: m.dept ?? null, seen: new Set([this.personKey(v)]), carrier: null,
      get x() { return v.x; }, get y() { return v.y; } });
    this.hint("corpse");
  }
  carrierOf(ag) { return this.corpses?.find((c) => c.carrier === ag); }
  canCarry(c) { return c && !c.carrier && !c.who.isPlayer; }   // the host's own body stays where it fell
  pickCorpse(c, by) {
    if (this.isClient) return this.cmd("carry", { id: c.id });
    if (!this.canCarry(c) || this.corpses.some((x) => x.carrier === by)) return false;
    c.carrier = by; this.ui.log(`${by === "me" ? "" : `${by.name} `}— ${c.name}의 시체를 들었다. 엘리베이터로 옮겨 처리하세요.`, "dim");
    return true;
  }
  dropCorpse(by) { if (this.isClient) return this.cmd("drop", {}); const c = this.corpses?.find((x) => x.carrier === by); if (c) c.carrier = null; }
  disposeCorpse(by) {
    if (this.isClient) return this.cmd("dispose", {});
    const c = this.corpses.find((x) => x.carrier === by); if (!c) return false;
    const p = by === "me" ? this.player : by;
    if (!ELEVATORS.some((el) => Math.hypot(el.x - p.x, el.y - p.y) < 22)) return false;
    c.who.disposed = true; this.corpses = this.corpses.filter((x) => x !== c); this.tally("disposed");
    const el = ELEVATORS.reduce((a, b) => (Math.hypot(b.x - p.x, b.y - p.y) < Math.hypot(a.x - p.x, a.y - p.y) ? b : a));
    this.playFx("lift", el.x, el.y + 4, { sight: true });
    this.sfx("work_start", "sfx", 0.4);
    this.ui.log(`${c.name}의 시체를 엘리베이터로 내려보내 처리했다.`, "dim");
    return true;
  }
  updateWitness(time) {
    if (time < (this._witT || 0)) return; this._witT = time + 200;
    const obs = this.everyone().filter((o) => o.alive && !(o.isPlayer ? this.state.panic : o.panic));
    for (const c of this.corpses || []) for (const o of obs) {
      const k = this.personKey(o); if (c.seen.has(k) || !this.sees(o, c)) continue;
      c.seen.add(k); this.remember(o, "death", { name: c.name }); this.personFear(o, c.lv, c.dept, "death", c.name);
    }
    const panicked = [this.state.panic && !this.state.dead ? this.playerTarget() : null, ...this.agents.filter((a) => a.alive && a.panic)].filter(Boolean);
    for (const v of panicked) {
      const seen = v.isPlayer ? (this.state.panic.seen ||= new Set()) : (v.panicSeen ||= new Set()), vm = this.personM(v);
      for (const o of obs) { const k = this.personKey(o); if (o === v || seen.has(k) || !this.sees(o, v)) continue; seen.add(k); this.remember(o, "panic", { name: vm.name }); this.personFear(o, lvOf(vm), vm.dept ?? null, "panic", vm.name); }
    }
    // carried corpses follow their carrier
    for (const c of this.corpses || []) if (c.carrier) { const p = c.carrier === "me" ? this.player : c.carrier, f = c.carrier === "me" ? this.facing : c.carrier.facing || 1; c.who.x = p.x - f * 7; c.who.y = p.y + 1; }
  }
  // ---- sight (game/sight.js): every entity has its own range; canSee adds the wall test ----
  // sight radius, cached per person for the current frame (it reads gifts/effects, and sees() asks it a lot)
  sightOf(o) {
    if (!o) return 0;
    const now = this.game?.loop?.frame ?? -1, c = o._sightC;
    if (c && c.t === now) return c.v;
    const v = this.sightOfRaw(o); o._sightC = { t: now, v }; return v;
  }
  sightOfRaw(o) {
    if (o.isPlayer) return employeeSight(this.G?.employee);
    if (o.isBreacher) return abnoSight(o.data, o);
    return employeeSight(o.m);
  }
  sees(a, b) { return canSee(a, b, this.sightOf(a)); }
  // what the local player can see right now (everything while dead / not in a shift)
  fogOn() { return !!(this.started && this.G && !this.state.dead); }
  visibleToMe(p) { return !this.fogOn() || canSee(this.player, p, this.sightOf(this.playerTarget())); }
  // ---- the local player's sight on screen: dark outside it (walls block, unit interiors only through the door window);
  //      people, breaching abnormalities and bodies outside it are hidden. The dead see everything (spectating).
  drawSight() {
    if (!this.fogG) {
      this.fogG = this.add.graphics().setDepth(9995);
      this.fogMaskG = this.make.graphics({ add: false });
      const mask = this.fogMaskG.createGeometryMask(); mask.setInvertAlpha(true); this.fogG.setMask(mask);
    }
    const on = this.started && this.G && !this.state.dead;
    this.fogG.clear(); this.fogMaskG.clear();
    const shown = (o, vis) => { const v = !on || vis; for (const k of ["img", "wpn"]) if (o[k]) o[k].setAlpha(v ? 1 : 0); if (o.mark) o.mark.setAlpha(v ? 1 : 0); if (o.aura) o.aura.setAlpha(v ? 1 : 0); if (o.panicFx) o.panicFx.setAlpha(v ? 1 : 0); };
    const people = this.isClient ? [...(this.puppets?.values() || [])] : this.agents;
    if (!on) { people.forEach((a) => shown(a, true)); this.breachers.forEach((b) => shown(b, true)); this._sightHidden = null; return; }
    const cam = this.cameras.main, wv = cam.worldView, me = { x: this.player.x, y: this.player.y };
    this.fogG.fillStyle(0x05050a, 0.82).fillRect(wv.x - 4, wv.y - 4, wv.width + 8, wv.height + 8);
    const R = this.sightOf(this.playerTarget());
    this.fogMaskG.fillStyle(0xffffff).fillPoints(sightPolygon(me, R), true);
    const hidden = new Set();
    for (const a of people) { const v = a.disposed ? false : canSee(me, a, R); shown(a, v); if (!v) hidden.add(a); }
    for (const b of this.breachers) { const v = canSee(me, b, R); shown(b, v); if (!v) hidden.add(b); }
    this._sightHidden = hidden;   // G.O rings skip what you can't see
  }
  // G.O 시각화 (정보팀 research): rings around employees (outer red = HP, inner blue = SP) and breaching abnormalities (HP)
  drawVitals() {
    const g = (this.vitalsG ||= this.add.graphics().setDepth(9990)).clear();
    if (!this.G || !this.infoLevel("govis")) return;
    const ring = (x, y, r, frac, col) => {
      g.lineStyle(1, 0x0c0c12, 0.3).strokeCircle(x, y, r);
      if (frac > 0) { g.lineStyle(1, col, 0.95).beginPath(); g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, frac), false); g.strokePath(); }
    };
    const person = (x, y, hp, hpM, sp, spM, panic) => { const cx = Math.round(x), cy = Math.round(y - 5); ring(cx, cy, 11, hp / hpM, 0xe8443c); ring(cx, cy, 9, sp / spM, panic ? 0x7a52b8 : 0x4f9ee8); };
    const e = this.G.employee;
    if (!this.state.dead) person(this.player.x, this.player.y, e.hp, maxHp(e), e.sp, maxSp(e), !!this.state.panic);
    for (const a of this.isClient ? this.puppets?.values() || [] : this.agents) if (a.alive && a.state !== "gone" && a.m?.stats && !this._sightHidden?.has(a)) person(a.x, a.y, a.hp ?? maxHp(a.m), maxHp(a.m), a.sp ?? maxSp(a.m), maxSp(a.m), !!a.panic);
    for (const b of this.breachers) if (b.alive !== false && (b.hpMax || b.hpM) && !this._sightHidden?.has(b)) ring(Math.round(b.x), Math.round(b.y - 12), 17, b.hp / (b.hpMax || b.hpM), 0xe8443c);
  }
  // looping panic aura (status/lc-panic) around a panicking person, coloured by panic type; hidden outside sight
  syncPanicFx(holder, type, x, y, depth, vis = true) {
    const key = type && PANIC_FX.types.includes(type) ? `fx_panic_${type}` : null;
    if (!key) { holder.panicFx?.setVisible(false); return; }
    if (!holder.panicFx) holder.panicFx = this.add.sprite(x, y, key).setOrigin(PANIC_FX.ox / PANIC_FX.w, PANIC_FX.oy / PANIC_FX.h);
    if (holder.panicFx.anims.currentAnim?.key !== key) holder.panicFx.play(key);
    holder.panicFx.setVisible(vis).setPosition(x, y + 1).setDepth(depth);
  }
  // looping aura behind an employee who wears the Crumbling Armor piece (colour by stage)
  syncAura(holder, m, x, y, depth, alive) {
    const st = m?.gifts?.hat === "armor" ? GIFT_DEFS.armor.stages[Math.min(3, m.armorStage || 0)] : null, key = alive && st ? `fx_aura_${st.aura}` : null;
    if (!key) { holder.aura?.setVisible(false); return; }
    if (!holder.aura) holder.aura = this.add.sprite(x, y, key).setOrigin(13 / 26, 30 / 34);
    if (holder.aura.anims.currentAnim?.key !== key) holder.aura.play(key);
    holder.aura.setVisible(true).setPosition(x, y).setDepth(depth);
  }

}
