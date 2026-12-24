import Phaser from "phaser";
import ONE_SIN from "../data/one_sin.json";
import UI from "../ui/ui.js";
import { Minigame, pickPhrase, START_PHRASE } from "../ui/minigame.js";
import { newGame, loadGame, saveGame, clearGame, loadSettings, saveSettings, randomName } from "../game/save.js";
import { drawEmployee, previewURL, randomLook } from "../game/sprites.js";
import { Agent, IDLE_SPOTS, AREAS, areaOf } from "./staff.js";
import { hostMethods } from "../net/host.js";
import { clientMethods } from "../net/client.js";
import {
  WORKS, WEAPONS, SUITS, GIFTS, RESULT_KO, RISK_LV, maxHp, maxSp, successRate, tickMs, obsLevel, resultOf, statGain,
  damageTaken, moveSpeed, attackCd, panicType, PANIC, quotaFor, meltdownMax, rankOf, rankNum, meetsReq, employeeLevel,
  STATS, rankIndex, workDifficulty, SKILL_BONUS, MELTDOWN_RATE, MELTDOWN_DMG, MELTDOWN_BONUS_PE, lobBase, dayGrade,
  HIRE_COST, CUSTOM_COST, DEPT_MAX, LEVEL_MIN, levelUpCost, eff, lvOf, ranksOf, RANKS,
} from "../game/rules.js";

const T = 16;
// # wall  . floor  c containment floor  (row 8: doors onto the corridor; the containment door is a separate gate)
const MAP = [
  "##############################",
  "#.........#ccccccccc#........#",
  "#.........#ccccccccc#........#",
  "#.........#ccccccccc#........#",
  "#.........#ccccccccc#........#",
  "#.........#ccccccccc#........#",
  "#.........#ccccccccc#........#",
  "#.........#ccccccccc#........#",
  "#####.#########c#######.######",
  "#............................#",
  "#............................#",
  "#............................#",
  "#............................#",
  "##############################",
];
const ABNO_POS = { x: 15 * T + 8, y: 3 * T + 12 };
const WORK_SPOT = { x: 15 * T + 8, y: 6 * T + 12 };
const DOOR = { x: 15 * T + 8, y: 8 * T + 8 };
const CONSOLE = { x: 15 * T + 8, y: 9 * T + 6 };
const END_TERM = { x: 3 * T + 8, y: 1 * T + 14 };
const SPAWN = { x: 6 * T + 8, y: 4 * T + 8 };   // the shift starts in the control room
const ROOM = { x1: 11 * T, x2: 20 * T, y1: 1 * T, y2: 8 * T };        // containment unit
const MAIN = { x1: 21 * T, x2: 29 * T, y1: 1 * T, y2: 8 * T };        // department main room (break room)
const REGEN_MS = 15000, REGEN_AMOUNT = 6;                              // original: heals 6 HP/SP when the gauge fills
const MELTDOWN_MS = 60000;                // original: 60 s before the meltdown resolves
const LOCKDOWN_MS = 30000;                // fan rule: a failed meltdown locks the unit (One Sin has no Qliphoth counter)
const AUTO_DELAY = 7000;                  // NPCs wait this long after the unit frees up, so the player gets first pick
const SFX = ["ui_click", "work_start", "pe_success", "pe_fail", "result_good", "result_normal", "result_bad", "swing", "panic", "day_start", "extract"];
const inRect = (p, r) => p.x > r.x1 && p.x < r.x2 && p.y > r.y1 && p.y < r.y2;

export const REGEN_PERIOD = 15000;
export const LAYOUT = { SPAWN: null, WORK_SPOT: null, DOOR: null, CONSOLE: null, ROOM: null, MAIN: null };
export default class FacilityScene extends Phaser.Scene {
  constructor() { super("facility"); }

  preload() {
    this.load.image("w_baton", "assets/baton.png");
    this.load.image("w_penitence", "assets/penitence_weapon.png");
    this.load.image("one_sin", "assets/one_sin.png");
    this.load.spritesheet("halo", "assets/abno-halo.png", { frameWidth: 64, frameHeight: 64 });
    for (const k of SFX) this.load.audio(k, `assets/sfx/${k}.mp3`);
  }

  create() {
    this.started = false;
    this.settings = loadSettings();
    this.state = { working: false, panic: null, dead: false };
    this.facing = 1;
    this.meltdown = { gauge: 0, max: 4, level: 1, active: null };
    this.makeTextures();
    this.buildMap();
    this.buildAbnormality();
    this.buildPlayer();
    this.buildLabels();
    this.setupInput();
    this.setupCamera();
    this.ui = new UI(this);
    this.mini = new Minigame(document.getElementById("stage"), (k, v) => this.sfx(k, "sfx", v));
    this.applySettings();
    this.showTitle();
  }

  // ================= session / save =================
  showTitle() {
    this.started = false;
    this.ui.showTitle(!!loadGame(), () => this.startSession(loadGame()), () => {
      this.ui.hideTitle();
      this.ui.openCreate((name, look, stats) => { clearGame(); const g = newGame(name, look, stats); saveGame(g); this.startSession(g); });
    }, () => this.ui.openJoin());
  }

  startSession(g) { this.G = g; this.abno = g.abno.one_sin; this.ui.hideTitle(); this.beginDay(); }

  beginDay() {
    const e = this.G.employee;
    e.hp = maxHp(e); e.sp = maxSp(e);
    this.G.pendingGains = {};
    this.daySnapshot = JSON.stringify(this.G);
    this.dayEnergy = 0;
    this.dayStats = { works: 0, results: { good: 0, normal: 0, bad: 0 } };
    this.meltdown = { gauge: 0, max: meltdownMax(this.G.day), level: 1, active: null, pending: false };
    document.getElementById("stage").classList.remove("alarm");
    this.halo?.clearTint();
    this.lockdownUntil = 0;
    this.dayPenalty = { rate: 0 };
    this.roomUser = null; this.roomFreeSince = 0; this.deployDone = false;
    this.state = { working: false, panic: null, dead: false };
    this.regen = 0;
    this.abnoCooldownUntil = 0;
    this.player.body.enable = true;
    this.player.body.reset(SPAWN.x, SPAWN.y);
    this.refreshLook();
    this.refreshStaff();
    this.resetGuestsForDay?.();
    this.memoRanks();
    this.started = true;
    this.sfx("day_start");
    this.ui.log(`<b class="amber">${this.G.day}일차</b> 업무 시작. 목표 에너지 ${this.quota()}.`);
    if (this.G.day === 1 && this.G.totals.works === 0) this.ui.log("격리실 앞 단말기에서 작업을 지시하세요. 휴게실(메인룸)의 재생로 게이지가 찰 때마다 안에 있는 직원이 회복합니다.");
    this.ui.renderHud();
    saveGame(this.G);
  }

  quota() { return quotaFor(this.G.day); }
  save() { saveGame(this.G); }
  toTitle() { if (this.isClient) return this.leaveRoom(); this.closeRoom?.(); this.save(); this.showTitle(); }

  retryDay() { if (this.isClient) return; this.G = JSON.parse(this.daySnapshot); this.abno = this.G.abno.one_sin; this.beginDay(); }

  endDay() {
    this.started = false;
    // the day can end in almost any situation once the quota is met (original): tidy up meltdowns and alarms
    this.meltdown.pending = false;
    if (this.meltdown.active) { this.clearMeltdown(false); this.ui.log("퇴근 — 진행 중이던 클리포트 폭주는 정리되었습니다.", "dim"); }
    this.lockdownUntil = 0;
    this.meltFx.setFillStyle(0xd8282c, 0);
    this.lamps.forEach((l) => l.setFillStyle(0x3a1a1a)); this.lampGlow.setFillStyle(0xd8282c, 0);
    this.agents.forEach((ag) => { if (ag.work) this.finishNpcWork(ag, true); if (ag.panic) ag.endPanic(false); });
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
    const base = lobBase(this.G.day), penalty = 0; // no breaching abnormality exists yet
    const lob = Math.max(0, base * mult - penalty);
    this.G.lob += lob;
    const dead = this.G.staff.filter((m) => m.dead);
    this.G.staff = this.G.staff.filter((m) => !m.dead);   // the dead don't come back (original)
    this.save();
    this.sfx("result_good");
    const lobSum = { base, grade, mult, penalty, gained: lob, total: this.G.lob, alive, staff: total };
    this.guestsDayEnd?.(lobSum, dead.map((m) => m.name));
    this.ui.openDayEnd({ day: this.G.day, energy: this.dayEnergy, quota: this.quota(), works: this.dayStats.works, results: this.dayStats.results, gains, before, after: { ...e.stats },
      lob: { base, grade, mult, penalty, gained: lob, total: this.G.lob, alive, staff: total }, dead: dead.map((m) => m.name) });
  }

  nextDay() { if (this.isClient) return; this.G.day++; this.beginDay(); }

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
    g.clear(); g.fillStyle(0xffffff).fillRect(0, 0, 1, 1); g.generateTexture("px", 1, 1);
    tile("console", (g) => { g.fillStyle(0x1a1a22).fillRect(0, 0, 10, 8); g.fillStyle(0x4fd17a).fillRect(1, 1, 8, 3); g.fillStyle(0x6a6c7c).fillRect(2, 5, 6, 2); }, 10, 8);
    tile("term", (g) => { g.fillStyle(0x1a1a22).fillRect(0, 0, 14, 10); g.fillStyle(0xf0b429).fillRect(1, 1, 12, 4); g.fillStyle(0x6a6c7c).fillRect(2, 6, 10, 3); }, 14, 10);
    tile("pebox", (g) => { g.fillStyle(0x0c0c12).fillRect(0, 0, 5, 5); g.fillStyle(0x4fd17a).fillRect(1, 1, 3, 3); g.fillStyle(0x9ff0b8).fillRect(1, 1, 1, 1); }, 5, 5);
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
      if (ch === "#") {
        const below = y + 1 < H ? MAP[y + 1][x] : "#";
        this.add.image(px, py, below === "#" ? "wall_top" : "wall_face").setOrigin(0).setDepth(below === "#" ? -5 : py + T);
        const r = this.add.rectangle(px + T / 2, py + T / 2, T, T).setVisible(false);
        this.physics.add.existing(r, true); this.walls.add(r);
      } else {
        const inMain = x >= 21 && x <= 28 && y >= 1 && y <= 7;
        this.add.image(px, py, ch === "c" ? "floor_c" : inMain ? "floor_b" : "floor").setOrigin(0).setDepth(-10);
      }
    }
    // containment door (a gate that opens only for work)
    this.doorImg = this.add.image(DOOR.x, DOOR.y, "door_closed").setDepth(DOOR.y + 8);
    this.doorBody = this.add.rectangle(DOOR.x, DOOR.y, T, T).setVisible(false);
    this.physics.add.existing(this.doorBody, true);

    this.add.image(CONSOLE.x + 12, CONSOLE.y - 2, "console").setDepth(CONSOLE.y);
    // timers (work cooldown, work in progress, meltdown) show right above the containment door
    this.doorSign = this.add.text(DOOR.x, DOOR.y - 9, "", { fontFamily: "Galmuri7", fontSize: "8px", color: "#f0b429", stroke: "#0c0c12", strokeThickness: 2 }).setOrigin(0.5, 1).setDepth(10004);
    this.add.image(END_TERM.x, END_TERM.y - 4, "term").setDepth(END_TERM.y);

    // main room furniture: solid, y-sorted by its bottom edge
    this.furniture = this.physics.add.staticGroup();
    const place = (key, x, y, bw, bh) => {
      const img = this.add.image(x, y, key).setOrigin(0.5, 1).setDepth(y);
      const b = this.add.rectangle(x, y - bh / 2, bw, bh).setVisible(false);
      this.physics.add.existing(b, true); this.furniture.add(b);
      return img;
    };
    place("bench", 23 * T + 8, 3 * T + 8, 26, 6);
    place("table", 26 * T + 8, 4 * T + 2, 18, 6);
    place("bench", 23 * T + 8, 6 * T + 8, 26, 6);
    this.add.image(28 * T + 4, 1 * T + 10, "regen").setDepth(1 * T + 19);
    this.regenGauge = this.add.graphics().setDepth(10000);

    this.interactables = [
      { id: "console", x: CONSOLE.x, y: CONSOLE.y, r: 18, label: "격리실 단말기 — 단 한 번의 악과 수백 가지의 선행" },
      { id: "endday", x: END_TERM.x, y: END_TERM.y + 10, r: 18, label: "관제실 단말기 — 인사 관리 · 업무 종료" },
    ];
  }

  buildAbnormality() {
    this.anims.create({ key: "halo", frames: this.anims.generateFrameNumbers("halo", { start: 0, end: 179 }), frameRate: 30, repeat: -1 });
    this.halo = this.add.sprite(ABNO_POS.x, ABNO_POS.y, "halo").play("halo").setBlendMode(Phaser.BlendModes.ADD).setDepth(ABNO_POS.y - 1);
    this.abnoSprite = this.add.image(ABNO_POS.x, ABNO_POS.y, "one_sin").setDepth(ABNO_POS.y);
    this.abnoBob = { y: 0 };
    this.tweens.add({ targets: this.abnoBob, y: -2, duration: 1600, yoyo: true, repeat: -1, ease: "Sine.inOut" });
    this.peGauge = this.add.graphics().setDepth(10000);
    this.meltFx = this.add.rectangle(ROOM.x1, ROOM.y1, ROOM.x2 - ROOM.x1, ROOM.y2 - ROOM.y1, 0xd8282c, 0).setOrigin(0).setDepth(9000);
    // alarm lamps beside the containment door and in the corridor (blink during a meltdown)
    this.lamps = [[-11, -5], [11, -5], [-48, 6], [48, 6]].map(([dx, dy]) => this.add.rectangle(DOOR.x + dx, DOOR.y + dy, 3, 3, 0x3a1a1a).setDepth(10003));
    this.lampGlow = this.add.circle(DOOR.x, DOOR.y + 8, 34, 0xd8282c, 0).setDepth(9001).setBlendMode(Phaser.BlendModes.ADD);
    this.roomText = this.add.text(ROOM.x1 + 4, ROOM.y1 + 2, "", { fontFamily: "Galmuri7", fontSize: "8px", color: "#e8574a", stroke: "#0c0c12", strokeThickness: 2 }).setDepth(10001);
  }

  buildPlayer() {
    this.player = this.physics.add.image(SPAWN.x, SPAWN.y, "px").setVisible(false);
    this.player.body.setSize(8, 5);
    this.physics.add.collider(this.player, this.walls);
    this.physics.add.collider(this.player, this.furniture);
    this.physics.add.collider(this.player, this.doorBody, null, () => this.doorClosed());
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
      this.textures.addCanvas(key, drawEmployee(e.look, e.suit, e.gift, st));
    }
    this.emp.setTexture("emp_normal").setVisible(true);
    this.weapon.setTexture(WEAPONS[e.weapon].sprite).setOrigin(0.5, e.weapon === "penitence" ? 0.9 : 0.85);
  }
  lookURL(suit) { const e = this.G.employee; return previewURL(e.look, suit || e.suit, e.gift, 4); }

  buildLabels() {
    const lbl = (x, y, s, c = "#6c6a7c") => this.add.text(x, y, s, { fontFamily: "Galmuri7", fontSize: "8px", color: c }).setOrigin(0.5).setDepth(-8);
    lbl(6 * T, 1 * T + 6, "관제실");
    lbl(24 * T, 1 * T + 6, "휴게실");
    lbl(15 * T + 8, 9 * T + 16, "O-03-03", "#4fd17a");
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
      if (want) { this.atkHeld = true; this.startSwing(w.x); }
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
    cam.setBounds(0, 0, this.mapW, this.mapH);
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
  nearest() { return this.interactables.find((o) => this.near(o)); }
  cooldownLeft() { return Math.max(0, this.abnoCooldownUntil - this.time.now); }
  roomBusyBy() { if (this.isClient) return this._busy; return this.roomUser && this.roomUser !== "me" ? this.roomUser.name : null; }
  inRoom() { return inRect(this.player, { ...ROOM, y2: 9 * T }); } // the door tile counts as inside, so it never closes on someone standing in it
  // closed for anyone outside unless a work is starting; closed behind the worker while the work runs
  doorClosed() { return this.state.working ? true : !this.inRoom(); }

  interact(target) {
    if (!this.canAct() || this.state.working) return;
    const o = target || this.nearest();
    if (!o) return;
    this.sfx("ui_click", "ui");
    if (o.id === "console") this.ui.openConsole();
    if (o.id === "endday") this.ui.openControl();
  }

  // ================= work =================
  startWork(workId) {
    if (this.isClient) return this.cmd("work", { workId });
    if (this.state.working || this.cooldownLeft() > 0 || this.roomUser) return;
    this.state.working = "entering";
    this.roomUser = "me"; this.deployDone = true;
    this.player.body.enable = false;
    this.sfx("work_start");
    this.doorImg.setTexture("door_open");
    if (!this.meltdown.active) this.bumpMeltdown(); // original: counts works started on units that are not melting down
    const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, WORK_SPOT.x, WORK_SPOT.y);
    this.tweens.add({
      targets: this.player, x: WORK_SPOT.x, y: WORK_SPOT.y, duration: Math.max(200, (d / 60) * 1000),
      onComplete: () => {
        this.player.body.reset(WORK_SPOT.x, WORK_SPOT.y); this.player.body.enable = true;
        this.doorImg.setTexture("door_closed");
        this.state.working = true;
        this.runWork(workId);
      },
    });
  }

  drawGauge(cells) {
    const g = this.peGauge; g.clear();
    if (!cells) return;
    const cw = 3, gap = 1, w = cells.length * (cw + gap) - gap, x0 = Math.round(ABNO_POS.x - w / 2), y0 = ABNO_POS.y - 22;
    g.fillStyle(0x0c0c12).fillRect(x0 - 2, y0 - 2, w + 4, 8);
    cells.forEach((c, i) => g.fillStyle(c === 1 ? 0x4fd17a : c === -1 ? 0xe8574a : 0x3a3b48).fillRect(x0 + i * (cw + gap), y0, cw, 4));
  }

  // each PE-box: the minigame must be cleared AND the success roll must pass (clearing adds SKILL_BONUS).
  // A failed minigame is always an NE-box. 절제 gives more time and shortens the gap between rounds.
  // who: "me" (local minigame) or a GuestAgent (the minigame runs on that player's browser)
  async runWork(workId, who = "me") {
    const me = who === "me", e = me ? this.G.employee : who.m, a = this.abno, max = ONE_SIN.pe_box_max;
    const job = {}; if (!me) who.gjob = job;
    const live = () => me ? (this.state.working === true && !this.state.panic && !this.state.dead)
      : (who.gjob === job && who.state === "work" && !who.panic && who.alive && this.guestMap?.has(who.peer));
    const melt = !!this.meltdown.active;
    const { rate: baseRate, pref } = successRate(e, a, ONE_SIN, workId);
    const rate = Math.max(0, baseRate - (melt ? MELTDOWN_RATE : 0) - this.dayPenalty.rate);
    const gap = Math.round(tickMs(e, a, ONE_SIN) * 0.35);
    const diff = workDifficulty(pref, eff(e).temperance, melt, RISK_LV[ONE_SIN.risk], this.G.day);
    const w = WORKS.find((x) => x.id === workId);
    const cells = new Array(max).fill(0);
    const perRound = 2600 * diff.time + gap;
    let pe = 0, interrupted = false;
    this.workInfo = { who: me ? null : who.name, name: w.ko, pe: 0, ne: 0, max, rate, left: perRound * max, flavor: "", melt, cells };
    this.workEnd = this.time.now + perRound * max;
    this.drawGauge(cells);
    this.ui.log(`${me ? "" : `${who.name}: `}${w.ko} 작업 시작 (성공률 ${Math.round(rate * 100)}%, 미니게임 성공 시 +${SKILL_BONUS * 100}%p)${melt ? ' <span class="bad">— 클리포트 폭주 중</span>' : ""}`);
    this.flavor(0);
    this.workInfo.phrase = START_PHRASE;
    if (me) await this.mini.intro(1200);
    else { this.net.send(who.peer, { t: "intro" }); await new Promise((r) => this.time.delayedCall(1200, r)); }
    let lastPhrase = "";
    for (let i = 0; i < max; i++) {
      if (!live()) { interrupted = true; break; }
      let phrase = pickPhrase(workId); if (phrase === lastPhrase) phrase = pickPhrase(workId); lastPhrase = phrase;
      this.workInfo.phrase = phrase;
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
      if (ok) { pe++; cells[i] = 1; this.spawnPeBox(); this.sfx("pe_success", "sfx", 0.5); }
      else {
        cells[i] = -1;
        const { type, min, max: dmax } = ONE_SIN.work_damage;
        const raw = Phaser.Math.Between(min, dmax) * (melt ? MELTDOWN_DMG : 1) * (1 - cut);
        if (me) this.hurt("sp", damageTaken(e, type, raw, ONE_SIN.risk), type);
        else who.takeDamage("sp", raw, type, ONE_SIN.risk);
      }
      this.drawGauge(cells);
      this.workInfo.pe = pe; this.workInfo.ne = i + 1 - pe;
      this.workEnd = this.time.now + perRound * (max - i - 1);
      if ([2, 4, 6, 8].includes(i + 1)) this.flavor(i + 1);
      if (!live()) { interrupted = true; break; }
      if (i < max - 1) await new Promise((r) => this.time.delayedCall(gap, r));
    }
    if (me) {
      this.mini.hide();
      if (this.state.working === true) this.finishWork(workId, pe, interrupted, melt, "me");
      else if (this.roomUser === "me") this.roomUser = null;
      return;
    }
    if (who.gjob !== job) return;
    who.gjob = null;
    this.net?.send(who.peer, { t: "miniHide" });
    this.finishWork(workId, pe, interrupted, melt, who);
    if (who.state === "work") who.state = "idle";
    this.net?.send(who.peer, { t: "workEnd" });
  }

  flavor(step) {
    const list = ONE_SIN.flavor?.[String(step)];
    if (!list) return;
    const line = list[Math.floor(Math.random() * list.length)];
    if (this.workInfo) this.workInfo.flavor = line;
    this.ui.log(`<span class="flavor">${line}</span>`);
  }

  spawnPeBox() {
    const b = this.add.image(ABNO_POS.x + Phaser.Math.Between(-6, 6), ABNO_POS.y - 4, "pebox").setDepth(10000);
    this.tweens.add({ targets: b, y: b.y - 14, alpha: 0, duration: 700, ease: "Quad.out", onComplete: () => b.destroy() });
  }

  // shared end of a work, for the player ("me") or an NPC agent
  finishWork(workId, pe, interrupted, melt, who = "me") {
    const me = who === "me", e = me ? this.G.employee : who.m, a = this.abno, w = WORKS.find((x) => x.id === workId);
    const nm = me ? "" : `${who.name}: `;
    const result = resultOf(pe, ONE_SIN);
    const before = Math.min(this.dayEnergy, this.quota());
    this.dayEnergy = Math.min(this.quota(), this.dayEnergy + pe); // original: boxes past the quota don't fill the energy bar
    this.G.totals.energy += pe; this.G.totals.works++;
    a.uniquePE += pe; a.works++;
    this.dayStats.works++; this.dayStats.results[result]++;
    this.abnoCooldownUntil = this.time.now + ONE_SIN.work_cooldown_ms;

    const gain = statGain(pe, result, RISK_LV[ONE_SIN.risk]);
    const bag = me ? this.G.pendingGains : (e.pending = e.pending || {});
    if (gain > 0) {
      bag[w.stat] = +((bag[w.stat] || 0) + gain).toFixed(2);   // today's growth (for the report)
      e.stats[w.stat] = Math.min(100, +(e.stats[w.stat] + gain).toFixed(2));   // applied right away
      this.statsChanged(who);
    }

    const lines = [`<div class="big ${result}">${me ? "" : `${who.name} · `}작업 결과: ${RESULT_KO[result]}</div>`, `PE-박스 ${pe}/${ONE_SIN.pe_box_max} · 고유 PE-박스 +${pe}`];
    if (!interrupted && result === "good") {
      if (me) e.sp = Math.min(maxSp(e), e.sp + ONE_SIN.effects.good_sp_heal); else who.heal(0, ONE_SIN.effects.good_sp_heal);
      lines.push(`작업한 직원의 정신력이 ${ONE_SIN.effects.good_sp_heal} 회복되었다.`);
    }
    if (!interrupted && pe >= ONE_SIN.pe_box_max) {
      const v = ONE_SIN.effects.max_pe_dept_sp_heal, pe0 = this.G.employee;
      if (!this.state.panic) pe0.sp = Math.min(maxSp(pe0), pe0.sp + v);
      this.agents.forEach((ag) => ag.heal(0, v));
      lines.push(`부서 전 직원의 정신력이 ${v} 회복되었다.`);
    }
    if ((me || who.isGuest) && !interrupted && obsLevel(a, ONE_SIN) >= 1 && Math.random() < ONE_SIN.ego.gift.chance) {
      const had = e.gift; e.gift = "penitence";
      if (!had) { lines.push(`<span class="amber">E.G.O GIFT '${GIFTS.penitence.name}' 획득!</span>`); this.sfx("extract"); if (me) this.refreshLook(); else who.relook(); this.statsChanged(who); }
    }
    if (melt && this.meltdown.active) {
      if (!interrupted) {
        a.uniquePE += MELTDOWN_BONUS_PE;
        lines.push(`<span class="amber">클리포트 폭주 진압 — 고유 PE-박스 +${MELTDOWN_BONUS_PE}</span>`);
        this.clearMeltdown(true);
      } else lines.push('<span class="bad">작업이 중단되어 폭주가 계속된다.</span>');
    }
    this.sfx(`result_${result}`, "sfx", me ? 1 : 0.6);
    if (me || this.inRoomOrNear()) this.ui.result(lines.join("<br>"), me ? 3600 : 2400);
    if (who.isGuest) this.net?.send(who.peer, { t: "result", html: lines.join("<br>") });
    this.ui.log(`${nm}${w.ko} 작업 ${RESULT_KO[result]} · PE ${pe} · ${STATS.find((x) => x.id === w.stat).ko} +${gain}`, result);
    if (this.dayEnergy >= this.quota() && before < this.quota()) this.ui.log("에너지 목표 달성! 관제실 단말기에서 업무를 종료할 수 있습니다.", "good");
    this.drawGauge(null);
    this.workInfo = null;
    this.roomUser = null;
    if (me) this.state.working = false;
    this.ui.renderHud();
    this.save();
  }
  inRoomOrNear() { return Phaser.Math.Distance.Between(this.player.x, this.player.y, DOOR.x, DOOR.y) < 90; }

  // ================= qliphoth meltdown =================
  // Fan rule: walking in no longer clears it. A full work must be finished on the melting unit
  // (harder: lower success rate, harsher minigame, more NE damage). The timer pauses while someone
  // works inside or the unit is on cooldown (original). Expiry costs energy (5 × level, original)
  // and, since One Sin has no Qliphoth counter, locks the unit for a while and lowers its success rate for the day.
  bumpMeltdown() {
    const m = this.meltdown;
    m.gauge++;
    if (m.gauge >= m.max) {
      m.gauge = 0; m.level = Math.min(10, m.level + 1);
      m.pending = true;
      this.ui.log(`클리포트 폭주 레벨 ${m.level} 상승.`, "bad");
    }
  }
  triggerMeltdown() {
    const m = this.meltdown;
    m.pending = false;
    m.active = { left: MELTDOWN_MS, level: m.level, nextSiren: 0 };
    this.sfx("panic", "sfx", 0.8);
    if (this.settings.shake) { this.cameras.main.flash(300, 160, 20, 20); this.cameras.main.shake(250, 0.003); }
    document.getElementById("stage").classList.add("alarm");
    this.halo.setTint(0xff5040);
    this.ui.log(`<b>격리실 O-03-03에 클리포트 폭주 발생!</b> 60초 안에 작업을 끝까지 마쳐야 진압됩니다.`, "bad");
    this.ui.result(`<div class="big bad">클리포트 폭주</div>O-03-03 · 60초 안에 작업을 완료하세요<br><span class="small9 dim">폭주 중 작업: 성공률 −${MELTDOWN_RATE * 100}%p · 판정이 엄격해지고 NE 피해 ×${MELTDOWN_DMG}</span>`, 4000);
    this.ui.renderHud();
  }
  clearMeltdown(byWork) {
    if (!this.meltdown.active) return;
    this.meltdown.active = null;
    document.getElementById("stage").classList.remove("alarm");
    this.halo.clearTint();
    if (byWork) this.ui.log("작업을 마쳐 클리포트 폭주를 진압했다.", "good");
    this.ui.renderHud();
  }
  updateMeltdown(time, delta) {
    const m = this.meltdown, a = m.active;
    if (!a && m.pending && !this.roomUser && this.cooldownLeft() <= 0) this.triggerMeltdown();
    const blink = Math.floor(time / 300) % 2 === 0;
    const lampOn = (a && blink) || (this.lockdownUntil > time && Math.floor(time / 700) % 2 === 0);
    this.lamps.forEach((l, i) => l.setFillStyle(lampOn ? (i % 2 ? 0xff6050 : 0xe8302a) : 0x3a1a1a));
    this.lampGlow.setFillStyle(0xd8282c, a ? (blink ? 0.14 : 0.04) : 0);
    if (this.lockdownUntil > time) { this.meltFx.setFillStyle(0x101018, 0.45); return; }
    if (!a) { this.meltFx.setFillStyle(0xd8282c, 0); this.abnoSprite.clearTint(); return; }
    const paused = !!this.roomUser || this.cooldownLeft() > 0;
    if (!paused) a.left -= delta;
    // flickering red lights in the unit
    const flick = Math.random() < 0.06 ? 0.38 : 0.16 + 0.1 * Math.sin(time / 140);
    this.meltFx.setFillStyle(0xd8282c, flick);
    this.abnoSprite.setTint(Math.sin(time / 200) > 0 ? 0xffb0a0 : 0xffffff);
    if (!paused && time > a.nextSiren) { a.nextSiren = time + 2600; this.sfx("pe_fail", "sfx", 0.35); }
    if (a.left <= 0) this.failMeltdown(a.level);
  }
  failMeltdown(level) {
    const loss = 5 * level;
    this.dayEnergy = Math.max(0, this.dayEnergy - loss);
    this.lockdownUntil = this.time.now + LOCKDOWN_MS;
    this.abnoCooldownUntil = Math.max(this.abnoCooldownUntil, this.lockdownUntil);
    this.dayPenalty.rate = +(this.dayPenalty.rate + 0.05).toFixed(2);
    this.clearMeltdown(false);
    this.sfx("result_bad");
    if (this.settings.shake) this.cameras.main.shake(400, 0.006);
    this.ui.log(`폭주 진압 실패 — 에너지 −${loss}. 격리실이 ${LOCKDOWN_MS / 1000}초간 봉쇄되고, 오늘 이 환상체의 작업 성공률이 −${Math.round(this.dayPenalty.rate * 100)}%가 됩니다.`, "bad");
    this.ui.result(`<div class="big bad">폭주 진압 실패</div>에너지 −${loss} · 격리실 봉쇄 ${LOCKDOWN_MS / 1000}초<br>오늘 작업 성공률 −${Math.round(this.dayPenalty.rate * 100)}%`, 4500);
    this.ui.renderHud();
  }

  updateDoorSign(time) {
    let txt = "", col = "#f0b429";
    if (this.meltdown.active) { txt = `폭주 ${Math.ceil(this.meltdown.active.left / 1000)}초`; col = Math.floor(time / 400) % 2 ? "#e8574a" : "#ffb0a0"; }
    else if (this.lockdownUntil > time) { txt = `봉쇄 ${Math.ceil((this.lockdownUntil - time) / 1000)}초`; col = "#e8574a"; }
    else if (this.workInfo) { txt = `작업 중 ${Math.max(0, Math.ceil(this.workInfo.left / 1000))}초`; col = "#4fd17a"; }
    else if (this.cooldownLeft() > 0) txt = `작업 불가 ${Math.ceil(this.cooldownLeft() / 1000)}초`;
    if (this.doorSign.text !== txt) this.doorSign.setText(txt);
    this.doorSign.setColor(col);
  }

  // ================= damage / panic / death =================
  hurt(kind, amount, type) {
    const e = this.G.employee;
    e[kind] = Math.max(0, e[kind] - amount);
    this.emp.setTintFill(0xffffff); this.time.delayedCall(80, () => this.emp.clearTint());
    if (this.settings.damageNumbers) this.floatText(`-${amount}`, type === "WHITE" ? "#f4f1e8" : "#e8574a");
    this.sfx("pe_fail", "sfx", 0.6);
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

  floatText(s, color) {
    const t = this.add.text(this.player.x, this.player.y - 20, s, { fontFamily: "Galmuri7", fontSize: "8px", color, stroke: "#0c0c12", strokeThickness: 2 }).setOrigin(0.5).setDepth(10003);
    this.tweens.add({ targets: t, y: t.y - 10, alpha: 0, duration: 800, onComplete: () => t.destroy() });
  }

  startPanic() {
    const type = panicType(this.G.employee), lv = lvOf(this.G.employee), now = this.time.now;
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
    if (this.guestMap?.size) return this.dieInRoom(reason);
    this.state.dead = true; this.started = false;
    this.mini.abort(); this.mini.hide();
    this.player.body.setVelocity(0, 0);
    this.emp.setTexture("emp_dead");
    this.sfx("result_bad");
    this.time.delayedCall(700, () => this.ui.openDeath(reason));
  }

  updatePanic(time) {
    const p = this.state.panic;
    if (time > p.recoverAt) { this.endPanic(); return { vx: 0, vy: 0, mul: 1 }; }
    if (p.type === "prudence") {
      if (time > p.suicideAt) { this.G.employee.hp = 0; this.die("자살 패닉으로"); }
      this.emp.x += Math.sin(time / 30) > 0 ? 0.5 : -0.5; // shivering
      return { vx: 0, vy: 0, mul: 1 };
    }
    if (p.type === "justice") {
      const v = new Phaser.Math.Vector2(CONSOLE.x - this.player.x, CONSOLE.y - 8 - this.player.y);
      if (v.length() < 8) { this.autoSwing(time, CONSOLE.x); return { vx: 0, vy: 0, mul: 1 }; }
      v.normalize(); return { vx: v.x, vy: v.y, mul: 1 + p.lv * 0.1 };
    }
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
  beginSwing(targetX) {
    if (targetX !== undefined) this.facing = targetX >= this.player.x ? 1 : -1;
    this.swing = { start: this.time.now, dur: 240, dir: this.facing };
    this.swingN = (this.swingN || 0) + 1;
    this.sfx("swing", "sfx", 0.7);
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
  unlockInfo(kind, key) {
    if (this.isClient) return this.cmd("unlock", { kind, key });
    const a = this.abno, c = ONE_SIN.info_cost, u = a.info;
    const cost = { basic: c.basic, pref: c.pref_each, tips: c.tips_each, escape: c.escape }[kind];
    if (a.uniquePE < cost) return;
    const prev = obsLevel(a, ONE_SIN);
    if (kind === "basic" && !u.basic) u.basic = true;
    else if (kind === "pref" && !u.pref[key]) u.pref[key] = true;
    else if (kind === "tips" && !u.tips[key]) u.tips[key] = true;
    else if (kind === "escape" && !u.escape) u.escape = true;
    else return;
    a.uniquePE -= cost;
    const lv = obsLevel(a, ONE_SIN);
    if (lv > prev) { this.sfx("extract"); this.ui.log(`관찰 레벨 ${["", "I", "II", "III", "IV"][lv]} 달성 — 보너스가 적용됩니다.`, "amber"); }
    this.save(); this.ui.renderHud();
  }

  extract(kind) {
    if (this.isClient) return this.cmd("extract", { kind });
    const a = this.abno, cfg = ONE_SIN.ego[kind], st = this.G.stock[kind === "weapon" ? "weapons" : "suits"];
    if (a.uniquePE < cfg.cost || st.penitence >= cfg.stock) return;
    a.uniquePE -= cfg.cost; st.penitence++;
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
  hire({ name, look, levels = {}, custom = false }) {
    if (this.isClient) return this.hostOnly();
    const G = this.G, cost = this.hireCost(levels, custom);
    if (!this.isDeployment() || G.staff.length + 1 >= DEPT_MAX || G.lob < cost) return false;
    const stats = {};
    for (const st of STATS) { const r = levels[st.id] || 0; stats[st.id] = r ? LEVEL_MIN[r] : Phaser.Math.Between(15, 25); }
    const m = { id: G.nextStaffId++, name: (custom && name) || randomName([G.employee.name, ...G.staff.map((x) => x.name)]), look: { ...(look || randomLook()) }, stats, dept: "control", hiredDay: G.day };
    G.lob -= cost; G.staff.push(m);
    this.sfx("extract");
    this.ui.log(`${m.name} 직원을 컨트롤 팀에 고용했다. (LOB −${cost})`, "amber");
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
    this.ui.log(`${m.name} 직원을 해고했다.`, "dim");
    this.refreshStaff(); this.save(); this.ui.renderHud();
  }
  staffURL(m, scale = 4) { return previewURL(m.look, "standard", null, scale); }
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
    this.npcs = this.G.staff.filter((m) => !m.dead).map((m, i) => new Agent(this, m, IDLE_SPOTS[i % IDLE_SPOTS.length]));
  }
  // everyone simulated besides the local player: NPCs and (on a host) remote players
  get agents() { return this.guestMap ? [...(this.npcs || []), ...this.guestMap.values()] : (this.npcs || []); }
  agentOf(id) { return (this.npcs || []).find((a) => String(a.id) === String(id)); }
  get workSpot() { return WORK_SPOT; }
  get consolePos() { return CONSOLE; }
  playerTarget() {
    const sc = this;
    return this._pt || (this._pt = { isPlayer: true, get x() { return sc.player.x; }, get y() { return sc.player.y; }, isPanicking: () => !!sc.state.panic, get alive() { return !sc.state.dead; } });
  }
  sameArea(a, b) { return areaOf(a) === areaOf(b); }
  everyone() { return [this.playerTarget(), ...this.agents.filter((a) => a.alive)]; }
  panickedNear(ag) {
    let best = null, bd = 90;
    for (const o of this.everyone()) {
      if (o === ag || !o.alive || !o.isPanicking() || !this.sameArea(ag, o)) continue;
      const d = Math.hypot(o.x - ag.x, o.y - ag.y); if (d < bd) { bd = d; best = o; }
    }
    return best;
  }
  victimNear(ag, r) {
    let best = null, bd = r;
    for (const o of this.everyone()) {
      if (o === ag || !o.alive || !this.sameArea(ag, o)) continue;
      if (o.isPlayer && this.state.working === "entering") continue;
      const d = Math.hypot(o.x - ag.x, o.y - ag.y); if (d < bd) { bd = d; best = o; }
    }
    return best;
  }
  floatTextAt(x, y, s, color) {
    const t = this.add.text(x, y, s, { fontFamily: "Galmuri7", fontSize: "8px", color, stroke: "#0c0c12", strokeThickness: 2 }).setOrigin(0.5).setDepth(10003);
    this.tweens.add({ targets: t, y: t.y - 10, alpha: 0, duration: 800, onComplete: () => t.destroy() });
  }
  randomPointIn(area) {
    if (area === "main") return Phaser.Utils.Array.GetRandom(IDLE_SPOTS);
    const r = AREAS[area], pad = area === "corridor" ? 0 : 0;
    if (area === "corridor") return { x: Phaser.Math.Between(2 * T, 28 * T), y: Phaser.Math.Between(9.3 * T, 12.4 * T) };
    if (area === "room") return { x: Phaser.Math.Between(12 * T, 19 * T), y: Phaser.Math.Between(5 * T, 7.4 * T) };
    return { x: Phaser.Math.Between(r.x1 + 16 + pad, r.x2 - 16), y: Phaser.Math.Between(2 * T, 7.2 * T) };
  }
  randomSpotAnywhere() { return this.randomPointIn(Phaser.Utils.Array.GetRandom(["main", "corridor", "ctrl"])); }

  // suppression hit (baton/WHITE): refills a panicking colleague's SP
  npcSuppress(ag, tg) {
    const amt = Phaser.Math.Between(...WEAPONS.baton.dmg);
    this.sfx("swing", "sfx", 0.35);
    if (tg.isPlayer) {
      const e = this.G.employee; e.sp = Math.min(maxSp(e), e.sp + amt);
      if (this.settings.damageNumbers) this.floatText(`+${amt}`, "#a0d8ff");
      if (e.sp >= maxSp(e)) { this.ui.log(`${ag.name} 직원이 당신을 제압해 정신을 차리게 했다.`, "good"); this.endPanic(); }
      this.ui.renderHud();
    } else tg.suppressHit(amt);
  }
  npcMurderHit(ag, tg) {
    const amt = Phaser.Math.Between(...WEAPONS.baton.dmg);
    this.sfx("swing", "sfx", 0.5);
    if (tg.isPlayer) this.hurt("hp", damageTaken(this.G.employee, "RED", amt), "RED");
    else tg.takeDamage("hp", amt, "RED");
  }
  wandererAura(ag) {
    for (const o of this.everyone()) {
      if (o === ag || !o.alive || !this.sameArea(ag, o)) continue;
      if (o.isPlayer) this.hurt("sp", damageTaken(this.G.employee, "WHITE", 2), "WHITE"); else o.takeDamage("sp", 2, "WHITE");
    }
  }
  onNpcPanic(ag) {
    this.sfx("panic", "sfx", 0.7);
    this.ui.log(`${ag.name} 직원 패닉 — ${PANIC[ag.panic.type].ko}. 무기로 때려 제압하면 정신력이 회복됩니다.`, "bad");
    this.guestEvent?.(ag, "panic");
  }
  onNpcRecover(ag, bySuppress) { this.ui.log(`${ag.name} 직원이 ${bySuppress ? "제압되어 " : ""}정신을 차렸다.`, "good"); }
  onNpcDeath(ag) {
    this.sfx("result_bad", "sfx", 0.7);
    this.ui.log(`<b>${ag.name} 직원 사망.</b>`, "bad");
    this.guestEvent?.(ag, "dead");
    if (this.settings.shake) this.cameras.main.shake(200, 0.003);
    this.ui.renderHud();
  }
  onDoorBreak(ag) {
    this.ui.log(`${ag.name} 직원이 격리실 문을 부수려 한다 — 격리 장치가 불안정해졌다!`, "bad");
    if (!this.meltdown.active) { if (this.roomUser) this.meltdown.pending = true; else this.triggerMeltdown(); }
  }

  // ---- NPC work ----
  canOrder(ag) { return ag && !ag.isGuest && ag.alive && !ag.panic && ag.state !== "work" && !this.roomUser && this.cooldownLeft() <= 0 && this.started; }
  orderNpc(id, workId) {
    if (this.isClient) { this.cmd("order", { id, workId }); return true; }
    const ag = this.agentOf(id);
    if (!this.canOrder(ag)) return false;
    this.deployDone = true;
    this.roomUser = ag; ag.task = { kind: "work" };
    if (!this.meltdown.active) this.bumpMeltdown();
    const w = WORKS.find((x) => x.id === workId);
    this.ui.log(`${ag.name} 직원에게 ${w.ko} 작업 지시.`);
    ag.go(WORK_SPOT, () => this.npcRunWork(ag, workId));
    this.ui.renderHud();
    return true;
  }
  npcRunWork(ag, workId) {
    if (!ag.alive || ag.panic) { if (this.roomUser === ag) this.roomUser = null; return; }
    ag.state = "work"; ag.task = null; ag.facing = 1;
    const a = this.abno, max = ONE_SIN.pe_box_max, melt = !!this.meltdown.active;
    const { rate: r0 } = successRate(ag.m, a, ONE_SIN, workId);
    const rate = Math.max(0, r0 - (melt ? MELTDOWN_RATE : 0) - this.dayPenalty.rate);
    const tick = tickMs(ag.m, a, ONE_SIN);
    const w = WORKS.find((x) => x.id === workId);
    const job = ag.work = { workId, pe: 0, i: 0, melt, cells: new Array(max).fill(0) };
    this.workInfo = { who: ag.name, name: w.ko, pe: 0, ne: 0, max, rate, left: tick * max, melt, flavor: "" };
    this.workEnd = this.time.now + tick * max;
    this.drawGauge(job.cells);
    job.ev = this.time.addEvent({ delay: tick, repeat: max - 1, callback: () => {
      if (ag.state !== "work") return;
      const ok = Math.random() < rate;
      if (ok) { job.pe++; job.cells[job.i] = 1; this.spawnPeBox(); }
      else {
        job.cells[job.i] = -1;
        const { type, min, max: dmax } = ONE_SIN.work_damage;
        ag.takeDamage("sp", Phaser.Math.Between(min, dmax) * (melt ? MELTDOWN_DMG : 1), type, ONE_SIN.risk);
      }
      job.i++;
      if (this.workInfo) { this.workInfo.pe = job.pe; this.workInfo.ne = job.i - job.pe; }
      this.drawGauge(job.cells);
      if (ag.state === "work" && job.i >= max) this.finishNpcWork(ag, false);
    } });
  }
  npcWorkInterrupted(ag) { if (ag.work) this.finishNpcWork(ag, true); }
  finishNpcWork(ag, interrupted) {
    const job = ag.work; if (!job) return;
    ag.work = null; job.ev?.remove();
    ag.lastWork = this.time.now;
    this.finishWork(job.workId, job.pe, interrupted, job.melt, ag);
    if (ag.state === "work") { ag.state = "idle"; ag.goHome(); }
  }
  // automatic work: an idle NPC with 자동 작업 on takes the unit when nobody uses it
  updateAutoWork(time) {
    if (!this.deployDone || this.roomUser || this.state.working || this.cooldownLeft() > 0 || this.lockdownUntil > time) { this.roomFreeSince = 0; return; }
    if (!this.roomFreeSince) { this.roomFreeSince = time; return; }
    if (time - this.roomFreeSince < (this.meltdown.active ? 2500 : AUTO_DELAY)) return;
    if (Phaser.Math.Distance.Between(this.player.x, this.player.y, CONSOLE.x, CONSOLE.y) < 30 && !this.meltdown.active) return; // the player is about to use it
    const pool = (this.npcs || []).filter((ag) => ag.alive && ag.state === "idle" && !ag.task && !ag.panic && ag.m.auto !== false && ag.sp >= maxSp(ag.m) * 0.5);
    if (!pool.length) return;
    pool.sort((p, q) => p.lastWork - q.lastWork);
    const ag = pool[0];
    let best = WORKS[0].id, br = -1;
    for (const w of WORKS) { const r = successRate(ag.m, this.abno, ONE_SIN, w.id).rate + Math.random() * 0.02; if (r > br) { br = r; best = w.id; } }
    this.orderNpc(ag.id, best);
  }
  // weapon hits from the local player or a remote player: suppress panicking colleagues; a murderous attacker hurts them
  playerHits() {
    const e = this.G.employee;
    this.hitsFrom({ x: this.player.x, y: this.player.y, facing: this.facing, wp: WEAPONS[e.weapon], murder: this.state.panic?.type === "fortitude", self: this.playerTarget(), name: e.name });
  }
  hitsFrom(src) {
    for (const o of this.everyone()) {
      if (o === src.self || !o.alive) continue;
      const dx = o.x - src.x, dy = o.y - src.y;
      if (Math.abs(dy) > 10 || Math.abs(dx) > 16 || (Math.abs(dx) > 3 && Math.sign(dx) !== src.facing)) continue;
      const amt = Phaser.Math.Between(...src.wp.dmg);
      if (o.isPlayer) {
        const e = this.G.employee;
        if (this.state.panic) {
          e.sp = Math.min(maxSp(e), e.sp + amt);
          if (this.settings.damageNumbers) this.floatText(`+${amt}`, "#a0d8ff");
          if (e.sp >= maxSp(e)) { this.ui.log(`${src.name} 직원이 당신을 제압했다.`, "good"); this.endPanic(); }
          this.ui.renderHud();
        } else if (src.murder) this.hurt("hp", damageTaken(e, src.wp.type, amt), src.wp.type);
        continue;
      }
      if (o.panic) { o.suppressHit(amt); if (!o.panic) this.ui.log(`${src.name}: ${o.name} 직원을 제압했다.`, "good"); }
      else if (src.murder) o.takeDamage(src.wp.type === "WHITE" ? "sp" : "hp", amt, src.wp.type);
    }
  }

  // ================= loop =================
  update(time, delta) {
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
    }
    if (this.atkHeld && this.canAct() && !this.state.working) {
      const wp = this.input.activePointer.positionToCamera(this.cameras.main);
      this.startSwing(wp.x); // holding the attack button keeps attacking at the weapon's pace
    }
    const running = !this.state.panic && k.run?.isDown && !typing && (vx || vy);
    if (running) mul *= 1.6;
    if (body.enable) {
      const v = new Phaser.Math.Vector2(vx, vy).normalize().scale(moveSpeed(e) * mul);
      body.setVelocity(v.x, v.y);
    }
    if (!this.swing) { if (vx > 0.2) this.facing = 1; else if (vx < -0.2) this.facing = -1; }
    const moving = Math.abs(vx) + Math.abs(vy) > 0 || (this.state.working === "entering");
    const bob = moving ? (Math.floor(time / (running ? 110 : 170)) % 2 ? -1 : 0) : 0;
    const px = Math.round(this.player.x), py = Math.round(this.player.y + 3 + bob);
    this.camTarget.setPosition(px, Math.round(this.player.y));
    this.emp.setPosition(px, py).setFlipX(this.facing < 0).setDepth(this.player.y + 2).setAngle(this.state.dead ? 90 : 0);
    this.updateWeapon(time);
    this.overhead.setPosition(px, py - 16).setText(this.state.panic ? "!" : "");
    return { px, py, moving };
  }

  updateWorld(time, delta, px, py) {
    const sim = this.started && !this.isClient;   // guests only draw what the host simulates
    if (sim) { const dt = Math.min(0.05, delta / 1000); this.agents.forEach((ag) => ag.update(time, dt)); this.updateAutoWork(time); }
    this.halo.y = ABNO_POS.y - 2 + this.abnoBob.y;
    this.abnoSprite.y = ABNO_POS.y + Math.round(this.abnoBob.y);
    const npcAtDoor = this.agents.some((ag) => ag.alive && Math.abs(ag.x - DOOR.x) < 9 && Math.abs(ag.y - DOOR.y) < 14);
    if (this.state.working !== "entering") this.doorImg.setTexture(this.doorClosed() && !npcAtDoor ? "door_closed" : "door_open");

    // department main room regenerator (재생로): gauge fills over time, heals everyone inside, resets
    if (sim) {
      this.regen += delta;
      if (this.regen >= REGEN_MS) {
        this.regen = 0;
        if (inRect(this.player, MAIN) && !this.state.dead) { this.heal(REGEN_AMOUNT, REGEN_AMOUNT); this.ui.log(`재생로 작동 — HP·SP ${REGEN_AMOUNT} 회복`, "good"); }
        this.agents.forEach((ag) => { if (inRect(ag, MAIN)) ag.heal(REGEN_AMOUNT, REGEN_AMOUNT); });
      }
      this.updateMeltdown(time, delta);
    } else if (this.isClient) this.clientVisuals(time);
    const g = this.regenGauge, x0 = 28 * T - 3, y0 = 1 * T + 21, w = 14;
    g.clear().fillStyle(0x0c0c12).fillRect(x0 - 1, y0 - 1, w + 2, 4).fillStyle(0x4fd17a).fillRect(x0, y0, Math.round(w * Math.min(1, (this.regen || 0) / REGEN_MS)), 2);

    if (this.workInfo) this.workInfo.left = this.workEnd - time;
    this.updateDoorSign(time);
    this._panelT = (this._panelT || 0) + delta;
    if (this._panelT > 250) { this._panelT = 0; this.ui.renderWork(this.workInfo); }

    const o = this.canAct() && !this.state.working ? this.nearest() : null;
    if (o) {
      let extra = "";
      if (o.id === "console" && this.cooldownLeft() > 0) extra = ` <span class="dim">(작업 불가 ${Math.ceil(this.cooldownLeft() / 1000)}초)</span>`;
      if (o.id === "endday") extra = this.dayEnergy >= this.quota() ? ' <span class="good">퇴근 가능</span>' : this.isDeployment() ? ' <span class="amber">배치 단계</span>' : ` <span class="dim">(${this.dayEnergy}/${this.quota()})</span>`;
      this.ui.prompt(`<b>[${this.settings.keys.interact}]</b> ${o.label}${extra}`, () => this.interact(o));
    } else if (this.state.working === true) {
      this.ui.prompt(`<span class="amber">작업 중</span> — 끝날 때까지 격리실 안에서 자유롭게 움직일 수 있습니다`);
    } else this.ui.prompt(null);
  }
}

Object.assign(LAYOUT, { SPAWN, WORK_SPOT, DOOR, CONSOLE, ROOM, MAIN, T });
Object.assign(FacilityScene.prototype, hostMethods, clientMethods);
