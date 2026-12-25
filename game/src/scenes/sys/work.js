// Work on abnormalities (minigame rounds, results, growth) and Qliphoth meltdowns.
// Mixed into FacilityScene (see scenes/mixin.js); `this` is the scene.
import Phaser from "phaser";
import { Minigame, pickPhrase, START_PHRASE } from "../../ui/minigame.js";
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
  STATS, rankIndex, workDifficulty, SKILL_BONUS, MELTDOWN_RATE, MELTDOWN_DMG, MELTDOWN_BONUS_PE, lobBase, dayGrade,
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
    u.v.doorImg.setTexture("door_open");
    if (!u.melt) this.bumpMeltdown(); // original: counts works started on units that are not melting down
    const ws = u.slot.workSpot, d = Phaser.Math.Distance.Between(this.player.x, this.player.y, ws.x, ws.y);
    this.tweens.add({
      targets: this.player, x: ws.x, y: ws.y, duration: Math.max(200, (d / 60) * 1000),
      onComplete: () => {
        this.player.body.reset(ws.x, ws.y); this.player.body.enable = true;
        u.v.doorImg.setTexture("door_closed");
        if (this.onEnterUnit(u, "me", workId)) return;
        this.state.working = true;
        this.runWork(u, workId);
      },
    });
  }

  drawGauge(u, cells) {
    const g = u.v.gauge; g.clear();
    if (!cells) return;
    const cw = cells.length > 12 ? 2 : 3, gap = 1, w = cells.length * (cw + gap) - gap, x0 = Math.round(u.slot.abno.x - w / 2), y0 = u.slot.abno.y - 22;
    g.fillStyle(0x0c0c12).fillRect(x0 - 2, y0 - 2, w + 4, 8);
    cells.forEach((c, i) => g.fillStyle(c === 1 ? 0x4fd17a : c === -1 ? 0xe8574a : 0x3a3b48).fillRect(x0 + i * (cw + gap), y0, cw, 4));
  }
  // the work shown in the side panel: the local player's, else any running one

  // each PE-box: the minigame must be cleared AND the success roll must pass (clearing adds SKILL_BONUS).
  // who: "me" (local minigame) or a GuestAgent (the minigame runs on that player's browser)
  async runWork(u, workId, who = "me") {
    const me = who === "me", e = me ? this.G.employee : who.m, D = u.data, a = u.st, max = D.pe_box_max;
    const job = {}; if (!me) who.gjob = job;
    const live = () => me ? (this.state.working === true && !this.state.panic && !this.state.dead)
      : (who.gjob === job && who.state === "work" && !who.panic && who.alive && this.guestMap?.has(who.peer));
    const melt = !!u.melt;
    const { rate: baseRate, pref } = successRate(e, a, D, workId);
    const rate = Math.max(0, (baseRate - (melt ? MELTDOWN_RATE : 0) - u.penalty) * (u.wiped ? 0.5 : 1));   // department wiped: ×0.5
    const gap = Math.round(tickMs(e, a, D) * 0.35);
    const diff = workDifficulty(pref, eff(e).temperance, melt, RISK_LV[D.risk], this.G.day);
    const w = WORKS.find((x) => x.id === workId);
    const cells = new Array(max).fill(0);
    const perRound = 2600 * diff.time + gap;
    let pe = 0, interrupted = false;
    u.workInfo = { unit: u.i, abno: D.name_ko, who: me ? null : who.name, name: w.ko, pe: 0, ne: 0, max, rate, left: perRound * max, flavor: "", melt, cells };
    u.workEnd = this.time.now + perRound * max;
    this.drawGauge(u, cells);
    this.ui.log(`${me ? "" : `${who.name}: `}${D.name_ko} ${w.ko} 작업 시작 (성공률 ${Math.round(rate * 100)}%, 미니게임 성공 시 +${SKILL_BONUS * 100}%p)${melt ? ' <span class="bad">— 클리포트 폭주 중</span>' : ""}`);
    this.flavor(u, 0);
    u.workInfo.phrase = START_PHRASE;
    if (me) await this.mini.intro(1200);
    else { this.net.send(who.peer, { t: "intro" }); await new Promise((r) => this.time.delayedCall(1200, r)); }
    let lastPhrase = "";
    for (let i = 0; i < max; i++) {
      if (!live()) { interrupted = true; break; }
      let phrase = pickPhrase(workId); if (phrase === lastPhrase) phrase = pickPhrase(workId); lastPhrase = phrase;
      u.workInfo.phrase = phrase;
      const label = `PE-박스 ${i + 1}/${max}`;
      const { cleared, acc: acc0 } = me
        ? { cleared: await this.mini.play(workId, diff, label, phrase, melt), acc: this.mini.lastAcc }
        : await this.guestRound(who, { workId, diff, label, phrase, melt });
      if (!live()) { interrupted = true; break; }
      const ok = cleared && Math.random() < Math.min(0.95, rate + SKILL_BONUS);
      // cleared the minigame but lost the roll: damage shrinks with how well it was played (up to −50%)
      const acc = cleared ? (acc0 ?? 0.7) : 0, cut = cleared && !ok ? 0.5 * acc : 0;
      if (cleared && !ok) {
        const text = `성공률 판정 실패 — NE-박스 (정확도 ${Math.round(acc * 100)}% · 피해 −${Math.round(cut * 100)}%)`;
        if (me) this.mini.verdict(text, false); else this.net.send(who.peer, { t: "verdict", text });
      }
      if (ok) { pe++; cells[i] = 1; this.spawnPeBox(u); this.sfx("pe_success", "sfx", 0.5); }
      else {
        cells[i] = -1;
        const { type, min, max: dmax } = D.work_damage;
        const raw = Phaser.Math.Between(min, dmax) * (melt ? MELTDOWN_DMG : 1) * (1 - cut);
        // original damage types: RED → HP, WHITE → SP, BLACK → both
        const kinds = type === "WHITE" ? ["sp"] : type === "BLACK" ? ["hp", "sp"] : ["hp"];
        for (const k of kinds) { if (me) this.hurt(k, damageTaken(e, type, raw, D.risk), type); else who.takeDamage(k, raw, type, D.risk); }
      }
      this.drawGauge(u, cells);
      u.workInfo.pe = pe; u.workInfo.ne = i + 1 - pe;
      u.workEnd = this.time.now + perRound * (max - i - 1);
      if ([2, 4, 6, 8].includes(i + 1)) this.flavor(u, i + 1);
      if (!live()) { interrupted = true; break; }
      if (i < max - 1) await new Promise((r) => this.time.delayedCall(gap, r));
    }
    if (me) {
      this.mini.hide();
      if (this.state.working === true && this.state.unit === u) this.finishWork(u, workId, pe, interrupted, melt, "me");
      else if (u.user === "me") { u.user = null; u.workInfo = null; this.drawGauge(u, null); }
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

  spawnPeBox(u) {
    const b = this.add.image(u.slot.abno.x + Phaser.Math.Between(-6, 6), u.slot.abno.y - 4, "pebox").setDepth(10000).setAlpha(this.visibleToMe(u.slot.abno) ? 1 : 0);
    this.tweens.add({ targets: b, y: b.y - 14, alpha: 0, duration: 700, ease: "Quad.out", onComplete: () => b.destroy() });
  }

  // shared end of a work, for the player ("me"), an NPC agent or a remote player
  finishWork(u, workId, pe, interrupted, melt, who = "me") {
    const me = who === "me", e = me ? this.G.employee : who.m, D = u.data, a = u.st, w = WORKS.find((x) => x.id === workId);
    const nm = me ? "" : `${who.name}: `;
    const result = resultOf(pe, D);
    const before = Math.min(this.dayEnergy, this.quota());
    this.dayEnergy = Math.min(this.quota(), this.dayEnergy + pe); // original: boxes past the quota don't fill the energy bar
    this.G.totals.energy += pe; this.G.totals.works++;
    a.uniquePE += pe; a.works++;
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
        a.uniquePE += MELTDOWN_BONUS_PE;
        lines.push(`<span class="amber">클리포트 폭주 진압 — 고유 PE-박스 +${MELTDOWN_BONUS_PE}</span>`);
        this.clearMeltdown(u, true);
      } else lines.push('<span class="bad">작업이 중단되어 폭주가 계속된다.</span>');
    }
    u.workInfo = null; u.user = null;
    if (me) { this.state.working = false; this.state.unit = null; }
    this.drawGauge(u, null);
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
    u.melt = { left: ms, level: this.meltdown.level, nextSiren: 0 };
    this.sfx("panic", "sfx", 0.8);
    if (this.settings.shake) { this.cameras.main.flash(300, 160, 20, 20); this.cameras.main.shake(250, 0.003); }
    u.v.halo.setTint(0xff5040);
    this.ui.log(`<b>${DEPTS[u.slot.floor].name} ${u.data.code} ${u.data.name_ko}에 클리포트 폭주 발생!</b> ${ms / 1000}초 안에 작업을 끝까지 마쳐야 진압됩니다.`, "bad");
    this.ui.result(`<div class="big bad">클리포트 폭주</div>${DEPTS[u.slot.floor].name} · ${u.data.name_ko} · ${ms / 1000}초 안에 작업을 완료하세요<br><span class="small9 dim">폭주 중 작업: 성공률 −${MELTDOWN_RATE * 100}%p · 판정이 엄격해지고 NE 피해 ×${MELTDOWN_DMG}</span>`, 4000);
    this.refreshAlarm(); this.ui.renderHud();
  }
  clearMeltdown(u, byWork) {
    if (!u.melt) return;
    u.melt = null; u.v.halo.clearTint(); u.v.sprite.clearTint();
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
      v.lamps.forEach((l, i) => l.setFillStyle(lampOn ? (i % 2 ? 0xff6050 : 0xe8302a) : 0x3a1a1a));
      v.lampGlow.setFillStyle(0xd8282c, a || u.breach ? (blink ? 0.14 : 0.04) : 0);
      if (u.lock > time) { v.meltFx.setFillStyle(0x101018, 0.45); continue; }
      if (!a) { v.meltFx.setFillStyle(0xd8282c, 0); continue; }
      const paused = !!u.user || this.cooldownLeft(u) > 0;
      if (!paused) a.left -= delta;
      v.meltFx.setFillStyle(0xd8282c, Math.random() < 0.06 ? 0.38 : 0.16 + 0.1 * Math.sin(time / 140));
      v.sprite.setTint(Math.sin(time / 200) > 0 ? 0xffb0a0 : 0xffffff);
      if (!paused && time > a.nextSiren) { a.nextSiren = time + 2600; this.sfx("pe_fail", "sfx", 0.35); }
      if (a.left <= 0) this.failMeltdown(u, a.level);
    }
  }
  failMeltdown(u, level) {
    const loss = 5 * level;
    this.dayEnergy = Math.max(0, this.dayEnergy - loss);
    this.clearMeltdown(u, false);
    this.sfx("result_bad");
    if (this.settings.shake) this.cameras.main.shake(400, 0.006);
    if (u.qli != null) {   // original: the Qliphoth counter is emptied
      this.ui.log(`폭주 진압 실패 — 에너지 −${loss}. ${u.data.name_ko}의 클리포트 카운터가 0이 됩니다.`, "bad");
      this.lowerQliphoth(u, u.qli, "폭주 진압 실패");
    } else {
      u.lock = this.time.now + LOCKDOWN_MS;
      u.penalty = +(u.penalty + 0.05).toFixed(2);
      this.ui.log(`폭주 진압 실패 — 에너지 −${loss}. ${u.data.name_ko} 격리실이 ${LOCKDOWN_MS / 1000}초간 봉쇄되고, 오늘 이 환상체의 작업 성공률이 −${Math.round(u.penalty * 100)}%가 됩니다.`, "bad");
      this.ui.result(`<div class="big bad">폭주 진압 실패</div>에너지 −${loss} · ${u.data.name_ko} 봉쇄 ${LOCKDOWN_MS / 1000}초<br>오늘 작업 성공률 −${Math.round(u.penalty * 100)}%`, 4500);
    }
    this.ui.renderHud();
  }

  updateDoorSigns(time) {
    const visCheck = time >= (this._signVisT || 0); if (visCheck) this._signVisT = time + 100;   // sight check 10×/s is plenty
    for (const u of this.units) {
      let txt = "", col = "#f0b429";
      if (!u.data) txt = "";
      else if (u.breach) { txt = "탈출!"; col = Math.floor(time / 300) % 2 ? "#e8574a" : "#ffb0a0"; }
      else if (u.melt) { txt = `폭주 ${Math.ceil(u.melt.left / 1000)}초`; col = Math.floor(time / 400) % 2 ? "#e8574a" : "#ffb0a0"; }
      else if (u.lock > time) { txt = `봉쇄 ${Math.ceil((u.lock - time) / 1000)}초`; col = "#e8574a"; }
      else if (u.workInfo) { const s = Math.ceil((u.workEnd - time) / 1000); txt = s > 0 ? `작업 중 ${s}초` : "작업 중"; col = "#4fd17a"; }
      else if (u.data.special === "heart" && this.heartHeld) { txt = "사용 중"; col = "#4fc8d0"; }
      else if (this.cooldownLeft(u) > 0) txt = `작업 불가 ${Math.ceil(this.cooldownLeft(u) / 1000)}초`;
      // text and colour only when they change: every Phaser setText/setColor redraws the text texture
      if (u.v.sign.text !== txt) u.v.sign.setText(txt);
      if (u.v._signCol !== col) { u.v._signCol = col; u.v.sign.setColor(col); }
      // signs, lamps and the PE gauge sit above the dark layer: show them only when the door / the inside is in sight
      if (visCheck) {
        const doorVis = this.visibleToMe(u.slot.door), inVis = this.visibleToMe(u.slot.abno);
        if (u.v._doorVis !== doorVis) { u.v._doorVis = doorVis; u.v.sign.setAlpha(doorVis ? 1 : 0); u.v.lamps.forEach((l) => l.setAlpha(doorVis ? 1 : 0)); u.v.lampGlow.setVisible(doorVis); }
        if (u.v._inVis !== inVis) { u.v._inVis = inVis; u.v.gauge.setAlpha(inVis ? 1 : 0); }
      }
    }
  }

}
