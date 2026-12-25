// Departments as floors: elevators, LOB unlocks, upgrades, membership, 소속 버프, 팀장, 지휘팀 commands.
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

export class Departments {
  // ================= departments: floors, elevators, LOB unlocks/upgrades =================
  rideElevator(f, side = 0) {
    if (!this.canAct() || this.state.working || this.riding || !this.floorUnlocked(f)) return false;
    const el = ELEVATORS.find((x) => x.floor === f && x.side === side) || ELEVATORS.find((x) => x.floor === f);
    this.riding = true; this.player.body.enable = false; this.player.body.setVelocity(0, 0);
    this.sfx("work_start", "sfx", 0.4);
    const cam = this.cameras.main;
    cam.fadeOut(160, 8, 8, 12);
    cam.once("camerafadeoutcomplete", () => {
      this.player.body.reset(el.x + (el.side ? -4 : 4), el.y); this.player.body.enable = true;
      this.riding = false;
      cam.fadeIn(200, 8, 8, 12);
      this.ui.log(`${f + 1}층 ${DEPTS[f].name}에 도착했다.`, "dim");
      this.playFx("lift", el.x, el.y + 4, { local: true });
      this.ui.renderHud();
    });
    return true;
  }
  myFloor() { return floorOf(this.player); }
  // department size: at most 5 (안전·교육팀 keep the temporary 인원 확충 upgrade: 3 → 4 → 5)
  deptCap() { return deptCapBase; }
  // members of a department: NPCs, the host and connected players (everyone belongs to one department)
  deptMembers(f) {
    const out = this.G.staff.filter((m) => (m.dept ?? 0) === f).map((m) => ({ key: String(m.id), m, player: false }));
    if ((this.G.employee.dept ?? 0) === f) out.unshift({ key: "me", m: this.G.employee, player: true });
    for (const g of this.guestMap?.values() || []) if (g.m.dept === f) out.push({ key: `g:${g.m.id}`, m: g.m, player: true });
    return out;
  }
  deptCount(f) { return this.isClient ? this.G.floors[f]?.count ?? 0 : this.deptMembers(f).length; }
  leaderName(f) { const fl = this.G.floors[f]; if (this.isClient) return fl?.leaderName || null; const L = fl?.leader; if (!L) return null; const m = this.memberOf(L); return m ? m.name : null; }
  selfKey() { return this.isClient ? `g:${this.myChar?.id}` : "me"; }
  leaderOf(key) { return (this.G.floors || []).findIndex((fl) => fl.leader != null && String(fl.leader) === String(key)); }
  deptOf(key) { if (this.isClient && key === this.selfKey()) return this.G.employee.dept ?? null; const m = this.memberOf(key); return m ? m.dept ?? null : null; }
  // 팀장: one per department, chosen by the host among its members; a person leads at most one
  setLeader(f, key) {
    if (this.isClient) return this.hostOnly();
    const fl = this.G.floors[f]; if (!fl?.unlocked) return false;
    if (key == null || key === "") fl.leader = null;
    else {
      key = String(key); const m = this.memberOf(key); if (!m || (m.dept ?? 0) !== f) return false;
      if (this.leaderOf(key) >= 0 && this.leaderOf(key) !== f) return false;
      fl.leader = key;
    }
    this.refreshDeptBuffs();
    this.ui.log(`${DEPTS[f].name} 팀장 — ${this.leaderName(f) || "없음"}`, "amber");
    this.save(); this.ui.renderHud();
    return true;
  }
  // the host moves anyone (NPC or player) to any open department with room, at any time
  setDept(key, f) {
    if (this.isClient) return this.hostOnly();
    key = String(key); const m = this.memberOf(key);
    if (!m || !this.floorUnlocked(f) || (m.dept ?? 0) === f || this.deptCount(f) >= this.deptCap(f)) return false;
    for (const fl of this.G.floors) if (String(fl.leader) === key) fl.leader = null;   // a moved 팀장 steps down
    m.dept = f;
    if (!key.startsWith("g:") && key !== "me") { const ag = this.agentOf(key); if (ag) { ag.home = this.homeSpot(f); if (ag.state === "idle" && !ag.task) ag.goHome(); } }
    this.refreshDeptBuffs();
    this.ui.log(`${m.name} — ${DEPTS[f].name}로 이동`, "dim");
    this.save(); this.ui.renderHud();
    return true;
  }
  homeSpot(f) { const sp = IDLE_F(f), i = this.G.staff.filter((m) => (m.dept ?? 0) === f).length; return sp[i % sp.length]; }
  // a joining player: their department if it has room, else the first open one with room (지휘팀 first)
  seatPlayer(m) {
    const ok = (f) => this.floorUnlocked(f) && this.deptMembers(f).filter((x) => x.m !== m).length < this.deptCap(f);
    if (m.dept != null && ok(m.dept)) return;
    const f = [0, 1, 2, 3].find(ok); m.dept = f ?? null;
  }
  // 소속 버프 as persistent effects, so stats, speed, sync and the info card all see them
  deptBuffFx(key, m) {
    const f = m.dept; if (f == null || !this.floorUnlocked(f)) return [];
    const D = DEPT_BUFF[f], lv = this.G.floors[f].up.buff || 0, base = D.up.val[lv];
    const v = String(this.G.floors[f].leader) === String(key) ? Math.floor(base * LEADER_MULT) : base;
    return D.fx(v, lv).map((x) => ({ ...x, src: "dept" }));
  }
  refreshDeptBuffs() {
    if (!this.G || this.isClient) return;
    const apply = (key, m) => {
      if (!m) return;
      const was = this._rankMemo?.get(m);
      m.effects = [...(m.effects || []).filter((x) => x.src !== "dept"), ...this.deptBuffFx(key, m)];
      if (was) this.statsChanged(key === "me" ? "me" : this.agentOf(key) || this.guestByChar?.(key.slice(2)) || null, m);
    };
    apply("me", this.G.employee);
    for (const m of this.G.staff) apply(String(m.id), m);
    for (const [id, m] of Object.entries(this.G.guests || {})) apply(`g:${id}`, m);
    this._rosterSig = null;
  }
  regenMs() { return REGEN_MS; }
  meltMs() { return MELTDOWN_MS; }
  deptLevel(f, key) { return this.G?.floors?.[f]?.unlocked ? this.G.floors[f].up?.[key] || 0 : 0; }   // research of department f
  regenHeal() { const S = upTable(2); return [S.regenHp.val[this.deptLevel(2, "regenHp")], S.regenSp.val[this.deptLevel(2, "regenSp")]]; }
  // original: a main room invaded by an abnormality stops its regenerator (안전팀 '판별식 수정': keeps going at half speed)
  regenInvaded(f) { return this.breachers.some((b) => b.alive !== false && areaOf(b) === `main@${f}`); }
  infoLevel(key) { return this.G?.floors?.[1]?.unlocked ? this.G.floors[1].up?.[key] || 0 : 0; }   // 정보팀 research
  unlockFloor(f) {
    if (this.isClient) return this.hostOnly();
    const fl = this.G.floors[f], cost = DEPTS[f]?.unlock;
    if (!fl || fl.unlocked || (f > 0 && !this.floorUnlocked(f - 1)) || this.G.lob < cost) return false;
    this.G.lob -= cost; fl.unlocked = true;
    this.refreshFloors(); this.sfx("extract");
    this.ui.log(`${f + 1}층 <b>${DEPTS[f].name}</b> 개방 (LOB −${cost}). 다음 환상체부터 이 부서의 격리실에도 수용됩니다.`, "amber");
    this.hint("elevator"); this.spawnClerks(f);
    this.save(); this.ui.renderHud();
    return true;
  }
  // ---- 지휘팀 upgrades: TT2 protocol (speed), joint command, recall ----
  cmdLevel(key) { return this.G?.floors?.[0]?.up?.[key] || 0; }
  maxSpeed() { return CMD_UP.tt2.val[this.cmdLevel("tt2")]; }
  setGameSpeed(v) {
    if (this.isClient) return this.hostOnly();
    v = Math.min(this.maxSpeed(), Math.max(1, +v || 1));
    this.G.speed = v; setSpeed(v);
    this.ui.log(`TT2 프로토콜 — 시설 시간 ×${v}`, "amber");
    this.save(); this.ui.renderHud();
  }
  applySpeed() { setSpeed(this.isClient ? this.netSpeed || 1 : Math.min(this.maxSpeed(), this.G?.speed || 1)); }
  canRecall() { return !this.isClient && this.started && this.cmdLevel("recall") > 0 && this.time.now >= (this.recallReady || 0); }
  recallAll() {
    if (this.isClient) return this.hostOnly();
    if (!this.canRecall()) return false;
    const now = this.time.now; this.recallReady = now + 20000; this.recallUntil = now + 10000;
    let n = 0;
    for (const ag of this.npcs || []) {
      if (!ag.alive || ag.panic) continue;
      if (ag.task?.kind === "work" && ag.state !== "work") for (const u of this.units) if (u.user === ag) u.user = null;   // still walking to a unit
      if (ag.state !== "work") { ag.task = null; ag.goHome(); n++; }
    }
    this.sfx("panic", "sfx", 0.5);
    this.ui.log(`<b>소집 호출</b> — 전 직원 소속 부서로 복귀 (${n}명 이동, 작업 중인 직원은 작업을 마치고 복귀)`, "amber");
    this.ui.renderHud();
    return true;
  }
  upgradeFloor(f, key) {
    if (this.isClient) return this.hostOnly();
    const fl = this.G.floors[f], U = upTable(f)[key]; if (!fl?.unlocked || !U) return false;
    const lv = fl.up[key] || 0, cost = U.cost[lv];
    if (cost == null || this.G.lob < cost) return false;
    this.G.lob -= cost; fl.up[key] = lv + 1;
    if (key === "buff") this.refreshDeptBuffs();
    this.sfx("pe_success", "ui");
    this.ui.log(`${DEPTS[f].name} ${U.ko} ${lv + 1}단계 — ${U.show(U.val[lv + 1], lv + 1)} (LOB −${cost})`, "amber");
    this.save(); this.ui.renderHud();
    return true;
  }

}
