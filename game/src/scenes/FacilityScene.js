import Phaser from "phaser";
import UI from "../ui/ui.js";
import { WorkAction, pickPhrase, START_PHRASE } from "../game/workact.js";
import { newGame, loadGame, saveGame, clearGame, loadSettings, saveSettings, randomName, getSlot, setSlot, slotInfo, SLOTS } from "../game/save.js";
import { drawEmployee, previewURL, randomLook, buildEmpTextures, empFrame } from "../game/sprites.js";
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
    // every weapon's sprite (the clerks' pistol is drawn in code) and every still containment sprite, straight from the data
    for (const w of Object.keys(WEAPONS)) if (w !== "pistol") this.load.image(`w_${w}`, `assets/${w === "baton" ? "baton" : w === "penitence" ? "penitence_weapon" : `w_${w}`}.png`);
    for (const a of new Set(["murderer_breach", "case_back", ...Object.values(ABNOS).filter((D) => !D.anim).map((D) => D.sprite)])) this.load.image(a, `assets/${a}.png`);
    // animated containment sprites (data.anim: frames of w×h in one row)
    this.load.spritesheet("fx_fairies", "assets/fx/fx_fairies.png", { frameWidth: 26, frameHeight: 22 });   // Fairy Festival's care
    this.load.spritesheet("fx_radio_tile", "assets/fx/fx_radio_tile.png", { frameWidth: 16, frameHeight: 16 });   // 1.76 MHz corrupted zones
    for (const D of Object.values(ABNOS)) if (D.anim) this.load.spritesheet(D.sprite, `assets/${D.sprite}.png`, { frameWidth: D.anim.w, frameHeight: D.anim.h });
    this.load.spritesheet("murderer_br", "assets/murderer_br.png", { frameWidth: 36, frameHeight: 33 });   // Forsaken Murderer breach motion (PixelLab)
    this.load.spritesheet("case_glass", "assets/case_glass.png", { frameWidth: 22, frameHeight: 36 });
    this.load.spritesheet("halo", "assets/abno-halo.png", { frameWidth: 64, frameHeight: 64 });
    for (const [n, [, w, h]] of Object.entries(FXDEF)) {
      for (const key of fxKeys(n)) this.load.spritesheet(key, `assets/fx/${key}.png`, { frameWidth: w, frameHeight: h });
    }
    for (const t of PANIC_FX.types) this.load.spritesheet(`fx_panic_${t}`, `assets/fx/fx_panic_${t}.png`, { frameWidth: PANIC_FX.w, frameHeight: PANIC_FX.h });
    for (const a of AURAS) this.load.spritesheet(`fx_aura_${a}`, `assets/fx/fx_aura_${a}.png`, { frameWidth: 26, frameHeight: 34 });
    for (const k of SFX) this.load.audio(k, `assets/sfx/${k}.mp3`);
  }

  create() {
    this.started = false;
    this.settings = loadSettings();
    this.state = { working: false, panic: null, dead: false, unit: null };
    this.facing = 1;
    this.meltdown = { gauge: 0, max: 4, level: 1, pending: 0 };
    this.units = []; this.breachers = [];
    this.makeTextures();
    this.buildMap();
    this.buildUnitSlots();
    this.buildPlayer();
    this.buildLabels();
    this.setupInput();
    // first-person 3D view (default); the top-down 2D view stays as a setting, and automated tests keep 2D unless asked
    const qv = new URLSearchParams(location.search).get("view"), want3d = qv ? qv === "3d" : this.settings.view !== "2d" && !navigator.webdriver;
    if (want3d) import("../view3d/view.js").then((m) => { this.view3d = new m.View3D(this); }).catch((e) => console.error("3D view failed, staying in 2D", e));
    this.setupCamera();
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
    this.refreshLook();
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
    this.fitZoom?.();
    this.bindKeys?.();
  }

  sfx(key, channel = "sfx", vol = 1) {
    if (!this.cache.audio.exists(key)) return;
    this.sound.play(key, { volume: (channel === "ui" ? this.settings.ui : this.settings.sfx) * vol });
  }

  // ================= world =================
  makeTextures() {
    const g = this.add.graphics();
    const tile = (key, draw, w = T, h = T) => { g.clear(); draw(g); g.generateTexture(key, w, h); };
    tile("w_pistol", (g) => { g.fillStyle(0x1e1c28).fillRect(0, 0, 6, 3).fillRect(1, 3, 2, 3); g.fillStyle(0x5a5a68).fillRect(1, 1, 4, 1); }, 6, 6);   // clerks' pistol (직무 교육 강화)
    tile("floor", (g) => { g.fillStyle(0x24252e).fillRect(0, 0, T, T); g.fillStyle(0x2c2d38).fillRect(0, 0, T, 1).fillRect(0, 0, 1, T); });
    tile("floor_c", (g) => { g.fillStyle(0x30323d).fillRect(0, 0, T, T); g.fillStyle(0x3a3c49).fillRect(0, 0, T, 1).fillRect(0, 0, 1, T); g.fillStyle(0x2a2c36).fillRect(7, 7, 2, 2); });
    tile("floor_b", (g) => { g.fillStyle(0x2a2622).fillRect(0, 0, T, T); g.fillStyle(0x34302a).fillRect(0, 0, T, 1).fillRect(0, 0, 1, T); });
    tile("wall_top", (g) => { g.fillStyle(0x15151c).fillRect(0, 0, T, T); });
    tile("wall_face", (g) => {
      g.fillStyle(0x15151c).fillRect(0, 0, T, 4); g.fillStyle(0x4a4c5c).fillRect(0, 4, T, 2);
      g.fillStyle(0x393a48).fillRect(0, 6, T, 9); g.fillStyle(0x2a2b36).fillRect(0, 15, T, 1);
    });
    tile("door_closed", (g) => {
      g.fillStyle(0x15151c).fillRect(0, 0, T, 4); g.fillStyle(0x5a5c6c).fillRect(0, 4, T, 12);
      g.fillStyle(0x3a3c48).fillRect(7, 4, 2, 12);
      for (let i = 0; i < T; i += 4) { g.fillStyle(0xc9a227).fillRect(i, 12, 2, 2); g.fillStyle(0x1a1a22).fillRect(i + 2, 12, 2, 2); }
      g.fillStyle(0x4fd17a).fillRect(3, 7, 2, 2);
    });
    tile("door_open", (g) => {
      g.fillStyle(0x30323d).fillRect(0, 0, T, T);
      for (let i = -T; i < T * 2; i += 6) { g.fillStyle(0xc9a227); g.fillTriangle(i, T, i + 3, T, i + T + 3, 0); g.fillTriangle(i, T, i + T, 0, i + T + 3, 0); }
      g.fillStyle(0x5a5c6c).fillRect(0, 0, 2, T).fillRect(T - 2, 0, 2, T);
    });
    tile("elev", (g) => {
      g.fillStyle(0x15151c).fillRect(0, 0, T, T); g.fillStyle(0x6a6c7c).fillRect(2, 0, 12, T); g.fillStyle(0x8a8c9c).fillRect(3, 0, 5, T).fillRect(9, 0, 4, T);
      g.fillStyle(0x3a3c48).fillRect(8, 0, 1, T); g.fillStyle(0xc9a227).fillRect(2, 0, 12, 1);
    });
    g.clear(); g.fillStyle(0xffffff).fillRect(0, 0, 1, 1); g.generateTexture("px", 1, 1);
    tile("console", (g) => { g.fillStyle(0x1a1a22).fillRect(0, 0, 10, 8); g.fillStyle(0x4fd17a).fillRect(1, 1, 8, 3); g.fillStyle(0x6a6c7c).fillRect(2, 5, 6, 2); }, 10, 8);
    tile("console_off", (g) => { g.fillStyle(0x1a1a22).fillRect(0, 0, 10, 8); g.fillStyle(0x2a2c36).fillRect(1, 1, 8, 3); g.fillStyle(0x3a3c48).fillRect(2, 5, 6, 2); }, 10, 8);
    tile("term", (g) => { g.fillStyle(0x1a1a22).fillRect(0, 0, 14, 10); g.fillStyle(0xf0b429).fillRect(1, 1, 12, 4); g.fillStyle(0x6a6c7c).fillRect(2, 6, 10, 3); }, 14, 10);
    tile("pebox", (g) => { g.fillStyle(0x0c0c12).fillRect(0, 0, 5, 5); g.fillStyle(0x4fd17a).fillRect(1, 1, 3, 3); g.fillStyle(0x9ff0b8).fillRect(1, 1, 1, 1); }, 5, 5);
    tile("cocoon", (g) => { g.fillStyle(0x1a1a20).fillRect(3, 0, 1, 3); g.fillStyle(0xd8d4c8).fillRect(1, 3, 5, 9); g.fillStyle(0xb8b4a8).fillRect(1, 6, 5, 1).fillRect(1, 9, 5, 1); g.fillStyle(0x9a968a).fillRect(0, 4, 1, 7).fillRect(6, 4, 1, 7); }, 7, 12);
    tile("tank", (g) => { g.fillStyle(0x15151c).fillRect(0, 0, 22, 30); g.fillStyle(0x24404a).fillRect(1, 1, 20, 26); g.fillStyle(0x3a6a7a).fillRect(2, 2, 2, 22); g.fillStyle(0x5a5c6c).fillRect(0, 26, 22, 4); }, 22, 30);
    tile("bench", (g) => {
      g.fillStyle(0x1a1410).fillRect(0, 0, 28, 12); g.fillStyle(0x56443a).fillRect(1, 1, 26, 4); g.fillStyle(0x3a2e26).fillRect(1, 5, 26, 3);
      g.fillStyle(0x1a1410).fillRect(2, 8, 3, 4).fillRect(23, 8, 3, 4);
    }, 28, 12);
    tile("table", (g) => { g.fillStyle(0x1a1410).fillRect(0, 0, 20, 14); g.fillStyle(0x6a5444).fillRect(1, 1, 18, 7); g.fillStyle(0x4a3a30).fillRect(1, 8, 18, 2); g.fillStyle(0x1a1410).fillRect(2, 10, 3, 4).fillRect(15, 10, 3, 4); }, 20, 14);
    tile("regen", (g) => { g.fillStyle(0x15151c).fillRect(0, 0, 14, 18); g.fillStyle(0x3a4a42).fillRect(1, 1, 12, 16); g.fillStyle(0x4fd17a).fillRect(4, 3, 6, 3); g.fillStyle(0x1a1a22).fillRect(3, 8, 8, 8); }, 14, 18);
    g.destroy();
  }

  buildMap() {
    this.walls = this.physics.add.staticGroup();
    const H = MAP.length, W = MAP[0].length;
    this.mapW = W * T; this.mapH = H * T;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const ch = MAP[y][x], px = x * T, py = y * T;
      if (ch === "#" || ch === "E") {
        const below = y + 1 < H ? MAP[y + 1][x] : "#", solidBelow = below === "#" || below === "E";
        if (ch === "E") this.add.image(px, py, "elev").setOrigin(0).setDepth(-5);
        else this.add.image(px, py, solidBelow ? "wall_top" : "wall_face").setOrigin(0).setDepth(solidBelow ? -5 : py + T);
        const r = this.add.rectangle(px + T / 2, py + T / 2, T, T).setVisible(false);
        this.physics.add.existing(r, true); this.walls.add(r);
      } else {
        const c = { x: px + 8, y: py + 8 }, inMain = inRect(c, MAIN_F(floorOf(c)));
        this.add.image(px, py, ch === "c" || ch === "D" ? "floor_c" : inMain ? "floor_b" : "floor").setOrigin(0).setDepth(-10);
      }
    }
    this.add.image(END_TERM.x, END_TERM.y - 4, "term").setDepth(END_TERM.y);
    // main room furniture: solid, y-sorted by its bottom edge
    this.furniture = this.physics.add.staticGroup();
    const place = (key, x, y, bw, bh) => {
      const img = this.add.image(x, y, key).setOrigin(0.5, 1).setDepth(y);
      const b = this.add.rectangle(x, y - bh / 2, bw, bh).setVisible(false);
      this.physics.add.existing(b, true); this.furniture.add(b);
      return img;
    };
    for (let f = 0; f < FLOORS; f++) {
      const o = f * FLOOR_H * T, rp = REGEN_POS(f);
      for (const it of FURNITURE(f)) place(it.kind, it.x, it.y, it.w, it.d);
      this.add.image(rp.x, rp.y, "regen").setDepth(rp.y + 9);
    }
    this.regenGauge = this.add.graphics().setDepth(10000);
    const mb = (name, a, b, rate, rep = 0) => this.anims.create({ key: `murderer_br_${name}`, frames: this.anims.generateFrameNumbers("murderer_br", { start: a, end: b }), frameRate: rate, repeat: rep });
    mb("crawl", 0, 6, 8, -1); mb("windup", 7, 11, 8); mb("slam", 12, 15, 14); mb("defeat", 16, 22, 10);
    // tool case: the glass front slides up into the top cap (open) and back down (close)
    this.anims.create({ key: "case_open", frames: this.anims.generateFrameNumbers("case_glass", { start: 0, end: 7 }), frameRate: 22, repeat: 0 });
    this.anims.create({ key: "case_close", frames: this.anims.generateFrameNumbers("case_glass", { start: 7, end: 0 }), frameRate: 22, repeat: 0 });
    this.anims.create({ key: "halo", frames: this.anims.generateFrameNumbers("halo", { start: 0, end: 179 }), frameRate: 30, repeat: -1 });
    for (const [n, [frames]] of Object.entries(FXDEF)) for (const key of fxKeys(n))
      this.anims.create({ key, frames: this.anims.generateFrameNumbers(key, { start: 0, end: frames - 1 }), frameRate: 30, repeat: 0 });
    this.anims.create({ key: "fx_fairies", frames: this.anims.generateFrameNumbers("fx_fairies", { start: 0, end: 17 }), frameRate: 12, repeat: -1 });
    for (const D of Object.values(ABNOS)) if (D.anim) this.anims.create({ key: D.sprite, frames: this.anims.generateFrameNumbers(D.sprite, { start: 0, end: D.anim.frames - 1 }), frameRate: D.anim.fps, repeat: -1 });
    for (const t of PANIC_FX.types) this.anims.create({ key: `fx_panic_${t}`, frames: this.anims.generateFrameNumbers(`fx_panic_${t}`, { start: 0, end: PANIC_FX.frames - 1 }), frameRate: 15, repeat: -1 });
    for (const a of AURAS) this.anims.create({ key: `fx_aura_${a}`, frames: this.anims.generateFrameNumbers(`fx_aura_${a}`, { start: 0, end: 17 }), frameRate: 15, repeat: -1 });
    this.abnoBob = { y: 0 };
    this.tweens.add({ targets: this.abnoBob, y: -2, duration: 1600, yoyo: true, repeat: -1, ease: "Sine.inOut" });
  }

  // fixed visuals of every unit slot (door, console, sign, lamps); the abnormality sprite is set per day
  buildUnitSlots() {
    this.slotVis = UNIT_SLOTS.map((sl, i) => {
      const v = {};
      v.doorImg = this.add.image(sl.door.x, sl.door.y, "door_closed").setDepth(sl.door.y + 8);
      v.doorBody = this.add.rectangle(sl.door.x, sl.door.y, T, T).setVisible(false);
      this.physics.add.existing(v.doorBody, true);
      v.console = this.add.image(sl.consoleImg.x, sl.consoleImg.y, "console_off").setDepth(sl.console.y);
      v.sign = this.add.text(sl.door.x, sl.top ? sl.door.y - 9 : sl.door.y + 18, "", { fontFamily: "Galmuri7", fontSize: "8px", color: "#f0b429", stroke: "#0c0c12", strokeThickness: 2 }).setOrigin(0.5, 1).setDepth(10004);
      v.label = this.add.text(sl.label.x, sl.label.y, "", { fontFamily: "Galmuri7", fontSize: "8px", color: "#4fd17a" }).setOrigin(0.5).setDepth(-8);
      v.meltFx = this.add.rectangle(sl.rect.x1, sl.rect.y1, sl.rect.x2 - sl.rect.x1, (sl.top ? 8 : 8) * T, 0xd8282c, 0).setOrigin(0).setDepth(9000);
      if (!sl.top) v.meltFx.setY(sl.rect.y1 + T);
      v.lamps = [[-11, sl.top ? -5 : 5], [11, sl.top ? -5 : 5]].map(([dx, dy]) => this.add.rectangle(sl.door.x + dx, sl.door.y + dy, 3, 3, 0x3a1a1a).setDepth(10003));
      v.lampGlow = this.add.circle(sl.door.x, sl.door.y + (sl.top ? 8 : -8), 34, 0xd8282c, 0).setDepth(9001).setBlendMode(Phaser.BlendModes.ADD);
      v.gauge = this.add.graphics().setDepth(10000);
      v.sprite = this.add.sprite(sl.abno.x, sl.abno.y, "px").setVisible(false).setDepth(sl.abno.y);
      v.halo = this.add.sprite(sl.abno.x, sl.abno.y, "halo").play("halo").setBlendMode(Phaser.BlendModes.ADD).setVisible(false).setDepth(sl.abno.y - 1);
      v.tank = this.add.image(sl.abno.x, sl.abno.y + 2, "case_back").setVisible(false).setDepth(sl.abno.y - 2);
      v.glass = this.add.sprite(sl.abno.x, sl.abno.y + 2, "case_glass", 0).setVisible(false).setDepth(sl.abno.y + 1);
      v.extras = [];
      return v;
    });
  }

  // runtime unit objects for today's abnormalities
  buildUnits() {
    for (const v of this.slotVis) { v.extras.forEach((o) => o.destroy()); v.extras = []; }
    this.units = UNIT_SLOTS.map((slot, i) => {
      const id = this.G.units[i] || null, data = id ? ABNOS[id] : null, v = this.slotVis[i];
      const u = { i, slot, v, id, data, st: id ? this.ensureAbnoState(id) : null, cd: 0, user: null, melt: null, lock: 0, penalty: 0,
        qli: data?.qliphoth_max ?? null, breach: null, workInfo: null, workEnd: 0, freeSince: 0, cocoons: 0 };
      v.sprite.setVisible(!!data); v.halo.setVisible(!!data?.halo);
      const cased = slot.tool && this.floorUnlocked(slot.floor);   // every tool unit has a case, empty or holding its tool
      v.tank.setVisible(cased); v.glass.setVisible(cased).stop(); v.glass.setFrame(0);
      if (data) { v.sprite.stop(); v.sprite.setTexture(data.sprite, 0).setOrigin(0.5, data.sprite === "spider_bud" ? 0 : 0.5); if (data.anim) v.sprite.play(data.sprite); // Spider Bud hangs from the ceiling; in a bottom unit the top wall holds the door, so it hangs to one side
        const hang = data.sprite === "spider_bud"; v.sprite.setPosition(slot.abno.x + (hang && !slot.top ? 40 : 0), hang ? slot.rect.y1 + (slot.top ? 0 : 16) : slot.abno.y); }
      v.console.setTexture(data ? "console" : "console_off");
      v.label.setText(data ? data.code : slot.tool ? "빈 격리실 (도구형)" : "빈 격리실").setColor(data ? (data.tool ? "#4fc8d0" : "#4fd17a") : "#4a4a58");
      v.doorImg.setTexture("door_closed");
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
    this.player = this.physics.add.image(SPAWN.x, SPAWN.y, "px").setVisible(false);
    this.player.body.setSize(8, 5);
    this.physics.add.collider(this.player, this.walls);
    this.physics.add.collider(this.player, this.furniture);
    this.slotVis.forEach((v, i) => this.physics.add.collider(this.player, v.doorBody, null, () => this.doorClosed(this.units[i])));
    this.emp = this.add.image(SPAWN.x, SPAWN.y, "px").setOrigin(0.5, 1).setVisible(false);
    this.weapon = this.add.image(SPAWN.x + 9, SPAWN.y - 9, "w_baton").setOrigin(0.5, 0.85);
    this.swing = null; this.lastSwing = 0;
    this.overhead = this.add.text(0, 0, "", { fontFamily: "Galmuri7", fontSize: "8px", color: "#e8574a", stroke: "#0c0c12", strokeThickness: 2 }).setOrigin(0.5, 1).setDepth(10002);
  }

  // build the employee textures from the chosen appearance
  refreshLook() {
    const e = this.G.employee;
    buildEmpTextures(this.textures, "emp", e);
    this.emp.setTexture(this.state.dead ? "emp_dead" : this.state.panic ? "emp_panic" : "emp_normal").setVisible(true);
    this.weapon.setTexture(WEAPONS[e.weapon].sprite).setOrigin(0.5, e.weapon === "penitence" ? 0.9 : 0.85);
  }
  lookURL(suit) { const e = this.G.employee; return previewURL(e.look, suit || e.suit, e.gifts, 4, e.armorStage || 0); }

  buildLabels() {
    const lbl = (x, y, s, c = "#6c6a7c") => this.add.text(x, y, s, { fontFamily: "Galmuri7", fontSize: "8px", color: c }).setOrigin(0.5).setDepth(-8);
    this.floorLock = DEPTS.map((d, f) => {
      const o = f * FLOOR_H * T;
      lbl(6 * T, 1 * T + 6 + o, f === 0 ? "관제실" : `${d.name} 사무실`);
      lbl(14 * T, 1 * T + 6 + o, "휴게실");
      lbl(20 * T + 8, 9 * T + 6 + o, `${f + 1}층 · ${d.name}`, d.color);
      const r = FLOOR_RECT(f);
      const shade = this.add.rectangle(r.x1, r.y1, r.x2 - r.x1, r.y2 - r.y1, 0x07070b, 0.82).setOrigin(0).setDepth(9800).setVisible(false);
      const txt = this.add.text(15 * T + 8, 5 * T + o, "", { fontFamily: "Galmuri9", fontSize: "10px", color: d.color, align: "center", stroke: "#0c0c12", strokeThickness: 2 }).setOrigin(0.5).setDepth(9801).setVisible(false);
      return { shade, txt };
    });
  }
  // locked departments are dark until bought with LOB
  refreshFloors() {
    (this.floorLock || []).forEach((l, f) => {
      const locked = !this.floorUnlocked(f);
      for (const u of this.units || []) if (u.slot.floor === f && u.slot.tool) { u.v.tank.setVisible(!locked); u.v.glass.setVisible(!locked); }
      l.shade.setVisible(locked); l.txt.setVisible(locked).setText(`${f + 1}층 ${DEPTS[f].name} — 잠김\n관제실 단말기에서 ${DEPTS[f].unlock} LOB로 개방`);
    });
  }

  // ================= input =================
  setupInput() {
    this.input.mouse.disableContextMenu();
    this.input.on("pointerdown", (p) => {
      if (!this.started || this.ui.modalOpen) return;
      const w = p.positionToCamera(this.cameras.main);
      const want = this.settings.attackButton === "right" ? p.rightButtonDown() : p.leftButtonDown();
      const hit = this.interactables.find((o) => Phaser.Math.Distance.Between(w.x, w.y, o.x, o.y) < 12);
      if (hit && this.near(hit) && p.leftButtonDown()) { this.interact(hit); return; }
      if (want && !this.isMobile) { this.atkHeld = true; this.startSwing(w.x); }   // touch: the attack button
    });
    this.input.on("pointerup", () => { this.atkHeld = false; });
    this.game.canvas.addEventListener("pointerleave", () => { this.atkHeld = false; });
  }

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
    this.keyObjs.run.on("down", () => { this._runDown = this.time.now; });
    this.keyObjs.run.on("up", () => { if (typing()) return; if (this.time.now - (this._runDown || 0) < 200) this.startDash(); else if (this.settings.runMode === "toggle") this.runOn = !this.runOn; });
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

  setupCamera() {
    const cam = this.cameras.main;
    const r0 = FLOOR_RECT(0); cam.setBounds(r0.x1, r0.y1, r0.x2 - r0.x1, r0.y2 - r0.y1); this.camFloor = 0;
    this.camTarget = this.add.image(SPAWN.x, SPAWN.y, "px").setVisible(false);
    cam.startFollow(this.camTarget, true, 1, 1);
    cam.setRoundPixels(true);
    this.fitZoom = () => {
      const z = this.settings?.zoom ?? "auto", w = this.scale.width, h = this.scale.height;
      cam.setZoom(z === "auto" ? Math.max(2, Math.round(Math.min(w / 300, h / 170))) : +z);
    };
    this.fitZoom();
    this.scale.on("resize", () => this.fitZoom());
  }

  // ================= interaction =================
  canAct() { return this.started && !this.ui.modalOpen && !this.state.panic && !this.state.dead; }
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
    for (const br of this.isClient ? this.brPuppets?.values() || [] : this.breachers) if (br.alive !== false) push(br, 13);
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
    else if (this.canAct() && this.state.working !== "entering" && !typing) {
      const ar = this.settings.arrows;
      vx = (k.right.isDown || (ar && k.arrowRIGHT.isDown) ? 1 : 0) - (k.left.isDown || (ar && k.arrowLEFT.isDown) ? 1 : 0);
      vy = (k.down.isDown || (ar && k.arrowDOWN.isDown) ? 1 : 0) - (k.up.isDown || (ar && k.arrowUP.isDown) ? 1 : 0);
      if (this.touch && (this.touch.x || this.touch.y)) { vx = this.touch.x; vy = this.touch.y; }   // virtual joystick
      if (this.view3d?.active) [vx, vy] = this.view3d.rotateInput(vx, vy);   // first person: forward is where you look
    }
    if (this.atkHeld && this.canAct() && (!this.state.working || this.workAct?.cur?.workId === "repression")) {
      // holding the attack button keeps attacking at the weapon's pace (touch button: toward where you face)
      const fd = this.fpDir?.(), tx = fd ? this.player.x + (fd.x >= 0 ? 10 : -10) : this.touch?.atk ? this.player.x + this.facing * 10 : this.input.activePointer.positionToCamera(this.cameras.main).x;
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
    if (body.enable && this.dash && time < this.dash.until) { body.setVelocity(this.dash.vx, this.dash.vy); this.dashGhost(time); }
    else if (body.enable) {
      this.dash = null;
      const v = new Phaser.Math.Vector2(vx, vy).normalize().scale(moveSpeed(e, this.suppressing()) * mul);
      body.setVelocity(v.x, v.y);
    }
    if (!this.swing) { if (vx > 0.2) this.facing = 1; else if (vx < -0.2) this.facing = -1; }
    const moving = Math.abs(vx) + Math.abs(vy) > 0 || (this.state.working === "entering");
    const bob = moving ? (Math.floor(time / (running ? 110 : 170)) % 2 ? -1 : 0) : 0;
    const px = Math.round(this.player.x), py = Math.round(this.player.y + 3 + bob);
    const watch = this.spectateTarget();   // dead in co-op: the camera follows a living player
    this.camTarget.setPosition(watch ? Math.round(watch.x) : px, Math.round(watch ? watch.y : this.player.y));
    const fl = floorOf(watch || this.player);
    if (fl !== this.camFloor) { this.camFloor = fl; const r = FLOOR_RECT(fl); this.cameras.main.setBounds(r.x1, r.y1, r.x2 - r.x1, r.y2 - r.y1); this.ui.renderHud(); }
    const tk = empFrame("emp", { dead: this.state.dead, panicType: this.state.panic?.type, moving, time, period: running ? 110 : 170 });
    if (this.emp.texture.key !== tk && this.textures.exists(tk)) this.emp.setTexture(tk);
    this.emp.setPosition(px, py).setFlipX(this.facing < 0).setDepth(this.player.y + 2).setAngle(this.state.dead ? 90 : 0);
    this.syncAura(this, e, px, py, this.player.y + 1, !this.state.dead);
    this.syncPanicFx(this, this.state.dead ? null : this.state.panic?.type, px, py, this.player.y + 3, true);
    this.syncFairyFx(this, !this.state.dead && this.fairyOn(this), px, py, this.player.y + 4);
    this.updateWeapon(time);
    this.overhead.setPosition(px, py - 16).setText(this.state.panic ? "!" : this.heartHeld?.who === "me" ? "♥" : "");
    return { px, py, moving };
  }

  updateWorld(time, delta, px, py) {
    this.placeBubbles(); this.tickMoves(time);
    const sim = this.started && !this.isClient;   // guests only draw what the host simulates
    const dt = Math.min(0.05, delta / 1000);
    if (sim) { this.agents.forEach((ag) => ag.update(time, dt)); this.breachers.forEach((b) => b.update(time, dt)); this.updateAutoWork(time); this.updateRadio(time); this.updateFairies(time); }
    this.animRadioZones(time);
    for (const u of this.units) {
      if (!u.data) continue;
      const v = u.v, bob = u.data.sprite === "spider_bud" ? 0 : Math.round(this.abnoBob.y);
      if (u.data.halo) v.halo.y = u.slot.abno.y - 2 + this.abnoBob.y;
      if (u.data.sprite !== "spider_bud") v.sprite.y = u.slot.abno.y + bob;
      const npcAtDoor = this.agents.some((ag) => ag.alive && Math.abs(ag.x - u.slot.door.x) < 9 && Math.abs(ag.y - u.slot.door.y) < 14) || this.breachers.some((b) => b.alive && Math.abs(b.x - u.slot.door.x) < 9 && Math.abs(b.y - u.slot.door.y) < 16);
      if (!(this.state.working === "entering" && this.state.unit === u)) v.doorImg.setTexture(this.doorClosed(u) && !npcAtDoor ? "door_closed" : "door_open");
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
    const g = this.regenGauge.clear(), w = 14;
    for (let f = 0; f < FLOORS; f++) {
      if (!this.floorUnlocked(f)) continue;
      const x0 = 18 * T - 3, y0 = 1 * T + 21 + f * FLOOR_H * T;
      if (!this.visibleToMe({ x: x0 + 7, y: y0 + 4 })) continue;
      g.fillStyle(0x0c0c12).fillRect(x0 - 1, y0 - 1, w + 2, 4).fillStyle(0x4fd17a).fillRect(x0, y0, Math.round(w * Math.min(1, (this.regen?.[f] || 0) / this.regenMs(f))), 2);
    }

    for (const u of this.units) if (u.workInfo) u.workInfo.left = u.workEnd - time;
    this.updateDoorSigns(time);
    this.drawVitals();
    this.drawSight();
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
