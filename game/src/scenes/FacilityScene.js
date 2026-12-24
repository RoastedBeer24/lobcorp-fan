import Phaser from "phaser";
import UI from "../ui/ui.js";
import { Minigame, pickPhrase, START_PHRASE } from "../ui/minigame.js";
import { newGame, loadGame, saveGame, clearGame, loadSettings, saveSettings, randomName } from "../game/save.js";
import { drawEmployee, previewURL, randomLook } from "../game/sprites.js";
import { Agent } from "./staff.js";
import { Breacher } from "./breach.js";
import { T, MAP, UNIT_SLOTS, SPAWN, END_TERM, areaOf, randomPointIn, pathTo, FLOORS, FLOOR_H, DEPTS, ELEVATORS, FLOOR_RECT, MAIN_F, CTRL_F, IDLE_F, REGEN_POS,
  floorOf, isToolSlot, randomSpotOnFloor, FLOOR_UP, CMD_UP, INFO_UP, upTable, unitOfArea, DEPT_BUFF, LEADER_MULT, deptCapBase, canSee, sightPolygon } from "./layout.js";
import { setSpeed, getSpeed, setBackgroundKeep } from "../game/clock.js";
import { employeeSight, abnoSight } from "../game/sight.js";
import { ABNOS, EXTRACT_POOL, GIFT_DEFS } from "../data/abnos.js";
import { hostMethods } from "../net/host.js";
import { setupTouch } from "../ui/touch.js";
import { clientMethods } from "../net/client.js";
import {
  WORKS, WEAPONS, SUITS, RESULT_KO, RISK_LV, maxHp, maxSp, successRate, tickMs, obsLevel, resultOf, statGain,
  damageTaken, moveSpeed, attackCd, panicType, PANIC, quotaFor, meltdownMax, rankOf, rankNum, meetsReq,
  STATS, rankIndex, workDifficulty, SKILL_BONUS, MELTDOWN_RATE, MELTDOWN_DMG, MELTDOWN_BONUS_PE, lobBase, dayGrade,
  HIRE_COST, CUSTOM_COST, DEPT_MAX, LEVEL_MIN, levelUpCost, eff, lvOf, ranksOf, RANKS, BREACH_PENALTY, giftDef,
} from "../game/rules.js";

const REGEN_MS = 15000, REGEN_AMOUNT = 6;    // original: heals 6 HP/SP when the gauge fills
const MELTDOWN_MS = 60000;                   // original: 60 s before the meltdown resolves
const LOCKDOWN_MS = 30000;                   // fan rule: a failed meltdown locks a unit without a Qliphoth counter
const AUTO_DELAY = 7000;                     // NPCs wait this long after a unit frees up, so players get first pick
const HEART_MIN_MS = 30000;                  // original: returning The Heart of Aspiration before 30 s → murder panic
const SFX = ["ui_click", "work_start", "pe_success", "pe_fail", "result_good", "result_normal", "result_bad", "swing", "panic", "day_start", "extract"];
const inRect = (p, r) => p.x > r.x1 && p.x < r.x2 && p.y > r.y1 && p.y < r.y2;
const ROMAN = ["", "I", "II", "III", "IV", "V"];
// PixelFX sprite sheets (assets/fx/impacts/*.js rendered with vendor/pixelfx): frames, frame size, pivot
const FXDEF = { telegraph: [19, 40, 24, 20, 12], slam: [16, 48, 32, 24, 18], calm: [16, 24, 28, 12, 20], suppress: [28, 44, 64, 22, 40], hit: [9, 24, 22, 11, 10], run: [15, 22, 20, 14, 17] };   // run: moves/lc-run-dust
const HIT_TYPES = ["RED", "WHITE", "BLACK", "PALE"];
const AURAS = ["blue", "sky", "orange", "red"];   // Crumbling Armor piece: 북돋아진 용기 → 무모해진 용기 (PixelFX status/lc-aura)

export const REGEN_PERIOD = REGEN_MS;
export const LAYOUT = { SPAWN, T, UNIT_SLOTS, ELEVATORS };

export default class FacilityScene extends Phaser.Scene {
  constructor() { super("facility"); }

  preload() {
    for (const w of ["baton", "penitence", "redeyes", "regret", "daredevil"]) this.load.image(`w_${w}`, `assets/${w === "baton" ? "baton" : w === "penitence" ? "penitence_weapon" : `w_${w}`}.png`);
    for (const a of ["one_sin", "spider_bud", "murderer", "murderer_breach", "armor", "heart", "case_back"]) this.load.image(a, `assets/${a}.png`);
    this.load.spritesheet("murderer_br", "assets/murderer_br.png", { frameWidth: 36, frameHeight: 33 });   // Forsaken Murderer breach motion (PixelLab)
    this.load.spritesheet("case_glass", "assets/case_glass.png", { frameWidth: 22, frameHeight: 36 });
    this.load.spritesheet("halo", "assets/abno-halo.png", { frameWidth: 64, frameHeight: 64 });
    for (const [n, [, w, h]] of Object.entries(FXDEF)) {
      if (n === "hit") for (const v of HIT_TYPES) this.load.spritesheet(`fx_hit_${v}`, `assets/fx/fx_hit_${v}.png`, { frameWidth: w, frameHeight: h });
      else this.load.spritesheet(`fx_${n}`, `assets/fx/fx_${n}.png`, { frameWidth: w, frameHeight: h });
    }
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
    this.setupCamera();
    this.ui = new UI(this);
    setupTouch(this);
    this.mini = new Minigame(document.getElementById("stage"), (k, v) => this.sfx(k, "sfx", v));
    this.applySettings();
    this.showTitle();
  }

  // ================= session / save =================
  showTitle() {
    this.started = false; setSpeed(1);
    this.ui.showTitle(!!loadGame(), () => this.startSession(loadGame()), () => {
      this.ui.hideTitle();
      this.ui.openCreate((name, look, stats) => { clearGame(); const g = newGame(name, look, stats); saveGame(g); this.startSession(g); });
    }, () => this.ui.openJoin());
  }

  startSession(g) { this.G = g; this.ui.hideTitle(); this.beginDay(); }

  beginDay() {
    const e = this.G.employee;
    e.effects = (e.effects || []).filter((fx) => !fx.day);   // day-long effects end
    e.hp = maxHp(e); e.sp = maxSp(e);
    this.G.pendingGains = {};
    this.daySnapshot = JSON.stringify(this.G);
    this.dayEnergy = 0;
    this.dayStats = { works: 0, results: { good: 0, normal: 0, bad: 0 } };
    this.meltdown = { gauge: 0, max: meltdownMax(this.G.day), level: 1, pending: 0 };
    document.getElementById("stage").classList.remove("alarm");
    this.state = { working: false, panic: null, dead: false, unit: null };
    this.regen = new Array(FLOORS).fill(0); this.deployDone = false; this.feared = new Set(); (this.corpses || []).forEach((c) => c.mark?.destroy()); this.corpses = []; this.carrying = null; this.votes = {}; this.voteCands = null; this.heartHeld = null;
    this.breachers.forEach((b) => b.destroy()); this.breachers = [];
    this.buildUnits();
    this.refreshFloors();
    this.applySpeed();
    this.refreshDeptBuffs();
    this.player.body.enable = true;
    this.player.body.reset(SPAWN.x, SPAWN.y);
    this.refreshLook();
    this.refreshStaff();
    this.resetGuestsForDay?.();
    this.memoRanks();
    this.started = true;
    this.sfx("day_start");
    this.ui.log(`<b class="amber">${this.G.day}일차</b> 업무 시작. 목표 에너지 ${this.quota()}.`);
    if (this.G.day === 1 && this.G.totals.works === 0) this.ui.log("격리실 앞 단말기에서 작업을 지시하세요. 휴게실(메인룸)의 재생로 게이지가 찰 때마다 안에 있는 직원이 회복합니다. 복도 양 끝의 엘리베이터로 다른 부서 층에 갈 수 있습니다.");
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
    // next abnormality: up to 3 candidates nobody has extracted yet, if a unit slot is free
    const left = EXTRACT_POOL.filter((id) => !this.G.units.includes(id) && this.freeSlot(!!ABNOS[id].tool) >= 0);
    this.voteCands = left.length ? Phaser.Utils.Array.Shuffle([...left]).slice(0, 3) : null;
    this.votes = {};
    this.save();
    this.sfx("result_good");
    const lobSum = { base, grade, mult, penalty: penalty === Infinity ? "전부" : penalty, gained: lob, total: this.G.lob, alive, staff: total };
    this.guestsDayEnd?.(lobSum, dead.map((m) => m.name));
    this.ui.openDayEnd({ day: this.G.day, energy: this.dayEnergy, quota: this.quota(), works: this.dayStats.works, results: this.dayStats.results, gains, before, after: { ...e.stats },
      lob: lobSum, dead: dead.map((m) => m.name), cands: this.voteCands });
  }

  // extraction vote: every player votes; the host's "next day" applies the winner (ties broken at random)
  castVote(voter, id) {
    if (!this.voteCands?.includes(id)) return;
    this.votes[voter] = id;
    this.voteChanged?.();
  }
  voteTally() { const t = {}; for (const id of this.voteCands || []) t[id] = 0; for (const v of Object.values(this.votes)) if (v in t) t[v]++; return t; }
  nextDay() {
    if (this.isClient) return;
    if (this.voteCands?.length) {
      const t = this.voteTally(), top = Math.max(...Object.values(t));
      const pickId = Phaser.Utils.Array.GetRandom(Object.keys(t).filter((k) => t[k] === top));
      const slot = this.freeSlot(!!ABNOS[pickId].tool);
      if (slot >= 0) { this.G.units[slot] = pickId; this.ensureAbnoState(pickId); this.pendingExtractLog = pickId; }
    }
    this.voteCands = null;
    this.G.day++; this.beginDay();
    if (this.pendingExtractLog) { const a = ABNOS[this.pendingExtractLog]; this.ui.log(`새 환상체 수용 — <b>${a.name_ko}</b> (${a.code} · ${a.risk})`, "amber"); this.pendingExtractLog = null; }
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
      place("bench", 13 * T + 4, 3 * T + 8 + o, 26, 6);
      place("table", 17 * T + 8, 4 * T + 6 + o, 18, 6);
      place("bench", 13 * T + 4, 6 * T + 8 + o, 26, 6);
      if (f > 0) place("table", 5 * T + 8, 4 * T + 2 + o, 18, 6);   // department office
      this.add.image(rp.x, rp.y, "regen").setDepth(rp.y + 9);
    }
    this.regenGauge = this.add.graphics().setDepth(10000);
    const mb = (name, a, b, rate, rep = 0) => this.anims.create({ key: `murderer_br_${name}`, frames: this.anims.generateFrameNumbers("murderer_br", { start: a, end: b }), frameRate: rate, repeat: rep });
    mb("crawl", 0, 6, 8, -1); mb("windup", 7, 11, 8); mb("slam", 12, 15, 14); mb("defeat", 16, 22, 10);
    // tool case: the glass front slides up into the top cap (open) and back down (close)
    this.anims.create({ key: "case_open", frames: this.anims.generateFrameNumbers("case_glass", { start: 0, end: 7 }), frameRate: 22, repeat: 0 });
    this.anims.create({ key: "case_close", frames: this.anims.generateFrameNumbers("case_glass", { start: 7, end: 0 }), frameRate: 22, repeat: 0 });
    this.anims.create({ key: "halo", frames: this.anims.generateFrameNumbers("halo", { start: 0, end: 179 }), frameRate: 30, repeat: -1 });
    for (const [n, [frames]] of Object.entries(FXDEF)) for (const key of n === "hit" ? HIT_TYPES.map((v) => `fx_hit_${v}`) : [`fx_${n}`])
      this.anims.create({ key, frames: this.anims.generateFrameNumbers(key, { start: 0, end: frames - 1 }), frameRate: 30, repeat: 0 });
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
      v.sprite = this.add.image(sl.abno.x, sl.abno.y, "px").setVisible(false).setDepth(sl.abno.y);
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
      if (data) { v.sprite.setTexture(data.sprite).setOrigin(0.5, data.sprite === "spider_bud" ? 0 : 0.5); // Spider Bud hangs from the ceiling; in a bottom unit the top wall holds the door, so it hangs to one side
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
    for (const st of ["normal", "panic", "dead"]) {
      const key = `emp_${st}`;
      if (this.textures.exists(key)) this.textures.remove(key);
      this.textures.addCanvas(key, drawEmployee(e.look, e.suit, e.gifts, st, e.armorStage || 0));
    }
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
    return cs.find((o) => this.near(o)) || this.interactables.find((o) => this.near(o));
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
    if (o.id === "console") { if (o.unit.data) this.ui.openConsole(o.unit); else this.ui.log("비어 있는 격리실입니다. 퇴근할 때 다음 환상체를 추출합니다.", "dim"); }
    if (o.id === "endday") this.ui.openControl();
    if (o.id === "elevator") this.ui.openElevator(o.el);
  }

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

  // ================= abnormality abilities =================
  // called when a worker reaches the unit; returns true if the worker died on entry (the work still counts)
  onEnterUnit(u, who, workId) {
    const e = who === "me" ? this.G.employee : who.m, name = who === "me" ? "" : `${who.name} `;
    this.applyFear(who, u.data, `u${u.i}:${Math.round(this.time.now)}`);   // every time one walks in and faces it (original)
    const killed = (why, reason) => {
      u.cd = this.time.now + (u.data.work_cooldown_ms || 10000);
      this.dayStats.works++;
      this.ui.log(`<b>${name}${why}</b>`, "bad");
      if (who === "me") { this.state.working = false; this.state.unit = null; this.player.body.enable = true; this.die(reason); }
      else who.die();
      if (u.user === who) u.user = null;
      return true;
    };
    if (e.gifts?.hat === "armor" && workId === "attachment") return killed("— 부서져 가는 갑옷-01을 지닌 채 애착 작업을 하려다 목이 잘렸다.", "갑옷 조각을 지닌 채 애착 작업을 하려다 목이 잘려");
    if (u.data.special === "armor" && rankIndex(eff(e).fortitude) === 0) return killed("— 용기가 부족해 부서져 가는 갑옷에게 목이 잘렸다.", "용기가 부족해 부서져 가는 갑옷에게 목이 잘려");
    return false;
  }
  // called when a work ends (not interrupted)
  onWorkDone(u, who, workId, result, lines) {
    const me = who === "me", e = me ? this.G.employee : who.m;
    // Crumbling Armor: any Repression work by a holder intensifies its piece; Repression on the armor grants it
    if (workId === "repression") {
      if (e.gifts?.hat === "armor") { const prev = e.armorStage || 0; e.armorStage = Math.min(3, prev + 1); if (e.armorStage !== prev) lines.push(`<span class="bad">오라가 거세졌다 — ${giftDef(e, "armor").name}</span>`); this.giftChanged(who); }
      else if (u.data.special === "armor") { e.gifts = { ...(e.gifts || {}), hat: "armor" }; e.armorStage = 0; lines.push('<span class="amber">E.G.O GIFT \'북돋아진 용기\' — 파란 오라가 피어오른다. 갑옷이 지켜 주는 느낌이 든다.</span>'); this.giftChanged(who); }
    }
    // Spider Bud: Prudence I or Insight work → cocooned
    if (u.data.special === "spider") {
      if (u.cocoons) { this.dayEnergy = Math.min(this.quota(), this.dayEnergy + u.cocoons); lines.push(`고치 ${u.cocoons}개가 PE-박스 ${u.cocoons}개를 더 만들었다.`); }
      if (workId === "insight" || rankIndex(eff(e).prudence) === 0) {
        u.cocoons++; this.addCocoon(u);
        const why = workId === "insight" ? "통찰 작업 중 거미봉오리의 고치가 되었다." : "지혜가 낮아 새끼 거미를 밟았고, 거미봉오리의 고치가 되었다.";
        this.time.delayedCall(250, () => { this.ui.log(`<b>${me ? "" : `${who.name} `}— ${why}</b>`, "bad"); if (me) this.die("거미봉오리의 고치가 되어"); else who.die(); });
        return true;
      }
    }
    // Forsaken Murderer: Bad result lowers the Qliphoth counter; at 0 he escapes
    if (u.data.special === "murderer" && result === "bad") this.lowerQliphoth(u, 1, "작업 결과 나쁨");
    return false;
  }
  addCocoon(u) {
    const n = u.v.extras.filter((o) => o.texture?.key === "cocoon").length, sl = u.slot;
    const img = this.add.image(sl.rect.x1 + 18 + n * 11, sl.top ? sl.rect.y1 + 4 : sl.rect.y1 + 20, "cocoon").setOrigin(0.5, 0).setDepth(sl.abno.y - 3);
    u.v.extras.push(img);
  }
  lowerQliphoth(u, n, why) {
    if (u.qli == null || u.breach) return;
    u.qli = Math.max(0, u.qli - n);
    this.ui.log(`${u.data.name_ko} 클리포트 카운터 ${u.qli}/${u.data.qliphoth_max}${why ? ` (${why})` : ""}`, u.qli ? "dim" : "bad");
    if (u.qli <= 0) this.startBreach(u);
  }
  giftChanged(who) { if (who === "me") this.refreshLook(); else who.relook?.(); this.statsChanged(who); this._rosterSig = null; }

  // ================= effects (PixelFX) =================
  // plays a one-shot effect; on a host it is mirrored to every guest
  playFx(name, x, y, opts = {}) {
    const def = FXDEF[name]; if (!def) return null;
    const v = name === "hit" ? (HIT_TYPES.includes(opts.v) ? opts.v : "RED") : null, key = v ? `fx_hit_${v}` : `fx_${name}`;
    const [, w, h, px, py] = def;
    const sp = this.add.sprite(Math.round(x), Math.round(y), key).setOrigin(px / w, py / h).setDepth(opts.depth ?? y + 6).setFlipX(!!opts.flip);
    sp.play(key); sp.once("animationcomplete", () => sp.destroy());
    if (this.net?.role === "host" && !opts.local) this.net.broadcast({ t: "fx", n: name, x: Math.round(x), y: Math.round(y), v, f: !!opts.flip, d: opts.depth });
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
    const diff = (RISK_LV[D.risk] || 1) - lvOf(m); if (diff < 1) return;
    let pct = [0, 0.1, 0.3, 0.6, 1][Math.min(4, diff)];
    const manual = this.infoLevel("manual") > 0; if (manual) pct /= 2;   // 환상체 대응 매뉴얼
    const word = ["", "긴장", "공포", "절망", "압도"][Math.min(4, diff)], dmg = maxSp(m) * pct;
    if (me) { if (this.state.panic || this.state.dead) return; m.sp = Math.max(0, m.sp - dmg); if (m.sp <= 0) this.startPanic(); this.ui.renderHud(); }
    else { if (!who.alive || who.panic) return; who.sp = Math.max(0, who.sp - dmg); if (who.sp <= 0) who.startPanic(); }
    const x = me ? this.player.x : who.x, y = me ? this.player.y : who.y;
    this.floatTextAt(x, y - 22, word, diff >= 3 ? "#e8574a" : diff === 2 ? "#fcc93a" : "#ffffa1");
    this.ui.log(`${me ? "" : `${who.name} `}— ${D.name_ko}: ${word} (정신력 −${Math.round(pct * 100)}%${manual ? ", 대응 매뉴얼" : ""})`, diff >= 3 ? "bad" : "dim");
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
    this.floatTextAt(obs.x, obs.y - 22, word, diff >= 3 ? "#e8574a" : diff === 2 ? "#fcc93a" : "#ffffa1");
    this.ui.log(`${obs.isPlayer ? "" : `${obs.name} `}— ${name}의 ${kind === "death" ? "죽음" : "광기"}을 목격: ${word} (정신력 −${Math.round(pct * 100)}%${same ? ", 같은 부서" : ""})`, diff >= 3 ? "bad" : "dim");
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
    c.who.disposed = true; this.corpses = this.corpses.filter((x) => x !== c);
    this.sfx("work_start", "sfx", 0.4);
    this.ui.log(`${c.name}의 시체를 엘리베이터로 내려보내 처리했다.`, "dim");
    return true;
  }
  updateWitness(time) {
    if (time < (this._witT || 0)) return; this._witT = time + 200;
    const obs = this.everyone().filter((o) => o.alive && !(o.isPlayer ? this.state.panic : o.panic));
    for (const c of this.corpses) for (const o of obs) {
      const k = this.personKey(o); if (c.seen.has(k) || !this.sees(o, c)) continue;
      c.seen.add(k); this.personFear(o, c.lv, c.dept, "death", c.name);
    }
    const panicked = [this.state.panic && !this.state.dead ? this.playerTarget() : null, ...this.agents.filter((a) => a.alive && a.panic)].filter(Boolean);
    for (const v of panicked) {
      const seen = v.isPlayer ? (this.state.panic.seen ||= new Set()) : (v.panicSeen ||= new Set()), vm = this.personM(v);
      for (const o of obs) { const k = this.personKey(o); if (o === v || seen.has(k) || !this.sees(o, v)) continue; seen.add(k); this.personFear(o, lvOf(vm), vm.dept ?? null, "panic", vm.name); }
    }
    // carried corpses follow their carrier
    for (const c of this.corpses) if (c.carrier) { const p = c.carrier === "me" ? this.player : c.carrier, f = c.carrier === "me" ? this.facing : c.carrier.facing || 1; c.who.x = p.x - f * 7; c.who.y = p.y + 1; }
  }
  // ---- sight (game/sight.js): every entity has its own range; canSee adds the wall test ----
  sightOf(o) {
    if (!o) return 0;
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
    const shown = (o, vis) => { const v = !on || vis; for (const k of ["img", "wpn"]) if (o[k]) o[k].setAlpha(v ? 1 : 0); if (o.mark) o.mark.setAlpha(v ? 1 : 0); if (o.aura) o.aura.setAlpha(v ? 1 : 0); };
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
  // looping aura behind an employee who wears the Crumbling Armor piece (colour by stage)
  syncAura(holder, m, x, y, depth, alive) {
    const st = m?.gifts?.hat === "armor" ? GIFT_DEFS.armor.stages[Math.min(3, m.armorStage || 0)] : null, key = alive && st ? `fx_aura_${st.aura}` : null;
    if (!key) { holder.aura?.setVisible(false); return; }
    if (!holder.aura) holder.aura = this.add.sprite(x, y, key).setOrigin(13 / 26, 30 / 34);
    if (holder.aura.anims.currentAnim?.key !== key) holder.aura.play(key);
    holder.aura.setVisible(true).setPosition(x, y).setDepth(depth);
  }

  // ================= breach / suppression =================
  startBreach(u) {
    if (u.breach || !u.data.breach) return;
    if (u.user && u.user !== "me") { if (u.user.state === "work") this.npcWorkInterrupted?.(u.user); }
    const br = new Breacher(this, u, u.data);
    u.breach = br; this.breachers.push(br);
    u.v.sprite.setVisible(false);
    if (u.melt) this.clearMeltdown(u, false);
    this.sfx("panic", "sfx", 0.9);
    if (this.settings.shake) { this.cameras.main.flash(300, 160, 20, 20); this.cameras.main.shake(300, 0.005); }
    this.ui.log(`<b>${u.data.name_ko} 탈출!</b> 무기로 공격해 진압하세요. NPC 직원도 진압에 나섭니다.`, "bad");
    this.ui.result(`<div class="big bad">환상체 탈출</div>${u.data.name_ko} (${u.data.risk})<br><span class="small9 dim">진압하지 못한 채 퇴근하면 LOB 포인트가 줄어듭니다.</span>`, 4500);
    this.refreshAlarm(); this.ui.renderHud();
  }
  // an NPC notices a breaching abnormality it can see (once engaged it keeps chasing it)
  breacherFor(ag) { return this.breachers.find((b) => b.alive && (!ag || (floorOf(b) === floorOf(ag) && this.sees(ag, b)))) || null; }
  breacherStrike(br, box) {
    const a = br.b.attack;
    this.playFx("slam", box.x, box.y + 2);
    for (const o of this.everyone()) {
      if (!o.alive || Math.abs(o.x - box.x) > box.w / 2 + 4 || Math.abs(o.y - box.y) > box.h / 2 + 6) continue;
      const amt = Phaser.Math.Between(a.min, a.max);
      if (o.isPlayer && this.state.working === "entering") continue;
      this.hitEmployee(o, a.type, amt, br.data.risk, false);
    }
  }
  npcHitBreacher(ag, br) { const w = WEAPONS[ag.m.weapon || "baton"]; this.sfx("swing", "sfx", 0.35); this.playFx("hit", br.x - Math.sign(br.x - ag.x) * 4, br.y - 10, { v: w.type, flip: br.x < ag.x }); br.hit(Phaser.Math.Between(...w.dmg), w.type, ag); }
  // a suppressed abnormality collapses (sheet) and fades before it is back in its unit; guests play it locally
  breachCorpse(key, x, y, flip) {
    if (!key || !this.anims.exists(`${key}_defeat`)) return;
    const c = this.add.sprite(Math.round(x), Math.round(y + 3), key, 16).setOrigin(0.5, 1).setFlipX(flip).setDepth(y + 2);
    c.play(`${key}_defeat`);
    c.once("animationcomplete", () => this.tweens.add({ targets: c, alpha: 0, delay: 500, duration: 500, onComplete: () => c.destroy() }));
  }
  onBreacherDown(br, by) {
    const u = br.unit;
    this.playFx("suppress", br.x, br.y);
    this.breachCorpse(br.anim, br.x, br.y, br.facing < 0);
    br.destroy(); this.breachers = this.breachers.filter((b) => b !== br);
    u.breach = null; u.qli = u.data.qliphoth_max; u.v.sprite.setVisible(true);
    u.cd = this.time.now + 5000;
    this.sfx("extract");
    this.ui.log(`${u.data.name_ko} 진압 완료${by?.name ? ` — ${by.name}` : ""}. 격리실로 돌아갔다.`, "good");
    this.ui.result(`<div class="big good">진압 완료</div>${u.data.name_ko}`, 2500);
    for (const ag of this.npcs || []) if (ag.task?.kind === "fight" && ag.task.target === br) { ag.task = null; ag.goHome(); }
    this.refreshAlarm(); this.ui.renderHud();
  }
  refreshAlarm() { document.getElementById("stage").classList.toggle("alarm", this.units.some((u) => u.melt) || this.breachers.some((b) => b.alive)); }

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
  caseCycle(u, show) {
    const v = u?.v; if (!v?.glass?.visible) { v?.sprite.setVisible(show); return; }
    v.glass.off("animationcomplete"); v.caseT?.remove();
    v.glass.play("case_open");
    v.glass.once("animationcomplete", () => {
      v.sprite.setVisible(show);
      v.caseT = this.time.delayedCall(450, () => v.glass.play("case_close"));
    });
    this.sfx("work_start", "sfx", 0.35);
  }
  markAttack(src) { const h = this.heartHeld; if (h && (h.who === src || (h.who === "me" && src?.isPlayer))) h.attacked = true; }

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
  get workInfo() { const u = this.state.unit && this.state.unit.workInfo ? this.state.unit : this.units.find((x) => x.workInfo); return u ? u.workInfo : null; }

  // each PE-box: the minigame must be cleared AND the success roll must pass (clearing adds SKILL_BONUS).
  // who: "me" (local minigame) or a GuestAgent (the minigame runs on that player's browser)
  async runWork(u, workId, who = "me") {
    const me = who === "me", e = me ? this.G.employee : who.m, D = u.data, a = u.st, max = D.pe_box_max;
    const job = {}; if (!me) who.gjob = job;
    const live = () => me ? (this.state.working === true && !this.state.panic && !this.state.dead)
      : (who.gjob === job && who.state === "work" && !who.panic && who.alive && this.guestMap?.has(who.peer));
    const melt = !!u.melt;
    const { rate: baseRate, pref } = successRate(e, a, D, workId);
    const rate = Math.max(0, baseRate - (melt ? MELTDOWN_RATE : 0) - u.penalty);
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
    if ((me || who.isGuest) && !interrupted && gift?.chance && obsLevel(a, D) >= (D.gift_unlock ?? 1) && Math.random() < gift.chance) {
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
    const died = !interrupted && this.onWorkDone(u, who, workId, result, lines);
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
    for (const u of this.units) {
      let txt = "", col = "#f0b429";
      if (!u.data) txt = "";
      else if (u.breach) { txt = "탈출!"; col = Math.floor(time / 300) % 2 ? "#e8574a" : "#ffb0a0"; }
      else if (u.melt) { txt = `폭주 ${Math.ceil(u.melt.left / 1000)}초`; col = Math.floor(time / 400) % 2 ? "#e8574a" : "#ffb0a0"; }
      else if (u.lock > time) { txt = `봉쇄 ${Math.ceil((u.lock - time) / 1000)}초`; col = "#e8574a"; }
      else if (u.workInfo) { const s = Math.ceil((u.workEnd - time) / 1000); txt = s > 0 ? `작업 중 ${s}초` : "작업 중"; col = "#4fd17a"; }
      else if (u.data.tool && this.heartHeld) { txt = "사용 중"; col = "#4fc8d0"; }
      else if (this.cooldownLeft(u) > 0) txt = `작업 불가 ${Math.ceil(this.cooldownLeft(u) / 1000)}초`;
      if (u.v.sign.text !== txt) u.v.sign.setText(txt);
      u.v.sign.setColor(col);
      // signs, lamps and the PE gauge sit above the dark layer: show them only when the door / the inside is in sight
      const doorVis = this.visibleToMe(u.slot.door), inVis = this.visibleToMe(u.slot.abno);
      u.v.sign.setAlpha(doorVis ? 1 : 0); u.v.lamps.forEach((l) => l.setAlpha(doorVis ? 1 : 0)); u.v.lampGlow.setVisible(doorVis);
      u.v.gauge.setAlpha(inVis ? 1 : 0);
    }
  }

  // ================= damage / panic / death =================
  hurt(kind, amount, type, label = "") {
    const e = this.G.employee;
    if (this.state.panic?.type === "justice") amount *= 1 - 0.1 * this.state.panic.lv;   // 격리실 개방 panic: tougher (original)
    if (amount > 0) {
      e[kind] = Math.max(0, e[kind] - amount);
      this.emp.setTintFill(0xffffff); this.time.delayedCall(80, () => this.emp.clearTint());
      if (this.settings.damageNumbers) this.floatText(`-${Math.round(amount * 10) / 10}${label ? ` ${label}` : ""}`, type === "WHITE" ? "#f4f1e8" : type === "PALE" ? "#4fc8d0" : "#e8574a");
      this.sfx("pe_fail", "sfx", 0.6);
    }
    if (kind === "sp" && e.sp <= 0 && !this.state.panic) this.startPanic();
    if (e.hp <= 0 && !this.state.dead) this.die();
    this.ui.renderHud();
  }

  heal(hp, sp) {
    const e = this.G.employee;
    e.hp = Math.min(maxHp(e), e.hp + hp); if (!this.state.panic) e.sp = Math.min(maxSp(e), e.sp + sp);
    if (this.settings.damageNumbers) this.floatText(`+${hp}`, "#4fd17a");
    this.ui.renderHud();
  }

  floatText(s, color) { this.floatTextAt(this.player.x, this.player.y - 20, s, color); }
  floatTextAt(x, y, s, color) {
    if (/^[+-]\d/.test(s) && !this.infoLevel("dmgnorm")) return;   // damage/heal numbers need 정보팀 '피해 정규화' research
    if (!this.visibleToMe({ x, y: y + 20 })) return;                // nothing pops up outside your sight
    const t = this.add.text(x, y, s, { fontFamily: "Galmuri7", fontSize: "8px", color, stroke: "#0c0c12", strokeThickness: 2 }).setOrigin(0.5).setDepth(10003);
    this.tweens.add({ targets: t, y: t.y - 10, alpha: 0, duration: 800, onComplete: () => t.destroy() });
  }

  startPanic(forceType) {
    const type = forceType || panicType(this.G.employee), lv = lvOf(this.G.employee), now = this.time.now;
    this.state.panic = { type, lv, dir: new Phaser.Math.Vector2(), next: 0, start: now,
      suicideAt: now + Phaser.Math.Between(30000, 60000), recoverAt: this.settings.soloPanicRecover ? now + 20000 : Infinity };
    this.emp.setTexture("emp_panic");
    this.mini.abort();
    this.sfx("panic");
    if (this.settings.shake) this.cameras.main.shake(300, 0.004);
    this.ui.log(`정신력 붕괴 — ${this.ui.panicText(type)}`, "bad");
    this.ui.result(`<div class="big bad">패닉: ${PANIC[type].ko}</div>${PANIC[type].desc}<br><span class="small9 dim">${this.settings.soloPanicRecover ? "혼자 할 때는 20초 뒤 정신을 차립니다." : "다른 직원이 WHITE·BLACK 공격으로 정신력을 채워줘야 합니다."}</span>`, 4500);
  }

  endPanic() {
    const e = this.G.employee;
    e.sp = maxSp(e); // original: a suppressed panic fills SP to max
    this.state.panic = null;
    this.emp.setTexture("emp_normal");
    this.ui.log("정신을 차렸다.", "normal");
    this.ui.renderHud();
  }

  die(reason) {
    if (this.state.dead) return;
    if (this.heartHeld?.who === "me") this.returnHeart("me", true);
    this.addCorpse(this.playerTarget());
    if (this.guestMap?.size) return this.dieInRoom(reason);
    this.state.dead = true; this.started = false;
    this.mini.abort(); this.mini.hide();
    this.player.body.setVelocity(0, 0);
    this.emp.setTexture("emp_dead");
    this.sfx("result_bad");
    this.time.delayedCall(700, () => this.ui.openDeath(reason));
  }

  // "격리실 개방" panic (original): the nearest unit on this floor whose abnormality has a Qliphoth counter left
  panicDoorTarget(p, visited = new Set()) {
    let best = null, bd = Infinity;
    for (const u of this.units) if (u.data && !u.data.tool && u.qli > 0 && !u.breach && !visited.has(u.i) && u.slot.floor === floorOf(p)) { const d = Math.hypot(u.slot.door.x - p.x, u.slot.door.y - p.y); if (d < bd) { bd = d; best = u; } }
    return best;
  }
  unitSlotOf(area) { return unitOfArea(area); }
  exitOf(area) { const u = unitOfArea(area); return u ? u.out : SPAWN; }

  updatePanic(time) {
    const p = this.state.panic;
    if (time > p.recoverAt) { this.endPanic(); return { vx: 0, vy: 0, mul: 1 }; }
    if (p.type === "prudence") {
      if (time > p.suicideAt) { this.onSuicide(this.playerTarget()); this.G.employee.hp = 0; this.die("자살 패닉으로"); }
      this.emp.x += Math.sin(time / 30) > 0 ? 0.5 : -0.5; // shivering
      return { vx: 0, vy: 0, mul: 1 };
    }
    if (p.type === "justice") {
      p.visited ||= new Set();
      if (!p.unit) { p.unit = this.panicDoorTarget(this.player, p.visited); p.hits = 0; }
      const u = p.unit;
      if (u) {
        const door = { x: u.slot.door.x, y: u.slot.door.y + (u.slot.top ? 12 : -12) }, v = new Phaser.Math.Vector2(door.x - this.player.x, door.y - this.player.y);
        if (v.length() < 8) {
          if (time - this.lastSwing > attackCd(this.G.employee)) {
            this.lastSwing = time; this.beginSwing(u.slot.door.x, true); p.hits++; this.onDoorBreak(this.playerTarget(), u);
            if (p.hits >= 5 || !(u.qli > 0) || u.breach) { p.visited.add(u.i); p.unit = null; }
          }
          return { vx: 0, vy: 0, mul: 1 };
        }
        v.normalize(); return { vx: v.x, vy: v.y, mul: 1 + p.lv * 0.1 };
      }
    }
    if (p.type === "temperance" && time > (p.nextAura || 0)) { p.nextAura = time + 1000; this.wandererAura(this.playerTarget(), p.lv); }
    if (time > p.next) { p.next = time + 900; p.dir.setToPolar(Math.random() * Math.PI * 2, 1); }
    if (p.type === "fortitude") this.autoSwing(time, this.player.x + p.dir.x * 10, 1 + p.lv * 0.1);
    return { vx: p.dir.x, vy: p.dir.y, mul: p.type === "temperance" ? 1 + p.lv * 0.1 : 1 };
  }

  autoSwing(time, tx, spd = 1) {
    if (time - this.lastSwing > attackCd(this.G.employee) / spd) { this.lastSwing = time; this.beginSwing(tx); }
  }

  // ================= weapon =================
  startSwing(targetX) {
    if (!this.canAct() || this.state.working === "entering") return;
    if (this.time.now - this.lastSwing < attackCd(this.G.employee)) return;
    this.lastSwing = this.time.now;
    this.beginSwing(targetX);
  }
  beginSwing(targetX, doorOnly = false) {
    if (targetX !== undefined) this.facing = targetX >= this.player.x ? 1 : -1;
    this.swing = { start: this.time.now, dur: 240, dir: this.facing };
    this.swingN = (this.swingN || 0) + 1;
    this.sfx("swing", "sfx", 0.7);
    if (doorOnly) return;   // a 격리실 개방 panicker bashing a door hits nobody
    this.time.delayedCall(90, () => (this.isClient ? this.net?.send("host", { t: "swing", x: targetX ?? this.player.x + this.facing * 10 }) : this.playerHits()));
  }

  updateWeapon(time) {
    const cx = this.player.x, cy = this.player.y - 8;
    if (this.swing) {
      const p = (time - this.swing.start) / this.swing.dur;
      if (p >= 1) this.swing = null;
      else {
        const e = p < 0.2 ? -0.08 * Math.sin((p / 0.2) * Math.PI) : Phaser.Math.Easing.Cubic.Out((p - 0.2) / 0.8);
        const th = Phaser.Math.DegToRad(-110 + 170 * e), f = this.swing.dir, dx = f * Math.cos(th), dy = Math.sin(th);
        this.weapon.setPosition(cx + dx * 7, cy + dy * 7).setRotation(Math.atan2(dx, -dy));
        this.weapon.setDepth(this.emp.depth + (dy < -0.3 ? -1 : 1));
        this.wpos = { x: this.weapon.x, y: this.weapon.y };
        return;
      }
    }
    const tx = cx + this.facing * 9, ty = cy - 1 + Math.sin(time / 380) * 1.2;
    this.wpos = this.wpos || { x: tx, y: ty };
    this.wpos.x += (tx - this.wpos.x) * 0.25; this.wpos.y += (ty - this.wpos.y) * 0.25;
    this.weapon.setPosition(Math.round(this.wpos.x), Math.round(this.wpos.y));
    this.weapon.setRotation(this.weapon.rotation * 0.7).setDepth(this.emp.depth + 1);
  }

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
    if (a.uniquePE < cfg.cost || (st[cfg.id] || 0) >= cfg.stock) return;
    a.uniquePE -= cfg.cost; st[cfg.id] = (st[cfg.id] || 0) + 1;
    this.sfx("extract");
    this.ui.log(`E.G.O ${kind === "weapon" ? "Weapon" : "Suit"} '${cfg.name}' 추출 완료`, "amber");
    this.save(); this.ui.renderHud();
  }

  // extracted E.G.O is a limited stock shared by the facility: one piece per wearer
  inUse(slot, id) { return [this.G.employee, ...Object.values(this.G.guests || {})].filter((x) => x[slot] === id).length; }
  equip(slot, id, who = "me") {
    if (this.isClient) return this.cmd("equip", { slot, id });
    const e = who === "me" ? this.G.employee : this.memberOf(who), it = slot === "weapon" ? WEAPONS[id] : SUITS[id];
    if (!e || !it || !meetsReq(e, it.req) || e[slot] === id) return;
    const base = slot === "weapon" ? "baton" : "standard";
    if (id !== base && this.inUse(slot, id) >= (this.G.stock[slot === "weapon" ? "weapons" : "suits"][id] || 0)) {
      if (who === "me") this.ui.log("남은 재고가 없습니다 — 다른 직원이 장착 중입니다.", "bad"); return;
    }
    e[slot] = id;
    if (who === "me") this.refreshLook(); else this.guestByChar(e.id)?.relook();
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

  // ================= NPC agents =================
  refreshStaff() {
    (this.npcs || []).forEach((a) => a.destroy());
    const n = {};   // each NPC idles in its own department's main room
    this.npcs = this.G.staff.filter((m) => !m.dead).map((m) => { const f = m.dept || 0, i = (n[f] = (n[f] ?? -1) + 1), sp = IDLE_F(f); return new Agent(this, m, sp[i % sp.length]); });
  }
  // everyone simulated besides the local player: NPCs and (on a host) remote players
  get agents() { return this.guestMap ? [...(this.npcs || []), ...this.guestMap.values()] : (this.npcs || []); }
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

  // ---- damage to employees (original rules) ----
  // resistance word shown with damage numbers (정보팀 피해 정규화): 면역/내성/견딤/보통/약점/취약
  resistWord(m, type) {
    const r = (SUITS[m?.suit || "standard"] || SUITS.standard).resist[type] ?? 1;
    return r <= 0 ? "면역" : r < 0.6 ? "내성" : r < 1 ? "견딤" : r === 1 ? "보통" : r < 2 ? "약점" : "취약";
  }
  healsSp(m) { const t = WEAPONS[m?.weapon || "baton"].type; return t === "WHITE" || t === "BLACK"; }
  hostilePanic(t) { const p = t.isPlayer ? this.state.panic : t.panic; return !!p && p.type !== "prudence"; }
  // one hit on an employee. A sane attacker hitting a panicking employee: WHITE restores SP, BLACK restores SP and hurts HP,
  // RED/PALE just hurt HP. Otherwise RED→HP, WHITE→SP, BLACK→both, PALE→% of max HP.
  hitEmployee(o, type, amt, risk = "ZAYIN", suppress = false, byName = "") {
    const me = !!o.isPlayer, m = me ? this.G.employee : o.m;
    if (me ? this.state.dead : !o.alive) return;
    let d = damageTaken(m, type, amt, risk);
    if (type === "PALE") d = Math.round(maxHp(m) * d) / 100;
    const label = this.resistWord(m, type), panicking = me ? !!this.state.panic : !!o.panic;
    if (suppress && panicking && (type === "WHITE" || type === "BLACK")) {
      this.playFx("calm", o.x, o.y);
      if (me) {
        const e = this.G.employee; e.sp = Math.min(maxSp(e), e.sp + d);
        if (this.settings.damageNumbers) this.floatText(`+${d}`, "#a0d8ff");
        if (e.sp >= maxSp(e)) { this.ui.log(`${byName ? `${byName} 직원이 ` : ""}당신을 제압해 정신을 차리게 했다.`, "good"); this.endPanic(); }
        this.ui.renderHud();
      } else { const was = !!o.panic; o.suppressHit(d); if (was && !o.panic && byName) this.ui.log(`${byName}: ${o.name} 직원을 제압했다.`, "good"); }
      if (type === "BLACK") { if (me) this.hurt("hp", d, type, label); else o.applyRaw("hp", d, type, label); }
      return;
    }
    const kinds = suppress && panicking ? ["hp"] : type === "WHITE" ? ["sp"] : type === "BLACK" ? ["hp", "sp"] : ["hp"];
    this.playFx("hit", o.x, o.y - 8, { v: type, flip: false });
    for (const k of kinds) { if (me) this.hurt(k, d, type, label); else o.applyRaw(k, d, type, label); }
  }
  npcSuppress(ag, tg) {
    const w = WEAPONS[ag.m.weapon || "baton"], amt = Phaser.Math.Between(...w.dmg);
    this.sfx("swing", "sfx", 0.35); this.markAttack(ag);
    this.hitEmployee(tg, w.type, amt, w.risk, true, ag.name);
  }
  npcMurderHit(ag, tg) {
    const w = WEAPONS[ag.m.weapon || "baton"], amt = Phaser.Math.Between(...w.dmg);
    this.sfx("swing", "sfx", 0.5); this.markAttack(ag);
    this.hitEmployee(tg, w.type, amt, w.risk, false);
  }
  // 배회 panic (original): constant WHITE damage = level (risk = level) to everyone in the same room
  wandererAura(ag, lv = 1) {
    const risk = ["ZAYIN", "TETH", "HE", "WAW", "ALEPH"][Math.min(5, Math.max(1, lv)) - 1];
    for (const o of this.everyone()) if (o !== ag && o.alive && this.sameArea(ag, o)) this.hitEmployee(o, "WHITE", lv, risk, false);
  }
  onNpcPanic(ag) {
    this.sfx("panic", "sfx", 0.7);
    this.ui.log(`${ag.name} 직원 패닉 — ${PANIC[ag.panic.type].ko}. WHITE·BLACK 무기로 공격해 정신력을 채우면 돌아옵니다 (RED·PALE은 체력만 깎음).`, "bad");
    this.guestEvent?.(ag, "panic");
  }
  onNpcRecover(ag, bySuppress) { this.ui.log(`${ag.name} 직원이 ${bySuppress ? "제압되어 " : ""}정신을 차렸다.`, "good"); }
  onNpcDeath(ag) {
    if (this.heartHeld?.who === ag) this.returnHeart(ag, true);
    this.addCorpse(ag);
    if (this.carrierOf(ag)) this.dropCorpse(ag);
    for (const u of this.units) if (u.user === ag) { u.user = null; u.workInfo = null; this.drawGauge(u, null); }
    this.sfx("result_bad", "sfx", 0.7);
    this.ui.log(`<b>${ag.name} 직원 사망.</b>`, "bad");
    this.guestEvent?.(ag, "dead");
    if (this.settings.shake) this.cameras.main.shake(200, 0.003);
    this.ui.renderHud();
  }
  // one bash on a unit door by a 격리실 개방 panicker: 15% × level (max 75%) to lower the counter (original)
  onDoorBreak(ag, u) {
    if (!u?.data || !(u.qli > 0)) return;
    const lv = ag.isPlayer ? lvOf(this.G.employee) : lvOf(ag.m);
    if (Math.random() < Math.min(0.75, 0.15 * lv)) { this.ui.log(`${ag.name} 직원이 ${u.data.name_ko} 격리실 문을 내리쳤다!`, "bad"); this.lowerQliphoth(u, 1, "격리실 개방 패닉"); }
  }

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
    const { rate: r0 } = successRate(ag.m, a, D, workId);
    const rate = Math.max(0, r0 - (melt ? MELTDOWN_RATE : 0) - u.penalty);
    const tick = tickMs(ag.m, a, D);
    const w = WORKS.find((x) => x.id === workId);
    const job = ag.work = { u, workId, pe: 0, i: 0, melt, cells: new Array(max).fill(0) };
    u.workInfo = { unit: u.i, abno: D.name_ko, who: ag.name, name: w.ko, pe: 0, ne: 0, max, rate, left: tick * max, melt, flavor: "", cells: job.cells };
    u.workEnd = this.time.now + tick * max;
    this.drawGauge(u, job.cells);
    job.ev = this.time.addEvent({ delay: tick, repeat: max - 1, callback: () => {
      if (ag.state !== "work") return;
      const ok = Math.random() < rate;
      if (ok) { job.pe++; job.cells[job.i] = 1; this.spawnPeBox(u); }
      else {
        job.cells[job.i] = -1;
        const { type, min, max: dmax } = D.work_damage;
        const raw = Phaser.Math.Between(min, dmax) * (melt ? MELTDOWN_DMG : 1);
        for (const k of type === "WHITE" ? ["sp"] : type === "BLACK" ? ["hp", "sp"] : ["hp"]) ag.takeDamage(k, raw, type, D.risk);
      }
      job.i++;
      if (u.workInfo) { u.workInfo.pe = job.pe; u.workInfo.ne = job.i - job.pe; }
      this.drawGauge(u, job.cells);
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
  // automatic work: an idle NPC with 자동 작업 on takes a free unit (melting units first)
  // NPCs only work in their own department (floor), and not while an abnormality is loose on it
  updateAutoWork(time) {
    if (!this.deployDone || time < (this.recallUntil || 0)) return;
    const free = this.units.filter((u) => this.workable(u) && !(this.state.unit === u));
    for (const u of this.units) if (!free.includes(u)) u.freeSince = 0;
    if (!free.length) return;
    for (const u of free) if (!u.freeSince) u.freeSince = time;
    free.sort((a, b) => (b.melt ? 1 : 0) - (a.melt ? 1 : 0));
    for (const u of free) {
      const f = u.slot.floor;
      if (time - u.freeSince < (u.melt ? 2500 : AUTO_DELAY)) continue;
      if (!u.melt && Phaser.Math.Distance.Between(this.player.x, this.player.y, u.slot.console.x, u.slot.console.y) < 30) continue;
      if (this.breachers.some((b) => b.alive && floorOf(b) === f)) continue;
      const pool = (this.npcs || []).filter((ag) => (ag.m.dept || 0) === f && ag.alive && ag.state === "idle" && !ag.task && !ag.panic && ag.m.auto !== false && ag.sp >= maxSp(ag.m) * 0.5 && ag.hp >= maxHp(ag.m) * 0.5);
      if (!pool.length) continue;
      pool.sort((p, q) => p.lastWork - q.lastWork);
      const ag = pool[0];
      // NPCs avoid works their abnormality's rules make lethal for them
      const e = ag.m, banned = new Set();
      if (u.data.special === "spider") { banned.add("insight"); if (rankIndex(eff(e).prudence) === 0) continue; }
      if (u.data.special === "armor" && rankIndex(eff(e).fortitude) === 0) continue;
      if (e.gifts?.hat === "armor") banned.add("attachment");
      let best = null, br = -1;
      for (const w of WORKS) { if (banned.has(w.id)) continue; const r = successRate(e, u.st, u.data, w.id).rate + Math.random() * 0.02; if (r > br) { br = r; best = w.id; } }
      if (best) { this.orderNpc(u, ag.id, best); return; }
    }
  }
  // weapon hits from the local player or a remote player: suppress panicking colleagues, hurt breachers;
  // a murderous attacker hurts colleagues too
  playerHits() {
    const e = this.G.employee;
    this.hitsFrom({ x: this.player.x, y: this.player.y, facing: this.facing, wp: WEAPONS[e.weapon], murder: this.state.panic?.type === "fortitude", self: this.playerTarget(), name: e.name, who: "me" });
  }
  hitsFrom(src) {
    const reach = src.wp.reach || 16;
    const inReach = (o) => { const dx = o.x - src.x, dy = o.y - src.y; return !(Math.abs(dy) > 10 || Math.abs(dx) > reach || (Math.abs(dx) > 3 && Math.sign(dx) !== src.facing)); };
    for (const br of this.breachers) if (br.alive && inReach(br)) { this.playFx("hit", br.x - src.facing * 4, br.y - 10, { v: src.wp.type, flip: src.facing < 0 }); br.hit(Phaser.Math.Between(...src.wp.dmg), src.wp.type, src.self); this.markAttack(src.who || src.self); }
    // employees: a sane attacker only affects panicking colleagues (WHITE/BLACK restore SP, RED/PALE hurt); a murderer hurts anyone
    for (const o of this.everyone()) {
      if (o === src.self || !o.alive || !inReach(o)) continue;
      const panicking = o.isPlayer ? !!this.state.panic : !!o.panic;
      if (!panicking && !src.murder) continue;
      this.hitEmployee(o, src.wp.type, Phaser.Math.Between(...src.wp.dmg), src.wp.risk, !src.murder, src.name);
      this.markAttack(src.who || src.self);
    }
  }

  // ================= loop =================
  update(time, delta) {
    // background keep-alive only matters for a host with guests (solo: the game just pauses while hidden)
    setBackgroundKeep(!!this.settings?.bgKeep && this.net?.role === "host" && this.guestMap?.size > 0 && this.started);
    if (this.isClient) { this.clientUpdate(time, delta); return; }
    if (!this.G) return;
    const { px, py } = this.movePlayer(time);
    this.hostTick?.(time);
    this.updateWorld(time, delta, px, py);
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
    }
    if (this.atkHeld && this.canAct() && !this.state.working) {
      // holding the attack button keeps attacking at the weapon's pace (touch button: toward where you face)
      const tx = this.touch?.atk ? this.player.x + this.facing * 10 : this.input.activePointer.positionToCamera(this.cameras.main).x;
      this.startSwing(tx);
    }
    const running = !this.state.panic && (k.run?.isDown || this.touch?.run) && !typing && (vx || vy);
    if (running) mul *= 1.6;
    if (this.isCarrying()) mul *= 0.6;   // dragging a body
    this._running = !!running && !remote && body.enable;
    if (this._running) this.runDust(this, this.player.x, this.player.y, this.facing);
    if (body.enable) {
      const v = new Phaser.Math.Vector2(vx, vy).normalize().scale(moveSpeed(e) * mul);
      body.setVelocity(v.x, v.y);
    }
    if (!this.swing) { if (vx > 0.2) this.facing = 1; else if (vx < -0.2) this.facing = -1; }
    const moving = Math.abs(vx) + Math.abs(vy) > 0 || (this.state.working === "entering");
    const bob = moving ? (Math.floor(time / (running ? 110 : 170)) % 2 ? -1 : 0) : 0;
    const px = Math.round(this.player.x), py = Math.round(this.player.y + 3 + bob);
    this.camTarget.setPosition(px, Math.round(this.player.y));
    const fl = floorOf(this.player);
    if (fl !== this.camFloor) { this.camFloor = fl; const r = FLOOR_RECT(fl); this.cameras.main.setBounds(r.x1, r.y1, r.x2 - r.x1, r.y2 - r.y1); this.ui.renderHud(); }
    this.emp.setPosition(px, py).setFlipX(this.facing < 0).setDepth(this.player.y + 2).setAngle(this.state.dead ? 90 : 0);
    this.syncAura(this, e, px, py, this.player.y + 1, !this.state.dead);
    this.updateWeapon(time);
    this.overhead.setPosition(px, py - 16).setText(this.state.panic ? "!" : this.heartHeld?.who === "me" ? "♥" : "");
    return { px, py, moving };
  }

  updateWorld(time, delta, px, py) {
    const sim = this.started && !this.isClient;   // guests only draw what the host simulates
    const dt = Math.min(0.05, delta / 1000);
    if (sim) { this.agents.forEach((ag) => ag.update(time, dt)); this.breachers.forEach((b) => b.update(time, dt)); this.updateAutoWork(time); }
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
        const [hh, hs] = this.regenHeal();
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

Object.assign(FacilityScene.prototype, hostMethods, clientMethods);
