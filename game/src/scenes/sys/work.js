// Work on abnormalities (work actions, results, growth) and Qliphoth meltdowns.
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
import { behaviorOf } from "../../abnos/index.js";
import {
  WORKS, WEAPONS, SUITS, RESULT_KO, RISK_LV, maxHp, maxSp, successRate, tickMs, obsLevel, resultOf, statGain,
  damageTaken, moveSpeed, attackCd, panicType, PANIC, quotaFor, meltdownMax, rankOf, rankNum, meetsReq,
  STATS, rankIndex, workDifficulty, overloadPenalty, NPC_BOX_TICKS, lobBase, dayGrade,
  HIRE_COST, CUSTOM_COST, DEPT_MAX, LEVEL_MIN, levelUpCost, eff, lvOf, ranksOf, RANKS, BREACH_PENALTY, giftDef, perksOf, egoUnlockLevel, weaponDmg,
} from "../../game/rules.js";
import { REGEN_MS, REGEN_AMOUNT, MELTDOWN_MS, LOCKDOWN_MS, AUTO_DELAY, HEART_MIN_MS, SFX, inRect, ROMAN, FXDEF, HIT_TYPES, AURAS } from "../consts.js";

export class Work {
  // ================= work =================
  startWork(u, workId) {
    if (this.isClient) return this.cmd("work", { unit: u.i, workId });
    if (this.state.working || !this.workable(u)) return;
    this.state.working = "entering"; this.state.unit = u;
    u.user = "me"; this.deployDone = true;
    this.player.body.enable = false;
    this.sfx("work_start");
    if (!u.melt) this.bumpMeltdown(); // original: counts works started on units that are not melting down
    const ws = u.slot.workSpot, d = Phaser.Math.Distance.Between(this.player.x, this.player.y, ws.x, ws.y);
    this.tweens.add({
      targets: this.player, x: ws.x, y: ws.y, duration: Math.max(200, (d / 60) * 1000),
      onComplete: () => {
        this.player.body.reset(ws.x, ws.y); this.player.body.enable = true;
        if (this.onEnterUnit(u, "me", workId)) return;
        this.state.working = true;
        this.runWork(u, workId);
      },
    });
  }

  // the work shown in the side panel: the local player's, else any running one

  // ---- work rules shared by the player, guests and NPCs ----
  // success rate for this work right now: stats & preference (rules.successRate), Qliphoth overload (WAW/ALEPH
  // repeated works, original), a department wipe (×0.5, original)
  workRate(e, u, workId) {
    const { rate, pref } = successRate(e, u.st, u.data, workId);
    const gifts = Object.values(e.gifts || {}).reduce((a, id) => a + (GIFT_DEFS[id]?.workRate?.[workId] || 0), 0) / 100;   // gifts that favour one kind of work (분쇄기 Mk4: 통찰)
    const mod = (behaviorOf(u.data)?.rateMod?.(this, u, e, workId) || 0) + gifts;   // the abnormality's own say (수줍은 오늘의 표정's face)
    return { rate: Math.max(0, Math.min(0.95, (rate + mod - overloadPenalty(u.data.risk, u.overload || 0) - (u.penalty || 0)) * (u.wiped ? 0.5 : 1))), pref };
  }
  // one NE-box: the abnormality's work damage (RED → HP, WHITE → SP, BLACK → both)
  workHurt(u, who) {
    const D = u.data, { type, min, max } = D.work_damage, raw = Math.max(1, Math.round(Phaser.Math.Between(min, max) * (behaviorOf(D)?.hurtMul?.(this, u) ?? 1)));
    const kinds = type === "WHITE" ? ["sp"] : type === "BLACK" ? ["hp", "sp"] : ["hp"];
    for (const k of kinds) { if (who === "me") this.hurt(k, damageTaken(this.G.employee, type, raw), type); else who.takeDamage(k, raw, type, D.risk); }
  }
  // each PE-box is one stretch of the work action (game/workact.js): cleared → PE-box, failed / too slow → NE-box. The success rate
  // sets the task's difficulty, the work speed how early a quick clear ends the box.
  // who: "me" (acted here) or a GuestAgent (acted on that player's browser)
  async runWork(u, workId, who = "me") {
    const me = who === "me", e = me ? this.G.employee : who.m, D = u.data, a = u.st, max = D.pe_box_max;
    const job = {}; if (!me) who.gjob = job;
    const live = () => me ? (this.state.working === true && !this.state.panic && !this.state.dead)
      : (who.gjob === job && who.state === "work" && !who.panic && who.alive && this.guestMap?.has(who.peer));
    const melt = !!u.melt;
    const { rate } = this.workRate(e, u, workId);
    const tick = tickMs(e, a, D), diff = workDifficulty(rate, tick);
    const w = WORKS.find((x) => x.id === workId);
    const cells = new Array(max).fill(0), avgBox = (diff.limit * 0.45 + diff.floor) / 1.45;
    let pe = 0, interrupted = false;
    u.workInfo = { unit: u.i, abno: D.name_ko, who: me ? null : who.name, name: w.ko, wid: workId, pe: 0, ne: 0, max, rate, left: avgBox * max, flavor: "", melt, cells };
    u.workEnd = this.time.now + avgBox * max;
    this.ui.log(`${me ? "" : `${who.name}: `}${D.name_ko} ${w.ko} 작업 시작 (성공률 ${Math.round(rate * 100)}% → 작업 난이도 ${Math.round(diff.tier * 100)}%)${melt ? ' <span class="bad">— 클리포트 폭주 중</span>' : ""}`);
    this.flavor(u, 0);
    u.workInfo.phrase = START_PHRASE;
    if (me) await this.workAct.intro(900);
    else { this.net.send(who.peer, { t: "intro" }); await new Promise((r) => this.time.delayedCall(900, r)); }
    let lastPhrase = "";
    const subj = globalThis.__icon?.("abno", D.id, 96, 96) || `assets/${D.portrait}.png`;   // the abnormality as its model shows it   
    for (let i = 0; i < max; i++) {
      if (!live()) { interrupted = true; break; }
      let phrase = pickPhrase(workId); if (phrase === lastPhrase) phrase = pickPhrase(workId); lastPhrase = phrase;
      u.workInfo.phrase = phrase;
      const label = `PE-박스 ${i + 1}/${max}`;
      const { cleared } = me
        ? { cleared: await this.workAct.play(workId, diff, label, phrase, melt, null, subj) }
        : await this.guestRound(who, { workId, diff, label, phrase, melt, subj });
      if (!live()) { interrupted = true; break; }
      if (cleared && !behaviorOf(D)?.boxFail?.(this, u, who)) { pe++; cells[i] = 1; this.spawnPeBox(u); behaviorOf(D)?.peBox?.(this, u, who); }
      else { cells[i] = -1; this.workHurt(u, who); }
      u.workInfo.pe = pe; u.workInfo.ne = i + 1 - pe;
      u.workEnd = this.time.now + avgBox * (max - i - 1);
      if ([2, 4, 6, 8].includes(i + 1)) this.flavor(u, i + 1);
      if (!live()) { interrupted = true; break; }
    }
    if (me) {
      this.workAct.hide();
      if (this.state.working === true && this.state.unit === u) this.finishWork(u, workId, pe, interrupted, melt, "me");
      else if (u.user === "me") { u.user = null; u.workInfo = null; }
      return;
    }
    if (who.gjob !== job) return;
    who.gjob = null;
    this.net?.send(who.peer, { t: "miniHide" });
    this.finishWork(u, workId, pe, interrupted, melt, who);
    if (who.state === "work") who.state = "idle";
    this.net?.send(who.peer, { t: "workEnd" });
  }

  flavor(u, step) {
    const list = u.data.flavor?.[String(step)] || u.data.flavor?.[step];
    if (!list) return;
    const line = list[Math.floor(Math.random() * list.length)];
    if (u.workInfo) u.workInfo.flavor = line;
    this.ui.log(`<span class="flavor">${line}</span>`);
  }

  spawnPeBox(u) { this.view3d?.floatText(u.slot.abno.x, u.slot.abno.y, "PE", "#4fd17a"); }

  // shared end of a work, for the player ("me"), an NPC agent or a remote player
  finishWork(u, workId, pe, interrupted, melt, who = "me") {
    const me = who === "me", e = me ? this.G.employee : who.m, D = u.data, a = u.st, w = WORKS.find((x) => x.id === workId);
    const nm = me ? "" : `${who.name}: `;
    const result = resultOf(pe, D);
    const before = Math.min(this.dayEnergy, this.quota());
    this.dayEnergy = Math.min(this.quota(), this.dayEnergy + pe); // original: boxes past the quota don't fill the energy bar
    this.G.totals.energy += pe; this.G.totals.works++;
    a.uniquePE += pe; a.works++;
    if (!interrupted && (D.risk === "WAW" || D.risk === "ALEPH")) u.overload = (u.overload || 0) + 1;   // Qliphoth overload (original)
    this.remember(me ? this.playerTarget() : who, result === "bad" ? "work_bad" : "work_good", { abno: D.name_ko });
    this.dayStats.works++; this.dayStats.results[result]++;
    u.cd = this.time.now + D.work_cooldown_ms;

    const growth = (e.effects || []).reduce((a, x) => a + (x.growth || 0), 0) + upTable(3).manuals.val[this.deptLevel(3, "manuals")];   // 교육팀 소속 버프 + 교육 매뉴얼
    const gain = +(statGain(pe, result, RISK_LV[D.risk]) * (1 + growth / 100)).toFixed(2);
    const bag = me ? this.G.pendingGains : (e.pending = e.pending || {});
    if (gain > 0) {
      bag[w.stat] = +((bag[w.stat] || 0) + gain).toFixed(2);   // today's growth (for the report)
      e.stats[w.stat] = Math.min(100, +(e.stats[w.stat] + gain).toFixed(2));   // applied right away
      this.statsChanged(who);
    }

    const lines = [`<div class="big ${result}">${me ? "" : `${who.name} · `}${D.name_ko} — ${RESULT_KO[result]}</div>`, `PE-박스 ${pe}/${D.pe_box_max} · 고유 PE-박스 +${pe}`];
    if (!interrupted && D.effects && result === "good") {
      if (me) e.sp = Math.min(maxSp(e), e.sp + D.effects.good_sp_heal); else who.heal(0, D.effects.good_sp_heal);
      lines.push(`작업한 직원의 정신력이 ${D.effects.good_sp_heal} 회복되었다.`);
    }
    if (!interrupted && D.effects && pe >= D.pe_box_max) {
      const v = D.effects.max_pe_dept_sp_heal, pe0 = this.G.employee;
      if (!this.state.panic) pe0.sp = Math.min(maxSp(pe0), pe0.sp + v);
      this.agents.forEach((ag) => ag.heal(0, v));
      lines.push(`부서 전 직원의 정신력이 ${v} 회복되었다.`);
    }
    // E.G.O GIFT by chance once the observation level unlocks it
    const gift = D.ego?.gift;
    if (!interrupted && (me || who.alive) && gift?.chance && obsLevel(a, D) >= (D.gift_unlock ?? 1) && Math.random() < gift.chance) {
      const def = GIFT_DEFS[gift.id];
      if (def && e.gifts?.[def.slot] !== gift.id) {
        e.gifts = { ...(e.gifts || {}), [def.slot]: gift.id }; if (def.slot === "hat") e.armorStage = 0;
        lines.push(`<span class="amber">E.G.O GIFT '${def.name}' 획득!</span>`); this.sfx("extract"); this.giftChanged(who);
      }
    }
    if (melt && u.melt) {
      if (!interrupted) {
        lines.push('<span class="amber">클리포트 폭주 진압</span>');
        this.clearMeltdown(u, true);
      } else lines.push('<span class="bad">작업이 중단되어 폭주가 계속된다.</span>');
    }
    u.workInfo = null; u.user = null;
    if (me) { this.state.working = false; this.state.unit = null; }
    const died = !interrupted && this.onWorkDone(u, who, workId, result, lines, pe);
    this.sfx(`result_${result}`, "sfx", me ? 1 : 0.6);
    if (me || this.inRoomOrNear(u)) this.ui.result(lines.join("<br>"), me ? 3600 : 2400);
    if (who.isGuest) this.net?.send(who.peer, { t: "result", html: lines.join("<br>") });
    this.ui.log(`${nm}${D.name_ko} ${w.ko} 작업 ${RESULT_KO[result]} · PE ${pe} · ${STATS.find((x) => x.id === w.stat).ko} +${gain}`, result);
    if (this.dayEnergy >= this.quota() && before < this.quota()) this.ui.log("에너지 목표 달성! 관제실 단말기에서 업무를 종료할 수 있습니다.", "good");
    this.ui.renderHud();
    this.save();
    return died;
  }
  inRoomOrNear(u) { return Phaser.Math.Distance.Between(this.player.x, this.player.y, u.slot.door.x, u.slot.door.y) < 90; }

  // ================= qliphoth meltdown =================
  // Fan rule: walking in no longer clears it — a full work must be finished on the melting unit (harder work).
  // The gauge is facility-wide (original); each level-up puts meltdowns on random units (more at higher levels).
  // The timer pauses while someone works inside or the unit is on cooldown (original). Expiry costs energy
  // (5 × level, original) and empties the Qliphoth counter; units without one are locked for a while instead.
  bumpMeltdown() {
    const m = this.meltdown;
    m.gauge++;
    if (m.gauge >= m.max) {
      m.gauge = 0; m.level = Math.min(10, m.level + 1);
      m.pending += 1 + Math.floor((m.level - 1) / 3);
      this.ui.log(`클리포트 폭주 레벨 ${m.level} 상승.`, "bad");
    }
  }
  triggerMeltdown(u) {
    const ms = this.meltMs(u.slot.floor);
    for (const x of this.units) x.overload = 0;   // original: a meltdown clears the Qliphoth overload
    u.melt = { left: ms, level: this.meltdown.level, nextSiren: 0 };
    this.sfx("panic", "sfx", 0.8);
    this.shake(0.8);
    this.ui.log(`<b>${DEPTS[u.slot.floor].name} ${u.data.code} ${u.data.name_ko}에 클리포트 폭주 발생!</b> ${ms / 1000}초 안에 작업을 끝까지 마쳐야 진압됩니다.`, "bad");
    this.ui.result(`<div class="big bad">클리포트 폭주</div>${DEPTS[u.slot.floor].name} · ${u.data.name_ko} · ${ms / 1000}초 안에 작업을 완료하세요`, 4000);
    this.refreshAlarm(); this.ui.renderHud();
  }
  clearMeltdown(u, byWork) {
    if (!u.melt) return;
    u.melt = null;
    if (byWork) this.ui.log(`작업을 마쳐 ${u.data.name_ko}의 클리포트 폭주를 진압했다.`, "good");
    this.refreshAlarm(); this.ui.renderHud();
  }
  updateMeltdown(time, delta) {
    const m = this.meltdown;
    if (m.pending > 0) {
      const cand = this.units.filter((u) => u.data && !u.data.tool && this.floorUnlocked(u.slot.floor) && !u.breach && !u.melt && !u.user && u.lock <= time);
      if (cand.length) { m.pending--; this.triggerMeltdown(Phaser.Utils.Array.GetRandom(cand)); }
    }
    for (const u of this.units) {
      const v = u.v, a = u.melt;
      const blink = Math.floor(time / 300) % 2 === 0;
      const lampOn = (a && blink) || (u.lock > time && Math.floor(time / 700) % 2 === 0) || (u.breach && blink);
      if (u.lock > time || !a) continue;
      const paused = !!u.user || this.cooldownLeft(u) > 0;
      if (!paused) a.left -= delta;
      if (!paused && time > a.nextSiren) { a.nextSiren = time + 2600; this.sfx("pe_fail", "sfx", 0.35); }
      if (a.left <= 0) this.failMeltdown(u, a.level);
    }
  }
  failMeltdown(u, level) {
    const loss = 5 * level;
    this.dayEnergy = Math.max(0, this.dayEnergy - loss);
    this.clearMeltdown(u, false);
    this.sfx("result_bad");
    this.shake(1);
    // original: the Qliphoth counter is emptied (abnormalities without one: only the energy loss)
    this.ui.log(`폭주 진압 실패 — 에너지 −${loss}.${u.qli != null ? ` ${u.data.name_ko}의 클리포트 카운터가 0이 됩니다.` : ""}`, "bad");
    if (u.qli != null) this.lowerQliphoth(u, u.qli, "폭주 진압 실패");
    else this.ui.result(`<div class="big bad">폭주 진압 실패</div>에너지 −${loss}`, 3500);
    this.ui.renderHud();
  }

}
