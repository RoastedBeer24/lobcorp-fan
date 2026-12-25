// Abnormality info/E.G.O, hiring, stat levels, rank announcements, looks.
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

export class Personnel {
  // ================= abnormality info / E.G.O =================
  unlockInfo(u, kind, key) {
    if (this.isClient) return this.cmd("unlock", { unit: u.i, kind, key });
    const D = u.data, a = u.st, c = D.info_cost, inf = a.info;
    const cost = { basic: c.basic, pref: c.pref_each, tips: c.tips_each, escape: c.escape }[kind];
    if (a.uniquePE < cost) return;
    const prev = obsLevel(a, D);
    if (kind === "basic" && !inf.basic) inf.basic = true;
    else if (kind === "pref" && !inf.pref[key]) inf.pref[key] = true;
    else if (kind === "tips" && !inf.tips[key]) inf.tips[key] = true;
    else if (kind === "escape" && !inf.escape) inf.escape = true;
    else return;
    a.uniquePE -= cost;
    const lv = obsLevel(a, D);
    if (lv > prev) { this.sfx("extract"); this.ui.log(`${D.name_ko} 관찰 레벨 ${ROMAN[lv]} 달성 — 보너스가 적용됩니다.`, "amber"); }
    this.save(); this.ui.renderHud();
  }

  extract(u, kind) {
    if (this.isClient) return this.cmd("extract", { unit: u.i, kind });
    const a = u.st, cfg = u.data.ego?.[kind]; if (!cfg) return;
    const st = this.G.stock[kind === "weapon" ? "weapons" : "suits"];
    if (a.uniquePE < cfg.cost || (st[cfg.id] || 0) >= cfg.stock || obsLevel(a, u.data) < egoUnlockLevel(u.data, kind)) return;
    a.uniquePE -= cfg.cost; st[cfg.id] = (st[cfg.id] || 0) + 1;
    this.sfx("extract");
    this.ui.log(`E.G.O ${kind === "weapon" ? "Weapon" : "Suit"} '${cfg.name}' 추출 완료`, "amber");
    this.save(); this.ui.renderHud();
  }

  // extracted E.G.O is a limited stock shared by the facility: one piece per wearer
  inUse(slot, id) { return [this.G.employee, ...Object.values(this.G.guests || {}), ...this.G.staff.filter((m) => !m.dead)].filter((x) => x[slot] === id).length; }
  // original: an employee's E.G.O is lost with them (a retry restores the day, equipment included)
  loseEgoOnDeath(m) {
    if (!m || this.isClient) return;
    const lost = [];
    for (const [slot, base, key, table] of [["weapon", "baton", "weapons", WEAPONS], ["suit", "standard", "suits", SUITS]]) {
      const id = m[slot]; if (!id || id === base) continue;
      this.G.stock[key][id] = Math.max(0, (this.G.stock[key][id] || 0) - 1); lost.push(table[id]?.name || id); m[slot] = base;
    }
    if (lost.length) this.ui.log(`${m.name}의 E.G.O(${lost.join(", ")})도 함께 사라졌다.`, "bad");
  }
  // who: "me", a guest key ("g:<id>", from host.guestCmd) or an NPC id (host only)
  equip(slot, id, who = "me") {
    if (this.isClient) return this.cmd("equip", { slot, id });
    const e = who === "me" ? this.G.employee : this.memberOf(who), it = slot === "weapon" ? WEAPONS[id] : SUITS[id];
    if (!e || !it || !meetsReq(e, it.req) || e[slot] === id) return;
    const base = slot === "weapon" ? "baton" : "standard";
    if (id !== base && this.inUse(slot, id) >= (this.G.stock[slot === "weapon" ? "weapons" : "suits"][id] || 0)) {
      if (who === "me") this.ui.log("남은 재고가 없습니다 — 다른 직원이 장착 중입니다.", "bad"); return;
    }
    e[slot] = id;
    if (who === "me") this.refreshLook(); else if (String(who).startsWith("g:")) this.guestByChar(e.id)?.relook(); else this.agentOf(e.id)?.relook();
    this._rosterSig = null;
    this.save(); this.ui.renderHud();
  }

  // ================= staff: LOB hiring / stat levels (original numbers) =================
  // Hiring and stat changes are allowed only in the deployment phase: before the first work of the day.
  isDeployment() { return this.started && !this.deployDone && !this.state.working; }
  endDeployment() { if (this.isClient) return this.hostOnly(); if (!this.deployDone) { this.deployDone = true; this.ui.log("배치 단계 종료 — 업무 개시. 자동 작업 직원들이 움직이기 시작합니다.", "amber"); this.ui.renderHud(); } }
  tryEndDay() {
    if (this.isClient) { this.cmd("tryEnd", {}); return true; }
    if (this.dayEnergy >= this.quota()) { this.endDay(); return true; }
    this.ui.log(`에너지 목표 미달 (${this.dayEnergy}/${this.quota()}). 업무를 종료할 수 없습니다.`, "bad");
    return false;
  }
  memberOf(id) {
    if (id === "me") return this.G.employee;
    if (String(id).startsWith("g:")) return this.G.guests?.[String(id).slice(2)];
    return this.G.staff.find((m) => m.id === +id);
  }
  hireCost(levels, custom) {
    let c = HIRE_COST + (custom ? CUSTOM_COST : 0);
    for (const st of STATS) for (let r = 0; r < (levels[st.id] || 0); r++) c += levelUpCost(st.id, r);
    return c;
  }
  hire({ name, look, levels = {}, custom = false, dept = 0 }) {
    if (this.isClient) return this.hostOnly();
    const G = this.G, cost = this.hireCost(levels, custom);
    if (!this.isDeployment() || !this.floorUnlocked(dept) || this.deptCount(dept) >= this.deptCap(dept) || G.lob < cost) return false;
    const stats = {};
    const bonus = upTable(3).hiring.val[this.deptLevel(3, "hiring")];   // 교육팀 '고용 절차 강화'
    for (const st of STATS) { const r = levels[st.id] || 0; stats[st.id] = (r ? LEVEL_MIN[r] : Phaser.Math.Between(15, 25)) + bonus; }
    const m = { id: G.nextStaffId++, name: (custom && name) || randomName([G.employee.name, ...G.staff.map((x) => x.name)]), look: { ...(look || randomLook()) }, stats, dept, hiredDay: G.day, gifts: {} };
    G.lob -= cost; G.staff.push(m); this.refreshDeptBuffs();
    this.sfx("extract");
    this.ui.log(`${m.name} 직원을 ${DEPTS[dept].name}에 고용했다. (LOB −${cost})`, "amber");
    this.refreshStaff(); this.save(); this.ui.renderHud();
    return true;
  }
  upgradeStat(who, statId) {
    if (this.isClient) { if (who === "me") this.cmd("upg", { statId }); else this.hostOnly(); return false; }
    const m = this.memberOf(who); if (!m || !this.isDeployment()) return false;
    const idx = rankIndex(m.stats[statId]), cost = levelUpCost(statId, idx);
    if (cost == null || this.G.lob < cost) return false;
    this.G.lob -= cost;
    m.stats[statId] = LEVEL_MIN[idx + 1];
    if (who === "me") { m.hp = maxHp(m); m.sp = maxSp(m); }
    this.statsChanged(who === "me" ? "me" : (this.agentOf(who) || this.guestByChar?.(String(who).slice(2)) || null), m);
    this.sfx("pe_success", "ui");
    this.ui.log(`${m.name}: ${STATS.find((x) => x.id === statId).ko} ${rankOf(m.stats[statId])} 달성 (LOB −${cost})`, "amber");
    this.save(); this.ui.renderHud();
    return true;
  }
  fire(id) {
    if (this.isClient) return this.hostOnly();
    if (!this.isDeployment()) return;
    const m = this.memberOf(id); if (!m || id === "me") return;
    this.G.staff = this.G.staff.filter((x) => x !== m);
    for (const fl of this.G.floors) if (String(fl.leader) === String(id)) fl.leader = null;
    this.ui.log(`${m.name} 직원을 해고했다.`, "dim");
    this.refreshStaff(); this.save(); this.ui.renderHud();
  }
  moveStaff(id, f) { return this.setDept(String(id), f); }
  staffURL(m, scale = 4) { return previewURL(m.look, m.suit || "standard", m.gifts, scale, m.armorStage || 0); }

  // ================= stats / looks =================
  // Called whenever base stats, a GIFT or an effect changes: re-rank, cap HP/SP, and announce rank/level changes.
  statsChanged(who, mIn) {
    const me = who === "me", m = mIn || (me ? this.G.employee : who?.m);
    if (!m) return;
    const ranks = ranksOf(m), lv = lvOf(m), prev = this._rankMemo?.get(m);
    (this._rankMemo ||= new WeakMap()).set(m, { ranks, lv });
    if (me) { m.hp = Math.min(m.hp, maxHp(m)); m.sp = Math.min(m.sp, maxSp(m)); }
    else if (who) { who.hp = Math.min(who.hp, maxHp(m)); who.sp = Math.min(who.sp, maxSp(m)); }
    if (prev) {
      const nm = me ? "" : `${m.name}: `;
      ranks.forEach((r, i) => { if (r !== prev.ranks[i]) this.ui.log(`${nm}${STATS[i].ko} ${RANKS[prev.ranks[i]]} → ${RANKS[r]} ${r > prev.ranks[i] ? "상승" : "하락"}`, r > prev.ranks[i] ? "amber" : "bad"); });
      if (lv !== prev.lv) { this.ui.log(`${nm}직원 등급 ${RANKS[prev.lv - 1]} → ${RANKS[lv - 1]} ${lv > prev.lv ? "상승!" : "하락"}`, lv > prev.lv ? "amber" : "bad"); if (me && lv > prev.lv) this.sfx("extract", "sfx", 0.6); }
    }
    this.ui.renderHud();
  }
  memoRanks() { // baseline for change announcements
    this._rankMemo = new WeakMap();
    for (const m of [this.G.employee, ...this.G.staff, ...Object.values(this.G.guests || {})]) this._rankMemo.set(m, { ranks: ranksOf(m), lv: lvOf(m) });
  }
  // appearance and name are free to change at any time
  setLook(who, look, name) {
    if (this.isClient) return who === "me" ? this.cmd("look", { look, name }) : this.hostOnly();
    const clean = (s) => String(s ?? "").replace(/[<>&"'`]/g, "").slice(0, 12);
    const m = this.memberOf(who); if (!m) return;
    m.look = { ...look }; if (clean(name)) m.name = clean(name);
    if (who === "me") this.refreshLook();
    else if (String(who).startsWith("g:")) this.guestByChar?.(String(who).slice(2))?.relook();
    else this.agentOf(who)?.relook();
    this._rosterSig = null;
    this.save(); this.ui.renderHud();
  }

}
