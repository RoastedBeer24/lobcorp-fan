// Abnormality rules: entering/finishing works, breaches and suppression, the tool abnormality.
// Mixed into FacilityScene (see scenes/mixin.js); `this` is the scene.
import Phaser from "phaser";
import { WorkAction, pickPhrase, START_PHRASE } from "../../game/workact.js";
import { newGame, loadGame, saveGame, clearGame, loadSettings, saveSettings, randomName } from "../../game/save.js";
import { drawEmployee, previewURL, randomLook } from "../../game/sprites.js";
import { Agent } from "../staff.js";
import { Breacher } from "../breach.js";
import { T, MAP, UNIT_SLOTS, SPAWN, END_TERM, areaOf, randomPointIn, pathTo, FLOORS, FLOOR_H, DEPTS, ELEVATORS, FLOOR_RECT, MAIN_F, CTRL_F, IDLE_F, REGEN_POS,
  floorOf, isToolSlot, randomSpotOnFloor, FLOOR_UP, CMD_UP, INFO_UP, upTable, unitOfArea, DEPT_BUFF, LEADER_MULT, deptCapBase, canSee, sightPolygon, areaBox } from "../layout.js";
import { setSpeed, getSpeed, setBackgroundKeep } from "../../game/clock.js";
import { employeeSight, abnoSight } from "../../game/sight.js";
import { ABNOS, EXTRACT_POOL, GIFT_DEFS } from "../../data/abnos.js";
import { behaviorOf, allBehaviors } from "../../abnos/index.js";
import {
  WORKS, WEAPONS, SUITS, RESULT_KO, RISK_LV, maxHp, maxSp, successRate, tickMs, obsLevel, resultOf, statGain,
  damageTaken, moveSpeed, attackCd, panicType, PANIC, quotaFor, meltdownMax, rankOf, rankNum, meetsReq,
  STATS, rankIndex, workDifficulty, overloadPenalty, NPC_BOX_TICKS, lobBase, dayGrade,
  HIRE_COST, CUSTOM_COST, DEPT_MAX, LEVEL_MIN, levelUpCost, eff, lvOf, ranksOf, RANKS, BREACH_PENALTY, giftDef, perksOf, egoUnlockLevel, weaponDmg, MOVESETS,
} from "../../game/rules.js";
import { REGEN_MS, REGEN_AMOUNT, MELTDOWN_MS, LOCKDOWN_MS, AUTO_DELAY, HEART_MIN_MS, SFX, inRect, ROMAN, FXDEF, HIT_TYPES, AURAS } from "../consts.js";

export class Abnormalities {
  // ================= abnormality abilities =================
  // called when a worker reaches the unit; returns true if the worker died on entry (the work still counts)
  // the abilities themselves live in src/abnos/<special>.js
  onEnterUnit(u, who, workId) {
    const me = who === "me", e = me ? this.G.employee : who.m, name = me ? "" : `${who.name} `;
    this.applyFear(who, u.data, `u${u.i}:${(this._fearN = (this._fearN || 0) + 1)}`);   // every time one walks in and faces it (original)
    const kill = (why, reason) => {
      u.cd = this.time.now + (u.data.work_cooldown_ms || 10000);
      this.dayStats.works++;
      this.ui.log(`<b>${name}${why}</b>`, "bad");
      if (me) { this.state.working = false; this.state.unit = null; this.player.body.enable = true; this.die(reason); }
      else who.die();
      if (u.user === who) u.user = null;
      return true;
    };
    // put out of the unit without dying (늙은 여인's solitude): the work does not happen, the unit rests
    const abort = (why) => {
      u.cd = this.time.now + (u.data.work_cooldown_ms || 10000); this.ui.log(`<b>${name}${why}</b>`, "bad");
      if (me) { this.state.working = false; this.state.unit = null; this.player.body.enable = true; this.player.body.reset(u.slot.out.x, u.slot.out.y); this.workAct?.hide?.(); }
      else { who.state = "idle"; who.task = null; who.x = u.slot.out.x; who.y = u.slot.out.y; }
      if (u.user === who) u.user = null; u.workInfo = null;
      return true;
    };
    u.enterAt = this.time.now;
    const ctx = { u, who, e, me, workId, kill, abort };
    for (const b of allBehaviors()) if (b.anyEnter?.(this, ctx)) return true;
    return !!behaviorOf(u.data)?.enter?.(this, ctx);
  }
  // called when a work ends (not interrupted); returns true if the worker died
  onWorkDone(u, who, workId, result, lines, pe = 0) {
    const me = who === "me", ctx = { u, who, me, e: me ? this.G.employee : who.m, workId, result, lines, pe, ms: this.time.now - (u.enterAt || 0) };
    for (const b of allBehaviors()) if (b.anyWorkDone?.(this, ctx)) return true;
    return !!behaviorOf(u.data)?.workDone?.(this, ctx);
  }
  // every frame, for each contained abnormality that has something to do between works
  tickAbnos(time, delta) { this.toolsTick(time, delta); this.tickOrbs(delta / 1000); for (const u of this.units) { const b = u.data && !u.breach ? behaviorOf(u.data) : null; if (b?.tick) b.tick(this, u, time, delta); } }
  // 늙은 여인's solitude on an employee: 30 s unable to act, 4–6 WHITE every 6 s
  seizeWithSolitude(who, me) {
    const until = this.time.now + 30000; if (me) this.state.heldUntil = until; else who.heldUntil = until;
    for (let i = 1; i <= 5; i++) this.time.delayedCall(i * 6000, () => { const o = me ? this.playerTarget() : who; if (me ? this.state.dead : !who.alive) return; this.hitEmployee(o, "WHITE", 4 + Math.floor(Math.random() * 3), "TETH", false); });
  }
  // ---- 벚꽃의 무덤's captives: o.captive (NPC) / state.captive (me) = the unit that draws them ----
  captiveOf(o) { return (o?.isPlayer ? this.state.captive : o?.captive) || null; }
  canBeCaptive(o, u) {
    if (o.isPlayer) return !this.state.dead && !this.state.panic && !this.state.asleep && !this.state.working && !this.riding && floorOf(this.player) === u.slot.floor && !this.state.captive;
    return o.alive && !o.isGuest && !o.panic && !o.captive && !o.asleep && o.state !== "work" && o.state !== "gone" && !this.carrierOf?.(o) && !(this.time.now < (o.heldUntil || 0));
  }
  setCaptive(o, u) {
    if (o.isPlayer) { this.state.captive = u; this.state.capHits = 0; this.ui.closeModal?.(); this.ui.log(`<b>꽃이 보인다. 발이 저절로 움직인다 — 공격을 연타해 정신을 차려라.</b>`, "bad"); this.cue?.("charm"); }
    else { o.dropErrand?.(); o.captive = u; o.task = { kind: "captive" }; o.path = []; o.onArrive = null; o.wandering = false; o.chat = null; if (o.state !== "panic") o.state = "idle"; }
  }
  // wakes a captive: by a colleague's blow (by = their name), on their own (me: by = "self"), or let go by the tree (hurt = [min, max] WHITE)
  freeCaptive(o, by, hurt) {
    if (!this.captiveOf(o)) return false;
    if (o.isPlayer) { this.state.captive = null; this.ui.log(by === "self" ? "정신을 차렸다. 꽃에서 눈을 뗐다." : by ? `${by} 직원이 당신을 때려 깨웠다.` : "꽃이 당신을 놓아주었다.", "good"); }
    else { o.captive = null; if (o.task?.kind === "captive") o.task = null; o.path = []; o.onArrive = null; o.state = o.panic ? "panic" : "idle"; if (by) this.ui.log(`${by === "me" ? "당신이" : `${by} 직원이`} ${o.name} 직원을 때려 깨웠다.`, "good"); }
    this.playFx("petals", o.x, o.y - 8);
    if (hurt) this.hitEmployee(o, "WHITE", Phaser.Math.Between(...hurt), "TETH", false);
    return true;
  }
  takenByCherry(o, u) {
    this.playFx("hit", o.x, o.y - 8, { v: "WHITE", flip: false });
    if (o.isPlayer) { this.state.captive = null; this.G.employee.hp = 0; this.die(`${u.data.name_ko}에 이끌려 들어가`); }
    else { o.captive = null; o.task = null; o.hp = 0; this.ui.log(`<b>${o.name} 직원이 ${u.data.name_ko} 격리실로 끌려 들어갔다.</b>`, "bad"); o.die(); }
  }
  // a captive in sight for an NPC to wake (regular employees only)
  captiveNear(ag) {
    let best = null, bd = Infinity;
    for (const o of this.everyone()) { if (o === ag || !this.spellbound(o) || !this.sees(ag, o)) continue; const d = Math.hypot(o.x - ag.x, o.y - ag.y); if (d < bd) { bd = d; best = o; } }
    return best;
  }
  // me, drawn to the tree: walk the way there; every attack press pulls at it (8 of them break it)
  captiveMove(time) {
    const u = this.state.captive, at = { x: u.slot.door.x, y: u.slot.door.y + (u.slot.top ? 12 : -12) };
    if (time > (this._capT || 0) || !this._capP) { this._capT = time + 300; this._capP = pathTo(this.player, at)[0] || at; }
    const p = Math.hypot(this._capP.x - this.player.x, this._capP.y - this.player.y) < 3 ? at : this._capP, dx = p.x - this.player.x, dy = p.y - this.player.y, d = Math.hypot(dx, dy) || 1;
    if (time > (this._capF || 0)) { this._capF = time + 1300; this.floatText(`공격 연타! ${this.state.capHits || 0}/8`, "#ff8ab8"); }
    return { vx: dx / d, vy: dy / d, mul: 0.45 };
  }
  captiveStruggle() {
    if (this.state.asleep) { this.state.capHits = (this.state.capHits || 0) + 1; if (this.state.capHits >= 8) this.wake(this.playerTarget(), "self"); return true; }
    if (!this.state.captive) return false;
    this.state.capHits = (this.state.capHits || 0) + 1; this.playFx("calm", this.player.x, this.player.y);
    if (this.state.capHits >= 8) this.freeCaptive(this.playerTarget(), "self");
    return true;
  }
  // full bloom spent: everyone alive is whole again
  cherryBurst(u) {
    const e = this.G.employee; if (!this.state.dead) { e.hp = maxHp(e); if (!this.state.panic) e.sp = maxSp(e); }
    for (const a of this.agents) if (a.alive) { a.hp = maxHp(a.m); if (!a.panic) a.sp = maxSp(a.m); }
    (u.vis ||= {}).burstAt = this.time.now; this.cue?.("bloom"); this.ui.renderHud();
    for (const o of this.everyone()) this.playFx("petals", o.x, o.y - 6);
  }
  addCocoon() { /* counted on the unit (u.cocoons); the 3D model shows the cocoons */ }
  lowerQliphoth(u, n, why) {
    if (u.qli == null || u.breach) return;
    u.qli = Math.max(0, u.qli - n);
    this.ui.log(`${u.data.name_ko} 클리포트 카운터 ${u.qli}/${u.data.qliphoth_max}${why ? ` (${why})` : ""}`, u.qli ? "dim" : "bad");
    this.hint("qli");
    if (u.qli <= 0 && !behaviorOf(u.data)?.qliZero?.(this, u)) this.startBreach(u);
  }
  // a worker panicked mid-work (1.76 MHz: the counter drops — per its tip; the original has a bug that skips it)
  onWorkerPanic(u) { if (u?.data) behaviorOf(u.data)?.workerPanic?.(this, u); }
  giftChanged(who) { this.statsChanged(who); this._rosterSig = null; }

  // ================= breach / suppression =================
  startBreach(u, o = {}) {
    if (u.breach || !u.data.breach) return;
    if (u.user && u.user !== "me") { if (u.user.state === "work") this.npcWorkInterrupted?.(u.user); }
    const br = new Breacher(this, u, u.data);
    u.breach = br; this.breachers.push(br); this.tally("breaches");
    if (o.host) { br.host = o.host; br.b = { ...br.b, hp: o.hp, resist: o.resist }; br.hpMax = br.hp = o.hp; br.x = o.at.x; br.y = o.at.y; br.name = `빨간 구두 (${o.host.name})`; }
    if (o.panicker && floorOf(o.panicker) === u.slot.floor) { br.forPanic = true; br.mark = o.panicker; }   /* (on another floor: it is simply out, pecking whoever is here) */
    if (br.hidden) { this.ui.log(`${u.data.name_ko} 격리실이 비어 있다.`, "dim"); if (u.melt) this.clearMeltdown(u, false); this.ui.renderHud(); return; }   /* nothing announces it */
    this.hint("breach");
    for (const o of this.everyone()) if (floorOf(o) === u.slot.floor) this.remember(o, "breach", { abno: u.data.name_ko });
    if (u.melt) this.clearMeltdown(u, false);
    this.sfx("panic", "sfx", 0.9);
    this.shake(1);
    this.ui.log(br.b.ignored ? `<b>${u.data.name_ko} 탈출!</b>` : `<b>${u.data.name_ko} 탈출!</b> 무기로 공격해 진압하세요. NPC 직원도 진압에 나섭니다.`, "bad");
    this.ui.result(`<div class="big bad">환상체 탈출</div>${u.data.name_ko} (${u.data.risk})<br><span class="small9 dim">진압하지 못한 채 퇴근하면 LOB 포인트가 줄어듭니다.</span>`, 4500);
    this.refreshAlarm(); this.ui.renderHud();
  }
  // an NPC notices a breaching abnormality it can see (once engaged it keeps chasing it)
  // who is fighting this breacher: NPCs on it, guests close to it (for spacing and "wait for help")
  fightersOn(br) {
    return this.agents.filter((a) => a.alive && !a.panic && !a.isClerk && (a.task?.kind === "fight" && a.task.target === br && !a.healing
      || (a.peer && this.sameArea(a, br) && Math.hypot(a.x - br.x, a.y - br.y) < 40)));
  }
  playerFighting(br) { return !this.state.dead && !this.state.panic && this.sameArea(this.player, br) && Math.hypot(this.player.x - br.x, this.player.y - br.y) < 40; }
  breacherFor(ag) { return this.breachers.find((b) => b.alive && !b.ignored && (!ag || (floorOf(b) === floorOf(ag) && this.sees(ag, b)))) || null; }
  // is the player looking at this point? (first person: inside the view and not behind a wall; the old flat view: on the
  // same floor and near). Nobody alive to look: it counts as seen, so that nothing is frozen for good.
  watched(p) {
    if (this.state.dead) return true;
    const me = this.player, dx = p.x - me.x, dy = p.y - me.y, d = Math.hypot(dx, dy); if (floorOf(p) !== floorOf(me) || d > 190) return false;
    if (d < 8) return true;
    const f = this.fpDir?.(); if (f && (dx * f.x + dy * f.y) / d < 0.55) return false;   // outside the view (about 57° to either side)
    return this.sameArea(me, p) || canSee(me, p, 190);
  }
  breacherSaw(br) {
    const sw = br.b.saw; this.playFx("hit", br.x + (Math.random() - 0.5) * 16, br.y - 8, { v: "RED" });
    for (const o of this.everyone()) { if (!o.alive || Math.hypot(o.x - br.x, o.y - br.y) > sw.r || !this.sameArea(o, br)) continue; if (o.isPlayer && this.state.working === "entering") continue; if (this.isDodging(o)) continue; this.breacherHit(br, o, "RED", Phaser.Math.Between(...sw.dmg)); }
  }
  // 빨간 구두: this one puts them on. They are gone — what walks out is the shoes' (a breacher with their look, their
  // suit's resistances, 450% of their HP), and it has to be put down.
  wearShoes(u, o) {
    if (u.breach) return false;
    const m = this.personM(o), pos = { x: o.x, y: o.y }, hp = Math.max(45, Math.min(1000, Math.round(maxHp(m) * 4.5)));
    if (this.captiveOf(o)) { if (o.isPlayer) this.state.captive = null; else { o.captive = null; o.task = null; } }
    this.ui.log(`<b>${o.isPlayer ? "당신은" : `${o.name} 직원이`} 빨간 구두를 신었다. 이제 구할 수 없다 — 쓰러뜨려야 한다.</b>`, "bad");
    if (o.isPlayer) { this.G.employee.hp = 0; this.die("빨간 구두를 신고"); } else { o.hp = 0; o.die(); }
    const c = this.corpses?.find((x) => x.who === o); if (c) this.corpses = this.corpses.filter((x) => x !== c);   // (no body: they are still walking)
    u.qli = 0; this.startBreach(u, { host: { look: m.look, suit: m.suit, name: m.name }, at: pos, hp, resist: (SUITS[m.suit] || SUITS.standard).resist });
    return true;
  }
  // one blow of an escaped abnormality on one employee: SP emptied by a `spDeath` one kills instead of breaking the mind
  breacherHit(br, o, type, amt) {
    const was = o.isPanicking?.();
    this.hitEmployee(o, type, amt, br.data.risk, false);
    if (br.b.spDeath && !was && o.alive && o.isPanicking?.()) { this.ui.log(`<b>${o.isPlayer ? "" : `${o.name} `}— ${br.b.spDeath}</b>`, "bad"); if (o.isPlayer) this.die(`${br.name}에게 정신이 무너져`); else o.die(); }
  }
  tempLv(o) { return rankIndex(eff(this.personM(o)).temperance) + 1; }
  // everyone inside a lane (a shot: once; a stream: each victim at most once per `again` s, and slowed)
  breacherLane(br, box, cfg, once) {
    this.playFx(cfg.fx || "hit", box.x, box.y, { v: cfg.type }); if (once) this.sfx("swing", "sfx", 0.6);
    for (const o of this.everyone()) {
      if (!o.alive || Math.abs(o.x - box.x) > box.w / 2 + 3 || Math.abs(o.y - box.y) > box.h / 2 + 5 || !this.sameArea(o, br)) continue;
      if (o.isPlayer && this.state.working === "entering") continue;
      if (!once) { const last = br.hitAt.get(o) || 0; if (this.time.now - last < (cfg.again || 1) * 1000) continue; br.hitAt.set(o, this.time.now); if (cfg.slow) { if (o.isPlayer) this.slowUntil = this.time.now + cfg.slow * 1000; else o.slowUntil = this.time.now + cfg.slow * 1000; } }
      if (this.dodged(o)) continue;
      this.breacherHit(br, o, cfg.type, Phaser.Math.Between(...cfg.dmg));
    }
  }
  breacherAura(br) {
    const a = br.b.aura; this.playFx(a.fx || "splash", br.x, br.y - 8, { k: 1.6 });
    for (const o of this.everyone()) { if (!o.alive || !this.sameArea(o, br)) continue; if (o.isPlayer && this.state.working === "entering") continue; this.breacherHit(br, o, a.type, Phaser.Math.Between(...a.dmg)); }
  }
  // 나무꾼: a body underfoot goes into its chest
  breacherEat(br) {
    const c = (this.corpses || []).find((x) => !x.carrier && Math.hypot(x.x - br.x, x.y - br.y) < 12); if (!c || br.hp >= br.hpMax) return;
    c.who.disposed = true; if (c.claimed?.task?.kind === "corpse") c.claimed.task = null; this.corpses = this.corpses.filter((x) => x !== c);
    br.hp = Math.min(br.hpMax, br.hp + br.b.eatCorpse); this.playFx("devour", br.x, br.y - 8); this.floatTextAt(br.x, br.y - 32, `+${br.b.eatCorpse}`, "#7be08a", 1.2);
    this.ui.log(`${br.name}이(가) ${c.name}의 시신을 가슴에 밀어 넣었다.`, "bad");
  }
  plantStrike(br, o) {
    const pl = br.b.plant, lv = this.tempLv(o), d = lv >= 5 ? pl.dmg5 : lv === 4 ? pl.dmg4 : pl.dmg;
    this.playFx("hit", o.x, o.y - 10, { v: pl.type }); this.breacherHit(br, o, pl.type, Phaser.Math.Between(...d));
  }
  breacherStrike(br, box, dmg) {
    const a = br.b.attack;
    this.playFx("slam", box.x, box.y + 2);
    for (const o of this.everyone()) {
      if (!o.alive || Math.abs(o.x - box.x) > box.w / 2 + 4 || Math.abs(o.y - box.y) > box.h / 2 + 6) continue;
      const crit = !dmg && br.b.crit && Math.random() < br.b.crit.chance;
      const amt = dmg ? Phaser.Math.Between(...dmg) : crit ? Phaser.Math.Between(...br.b.crit.dmg) : Phaser.Math.Between(a.min, a.max);
      if (o.isPlayer && this.state.working === "entering") continue;
      if (this.dodged(o)) continue;
      this.breacherHit(br, o, a.type, amt);
      if (br.b.killHeal && br.alive && (o.isPlayer ? this.state.dead : !o.alive)) { br.hp = Math.min(br.hpMax, br.hp + Math.round(br.hpMax * br.b.killHeal)); this.playFx("devour", br.x, br.y - 8); }
      if (br.b.feed && br.alive && (o.isPlayer ? this.state.dead : !o.alive)) { br.startFeed(); this.ui.log(`${br.name}이(가) 쓰러진 직원의 머리에 빨대를 꽂았다.`, "bad"); }
      if (br.b.returnOnKill && (o.isPlayer ? this.state.dead : !o.alive)) return this.breacherGone(br, `<b>${br.name}가 ${o.isPlayer ? "당신" : `${o.name} 직원`}의 한 조각을 물고 격리실로 돌아갔다.</b>`);
    }
  }
  // the lunge hurts everyone it passes through, once each
  breacherLungeHits(br, hitSet) {
    const L = br.b.lunge;
    for (const o of this.everyone()) {
      if (!o.alive || hitSet.has(o) || Math.abs(o.x - br.x) > 8 || Math.abs(o.y - br.y) > 8) continue;
      if (o.isPlayer && this.state.working === "entering") continue;
      hitSet.add(o);
      if (this.dodged(o)) continue;
      this.playFx("slam", o.x, o.y + 2);
      this.hitEmployee(o, br.b.attack.type, Phaser.Math.Between(...L.dmg), br.data.risk, false);
    }
  }
  // ---- 불타버린 소녀 (breach.bomb): one marked employee, a fuse, the whole room ----
  areaBox(a) { return areaBox(a); }
  bombTargetOk(br, o) { return !!o && (o.isPlayer ? !this.state.dead && this.state.working !== true : o.alive && o.state !== "work" && o.state !== "gone") && floorOf(o) === floorOf(br); }
  // someone of her own department first, then anyone on the floor (never one at work)
  pickBombTarget(br) {
    const pool = this.everyone().filter((o) => this.bombTargetOk(br, o)), own = pool.filter((o) => (this.personM(o).dept || 0) === br.unit.slot.floor), from = own.length ? own : pool;
    return from[Math.floor(Math.random() * from.length)] || null;
  }
  onBombMark(br, o) { this.ui.log(o.isPlayer ? `<b>${br.name}이(가) 당신을 표적으로 삼았다.</b> 다가와 멈추면 5초 뒤 방 전체가 폭발한다.` : `${br.name}이(가) ${o.name} 직원을 표적으로 삼았다.`, "bad"); if (o.isPlayer) this.floatText("성냥의 표적", "#ff9a40"); }
  bombMarkOn(o) { return this.breachers.some((b) => b.alive && b.b?.bomb && b.mark === o); }
  onFuse(br) { this.ui.log(`<b>${br.name}이(가) 멈춰 섰다 — 곧 이 방 전체가 폭발한다. 방에서 나가거나 지금 쓰러뜨려라.</b>`, "bad"); this.sfx("panic", "sfx", 0.6); this.cue?.("fuse"); }
  // the bomber about to go off in the room this person is in
  blastIn(o) { return this.breachers.find((b) => b.alive && b.phase === "fuse" && this.sameArea(b, o)) || null; }
  breacherBlast(br) {
    const bm = br.b.bomb, area = areaOf(br);
    this.playFx("blast", br.x, br.y, { k: 2.2 }); this.shake(2.5); this.sfx("swing", "sfx", 1); this.cue?.("blast");
    for (const o of this.everyone()) { if (!o.alive || areaOf(o) !== area) continue; if (o.isPlayer && this.state.working === "entering") continue; this.hitEmployee(o, bm.type, bm.dmg, br.data.risk, false); }
    this.ui.log(`<b>${br.name}이(가) 폭발했다.</b> 재가 가라앉고, 그녀는 격리실로 돌아갔다.`, "bad");
    this.breacherGone(br);
  }
  // back in its unit without having been suppressed (no reward): the counter is reset
  breacherGone(br, line) {
    if (line) this.ui.log(line, "amber");
    const u = br.unit; br.destroy(); br.gone = true; this.breachers = this.breachers.filter((b) => b !== br);
    u.breach = null; u.qli = u.data.qliphoth_max; u.cd = this.time.now + 5000;
    for (const ag of this.npcs || []) if (ag.task?.target === br) { ag.task = null; ag.goHome(); }
    this.refreshAlarm(); this.ui.renderHud();
  }
  // ---- 징벌 새 (breach.kind "bird") ----
  birdTarget(br) { const pool = this.everyone().filter((o) => o.alive && floorOf(o) === floorOf(br) && o !== br.last && !(o.isPlayer ? this.state.working === true : o.state === "work")); return pool[Math.floor(Math.random() * pool.length)] || null; }
  birdPeck(br, o) {
    const pk = br.b.peck;
    if (br.forPanic && o.isPanicking()) { this.toolHeal(o.isPlayer ? "me" : o, 0, Phaser.Math.Between(...pk.calm)); this.playFx("calm", o.x, o.y); return; }
    const d = Phaser.Math.Between(...pk.dmg); br.done += Math.max(d, 0.5);   /* (a peck that draws no blood still counts a little: it does not peck for ever) */
    this.playFx("hit", o.x, o.y - 14, { v: "RED", flip: br.facing < 0 }); if (d > 0) this.hitEmployee(o, "RED", d, br.data.risk, false);
  }
  birdBite(br, foe) {
    const pk = br.b.peck; this.playFx("devour", foe.x, foe.y - 6); this.playFx("slam", foe.x, foe.y + 2); this.shake(1.5); this.sfx("swing", "sfx", 1);
    this.hitEmployee(foe, "RED", Phaser.Math.Between(...pk.bite), br.data.risk, false);
    this.breacherGone(br, `<b>${br.name}의 배가 갈라지며 ${foe.isPlayer ? "당신" : `${foe.name} 직원`}을 물었다.</b> 새는 격리실로 돌아갔다.`);
  }
  // struck: the bird turns on the striker; the sheep becomes the rooster
  breacherAngered(br, by) {
    if (br.b.kind === "bird") {
      if (!by || by.alive === false) return;
      br.angry = true; br.foe = by; br.hpMax = br.b.peck.angryHp; br.hp = br.hpMax; br.angryUntil = this.time.now + br.b.peck.angryMs; br.phase = "move"; br.path = []; br.repath = 0;
      this.ui.log(`<b>${br.name}를 건드렸다. 새가 붉게 물들고, ${by.isPlayer ? "당신" : `${by.name} 직원`}만을 쫓는다 — 물리면 죽는다. 1분을 피하거나 쓰러뜨려라.</b>`, "bad"); this.shake(1); this.refreshAlarm();
    } else {
      br.angry = true; br.spd = br.b.dream.roosterSpeed; br.phase = "move"; br.path = []; br.repath = 0; br.crowCd = 2.5;
      this.ui.log(`<b>${br.name}을 건드렸다. 양이 수탉으로 변했다 — 이제 스스로 돌아가지 않는다.</b>`, "bad"); this.shake(1); this.playFx("suppress", br.x, br.y);
    }
  }
  // ---- 공허한 꿈 (breach.kind "dream"): sleep thrown in straight lines, the rooster's crow ----
  dreamOrbs(br, n) {
    const a0 = Math.random() * Math.PI * 2; this.cue?.("orb");
    for (let i = 0; i < n; i++) { const a = a0 + (i / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.5; (this.orbs ||= []).push({ x: br.x, y: br.y, vx: Math.cos(a) * 70, vy: Math.sin(a) * 34, area: areaOf(br), left: 4, by: br }); }
  }
  tickOrbs(dt) {
    if (!this.orbs?.length) return;
    for (const b of this.orbs) {
      b.left -= dt;
      // in small steps, so that a slow frame cannot carry it through someone or through a wall
      for (let n = Math.max(1, Math.ceil((Math.hypot(b.vx, b.vy) * dt) / 4)), i = 0; i < n && b.left > 0; i++) {
        b.x += (b.vx * dt) / n; b.y += (b.vy * dt) / n;
        if (areaOf(b) !== b.area) { b.left = 0; break; }
        const o = this.everyone().find((p) => p.alive && !p.isGuest && Math.hypot(p.x - b.x, p.y - b.y) < 8 && !this.asleep(p)); if (o) { b.left = 0; this.putToSleep(o); }
      }
    }
    this.orbs = this.orbs.filter((b) => b.left > 0);
  }
  roosterCrow(br) {
    const dr = br.b.dream; this.playFx("song", br.x, br.y - 16, { k: 1.8 }); this.shake(0.8); this.cue?.("crow"); this.floatTextAt(br.x, br.y - 34, "꼬끼오!", "#f4f1e8", 1.3);
    for (const o of this.everyone()) { if (!o.alive) continue; if (this.asleep(o)) { this.wake(o, null, true); continue; } if (this.sameArea(o, br) && !(o.isPlayer && this.state.working === "entering")) this.hitEmployee(o, "WHITE", Phaser.Math.Between(...dr.crow), br.data.risk, false); }
  }
  sleeperFor(br) { return this.everyone().find((o) => o.alive && this.asleep(o) && floorOf(o) === floorOf(br)) || null; }
  // asleep on a cloud (o.asleep / state.asleep): cannot act; any harm wakes them, and so does a colleague's blow (harmless)
  asleep(o) { return o?.isPlayer ? !!this.state.asleep : !!o?.asleep; }
  putToSleep(o) {
    if (this.asleep(o) || this.captiveOf(o) || o.isPanicking?.()) return false;
    if (o.isPlayer) { if (this.state.dead || this.state.working) return false; this.state.asleep = true; this.state.capHits = 0; this.ui.closeModal?.(); this.ui.log("<b>빛을 삼켰다. 구름 위에서 잠이 든다 — 공격을 연타해 깨어나라.</b>", "bad"); }
    else { if (o.state === "work" || o.isGuest) return false; o.dropErrand?.(); o.asleep = true; o.path = []; o.onArrive = null; o.task = null; o.wandering = false; o.state = "idle"; if (this.visibleToMe(o)) this.ui.log(`${o.name} 직원이 잠들었다.`, "dim"); }
    this.playFx("calm", o.x, o.y); return true;
  }
  wake(o, by, panic = false) {
    if (!this.asleep(o)) return false;
    if (o.isPlayer) { this.state.asleep = false; this.ui.log(panic ? "<b>수탉 울음에 꿈에서 끌려 나왔다.</b>" : by === "self" ? "잠에서 깨어났다." : by ? `${by} 직원이 당신을 때려 깨웠다.` : "잠에서 깨어났다.", panic ? "bad" : "good"); if (panic && !this.state.dead) this.startPanic(); }
    else { o.asleep = false; if (by) this.ui.log(`${by === "me" ? "당신이" : `${by} 직원이`} ${o.name} 직원을 때려 깨웠다.`, "good"); if (panic && o.alive) o.startPanic(); }
    this.playFx("calm", o.x, o.y); return true;
  }
  // a colleague's blow on someone under a spell (captive or asleep): it breaks, no harm done
  rouse(o, by) { return this.captiveOf(o) ? this.freeCaptive(o, by) : this.wake(o, by); }
  spellbound(o) { return !!this.captiveOf(o) || this.asleep(o); }
  // ---- 고기 초롱 (breach.kind "trap") ----
  trapBite(br) {
    const tr = br.b.trap; this.playFx("devour", br.x, br.y - 4); this.shake(1.5); this.sfx("swing", "sfx", 1);
    for (const o of this.everyone()) { if (!o.alive || Math.hypot(o.x - br.x, o.y - br.y) > tr.r || this.dodged(o)) continue; this.hitEmployee(o, tr.type, tr.dmg, br.data.risk, false); if (!br.found) { br.found = true; this.ui.log(`<b>바닥에서 ${br.name}의 입이 솟구쳤다.</b> 복도의 꽃을 조심하라.`, "bad"); } }
  }
  // someone lost their mind (every abnormality may care: 징벌 새)
  onAnyPanic(who) { if (this.isClient) return; for (const b of allBehaviors()) b.anyPanic?.(this, who); }
  // ---- 우주 속의 조각 (breach.song): every tick, everyone in the room it sings in ----
  breacherSong(br) {
    const so = br.b.song; this.playFx("song", br.x, br.y - 14, { k: 1.6 }); this.cue?.("song");
    for (const o of this.everyone()) { if (!o.alive || !this.sameArea(o, br)) continue; if (o.isPlayer && this.state.working === "entering") continue; this.hitEmployee(o, so.type, Phaser.Math.Between(...so.dmg), br.data.risk, false); }
  }
  // dodge dash invulnerability (player: ALT; guests: their dash message; NPCs: their own sidestep)
  isDodging(o) { return this.time.now < (o.isPlayer ? this.dodgeUntil || 0 : o.dodgeUntil || 0); }
  dodged(o) {
    if (this.stanceCounter(o)) return true;
    if (!this.isDodging(o)) return false;
    this.floatTextAt(o.x, o.y - 22, "회피!", "#a0d8ff");
    return true;
  }
  // the telegraphed attack this person stands in, if any (for NPC dodging)
  threatTo(o, margin = 3) {
    for (const br of this.breachers) {
      if (!br.alive || !br.threat) continue;
      const th = br.threat(); if (!th) continue;
      const b = th.box;
      if (Math.abs(o.x - b.x) <= b.w / 2 + margin && Math.abs(o.y - b.y) <= b.h / 2 + margin + 2) return { ...th, br };
    }
    return null;
  }
  npcHitBreacher(ag, br) { const w = WEAPONS[ag.m.weapon || "baton"]; this.sfx("swing", "sfx", 0.35); { const ip = this.impactPoint(ag, br, false); this.playFx("hit", ip.x, ip.y, { v: w.type, flip: br.x < ag.x, h: ip.h }); } { const ms = MOVESETS[ag.m.weapon || "baton"], n = ms?.combo?.[0]?.hits || 1, alt = ms?.altType && ((ag._altN = (ag._altN || 0) + 1) % 2 === 0);   /* (a weapon that lands several times, or changes type, does so in an NPC's hands too) */
      for (let i = 0; i < n && br.alive; i++) br.hit(Phaser.Math.Between(...weaponDmg(ag.m)), alt ? ms.altType : w.type, ag); } this.attackPerks(ag); }
  onBreacherDown(br, by) {
    const u = br.unit;
    this.playFx("suppress", br.x, br.y);
    br.destroy(); this.breachers = this.breachers.filter((b) => b !== br);
    u.breach = null; u.qli = u.data.qliphoth_max;
    u.cd = this.time.now + 5000;
    this.sfx("extract");
    this.ui.log(`${u.data.name_ko} 진압 완료${by?.name ? ` — ${by.name}` : ""}. 격리실로 돌아갔다.`, "good");
    this.ui.result(`<div class="big good">진압 완료</div>${u.data.name_ko}`, 2500);
    for (const ag of this.npcs || []) if (ag.task?.kind === "fight" && ag.task.target === br) { ag.task = null; ag.goHome(); }
    this.refreshAlarm(); this.ui.renderHud();
  }
  refreshAlarm() { document.getElementById("stage").classList.toggle("alarm", this.units.some((u) => u.melt || u.radio) || this.breachers.some((b) => b.alive && !b.hidden)); }

  // ================= tool: The Heart of Aspiration =================
  useHeart(who = "me") {
    if (this.isClient) return this.cmd("tool", { op: "use" });
    const u = this.units.find((x) => x.data?.special === "heart"); if (!u || this.heartHeld || !this.started) return;
    const e = who === "me" ? this.G.employee : who.m, name = who === "me" ? "" : `${who.name} `;
    if (e.gifts?.hat === "armor") {
      this.ui.log(`<b>${name}— 갑옷 조각을 지닌 채 도구를 쓰려다 목이 잘렸다.</b>`, "bad");
      if (who === "me") this.die("부서져 가는 갑옷에게 목이 잘려"); else who.die(); return;
    }
    e.effects = [...(e.effects || []).filter((f) => f.src !== "heart"), { stat: "fortitude", v: 10, src: "heart", day: 1 }, { sub: "atk", v: 10, src: "heart", day: 1 }];
    this.heartHeld = { who, since: this.time.now, attacked: false };
    this.caseCycle(u, false);
    this.statsChanged(who); if (who === "me") { e.hp = Math.min(maxHp(e), e.hp + 10); } else who.hp = Math.min(maxHp(e), who.hp + 10);
    this.sfx("extract");
    this.ui.log(`${name}열망하는 심장을 장착했다 — 체력·공격 속도 +10. 30초 안에 반납하거나 아무것도 공격하지 않으면 위험하다.`, "amber");
    this.ui.renderHud();
  }
  returnHeart(who = "me", quiet = false) {
    if (this.isClient && !quiet) return this.cmd("tool", { op: "return" });
    const h = this.heartHeld; if (!h || (who !== h.who && !quiet)) return;
    const e = h.who === "me" ? this.G.employee : h.who.m;
    e.effects = (e.effects || []).filter((f) => f.src !== "heart");
    this.heartHeld = null;
    const u = this.units.find((x) => x.data?.special === "heart"); if (u) this.caseCycle(u, true);
    this.statsChanged(h.who);
    if (quiet) return;
    const early = this.time.now - h.since < HEART_MIN_MS;
    if (early || !h.attacked) {
      this.ui.log(`<b>${h.who === "me" ? "" : `${h.who.name} `}— 심장을 너무 일찍, 혹은 아무것도 공격하지 않고 반납했다. 광란에 빠진다!</b>`, "bad");
      if (h.who === "me") this.startPanic("fortitude"); else h.who.startPanic?.("fortitude");
    } else this.ui.log("열망하는 심장을 반납했다.", "dim");
    this.ui.renderHud();
  }
  // ================= tools by description (abnos/<tool>.js → tool) =================
  // who: "me" or an agent (a guest). u.tool = { who, since, … } while one is worn or run.
  toolOf(u) { return behaviorOf(u?.data)?.tool || null; }
  toolE(who) { return who === "me" ? this.G.employee : who.m; }
  toolO(who) { return who === "me" ? this.playerTarget() : who; }
  hpOf(who) { return who === "me" ? this.G.employee.hp : who.hp; }
  toolHeal(who, hp, sp) {
    const e = this.toolE(who);
    if (who === "me") { if (this.state.dead) return; e.hp = Math.min(maxHp(e), e.hp + hp); if (sp) { e.sp = Math.min(maxSp(e), e.sp + sp); if (this.state.panic && e.sp >= maxSp(e)) this.endPanic(); } this.ui.renderHud(); }
    else if (who.alive) { who.hp = Math.min(maxHp(e), who.hp + hp); if (sp) { if (who.panic) who.suppressHit(sp); else who.sp = Math.min(maxSp(e), who.sp + sp); } }
  }
  toolClampSp(who) { const e = this.toolE(who); if (who === "me") e.sp = Math.min(e.sp, maxSp(e)); else who.sp = Math.min(who.sp, maxSp(e)); }
  toolKill(who, reason, line) { this.ui.log(`<b>${who === "me" ? "" : `${who.name} `}${line}</b>`, "bad"); if (who === "me") { this.G.employee.hp = 0; this.die(reason); } else who.die?.(); return true; }
  toolUse(u, who = "me") {
    if (this.isClient) return this.cmd("tool", { op: "tuse", u: u.i });
    const T = this.toolOf(u), me = who === "me"; if (!T || !this.started || (me ? this.state.dead || this.state.panic : !who.alive || who.panic)) return;
    const e = this.toolE(who), name = me ? "" : `${who.name} `;
    if (e.gifts?.hat === "armor") { this.ui.log(`<b>${name}— 갑옷 조각을 지닌 채 도구를 쓰려다 목이 잘렸다.</b>`, "bad"); if (me) this.die("부서져 가는 갑옷에게 목이 잘려"); else who.die(); return; }
    this.caseCycle(u, false);
    if (T.kind === "single") { T.use(this, u, who, e); this.statsChanged(who); this.sfx("extract"); this.ui.renderHud(); return; }
    if (u.tool) return;
    u.tool = { who, since: this.time.now }; if (T.kind === "equip") (u.vis ||= {}).out = true;
    T.put?.(this, u, who, e); this.statsChanged(who); this.sfx("extract");
    this.ui.log(`${name}${u.data.name_ko}을(를) ${T.kind === "equip" ? "장착했다" : "작동시켰다"}.`, "amber"); this.ui.renderHud();
  }
  // why: "return" (by choice) · "away" · "limit" · "day" · "death"
  toolReturn(u, who = "me", why = "return") {
    if (this.isClient) return this.cmd("tool", { op: "tret", u: u.i });
    const T = this.toolOf(u), h = u.tool; if (!T || !h || h.who !== who) return;
    u.tool = null; if (u.vis) u.vis.out = false; this.caseCycle(u, true);
    const dead = T.take?.(this, u, who, this.toolE(who), h, why);
    this.statsChanged(who); this.toolClampSp(who); { const e = this.toolE(who), mx = maxHp(e); if (who === "me") e.hp = Math.min(e.hp, mx); else who.hp = Math.min(who.hp, mx); }
    if (!dead && why !== "death") this.ui.log(`${who === "me" ? "" : `${who.name} `}${u.data.name_ko}을(를) ${T.kind === "equip" ? "반납했다" : "멈췄다"}.`, "dim");
    this.ui.renderHud(); return !!dead;
  }
  toolsTick(time, delta) {
    for (const u of this.units) { const h = u.tool; if (!h) continue; const T = this.toolOf(u);
      if (h.who === "me" ? this.state.dead : !h.who.alive || h.who.state === "gone") { this.toolReturn(u, h.who, "death"); continue; }
      T.tick?.(this, u, h, time, delta); }
  }
  // someone lost their mind: a tool may have something to say about it (true: it killed them — no panic follows)
  toolsOnPanic(who) { const e = this.toolE(who); for (const u of this.units) { const T = this.toolOf(u); if (T?.panic?.(this, u, who, e)) return true; } return false; }
  // the day ends: whatever is still worn comes off (true: it killed me — the day does not end)
  toolsEndDay() { let mine = false; for (const u of this.units) if (u.tool) { const who = u.tool.who; if (this.toolReturn(u, who, "day") && who === "me") mine = true; } return mine; }
  // the case opens, the tool is taken out (show=false) or put back (show=true), and it closes again
  caseCycle() { this.sfx("work_start", "sfx", 0.35); }
  markAttack(src) { const h = this.heartHeld; if (h && (h.who === src || (h.who === "me" && src?.isPlayer))) h.attacked = true; }

}
