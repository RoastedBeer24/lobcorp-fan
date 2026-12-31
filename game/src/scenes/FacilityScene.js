import Phaser from "phaser";
import UI from "../ui/ui.js";
import { WorkAction, pickPhrase, START_PHRASE } from "../game/workact.js";
import { newGame, loadGame, saveGame, clearGame, loadSettings, saveSettings, randomName, getSlot, setSlot, slotInfo, SLOTS } from "../game/save.js";
import { drawEmployee, previewURL, randomLook } from "../game/sprites.js";
import { Agent } from "./staff.js";
import { Breacher } from "./breach.js";
import { T, MAP, UNIT_SLOTS, SPAWN, END_TERM, areaOf, randomPointIn, pathTo, FLOORS, FLOOR_H, DEPTS, ELEVATORS, FLOOR_RECT, MAIN_F, CTRL_F, IDLE_F, REGEN_POS, FURNITURE, ABNO_RADIUS, MAP_W,
  floorOf, isToolSlot, randomSpotOnFloor, FLOOR_UP, CMD_UP, INFO_UP, upTable, unitOfArea, DEPT_BUFF, LEADER_MULT, deptCapBase, canSee, sightPolygon } from "./layout.js";
import { setSpeed, getSpeed, setBackgroundKeep } from "../game/clock.js";
import { employeeSight, abnoSight } from "../game/sight.js";
import { ABNOS, EXTRACT_POOL, GIFT_DEFS } from "../data/abnos.js";
import { hostMethods } from "../net/host.js";
import { setupTouch } from "../ui/touch.js";
import { clientMethods } from "../net/client.js";
import { mixin } from "./mixin.js";
import { Dialogue } from "./sys/dialogue.js";
import { AiDialogue } from "./sys/ai-dialogue.js";
import { REGEN_MS, REGEN_AMOUNT, MELTDOWN_MS, LOCKDOWN_MS, AUTO_DELAY, HEART_MIN_MS, SFX, inRect, ROMAN, FXDEF, HIT_TYPES, AURAS, PANIC_FX, fxKeys } from "./consts.js";
import { Departments } from "./sys/departments.js";
import { Abnormalities } from "./sys/abnormalities.js";
import { Perception } from "./sys/perception.js";
import { Work } from "./sys/work.js";
import { Combat } from "./sys/combat.js";
import { Personnel } from "./sys/personnel.js";
import { Npc } from "./sys/npc.js";
import { Report } from "./sys/report.js";
import { Extraction } from "./sys/extraction.js";
import { Radio } from "./sys/radio.js";
import { Clerks } from "./sys/clerks.js";
import { ToolsFx } from "./sys/toolsfx.js";
import { Moves } from "./sys/moves.js";
import { View3D } from "../view3d/view.js";

import {
  WORKS, WEAPONS, SUITS, RESULT_KO, RISK_LV, maxHp, maxSp, successRate, tickMs, obsLevel, resultOf, statGain,
  damageTaken, moveSpeed, attackCd, panicType, PANIC, quotaFor, meltdownMax, rankOf, rankNum, meetsReq,
  STATS, rankIndex, workDifficulty, SKILL_BONUS, MELTDOWN_RATE, MELTDOWN_DMG, MELTDOWN_BONUS_PE, lobBase, dayGrade,
  HIRE_COST, CUSTOM_COST, DEPT_MAX, LEVEL_MIN, levelUpCost, eff, lvOf, ranksOf, RANKS, BREACH_PENALTY, giftDef, perksOf, egoUnlockLevel, weaponDmg,
} from "../game/rules.js";


export const REGEN_PERIOD = REGEN_MS;
export const LAYOUT = { SPAWN, T, UNIT_SLOTS, ELEVATORS };

export default class FacilityScene extends Phaser.Scene {
  constructor() { super("facility"); }

  preload() {
    for (const k of SFX) this.load.audio(k, `assets/sfx/${k}.mp3`);
  }

  create() {
    this.started = false;
    this.settings = loadSettings();
    this.state = { working: false, panic: null, dead: false, unit: null };
    this.facing = 1;
    this.meltdown = { gauge: 0, max: 4, level: 1, pending: 0 };
    this.units = []; this.breachers = [];
    this.buildMap();
    this.buildUnitSlots();
    this.buildPlayer();
    // the game is seen in first person (view3d); Phaser keeps the rules, timers and collisions and draws nothing
    this.view3d = new View3D(this); this.cameras.main.setVisible(false);
    this.ui = new UI(this);
    setupTouch(this);
    this.workAct = new WorkAction(this);
    this.applySettings();
    this.showTitle();
  }

  // ================= session / save =================
  showTitle() {
    this.started = false; setSpeed(1);
    this.ui.showTitle(!!loadGame(), () => this.startSession(loadGame()), () => this.newInSlot(), () => this.ui.openJoin());
  }
  // a new employee goes into the current slot if it is empty, else the first empty one; all full → the save window
  newInSlot(n) {
    if (n == null) {
      if (slotInfo(getSlot())) { const free = [...Array(SLOTS)].map((_, i) => i + 1).find((i) => !slotInfo(i)); if (!free) return this.ui.openSaves(true); n = free; }
      else n = getSlot();
    }
    setSlot(n); this.ui.forceClose(); this.ui.hideTitle();
    this.ui.openCreate((name, look, stats) => { clearGame(); const g = newGame(name, look, stats); saveGame(g); this.startSession(g); });
  }

  startSession(g) { this.G = g; this.ui.hideTitle(); this.beginDay(); }

  beginDay() {
    const e = this.G.employee;
    this.dayBegunAt = this.time.now;
    e.effects = (e.effects || []).filter((fx) => !fx.day);   // day-long effects end
    for (const m of Object.values(this.G.guests || {})) if (m?.effects) m.effects = m.effects.filter((fx) => !fx.day);   // (a guest's too: 살갗 예언)
    this.orbs = [];
    this.clearDayBoosts();   // 오래전의 믿음과 약속 boosts last one day
    e.hp = maxHp(e); e.sp = maxSp(e);
    this.G.pendingGains = {};
    this.daySnapshot = JSON.stringify(this.G);
    this.dayEnergy = 0;
    this.dayStats = this.newDayStats(); this.dayToken = (this.dayToken || 0) + 1;
    this.meltdown = { gauge: 0, max: meltdownMax(this.G.day), level: 1, pending: 0 };
    document.getElementById("stage").classList.remove("alarm");
    this.state = { working: false, panic: null, dead: false, unit: null };
    this.regen = new Array(FLOORS).fill(0); this.deployDone = false; this.feared = new Set(); (this.corpses || []).forEach((c) => c.mark?.destroy()); this.corpses = []; this.carrying = null; this.votes = {}; this.voteRounds = null; this.heartHeld = null;
    this.breachers.forEach((b) => b.destroy()); this.breachers = [];
    this.clearRadio();
    this.buildUnits();
    this.refreshFloors();
    this.applySpeed();
    this.refreshDeptBuffs();
    this.player.body.enable = true;
    this.player.body.reset(SPAWN.x, SPAWN.y);
    this.refreshStaff();
    this.wiped = new Set(); this.spawnClerks();   // 사무직: 5 per open department, every morning
    this.resetGuestsForDay?.();
    this.memoRanks();
    this.started = true;
    this.sfx("day_start");
    this.ui.log(`<b class="amber">${this.G.day}일차</b> 업무 시작. 목표 에너지 ${this.quota()}.`);
    this.hint("start"); this.hint("regen"); this.hint("deploy");
    this.ui.renderHud();
    saveGame(this.G);
  }

  quota() { return quotaFor(this.G.day); }
  save() { saveGame(this.G); }
  toTitle() { if (this.isClient) return this.leaveRoom(); this.closeRoom?.(); this.save(); this.showTitle(); }
  retryDay() { if (this.isClient) return; this.G = JSON.parse(this.daySnapshot); this.beginDay(); }

  endDay() {
    if (this.toolsEndDay()) return;   /* (a tool still worn killed me: no day end) */
    this.started = false;
    // the day can end in almost any situation once the quota is met (original): tidy up meltdowns, breaches, tools
    this.meltdown.pending = 0;
    if (this.heartHeld) this.returnHeart(this.heartHeld.who, true);
    for (const u of this.units) { if (u.melt) this.clearMeltdown(u, false); u.lock = 0; }
    this.agents.forEach((ag) => { if (ag.work) this.finishNpcWork(ag, true); if (ag.panic) ag.endPanic(false); });
    const breaching = this.breachers.filter((b) => b.alive);
    const penalty = breaching.reduce((s, b) => s + (BREACH_PENALTY[b.data.risk] || 0), 0);
    breaching.forEach((b) => { b.destroy(); b.unit.breach = null; });
    this.clearRadio();
    this.breachers = [];
    this.refreshAlarm();
    this.ui.hideResult();
    // growth is applied the moment a work ends (fan rule); the report shows today's change
    const e = this.G.employee, gains = { ...this.G.pendingGains };
    const before = Object.fromEntries(Object.entries(e.stats).map(([k, v]) => [k, v - (gains[k] || 0)]));
    this.G.pendingGains = {};
    for (const m of this.G.staff) m.pending = {};
    // LOB points (original): base by day × grade from the share of living employees, minus breach penalties
    const guests = this.guestMap ? [...this.guestMap.values()] : [];
    const total = 1 + this.G.staff.length + guests.length, alive = (this.state.dead ? 0 : 1) + this.G.staff.filter((m) => !m.dead).length + guests.filter((g) => g.alive).length;
    const { grade, mult } = dayGrade(alive / total);
    const base = lobBase(this.G.day);
    const lob = penalty === Infinity ? 1 : Math.max(0, base * mult - penalty);
    this.G.lob += lob;
    const dead = this.G.staff.filter((m) => m.dead);
    this.G.staff = this.G.staff.filter((m) => !m.dead);   // the dead don't come back (original)
    for (const fl of this.G.floors) if (fl.leader != null && !this.memberOf(fl.leader)) fl.leader = null;   // a dead 팀장 leaves the post
    // next day's abnormality selection (original odds by day: sys/extraction.js)
    this.voteRounds = this.rollSelection(this.G.day + 1); this.votes = {};
    this.save();
    this.sfx("result_good");
    const report = this.dayReport();
    const lobSum = { base, grade, mult, penalty: penalty === Infinity ? "전부" : penalty, gained: lob, total: this.G.lob, alive, staff: total };
    this.guestsDayEnd?.(lobSum, dead.map((m) => m.name), report);
    this.ui.openDayEnd({ day: this.G.day, energy: this.dayEnergy, quota: this.quota(), works: this.dayStats.works, results: this.dayStats.results, gains, before, after: { ...e.stats },
      lob: lobSum, dead: dead.map((m) => m.name), sel: this.selectionView(), report });
  }

  nextDay() {
    if (this.isClient) return;
    const placed = this.applySelection();
    this.G.day++; this.beginDay();
    for (const id of placed) { const a = ABNOS[id]; this.ui.log(`새 환상체 수용 — <b>${a.name_ko}</b> (${a.code} · ${a.risk}${a.tool ? " · 도구형" : ""})`, "amber"); }
  }
  // first empty unit on an unlocked department floor; tool abnormalities only go into tool units
  freeSlot(tool) { return this.G.units.findIndex((x, i) => x === null && this.floorUnlocked(Math.floor(i / 4)) && isToolSlot(i) === tool); }
  floorUnlocked(f) { return !!this.G?.floors?.[f]?.unlocked; }
  ensureAbnoState(id) { if (!this.G.abno[id]) this.G.abno[id] = { works: 0, uniquePE: 0, info: { basic: false, pref: {}, tips: {}, escape: false } }; return this.G.abno[id]; }

  applySettings() {
    saveSettings(this.settings);
    this.sound.volume = this.settings.master;
    this.bindKeys?.();
  }

  sfx(key, channel = "sfx", vol = 1) {
    if (!this.cache.audio.exists(key)) return;
    this.sound.play(key, { volume: (channel === "ui" ? this.settings.ui : this.settings.sfx) * vol });
  }


  // collisions only: walls from the tile map, furniture from layout.FURNITURE (the 3D view draws both from the same data)
  buildMap() {
    this.walls = this.physics.add.staticGroup(); this.furniture = this.physics.add.staticGroup();
    const solid = (group, x, y, w, h) => { const z = this.add.zone(x, y, w, h); this.physics.add.existing(z, true); group.add(z); return z; };
    this.mapW = MAP[0].length * T; this.mapH = MAP.length * T;
    for (let y = 0; y < MAP.length; y++) for (let x = 0; x < MAP[0].length; x++) if (MAP[y][x] === "#" || MAP[y][x] === "E") solid(this.walls, x * T + T / 2, y * T + T / 2, T, T);
    for (let f = 0; f < FLOORS; f++) for (const it of FURNITURE(f)) solid(this.furniture, it.x, it.y - it.d / 2, it.w, it.d);
  }

  // every unit's door is a solid while it is shut
  buildUnitSlots() {
    this.slotVis = UNIT_SLOTS.map((sl) => { const doorBody = this.add.zone(sl.door.x, sl.door.y, T, T); this.physics.add.existing(doorBody, true); return { doorBody }; });
  }

  // runtime unit objects for today's abnormalities
  buildUnits() {
    this.units = UNIT_SLOTS.map((slot, i) => {
      const id = this.G.units[i] || null, data = id ? ABNOS[id] : null, v = this.slotVis[i];
      const u = { i, slot, v, id, data, st: id ? this.ensureAbnoState(id) : null, cd: 0, user: null, melt: null, lock: 0, penalty: 0,
        qli: data?.qliphoth_max ?? null, breach: null, workInfo: null, workEnd: 0, freeSince: 0, cocoons: 0, doorOpen: false };
      return u;
    });
    this.interactables = [
      ...this.units.map((u) => ({ id: "console", unit: u, x: u.slot.console.x, y: u.slot.console.y, r: 18, label: u.data ? `격리실 단말기 — ${u.data.name_ko}` : u.slot.tool ? "빈 격리실 (도구형)" : "빈 격리실" })),
      ...ELEVATORS.map((el) => ({ id: "elevator", el, x: el.x, y: el.y, r: 18, label: `엘리베이터 — ${el.floor + 1}층 ${DEPTS[el.floor].name}` })),
      { id: "endday", x: END_TERM.x, y: END_TERM.y + 10, r: 18, label: "관제실 단말기 — 인사 관리 · 업무 종료" },
    ];
  }
  unitOf(i) { return this.units[i]; }
  activeUnits() { return this.units.filter((u) => u.data); }

  buildPlayer() {
    this.player = this.add.zone(SPAWN.x, SPAWN.y, 10, 10); this.physics.add.existing(this.player);   // 10 × 10: keeps the first-person camera clear of walls
    this.physics.add.collider(this.player, this.walls);
    this.physics.add.collider(this.player, this.furniture);
    this.slotVis.forEach((v, i) => this.physics.add.collider(this.player, v.doorBody, null, () => this.doorClosed(this.units[i])));
    this.swing = null; this.lastSwing = 0;
  }

  lookURL(suit) { const e = this.G.employee; return previewURL(e.look, suit || e.suit, e.gifts, 4, e.armorStage || 0); }

  refreshFloors() { this.ui?.renderHud?.(); }


  bindKeys() {
    const kb = this.input.keyboard;
    if (this.keyObjs) Object.values(this.keyObjs).forEach((k) => kb.removeKey(k, true));
    const K = Phaser.Input.Keyboard.KeyCodes, s = this.settings.keys;
    const add = (name) => kb.addKey(K[name] ?? name, false); // no capture, so typing in inputs still works
    this.keyObjs = {};
    for (const [act, name] of Object.entries(s)) this.keyObjs[act] = add(name);
    for (const a of ["UP", "DOWN", "LEFT", "RIGHT"]) this.keyObjs["arrow" + a] = add(a);
    const typing = () => /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName || "");
    this.keyObjs.interact.on("down", () => !typing() && this.interact());
    // Shift: a short press dodges, holding it runs (toggle mode: a long press switches running on and off)
    this.keyObjs.run.on("down", () => { this._runDown = performance.now(); });
    this.keyObjs.run.on("up", () => { const t0 = this._runDown; this._runDown = 0; if (typing() || !t0) return; if (performance.now() - t0 < 200) this.startDash(); else if (this.settings.runMode === "toggle") this.runOn = !this.runOn; });
    this.keyObjs.reload?.on("down", () => !typing() && this.reload());
    if (!this._altGuard) {   // a lone Alt focuses the browser menu on Windows: keep it for the game while playing
      this._altGuard = true;
      for (const ev of ["keydown", "keyup"]) window.addEventListener(ev, (e) => { if (e.key === "Alt" && this.started && !typing()) e.preventDefault(); });
    }
    this.keyObjs.equip.on("down", () => { if (!typing() && this.canAct()) { this.sfx("ui_click", "ui"); this.ui.openEquip(); } });
    this.keyObjs.info.on("down", () => { if (!typing() && this.canAct()) { this.sfx("ui_click", "ui"); this.ui.openEmployee(); } });
    this.keyObjs.menu.on("down", () => {
      if (this.ui.capturing || typing()) return;
      if (this.ui.modalOpen) { this.ui.close(); return; }
      if (this.started) this.ui.openPause();
    });
  }


  // ================= interaction =================
  canAct() { return this.started && !this.ui.modalOpen && !this.ui.consoleOpen && !(this.time.now < (this.state.heldUntil || 0)) && !this.state.panic && !this.state.dead && !this.state.captive && !this.state.asleep; }
  near(o) { return Phaser.Math.Distance.Between(this.player.x, this.player.y, o.x, o.y) < o.r; }
  nearest() {
    const cs = (this.isClient ? this.netCorpses || [] : (this.corpses || []).filter((c) => this.canCarry(c))).filter((c) => !c.carrier && !c.carried)
      .map((c) => ({ id: "corpse", c, x: c.x, y: c.y, r: 14, label: `${c.name}의 시체 — 들기 (엘리베이터로 옮겨 처리)` }));
    const ts = this.talkTargets().filter((a) => a.state !== "work" && !a.panic && Math.hypot(a.x - this.player.x, a.y - this.player.y) < 15)
      .map((a) => ({ id: "talk", ag: a, x: a.x, y: a.y, r: 15, label: `${a.isClerk || a.kind === "clerk" ? "사무직 " : ""}${a.name}에게 말 걸기` }));
    return cs.find((o) => this.near(o)) || this.interactables.find((o) => this.near(o)) || ts[0];
  }
  isCarrying() { return this.isClient ? !!this.netCarry : !!this.corpses?.some((c) => c.carrier === "me"); }
  cooldownLeft(u) { return u ? Math.max(0, Math.max(u.cd, u.lock) - this.time.now) : 0; }
  roomBusyBy(u) {
    if (!u) return null;
    if (this.isClient) return u.busy || null;
    if (u.breach) return "탈출 중";
    return u.user && u.user !== "me" ? u.user.name : null;
  }
  workable(u) { return u && u.data && !u.data.tool && !u.breach && !u.user && this.cooldownLeft(u) <= 0; }
  inRoom(u) { return inRect(this.player, u.slot.rect); } // the door tile counts as inside, so it never closes on someone standing in it
  // closed for anyone outside unless a work is starting; closed behind the worker while the work runs
  doorClosed(u) { if (!u) return true; return this.state.working && this.state.unit === u ? true : !this.inRoom(u); }

  interact(target) {
    if (this.state.dead && this.started) return this.cycleSpectate();   // the dead: the interact key switches who to watch
    if (!this.canAct() || this.state.working) return;
    if (this.isCarrying()) {   // carrying a body: dispose of it at an elevator, or put it down
      this.sfx("ui_click", "ui");
      const atLift = ELEVATORS.some((el) => Math.hypot(el.x - this.player.x, el.y - this.player.y) < 22);
      if (atLift) this.disposeCorpse("me"); else this.dropCorpse("me");
      return;
    }
    const o = target || this.nearest();
    if (!o) return;
    this.sfx("ui_click", "ui");
    if (o.id === "corpse") { this.pickCorpse(o.c, "me"); return; }
    if (o.id === "talk") { this.ui.openTalk(o.ag); return; }
    if (o.id === "console") { if (o.unit.data) this.ui.openConsole(o.unit); else this.ui.log("비어 있는 격리실입니다. 퇴근할 때 다음 환상체를 추출합니다.", "dim"); }
    if (o.id === "endday") this.ui.openControl();
    if (o.id === "elevator") this.ui.openElevator(o.el);
  }

  get workInfo() { const u = this.state.unit && this.state.unit.workInfo ? this.state.unit : this.units.find((x) => x.workInfo); return u ? u.workInfo : null; }
  get agents() { return [...(this.npcs || []), ...(this.clerks || []), ...(this.guestMap ? this.guestMap.values() : [])]; }
  // ================= loop =================
  update(time, delta) {
    // background keep-alive (setting): solo and host keep simulating while the app is hidden; a guest follows the host
    setBackgroundKeep(!!this.settings?.bgKeep && !this.isClient && this.started);
    if (this.isClient) { this.clientUpdate(time, delta); return; }
    if (!this.G) return;
    const { px, py } = this.movePlayer(time);
    this.resolveSolids();
    this.hostTick?.(time);
    this.updateWorld(time, delta, px, py);
  }

  // Nobody walks through anybody: the player is pushed out of other people (4.5 + 4.5), escaped abnormalities and the
  // abnormality in a unit. Doorway tiles are exempt for people, so nobody standing in one can wall a room off.
  resolveSolids() {
    const p = this.player, b = p.body; if (!b?.enable || this.state.dead || !this.started) return;
    const tileAt = (x, y) => MAP[Math.floor(y / T)]?.[Math.floor(x / T)], open = (x, y) => { const c = tileAt(x, y); return c && c !== "#" && c !== "E"; };
    const ch = tileAt(p.x, p.y), row = Math.floor(p.y / T) % FLOOR_H, inDoor = ch === "D" || row === 8 || (row === 4 && Math.floor(p.x / T) === 10);
    let x = p.x, y = p.y;
    const push = (o, r) => { const dx = x - o.x, dy = y - o.y, d = Math.hypot(dx, dy); if (d >= r || floorOf(o) !== floorOf(p)) return; const k = d > 0.01 ? (r - d) / d : 0; x += d > 0.01 ? dx * k : r; y += dy * k; };
    if (!inDoor) for (const a of this.isClient ? this.puppets?.values() || [] : this.agents) if (a.alive !== false && a.state !== "dead" && a.state !== "gone") push(a, 9);
    for (const br of this.isClient ? this.brPuppets?.values() || [] : this.breachers) if (br.alive !== false) push(br, 18);   // room to see it and to swing: blows reach its surface (npc.js BR_BODY)
    for (const u of this.units) if (u.data && !u.breach && !u.data.tool) push(u.slot.abno, (ABNO_RADIUS[u.data.id] || 11) + 5);
    if ((x !== p.x || y !== p.y) && open(x + Math.sign(x - p.x) * 5, y) && open(x, y + Math.sign(y - p.y) * 5)) { const v = b.velocity.clone(); b.reset(x, y); b.setVelocity(v.x, v.y); }
  }

  // local movement + sprite; on a guest, a host-driven state (entering, panic, dead) snaps to the host's position
  movePlayer(time, remote = null) {
    const k = this.keyObjs, body = this.player.body, e = this.G.employee;
    let vx = 0, vy = 0, mul = 1;
    const typing = /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName || "");
    if (remote) { body.setVelocity(0, 0); if (remote.mv !== undefined) { vx = remote.mv ? 0.01 : 0; } }
    else if (this.state.panic && !this.state.dead && this.state.working !== "entering") ({ vx, vy, mul } = this.updatePanic(time));
    else if (this.state.captive && !this.state.dead) ({ vx, vy, mul } = this.captiveMove(time));
    else if (this.canAct() && this.state.working !== "entering" && !typing) {
      const ar = this.settings.arrows;
      vx = (k.right.isDown || (ar && k.arrowRIGHT.isDown) ? 1 : 0) - (k.left.isDown || (ar && k.arrowLEFT.isDown) ? 1 : 0);
      vy = (k.down.isDown || (ar && k.arrowDOWN.isDown) ? 1 : 0) - (k.up.isDown || (ar && k.arrowUP.isDown) ? 1 : 0);
      if (this.touch && (this.touch.x || this.touch.y)) { vx = this.touch.x; vy = this.touch.y; }   // virtual joystick
      if (this.view3d?.active) [vx, vy] = this.view3d.rotateInput(vx, vy);   // first person: forward is where you look
    }
    if ((this.state.captive || this.state.asleep) && !remote) { if (this.atkHeld && !this._capHeld) this.captiveStruggle(); this._capHeld = !!this.atkHeld; }   /* each fresh press pulls against the tree */
    if (this.atkHeld && this.canAct() && (!this.state.working || this.workAct?.cur?.workId === "repression")) {
      // holding the attack button keeps attacking at the weapon's pace (touch button: toward where you face)
      const fd = this.fpDir?.(), tx = fd ? this.player.x + (fd.x >= 0 ? 10 : -10) : this.player.x + this.facing * 10;
      this.startSwing(tx);
    }
    // run: held (default) or toggled (setting) — keyboard and the touch button follow the same mode
    const runKey = this.settings.runMode === "toggle" ? !!this.runOn : !!k.run?.isDown;
    const running = !this.state.panic && (runKey || this.touch?.run) && !typing && (vx || vy);
    if (running) mul *= 1.6;
    if (this.isCarrying()) mul *= 0.6;   // dragging a body
    if (time < (this._cs?.stanceUntil || 0)) mul *= 0.5; else if (time < (this._cs?.guardUntil || 0)) mul *= 0.7;
    this._running = !!running && !remote && body.enable;
    if (this._running) this.runDust(this, this.player.x, this.player.y, this.facing);
    if (!remote && (vx || vy)) this.moveDir = { x: vx, y: vy };
    if (body.enable && this.dash && time < this.dash.until) { body.setVelocity(this.dash.vx, this.dash.vy); }
    else if (body.enable) {
      this.dash = null;
      const v = new Phaser.Math.Vector2(vx, vy).normalize().scale(moveSpeed(e, this.suppressing()) * mul * (this.aiming ? 0.55 : 1) * (time < (this.slowUntil || 0) ? 0.6 : 1) * (time < (this._cs?.whirlUntil || 0) ? 0.5 : 1));   // aiming down the sights: slower
      body.setVelocity(v.x, v.y);
    }
    if (!this.swing) { if (vx > 0.2) this.facing = 1; else if (vx < -0.2) this.facing = -1; }
    const moving = Math.abs(vx) + Math.abs(vy) > 0 || (this.state.working === "entering");
    const px = Math.round(this.player.x), py = Math.round(this.player.y);
    const fl = floorOf(this.spectateTarget() || this.player);
    if (fl !== this.camFloor) { this.camFloor = fl; this.ui.renderHud(); }
    if (this.swing && time - this.swing.start >= this.swing.dur) this.swing = null;
    return { px, py, moving };
  }

  updateWorld(time, delta, px, py) {
    this.placeBubbles(); this.tickMoves(time);
    const sim = this.started && !this.isClient;   // guests only draw what the host simulates
    const dt = Math.min(0.05, delta / 1000);
    if (sim) { this.agents.forEach((ag) => ag.update(time, dt)); this.breachers.forEach((b) => b.update(time, dt)); this.updateAutoWork(time); this.updateRadio(time); this.tickAbnos(time, delta); this.updateFairies(time); }
    for (const u of this.units) {   // a unit's door stands open while someone is in the doorway or being let in
      const at = (o, r) => o.alive !== false && Math.abs(o.x - u.slot.door.x) < 9 && Math.abs(o.y - u.slot.door.y) < r;
      u.doorOpen = (this.state.working === "entering" && this.state.unit === u) || !this.doorClosed(u) || this.agents.some((a) => at(a, 14)) || this.breachers.some((b) => at(b, 16));
    }

    // department main room regenerator (재생로): gauge fills over time, heals everyone inside, resets
    if (sim) {
      for (let f = 0; f < FLOORS; f++) {
        if (!this.floorUnlocked(f)) continue;
        const inv = this.regenInvaded(f); if (inv && !this.deptLevel(2, "regenInvaded")) continue;
        this.regen[f] += inv ? delta / 2 : delta;
        if (this.regen[f] < this.regenMs(f)) continue;
        this.regen[f] = 0;
        const M = MAIN_F(f);
        const [hh0, hs0] = this.regenHeal(), rk = this.recoveryMul(), hh = Math.round(hh0 * rk), hs = Math.round(hs0 * rk);   // 안전팀 clerks: recovery efficiency
        if (inRect(this.player, M) && !this.state.dead) { this.heal(hh, hs); this.ui.log(`재생로 작동 — HP ${hh} · SP ${hs} 회복`, "good"); }
        this.agents.forEach((ag) => { if (inRect(ag, M)) ag.heal(hh, hs); });
      }
      this.updateMeltdown(time, delta);
      this.updateFear();
      this.updateWitness(time);
    } else if (this.isClient) this.clientVisuals(time);
    for (const u of this.units) if (u.workInfo) u.workInfo.left = u.workEnd - time;
    this._panelT = (this._panelT || 0) + delta;
    if (this._panelT > 250) { this._panelT = 0; this.ui.renderWork(this.workInfo); }

    const o = this.canAct() && !this.state.working ? this.nearest() : null;
    if (o) {
      let extra = "";
      if (o.id === "console" && o.unit.data) {
        const cd = this.cooldownLeft(o.unit), busy = this.roomBusyBy(o.unit);
        if (busy) extra = ` <span class="dim">(${busy})</span>`; else if (cd > 0) extra = ` <span class="dim">(작업 불가 ${Math.ceil(cd / 1000)}초)</span>`;
      }
      if (o.id === "elevator") extra = ` <span class="dim">(지금 ${this.myFloor() + 1}층)</span>`;
      if (o.id === "endday") extra = this.dayEnergy >= this.quota() ? ' <span class="good">퇴근 가능</span>' : this.isDeployment() ? ' <span class="amber">배치 단계</span>' : ` <span class="dim">(${this.dayEnergy}/${this.quota()})</span>`;
      this.ui.prompt(`<b>[${this.isMobile ? "상호작용" : this.settings.keys.interact}]</b> ${o.label}${extra}`, () => this.interact(o));
    } else if (this.isCarrying() && this.canAct()) {
      const atLift = ELEVATORS.some((el) => Math.hypot(el.x - this.player.x, el.y - this.player.y) < 22);
      this.ui.prompt(`<b>[${this.isMobile ? "상호작용" : this.settings.keys.interact}]</b> ${atLift ? '<span class="amber">시체 처리 (엘리베이터)</span>' : "시체 내려놓기 <span class=\"dim\">· 엘리베이터에서 처리</span>"}`, () => this.interact());
    } else if (this.state.working === true) {
      this.ui.prompt(`<span class="amber">작업 중</span> — 끝날 때까지 격리실 안에서 자유롭게 움직일 수 있습니다`);
    } else this.ui.prompt(null);
  }
}

mixin(FacilityScene, Moves, Departments, Abnormalities, Perception, Work, Combat, Personnel, Npc, Report, Extraction, Radio, Clerks, ToolsFx, Dialogue, AiDialogue);
Object.assign(FacilityScene.prototype, hostMethods, clientMethods);
