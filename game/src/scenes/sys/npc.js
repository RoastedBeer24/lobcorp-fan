// NPC agents: perception helpers, panic behaviours, NPC work, automatic work, weapon hits.
// Mixed into FacilityScene (see scenes/mixin.js); `this` is the scene.
import Phaser from "phaser";
import { WorkAction, pickPhrase, START_PHRASE } from "../../game/workact.js";
import { newGame, loadGame, saveGame, clearGame, loadSettings, saveSettings, randomName } from "../../game/save.js";
import { drawEmployee, previewURL, randomLook } from "../../game/sprites.js";
import { Agent } from "../staff.js";
import { Breacher } from "../breach.js";
import { opaqueAt, T, MAP, UNIT_SLOTS, SPAWN, END_TERM, areaOf, randomPointIn, pathTo, FLOORS, FLOOR_H, DEPTS, ELEVATORS, FLOOR_RECT, MAIN_F, CTRL_F, IDLE_F, REGEN_POS,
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

const BR_BODY = 6;
export class Npc {
  // ================= NPC agents =================
  refreshStaff() {
    (this.npcs || []).forEach((a) => a.destroy());
    const n = {};   // each NPC idles in its own department's main room
    this.npcs = this.G.staff.filter((m) => !m.dead).map((m) => { const f = m.dept || 0, i = (n[f] = (n[f] ?? -1) + 1), sp = IDLE_F(f); return new Agent(this, m, sp[i % sp.length]); });
  }
  // everyone simulated besides the local player: NPCs and (on a host) remote players
  agentOf(id) { return (this.npcs || []).find((a) => String(a.id) === String(id)); }
  playerTarget() {
    const sc = this;
    return this._pt || (this._pt = { isPlayer: true, get name() { return sc.G?.employee.name; }, get x() { return sc.player.x; }, get y() { return sc.player.y; }, isPanicking: () => !!sc.state.panic, get alive() { return !sc.state.dead; } });
  }
  sameArea(a, b) { return areaOf(a) === areaOf(b); }
  everyone() { return [this.playerTarget(), ...this.agents.filter((a) => a.alive)]; }
  panickedNear(ag) {
    let best = null, bd = 90;
    for (const o of this.everyone()) {
      if (o === ag || !o.alive || !o.isPanicking() || !this.sees(ag, o)) continue;
      const d = Math.hypot(o.x - ag.x, o.y - ag.y); if (d < bd) { bd = d; best = o; }
    }
    return best;
  }
  // nearest living employee; a breacher (anyArea) looks across the whole facility but prefers its own area
  victimNear(ag, r, anyArea = false) {
    let best = null, bd = r;
    for (const o of this.everyone()) {
      if (o === ag || !o.alive) continue;
      if (o.isPlayer && this.state.working === "entering") continue;
      if (!this.sees(ag, o)) continue;   // only what it can see
      const same = this.sameArea(ag, o); if (!same && (!anyArea || floorOf(o) !== floorOf(ag))) continue;
      const d = Math.hypot(o.x - ag.x, o.y - ag.y) + (same ? 0 : 400); if (d < bd) { bd = d; best = o; }
    }
    return best;
  }
  randomPointIn(area) { return randomPointIn(area); }
  randomSpotAnywhere(p) { return randomSpotOnFloor(floorOf(p || this.player)); }

  // ---- NPC work ----
  canOrder(ag, u) { return ag && !ag.isGuest && ag.alive && !ag.panic && ag.state !== "work" && ((ag.m.dept || 0) === u.slot.floor || this.cmdLevel("joint") > 0) && this.workable(u) && this.started; }
  // an NPC still walking to the unit can be called off so someone else takes the work (fan rule)
  canTakeOver(u) {
    if (this.isClient) return !!u?.takeable;
    const ag = u?.user; return !!ag && ag !== "me" && !ag.isGuest && ag.alive && !ag.panic && ag.task?.kind === "work" && ag.state !== "work";
  }
  takeOver(u, by = "me") {
    if (this.isClient) { this.cmd("takeover", { unit: u.i }); return true; }
    if (!this.canTakeOver(u)) return false;
    const ag = u.user;
    ag.task = null; ag.path = []; ag.onArrive = null; ag.state = "idle"; ag.lastWork = this.time.now; ag.goHome();
    u.user = null; u.freeSince = this.time.now;
    this.ui.log(`${by === "me" ? this.G.employee.name : by.name}: ${ag.name} 직원의 ${u.data.name_ko} 작업을 취소시키고 대신 맡았다.`, "dim");
    this.ui.renderHud();
    return true;
  }
  orderNpc(u, id, workId) {
    if (this.isClient) { this.cmd("order", { unit: u.i, id, workId }); return true; }
    const ag = this.agentOf(id);
    if (!this.canOrder(ag, u)) return false;
    this.deployDone = true;
    u.user = ag; ag.task = { kind: "work" };
    if (!u.melt) this.bumpMeltdown();
    const w = WORKS.find((x) => x.id === workId);
    this.ui.log(`${ag.name} 직원에게 ${u.data.name_ko} ${w.ko} 작업 지시.`);
    ag.go(u.slot.workSpot, () => this.npcRunWork(u, ag, workId));
    this.ui.renderHud();
    return true;
  }
  npcRunWork(u, ag, workId) {
    if (!ag.alive || ag.panic) { if (u.user === ag) u.user = null; return; }
    if (this.onEnterUnit(u, ag, workId)) return;
    ag.state = "work"; ag.task = null; ag.facing = 1;
    const D = u.data, a = u.st, max = D.pe_box_max, melt = !!u.melt;
    // NPCs act the work out (staff.actWork); each box rolls the success rate at an average pace
    const { rate } = this.workRate(ag.m, u, workId);
    const tick = Math.round(tickMs(ag.m, a, D) * NPC_BOX_TICKS);
    const w = WORKS.find((x) => x.id === workId);
    const job = ag.work = { u, workId, pe: 0, i: 0, melt, cells: new Array(max).fill(0) };
    u.workInfo = { unit: u.i, abno: D.name_ko, who: ag.name, name: w.ko, wid: workId, pe: 0, ne: 0, max, rate, left: tick * max, melt, flavor: "", cells: job.cells };
    u.workEnd = this.time.now + tick * max;
    job.ev = this.time.addEvent({ delay: tick, repeat: max - 1, callback: () => {
      if (ag.state !== "work") return;
      const ok = Math.random() < rate && !behaviorOf(D)?.boxFail?.(this, u, ag);
      if (ok) { job.pe++; job.cells[job.i] = 1; this.spawnPeBox(u); behaviorOf(D)?.peBox?.(this, u, ag); }
      else { job.cells[job.i] = -1; this.workHurt(u, ag); }
      job.i++;
      if (u.workInfo) { u.workInfo.pe = job.pe; u.workInfo.ne = job.i - job.pe; }
      if (ag.state === "work" && job.i >= max) this.finishNpcWork(ag, false);
    } });
  }
  npcWorkInterrupted(ag) { if (ag.work) this.finishNpcWork(ag, true); }
  finishNpcWork(ag, interrupted) {
    const job = ag.work; if (!job) return;
    ag.work = null; job.ev?.remove();
    ag.lastWork = this.time.now;
    const died = this.finishWork(job.u, job.workId, job.pe, interrupted, job.melt, ag);
    if (!died && ag.state === "work") { ag.state = "idle"; ag.goHome(); }
  }
  // 자율 관리 (per abnormality, off by default): idle NPCs who take part (자율 관리 참여) work the units it is on for,
  // melting ones first. Nothing else is worked without an order — a meltdown included.
  // NPCs only work in their own department (floor), and not while an abnormality is loose on it
  toggleAutoManage(u) { if (!u?.st) return; u.st.autoManage = !u.st.autoManage; this.ui.log(`${u.data.name_ko}: 자율 관리 ${u.st.autoManage ? "켬" : "끔"}`, "dim"); this.save(); }
  updateAutoWork(time) {
    if (!this.deployDone || time < (this.recallUntil || 0)) return;
    const free = this.units.filter((u) => u.st?.autoManage && this.workable(u) && !(this.state.unit === u));
    for (const u of this.units) if (!free.includes(u)) u.freeSince = 0;
    if (!free.length) return;
    for (const u of free) if (!u.freeSince) u.freeSince = time;
    free.sort((a, b) => (b.melt ? 1 : 0) - (a.melt ? 1 : 0));
    for (const u of free) {
      const f = u.slot.floor;
      if (time - u.freeSince < (u.melt ? 2500 : AUTO_DELAY)) continue;
      if (!u.melt && Phaser.Math.Distance.Between(this.player.x, this.player.y, u.slot.console.x, u.slot.console.y) < 30) continue;
      if (this.breachers.some((b) => b.alive && floorOf(b) === f)) continue;
      const pool = (this.npcs || []).filter((ag) => (ag.m.dept || 0) === f && ag.alive && (ag.state === "idle" || (ag.state === "move" && ag.wandering)) && !ag.task && !ag.panic && ag.m.auto !== false && ag.sp >= maxSp(ag.m) * 0.5 && ag.hp >= maxHp(ag.m) * 0.5);
      if (!pool.length) continue;
      pool.sort((p, q) => p.lastWork - q.lastWork);
      // the first rested NPC for whom this unit is safe enough gets the best work it knows of
      for (const ag of pool) { const plan = this.npcPlanWork(ag, u); if (plan) { this.orderNpc(u, ag.id, plan); return; } }
    }
  }
  // a colleague to stand and chat with: same department, free, nearby (clerks only now and then)
  chatPartner(ag) {
    const now = this.time.now;
    const ok = (b) => b !== ag && b.alive && !b.panic && !b.task && !b.chat && b.state !== "work" && (b.state === "idle" || b.wandering) && b.dept?.() === ag.dept()
      && Math.hypot(b.x - ag.x, b.y - ag.y) < 80 && now > (b.chatCd || 0) && (!b.isClerk || Math.random() < 0.25);
    const c = this.agents.filter((b) => !b.peer && ok(b)).sort((a, b) => Math.hypot(a.x - ag.x, a.y - ag.y) - Math.hypot(b.x - ag.x, b.y - ag.y))[0];
    if (c) ag.chatCd = c.chatCd = now + 15000;
    return c || null;
  }
  // ---- NPC decision rules (one place each, so new abnormalities/research can extend them) ----
  // works an abnormality's rules make lethal for this employee (null = the whole unit is off-limits)
  npcBannedWorks(e, u, ag = null) {
    const banned = new Set(), D = u.data;
    for (const b of allBehaviors()) if (b.anyNpcRules && b.anyNpcRules(this, e, u, banned, ag) === false) return null;
    const b = behaviorOf(D); if (b?.npcRules && b.npcRules(this, e, u, banned) === false) return null;
    for (const w of D.npcAvoid || []) banned.add(w);   // data hook: abnormalities can list works NPCs should never pick
    return banned;
  }
  // share of max SP the entry fear would cost (original table)
  expectedFear(e, D) {
    const diff = (RISK_LV[D.risk] || 1) - lvOf(e); if (diff < 1) return 0;
    return [0, 0.1, 0.3, 0.6, 1][Math.min(4, diff)];
  }
  // success estimate from what the facility knows: a known preference gives the real rate, unknown works look average
  npcEstimate(e, u, workId) {
    if (u.st.info.pref[workId]) return successRate(e, u.st, u.data, workId).rate;
    const all = WORKS.map((w) => successRate(e, u.st, u.data, w.id).rate);
    return all.reduce((a, b) => a + b, 0) / all.length;
  }
  npcPlanWork(ag, u) {
    const e = ag.m, banned = this.npcBannedWorks(e, u, ag); if (!banned) return null;
    if (ag.sp - this.expectedFear(e, u.data) * maxSp(e) < maxSp(e) * 0.35 && !u.melt) return null;   // too frightening right now
    let best = null, br = -1;
    for (const w of WORKS) { if (banned.has(w.id)) continue; const r = this.npcEstimate(e, u, w.id) + Math.random() * 0.03; if (r > br) { br = r; best = w.id; } }
    return best;
  }
  // a visible body on this NPC's floor nobody is carrying yet
  corpseFor(ag) { return (this.corpses || []).find((c) => this.canCarry(c) && !c.carrier && !c.claimed && floorOf(c) === floorOf(ag) && this.sees(ag, c)) || null; }
  nearestElevator(p) { return ELEVATORS.filter((e) => e.floor === floorOf(p)).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0]; }
  // weapon hits from the local player or a remote player: suppress panicking colleagues, hurt breachers;
  // a murderous attacker hurts colleagues too
  // a wall, a lift shaft or a shut unit door at this point
  blockedAt(x, y) {
    if (opaqueAt(x, y)) return true;
    for (const u of this.units) { const d = u.slot.door; if (Math.abs(x - d.x) < 9 && Math.abs(y - d.y) < 7) return !u.doorOpen; }
    return false;
  }
  pathClear(a, b) { const d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.ceil(d / 3); for (let i = 1; i < n; i++) { const t = i / n; if (this.blockedAt(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)) return false; } return true; }
  // how far a shot from `a` flies along (dx, dy) before something solid, up to `reach`
  rayReach(a, dx, dy, reach) { for (let d = 3; d < reach; d += 3) if (this.blockedAt(a.x + dx * d, a.y + dy * d)) return d; return reach; }
  playerHits() {
    const e = this.G.employee;
    this.hitsFrom({ x: this.player.x, y: this.player.y, facing: this.facing, wp: WEAPONS[e.weapon], dmg: weaponDmg(e), murder: this.state.panic?.type === "fortitude", self: this.playerTarget(), name: e.name, who: "me", dir: this.fpDir?.() });
  }
  // the point a blow shows at: the target's surface on the attacker's side — for my own blows at eye height, where I am looking
  impactPoint(src, t, mine) { const dx = t.x - src.x, dy = t.y - src.y, d = Math.hypot(dx, dy) || 1, back = Math.min(d * 0.6, mine ? 9 : 7); return { x: t.x - (dx / d) * back, y: t.y - (dy / d) * back, h: mine ? 20.2 : 14 }; }
  hitsFrom(src) {
    const reach = (src.wp.reach || 16) * (src.reachMul || 1), side = src.side ?? 10;
    const d3 = src.dir;   // first person: the same reach box, turned toward where the attacker looks
    // an escaped abnormality has bulk: a blow reaches it at its surface (BODY nearer than its centre), so nobody has to stand inside it
    let inReach = (o) => { const dx = o.x - src.x, dy = o.y - src.y, body = o.isBreacher ? BR_BODY : 0; if (src.around) return Math.hypot(dx, dy) <= reach + body; if (d3) { const al = dx * d3.x + dy * d3.y, sd = Math.abs(dx * d3.y - dy * d3.x); return al >= -3 && al <= reach + body && sd <= side + body * 0.5; } return !(Math.abs(dy) > 10 || Math.abs(dx) > reach || (Math.abs(dx) > 3 && Math.sign(dx) !== src.facing)); };
    // nothing lands through a wall or a shut containment door (its window is glass: seen through, not struck through)
    { const reachOk = inReach; inReach = (o) => reachOk(o) && this.pathClear(src, o); }
    let landed = false; const hitBrs = [], hitEmps = [];
    // the cut itself (PixelFX impacts/lc-slash, tinted with the weapon's colour and turned to the move)
    const SL = { diagR: [-0.6, 1], diagL: [0.6, 0], sweepR: [0, 1], sweepL: [0, 0], spin: [0, 0, 1.7], cross: [-0.5, 1, 1.4], iai: [0.15, 0, 1.6], overhead: [-1.5708, 0], iaiDown: [-1.5708, 0, 1.5], slam: [-1.5708, 0, 1.3], quake: [-1.5708, 0, 1.5], rise: [1.5708, 0], flick: [-0.9, 1, 0.7], flickL: [0.9, 0, 0.7] }[src.anim];
    if (SL && src.trail != null) { const dx = d3 ? d3.x : src.facing, dy = d3 ? d3.y : 0, far = src.around ? 0 : Math.min(reach * 0.75, 14); this.playFx("slash", src.x + dx * far, src.y + dy * far, { c: src.trail, r: SL[0], flip: !!SL[1], k: (SL[2] || 1) * (src.big ? 1.25 : 1), mine: src.who === "me" }); }
    const mine = src.who === "me";
    for (const br of this.breachers) if (br.alive && inReach(br)) { const ip = this.impactPoint(src, br, mine);
      if (mine && SL && src.trail != null) this.playFx("slash", ip.x, ip.y, { c: src.trail, r: SL[0], flip: !!SL[1], h: ip.h, a: 0.3 * (SL[2] || 1) * (src.big ? 1.2 : 1), local: true });   // my cut, marked on the body where it landed
      if (src.big && src.trail != null) this.playFx("finisher", ip.x, ip.y, { c: src.trail, k: 1.2, h: ip.h, a: mine ? 0.46 : 0 }); this.playFx("hit", ip.x, ip.y, { v: src.wp.type, flip: src.facing < 0, h: ip.h, a: mine ? (src.big ? 0.26 : 0.19) : 0 }); br.hit(Phaser.Math.Between(...(src.dmg || src.wp.dmg)), src.wp.type, src.self, { big: src.big, dir: d3 }); hitBrs.push(br); this.markAttack(src.who || src.self); landed = true; this.cue(src.big ? "finisher" : "hit"); if (src.who === "me") { this.shake(src.big ? 0.75 : 0.35); this.hitAt = this.time.now; this.hitBig = !!src.big; if (src.big) this.view3d?.flash(src.trail, 0.22); } }
    if (src.anim === "shot") { const dx = d3 ? d3.x : src.facing, dy = d3 ? d3.y : 0, tb = hitBrs.sort((a, b) => Math.hypot(a.x - src.x, a.y - src.y) - Math.hypot(b.x - src.x, b.y - src.y))[0], free = tb ? 0 : this.rayReach(src, dx, dy, reach), ex = tb ? tb.x : src.x + dx * free, ey = tb ? tb.y : src.y + dy * free, c = src.trail ?? 0xffe08a;
      this.fx3("tracer", src.x + dx * 9, src.y + dy * 9, { x2: Math.round(ex), y2: Math.round(ey), c, mine: src.who === "me" }); if (tb || free < reach - 1) this.playFx("splash", ex - dx * (tb ? 5 : 1.5), ey - dy * (tb ? 5 : 1.5), { c }); }   // on the target, or on the wall that stopped it
    if (hitBrs.length) this.onWeaponHit(src.who === "me" ? "me" : src.self, hitBrs, src.big);
    if (hitBrs.length && src.tremorHit) { const at = src.who === "me" ? "me" : src.self; for (const b of hitBrs) this.addStatus(b, "tremor", src.tremorHit.target, src.self); this.addStatus(at, "tremor", src.tremorHit.self, null); }
    if (hitBrs.length && src.burst) this.tremorBurst(src.who === "me" ? "me" : src.self, hitBrs);
    // employees: a sane attacker only affects panicking colleagues (WHITE/BLACK restore SP, RED/PALE hurt); a murderer hurts anyone
    for (const o of this.everyone()) {
      if (o === src.self || !o.alive || !inReach(o)) continue;
      const panicking = o.isPlayer ? !!this.state.panic : !!o.panic;
      if (!src.murder && this.spellbound(o)) { this.rouse(o, src.who === "me" ? "me" : src.name); this.markAttack(src.who || src.self); landed = true; continue; }   /* a blow wakes a captive and does no harm */
      if (!panicking && !src.murder) continue;
      this._shieldBlocked = false; this.hitEmployee(o, src.wp.type, Phaser.Math.Between(...(src.dmg || src.wp.dmg)), src.wp.risk, !src.murder, src.name);
      this.markAttack(src.who || src.self); landed = true; if (!this._shieldBlocked) hitEmps.push(o);   // a blow the shield took whole carries no 출혈 · 침잠
    }
    if (hitEmps.length) this.statusOnHit(src.who === "me" ? "me" : src.self, hitEmps, this.stageOf(src.who === "me" ? "me" : src.self));   // 출혈 · 침잠 take on people too
    if (landed) this.attackPerks(src.self);   // one roll per swing
  }

}
