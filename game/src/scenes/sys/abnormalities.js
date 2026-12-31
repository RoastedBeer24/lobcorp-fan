// Abnormality rules: entering/finishing works, breaches and suppression, the tool abnormality.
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
import { behaviorOf, allBehaviors } from "../../abnos/index.js";
import {
  WORKS, WEAPONS, SUITS, RESULT_KO, RISK_LV, maxHp, maxSp, successRate, tickMs, obsLevel, resultOf, statGain,
  damageTaken, moveSpeed, attackCd, panicType, PANIC, quotaFor, meltdownMax, rankOf, rankNum, meetsReq,
  STATS, rankIndex, workDifficulty, overloadPenalty, NPC_BOX_TICKS, lobBase, dayGrade,
  HIRE_COST, CUSTOM_COST, DEPT_MAX, LEVEL_MIN, levelUpCost, eff, lvOf, ranksOf, RANKS, BREACH_PENALTY, giftDef, perksOf, egoUnlockLevel, weaponDmg,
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
    const ctx = { u, who, e, me, workId, kill, abort };
    for (const b of allBehaviors()) if (b.anyEnter?.(this, ctx)) return true;
    return !!behaviorOf(u.data)?.enter?.(this, ctx);
  }
  // called when a work ends (not interrupted); returns true if the worker died
  onWorkDone(u, who, workId, result, lines, pe = 0) {
    const me = who === "me", ctx = { u, who, me, e: me ? this.G.employee : who.m, workId, result, lines, pe };
    for (const b of allBehaviors()) if (b.anyWorkDone?.(this, ctx)) return true;
    return !!behaviorOf(u.data)?.workDone?.(this, ctx);
  }
  // every frame, for each contained abnormality that has something to do between works
  tickAbnos(time, delta) { for (const u of this.units) { const b = u.data && !u.breach ? behaviorOf(u.data) : null; if (b?.tick) b.tick(this, u, time, delta); } }
  // 늙은 여인's solitude on an employee: 30 s unable to act, 4–6 WHITE every 6 s
  seizeWithSolitude(who, me) {
    const until = this.time.now + 30000; if (me) this.state.heldUntil = until; else who.heldUntil = until;
    for (let i = 1; i <= 5; i++) this.time.delayedCall(i * 6000, () => { const o = me ? this.playerTarget() : who; if (me ? this.state.dead : !who.alive) return; this.hitEmployee(o, "WHITE", 4 + Math.floor(Math.random() * 3), "TETH", false); });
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
  startBreach(u) {
    if (u.breach || !u.data.breach) return;
    if (u.user && u.user !== "me") { if (u.user.state === "work") this.npcWorkInterrupted?.(u.user); }
    const br = new Breacher(this, u, u.data);
    u.breach = br; this.breachers.push(br); this.tally("breaches"); this.hint("breach");
    for (const o of this.everyone()) if (floorOf(o) === u.slot.floor) this.remember(o, "breach", { abno: u.data.name_ko });
    if (u.melt) this.clearMeltdown(u, false);
    this.sfx("panic", "sfx", 0.9);
    this.shake(1);
    this.ui.log(`<b>${u.data.name_ko} 탈출!</b> 무기로 공격해 진압하세요. NPC 직원도 진압에 나섭니다.`, "bad");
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
  breacherFor(ag) { return this.breachers.find((b) => b.alive && (!ag || (floorOf(b) === floorOf(ag) && this.sees(ag, b)))) || null; }
  breacherStrike(br, box) {
    const a = br.b.attack;
    this.playFx("slam", box.x, box.y + 2);
    for (const o of this.everyone()) {
      if (!o.alive || Math.abs(o.x - box.x) > box.w / 2 + 4 || Math.abs(o.y - box.y) > box.h / 2 + 6) continue;
      const amt = Phaser.Math.Between(a.min, a.max);
      if (o.isPlayer && this.state.working === "entering") continue;
      if (this.dodged(o)) continue;
      this.hitEmployee(o, a.type, amt, br.data.risk, false);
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
  npcHitBreacher(ag, br) { const w = WEAPONS[ag.m.weapon || "baton"]; this.sfx("swing", "sfx", 0.35); { const ip = this.impactPoint(ag, br, false); this.playFx("hit", ip.x, ip.y, { v: w.type, flip: br.x < ag.x, h: ip.h }); } br.hit(Phaser.Math.Between(...weaponDmg(ag.m)), w.type, ag); this.attackPerks(ag); }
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
  refreshAlarm() { document.getElementById("stage").classList.toggle("alarm", this.units.some((u) => u.melt || u.radio) || this.breachers.some((b) => b.alive)); }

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
  // the case opens, the tool is taken out (show=false) or put back (show=true), and it closes again
  caseCycle() { this.sfx("work_start", "sfx", 0.35); }
  markAttack(src) { const h = this.heartHeld; if (h && (h.who === src || (h.who === "me" && src?.isPlayer))) h.attacked = true; }

}
