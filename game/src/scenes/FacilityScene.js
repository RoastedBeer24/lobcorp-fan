import Phaser from "phaser";
import ONE_SIN from "../data/one_sin.json";
import UI from "../ui/ui.js";
import { newGame, loadGame, saveGame, clearGame, loadSettings, saveSettings } from "../game/save.js";
import {
  WORKS, WEAPONS, GIFTS, RESULT_KO, maxHp, maxSp, successRate, tickMs, obsLevel, resultOf, statGain,
  damageTaken, moveSpeed, panicType, PANIC, quotaFor, rankOf,
} from "../game/rules.js";

const T = 16;
// # wall  . floor  c containment floor   (row 8 holds the doors onto the corridor)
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
const CONSOLE = { x: 15 * T + 8, y: 9 * T + 4 };
const END_TERM = { x: 5 * T + 8, y: 1 * T + 14 };
const SPAWN = { x: 5 * T + 8, y: 4 * T + 8 };
const BREAK_ROOM = { x1: 21 * T, x2: 29 * T, y1: 1 * T, y2: 8 * T };
const SFX = ["ui_click", "work_start", "pe_success", "pe_fail", "result_good", "result_normal", "result_bad", "swing", "panic", "day_start", "extract"];

export default class FacilityScene extends Phaser.Scene {
  constructor() { super("facility"); }

  preload() {
    for (const s of ["standard", "penitence"]) for (const h of ["short", "side", "long"]) this.load.image(`${s}_${h}`, `assets/chars/${s}_${h}.png`);
    this.load.image("w_baton", "assets/baton.png");
    this.load.image("w_penitence", "assets/penitence_weapon.png");
    this.load.image("gift_penitence", "assets/gift_penitence.png");
    this.load.image("one_sin", "assets/one_sin.png");
    this.load.spritesheet("halo", "assets/abno-halo.png", { frameWidth: 64, frameHeight: 64 });
    for (const k of SFX) this.load.audio(k, `assets/sfx/${k}.mp3`);
  }

  create() {
    this.started = false;
    this.settings = loadSettings();
    this.state = { working: false, panic: null, dead: false };
    this.facing = 1;
    this.qliphoth = { gauge: 0, max: 4, level: 0 };
    this.makeTextures();
    this.buildMap();
    this.buildAbnormality();
    this.buildPlayer();
    this.buildLabels();
    this.setupInput();
    this.setupCamera();
    this.ui = new UI(this);
    this.applySettings();
    this.showTitle();
  }

  // ================= session / save =================
  showTitle() {
    this.started = false;
    this.ui.showTitle(!!loadGame(), () => this.startSession(loadGame()), () => {
      this.ui.hideTitle();
      this.ui.openCreate((name, hair) => { clearGame(); const g = newGame(name, hair); saveGame(g); this.startSession(g); });
    });
  }

  startSession(g) {
    this.G = g;
    this.abno = g.abno.one_sin;
    this.ui.hideTitle();
    this.beginDay();
  }

  beginDay() {
    const e = this.G.employee;
    e.hp = maxHp(e); e.sp = maxSp(e);
    this.daySnapshot = JSON.stringify(this.G);
    this.dayEnergy = 0;
    this.dayStats = { works: 0, results: { good: 0, normal: 0, bad: 0 }, gains: {} };
    this.qliphoth = { gauge: 0, max: 4, level: 0 };
    this.state = { working: false, panic: null, dead: false };
    this.player.body.enable = true;
    this.player.body.reset(SPAWN.x, SPAWN.y);
    this.refreshLook();
    this.abnoCooldownUntil = 0;
    this.started = true;
    this.sfx("day_start");
    this.ui.log(`<b class="amber">${this.G.day}일차</b> 업무를 시작합니다. 목표 에너지 ${this.quota()}.`);
    if (this.G.day === 1 && this.G.totals.works === 0) this.ui.log("격리실 앞 단말기에서 작업을 지시하세요. 휴게실에 있으면 정신력이 천천히 회복됩니다.");
    this.ui.renderHud();
    saveGame(this.G);
  }

  quota() { return quotaFor(this.G.day); }
  save() { saveGame(this.G); }

  toTitle() { this.save(); this.showTitle(); }

  retryDay() {
    this.G = JSON.parse(this.daySnapshot);
    this.abno = this.G.abno.one_sin;
    this.beginDay();
  }

  endDay() {
    this.started = false;
    document.getElementById("result").classList.add("hidden");
    this.sfx("result_good");
    this.ui.openDayEnd({ day: this.G.day, energy: this.dayEnergy, quota: this.quota(), works: this.dayStats.works, results: this.dayStats.results, gains: this.dayStats.gains });
  }

  nextDay() { this.G.day++; this.beginDay(); }

  applySettings() {
    saveSettings(this.settings);
    this.sound.volume = this.settings.master;
    this.fitZoom?.();
  }

  sfx(key, vol = 1) {
    if (!this.cache.audio.exists(key)) return;
    this.sound.play(key, { volume: this.settings.sfx * vol });
  }

  // ================= world =================
  makeTextures() {
    const g = this.add.graphics();
    const tile = (key, draw) => { g.clear(); draw(g); g.generateTexture(key, T, T); };
    tile("floor", (g) => { g.fillStyle(0x24252e).fillRect(0, 0, T, T); g.fillStyle(0x2c2d38).fillRect(0, 0, T, 1).fillRect(0, 0, 1, T); });
    tile("floor_c", (g) => { g.fillStyle(0x30323d).fillRect(0, 0, T, T); g.fillStyle(0x3a3c49).fillRect(0, 0, T, 1).fillRect(0, 0, 1, T); g.fillStyle(0x2a2c36).fillRect(7, 7, 2, 2); });
    tile("floor_b", (g) => { g.fillStyle(0x2a2622).fillRect(0, 0, T, T); g.fillStyle(0x34302a).fillRect(0, 0, T, 1).fillRect(0, 0, 1, T); });
    tile("wall_top", (g) => { g.fillStyle(0x15151c).fillRect(0, 0, T, T); });
    tile("wall_face", (g) => {
      g.fillStyle(0x15151c).fillRect(0, 0, T, 4); g.fillStyle(0x4a4c5c).fillRect(0, 4, T, 2);
      g.fillStyle(0x393a48).fillRect(0, 6, T, 9); g.fillStyle(0x2a2b36).fillRect(0, 15, T, 1);
    });
    tile("hazard", (g) => {
      g.fillStyle(0x30323d).fillRect(0, 0, T, T);
      for (let i = -T; i < T * 2; i += 6) { g.fillStyle(0xc9a227); g.fillTriangle(i, T, i + 3, T, i + T + 3, 0); g.fillTriangle(i, T, i + T, 0, i + T + 3, 0); }
    });
    g.clear(); g.fillStyle(0xffffff).fillRect(0, 0, 1, 1); g.generateTexture("px", 1, 1);
    g.clear(); g.fillStyle(0x1a1a22).fillRect(0, 0, 10, 8); g.fillStyle(0x4fd17a).fillRect(1, 1, 8, 3); g.fillStyle(0x6a6c7c).fillRect(2, 5, 6, 2); g.generateTexture("console", 10, 8);
    g.clear(); g.fillStyle(0x1a1a22).fillRect(0, 0, 14, 10); g.fillStyle(0xf0b429).fillRect(1, 1, 12, 4); g.fillStyle(0x6a6c7c).fillRect(2, 6, 10, 3); g.generateTexture("term", 14, 10);
    g.clear(); g.fillStyle(0x0c0c12).fillRect(0, 0, 5, 5); g.fillStyle(0x4fd17a).fillRect(1, 1, 3, 3); g.fillStyle(0x9ff0b8).fillRect(1, 1, 1, 1); g.generateTexture("pebox", 5, 5);
    g.clear(); g.fillStyle(0x3a2e26).fillRect(0, 0, 28, 8); g.fillStyle(0x56443a).fillRect(0, 0, 28, 3); g.fillStyle(0x1a1410).fillRect(2, 8, 2, 3).fillRect(24, 8, 2, 3); g.generateTexture("bench", 28, 11);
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
        const inBreak = x >= 21 && x <= 28 && y >= 1 && y <= 7;
        this.add.image(px, py, ch === "c" ? "floor_c" : inBreak ? "floor_b" : "floor").setOrigin(0).setDepth(-10);
      }
    }
    this.add.image(15 * T, 8 * T, "hazard").setOrigin(0).setDepth(-9);
    this.add.image(CONSOLE.x + 12, CONSOLE.y - 2, "console").setDepth(CONSOLE.y);
    this.add.image(END_TERM.x, END_TERM.y - 4, "term").setDepth(END_TERM.y);
    this.add.image(24 * T + 8, 4 * T, "bench").setDepth(4 * T + 6);
    this.add.image(24 * T + 8, 6 * T, "bench").setDepth(6 * T + 6);
    this.interactables = [
      { id: "console", x: CONSOLE.x, y: CONSOLE.y, r: 18, label: "격리실 단말기 — 단 한 번의 악과 수백 가지의 선행" },
      { id: "endday", x: END_TERM.x, y: END_TERM.y + 10, r: 18, label: "관제실 단말기 — 업무 종료" },
    ];
  }

  buildAbnormality() {
    this.anims.create({ key: "halo", frames: this.anims.generateFrameNumbers("halo", { start: 0, end: 179 }), frameRate: 30, repeat: -1 });
    this.halo = this.add.sprite(ABNO_POS.x, ABNO_POS.y, "halo").play("halo").setBlendMode(Phaser.BlendModes.ADD).setDepth(ABNO_POS.y - 1);
    this.abnoSprite = this.add.image(ABNO_POS.x, ABNO_POS.y, "one_sin").setDepth(ABNO_POS.y);
    this.abnoBob = { y: 0 };
    this.tweens.add({ targets: this.abnoBob, y: -2, duration: 1600, yoyo: true, repeat: -1, ease: "Sine.inOut" });
    this.peGauge = this.add.graphics().setDepth(10000);
    this.workLabel = this.add.text(ABNO_POS.x, ABNO_POS.y - 26, "", { fontFamily: "Galmuri7", fontSize: "8px", color: "#e8e6e0", stroke: "#0c0c12", strokeThickness: 2 }).setOrigin(0.5, 1).setDepth(10001);
  }

  buildPlayer() {
    this.player = this.physics.add.image(SPAWN.x, SPAWN.y, "px").setVisible(false);
    this.player.body.setSize(8, 5);
    this.physics.add.collider(this.player, this.walls);
    this.emp = this.add.image(SPAWN.x, SPAWN.y, "standard_short").setOrigin(0.5, 1);
    this.giftImg = this.add.image(SPAWN.x, SPAWN.y, "gift_penitence").setOrigin(0.5, 1).setVisible(false);
    this.weapon = this.add.image(SPAWN.x + 9, SPAWN.y - 9, "w_baton").setOrigin(0.5, 0.85);
    this.swing = null; this.lastSwing = 0;
    this.nameTag = this.add.text(0, 0, "", { fontFamily: "Galmuri7", fontSize: "8px", color: "#c8c6d0", stroke: "#0c0c12", strokeThickness: 2 }).setOrigin(0.5, 1).setDepth(10001);
    this.overhead = this.add.text(0, 0, "", { fontFamily: "Galmuri7", fontSize: "8px", color: "#e8574a", stroke: "#0c0c12", strokeThickness: 2 }).setOrigin(0.5, 1).setDepth(10002);
  }

  refreshLook() {
    const e = this.G.employee;
    this.emp.setTexture(`${e.suit}_${e.hair}`);
    this.giftImg.setVisible(!!e.gift);
    this.weapon.setTexture(WEAPONS[e.weapon].sprite);
    this.weapon.setOrigin(0.5, e.weapon === "penitence" ? 0.9 : 0.85);
    this.nameTag.setText(""); // own name tag hidden; shown for other players once multiplayer lands
  }

  buildLabels() {
    const lbl = (x, y, s, c = "#6c6a7c") => this.add.text(x, y, s, { fontFamily: "Galmuri7", fontSize: "8px", color: c }).setOrigin(0.5).setDepth(-8);
    lbl(3 * T, 1 * T + 6, "관제실");
    lbl(24 * T + 8, 1 * T + 6, "휴게실");
    lbl(15 * T + 8, 9 * T + 14, "O-03-03", "#4fd17a");
  }

  setupInput() {
    this.keys = this.input.keyboard.addKeys("W,A,S,D,UP,DOWN,LEFT,RIGHT,E,SPACE,ESC,I");
    this.keys.E.on("down", () => this.interact());
    this.keys.SPACE.on("down", () => this.startSwing());
    this.keys.I.on("down", () => { if (this.canAct()) { this.sfx("ui_click"); this.ui.openEquip(); } });
    this.keys.ESC.on("down", () => {
      if (!this.started && !this.ui.modalOpen) return;
      if (this.ui.modalOpen) { if (this.ui.dismissable) this.ui.close(); } else if (this.started) this.ui.openPause();
    });
    this.input.on("pointerdown", (p) => {
      if (!this.canAct()) return;
      const w = p.positionToCamera(this.cameras.main);
      const hit = this.interactables.find((o) => Phaser.Math.Distance.Between(w.x, w.y, o.x, o.y) < 16);
      if (hit && this.near(hit)) this.interact(hit);
    });
  }

  setupCamera() {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.mapW, this.mapH);
    cam.startFollow(this.player, true, 0.15, 0.15);
    cam.setRoundPixels(true);
    this.fitZoom = () => {
      const z = this.settings?.zoom ?? "auto", w = this.scale.width, h = this.scale.height;
      cam.setZoom(z === "auto" ? Math.max(2, Math.round(Math.min(w / 320, h / 180))) : +z);
    };
    this.fitZoom();
    this.scale.on("resize", () => this.fitZoom());
  }

  // ================= interaction =================
  canAct() { return this.started && !this.ui.modalOpen && !this.state.working && !this.state.panic && !this.state.dead; }
  near(o) { return Phaser.Math.Distance.Between(this.player.x, this.player.y, o.x, o.y) < o.r; }
  nearest() { return this.interactables.find((o) => this.near(o)); }
  cooldownLeft() { return Math.max(0, this.abnoCooldownUntil - this.time.now); }

  interact(target) {
    if (!this.canAct()) return;
    const o = target || this.nearest();
    if (!o) return;
    this.sfx("ui_click");
    if (o.id === "console") this.ui.openConsole();
    if (o.id === "endday") {
      if (this.dayEnergy >= this.quota()) this.endDay();
      else this.ui.log(`에너지 목표 미달 (${this.dayEnergy}/${this.quota()}). 업무를 종료할 수 없습니다.`, "bad");
    }
  }

  // ================= work =================
  startWork(workId) {
    if (this.state.working) return;
    this.state.working = true;
    this.player.body.enable = false;
    this.sfx("work_start");
    const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, WORK_SPOT.x, WORK_SPOT.y);
    this.tweens.add({
      targets: this.player, x: WORK_SPOT.x, y: WORK_SPOT.y, duration: Math.max(200, (d / 70) * 1000),
      onComplete: () => { this.player.body.reset(WORK_SPOT.x, WORK_SPOT.y); this.runWork(workId); },
    });
  }

  drawGauge(cells) {
    const g = this.peGauge, n = cells.length, cw = 3, gap = 1, w = n * (cw + gap) - gap;
    const x0 = Math.round(ABNO_POS.x - w / 2), y0 = ABNO_POS.y - 22;
    g.clear(); g.fillStyle(0x0c0c12).fillRect(x0 - 2, y0 - 2, w + 4, 8);
    cells.forEach((c, i) => { g.fillStyle(c === 1 ? 0x4fd17a : c === -1 ? 0xe8574a : 0x3a3b48).fillRect(x0 + i * (cw + gap), y0, cw, 4); });
  }

  runWork(workId) {
    const e = this.G.employee, a = this.abno, max = ONE_SIN.pe_box_max;
    const { rate } = successRate(e, a, ONE_SIN, workId);
    const delay = tickMs(e, a, ONE_SIN);
    const w = WORKS.find((x) => x.id === workId);
    const cells = new Array(max).fill(0);
    let i = 0, pe = 0;
    this.workLabel.setText(`${w.ko} 작업`);
    this.drawGauge(cells);
    this.ui.log(`${w.ko} 작업 시작 (성공률 ${Math.round(rate * 100)}%)`);
    this.workTimer = this.time.addEvent({
      delay, repeat: max - 1,
      callback: () => {
        if (!this.state.working) return;
        if (Math.random() < rate) { pe++; cells[i] = 1; this.spawnPeBox(); this.sfx("pe_success", 0.5); }
        else {
          cells[i] = -1;
          const { type, min, max: dmax } = ONE_SIN.work_damage;
          this.hurt("sp", damageTaken(e, type, Phaser.Math.Between(min, dmax)), type);
        }
        i++; this.drawGauge(cells);
        if (this.state.panic || this.state.dead) { this.workTimer.remove(); this.finishWork(workId, pe, true); return; }
        if (i >= max) this.finishWork(workId, pe, false);
      },
    });
  }

  spawnPeBox() {
    const b = this.add.image(ABNO_POS.x + Phaser.Math.Between(-6, 6), ABNO_POS.y - 4, "pebox").setDepth(10000);
    this.tweens.add({ targets: b, y: b.y - 14, alpha: 0, duration: 700, ease: "Quad.out", onComplete: () => b.destroy() });
  }

  finishWork(workId, pe, interrupted) {
    const e = this.G.employee, a = this.abno, w = WORKS.find((x) => x.id === workId);
    const result = interrupted ? "bad" : resultOf(pe, ONE_SIN);
    const prevObs = obsLevel(a, ONE_SIN);
    this.dayEnergy += pe; this.G.totals.energy += pe; this.G.totals.works++;
    a.uniquePE += pe; a.works++; a.discovered[workId] = true;
    this.dayStats.works++; this.dayStats.results[result]++;
    this.abnoCooldownUntil = this.time.now + 6000;

    const gain = statGain(workId, pe, result);
    if (gain > 0) {
      const before = rankOf(e.stats[w.stat]);
      e.stats[w.stat] += gain;
      this.dayStats.gains[w.stat] = (this.dayStats.gains[w.stat] || 0) + gain;
      if (rankOf(e.stats[w.stat]) !== before) this.ui.log(`${w.ko} 작업으로 스탯 등급 상승! (${before} → ${rankOf(e.stats[w.stat])})`, "good");
    }

    const lines = [`<div class="big ${result}">작업 결과: ${RESULT_KO[result]}</div>`, `PE-박스 ${pe}/${ONE_SIN.pe_box_max} · 에너지 +${pe}`];
    if (!interrupted && result === "good") {
      e.sp = Math.min(maxSp(e), e.sp + maxSp(e) * 0.5);
      lines.push("해골 앞에서 마음속 짐을 내려놓았다. 정신력이 회복되었다.");
    }
    if (!interrupted && pe >= ONE_SIN.pe_box_max) {
      e.sp = maxSp(e);
      lines.push("부서의 모든 직원이 마음의 평온을 되찾았다.");
    }
    if (!e.gift && Math.random() < ONE_SIN.ego.gift.chance) {
      e.gift = "penitence";
      lines.push(`<span class="amber">E.G.O 기프트 '${GIFTS.penitence.name}'를 얻었다!</span>`);
      this.ui.log(`기프트 획득: ${GIFTS.penitence.name} (정신력 +${GIFTS.penitence.sp})`, "amber");
      this.sfx("extract");
    }
    const newObs = obsLevel(a, ONE_SIN);
    if (newObs > prevObs) this.ui.log(`관찰 레벨 ${newObs} 달성 — 환상체 정보가 갱신되었습니다.`, "amber");

    this.sfx(`result_${result}`);
    this.ui.result(lines.join("<br>"));
    this.ui.log(`${w.ko} 작업 ${RESULT_KO[result]} · PE ${pe}`, result);
    this.workLabel.setText(""); this.peGauge.clear();
    this.state.working = false;
    if (!this.state.dead) this.player.body.enable = true;

    // Qliphoth meltdown gauge rises with every work (as in the original)
    this.qliphoth.gauge++;
    if (this.qliphoth.gauge >= this.qliphoth.max) {
      this.qliphoth.gauge = 0; this.qliphoth.level++;
      this.sfx("day_start", 0.8);
      this.ui.log(`클리포트 폭주 Lv${this.qliphoth.level} 발생. (현재 영향을 받는 환상체 없음)`, "bad");
      this.cameras.main.flash(250, 120, 20, 20);
    }
    if (this.dayEnergy >= this.quota() && this.dayEnergy - pe < this.quota()) {
      this.ui.log("에너지 목표 달성! 관제실 단말기에서 업무를 종료할 수 있습니다.", "good");
    }
    this.ui.renderHud();
    this.save();
  }

  hurt(kind, amount, type) {
    const e = this.G.employee;
    e[kind] = Math.max(0, e[kind] - amount);
    this.emp.setTintFill(0xffffff); this.time.delayedCall(80, () => this.emp.clearTint());
    this.floatText(`-${amount}`, type === "WHITE" ? "#f4f1e8" : "#e8574a");
    this.sfx("pe_fail", 0.6);
    if (kind === "sp" && e.sp <= 0 && !this.state.panic) this.startPanic();
    if (e.hp <= 0 && !this.state.dead) this.die();
    this.ui.renderHud();
  }

  floatText(s, color) {
    const t = this.add.text(this.player.x, this.player.y - 20, s, { fontFamily: "Galmuri7", fontSize: "8px", color, stroke: "#0c0c12", strokeThickness: 2 }).setOrigin(0.5).setDepth(10003);
    this.tweens.add({ targets: t, y: t.y - 10, alpha: 0, duration: 800, onComplete: () => t.destroy() });
  }

  // ================= panic / death =================
  startPanic() {
    const type = panicType(this.G.employee);
    this.state.panic = { type, until: this.time.now + 10000, dir: new Phaser.Math.Vector2(), next: 0, lastHurt: 0 };
    this.sfx("panic");
    this.cameras.main.shake(300, 0.004);
    this.ui.log(`정신력 붕괴 — ${this.ui.panicText(type)}`, "bad");
    this.ui.result(`<div class="big bad">패닉: ${PANIC[type].ko}</div>${PANIC[type].desc}<br><span class="small9 dim">10초 뒤 정신을 차립니다.</span>`, 4000);
  }

  endPanic() {
    const e = this.G.employee;
    e.sp = Math.round(maxSp(e) * 0.3);
    this.state.panic = null;
    this.ui.log("정신을 차렸다.", "normal");
    this.ui.renderHud();
  }

  die() {
    this.state.dead = true; this.started = false;
    this.player.body.setVelocity(0, 0);
    this.sfx("result_bad");
    this.time.delayedCall(600, () => this.ui.openDeath());
  }

  updatePanic(time, body) {
    const p = this.state.panic;
    if (time > p.until) { this.endPanic(); return { vx: 0, vy: 0 }; }
    if (p.type === "prudence") {
      if (time - p.lastHurt > 1000) { p.lastHurt = time; this.hurt("hp", 1, "RED"); }
      return { vx: 0, vy: 0 };
    }
    if (p.type === "justice") {
      const v = new Phaser.Math.Vector2(CONSOLE.x - this.player.x, CONSOLE.y + 6 - this.player.y);
      if (v.length() < 10) { this.autoSwing(time); return { vx: 0, vy: 0 }; }
      v.normalize(); return { vx: v.x, vy: v.y };
    }
    if (time > p.next) { p.next = time + 900; p.dir.setToPolar(Math.random() * Math.PI * 2, 1); }
    if (p.type === "fortitude") this.autoSwing(time);
    return { vx: p.dir.x, vy: p.dir.y };
  }

  autoSwing(time) {
    if (time - this.lastSwing > 600) { this.lastSwing = time; this.swing = { start: time, dur: 240, dir: this.facing }; this.sfx("swing", 0.6); }
  }

  // ================= weapon =================
  startSwing() {
    if (!this.canAct()) return;
    const cd = WEAPONS[this.G.employee.weapon].cooldown;
    if (this.time.now - this.lastSwing < cd) return;
    this.lastSwing = this.time.now;
    this.swing = { start: this.time.now, dur: 240, dir: this.facing };
    this.sfx("swing", 0.7);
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
        return;
      }
    }
    const tx = cx + this.facing * 9, ty = cy - 1 + Math.sin(time / 380) * 1.2;
    this.weapon.x += (tx - this.weapon.x) * 0.2; this.weapon.y += (ty - this.weapon.y) * 0.2;
    this.weapon.setRotation(this.weapon.rotation * 0.7).setDepth(this.emp.depth + 1);
  }

  // ================= E.G.O =================
  extract(kind) {
    const a = this.abno, e = this.G.employee, cfg = ONE_SIN.ego[kind];
    if (a.extracted[kind] || a.uniquePE < cfg.cost || obsLevel(a, ONE_SIN) < 3) return;
    a.uniquePE -= cfg.cost; a.extracted[kind] = true;
    if (kind === "weapon") e.owned.weapons.push("penitence"); else e.owned.suits.push("penitence");
    this.sfx("extract");
    this.ui.log(`E.G.O ${kind === "weapon" ? "무기" : "방어구"} '${cfg.name}' 추출 완료`, "amber");
    this.save(); this.ui.renderHud();
  }

  equip(slot, id) {
    const e = this.G.employee;
    if (slot === "weapon" && e.owned.weapons.includes(id)) e.weapon = id;
    if (slot === "suit" && e.owned.suits.includes(id)) e.suit = id;
    this.refreshLook(); this.save(); this.ui.renderHud();
  }

  // ================= loop =================
  update(time, delta) {
    if (!this.G) return;
    const k = this.keys, body = this.player.body, e = this.G.employee;
    let vx = 0, vy = 0;
    if (this.state.panic && !this.state.working && !this.state.dead) ({ vx, vy } = this.updatePanic(time, body));
    else if (this.canAct()) {
      vx = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0);
      vy = (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0);
    }
    if (body.enable) {
      const v = new Phaser.Math.Vector2(vx, vy).normalize().scale(moveSpeed(e) * (this.state.panic ? 0.7 : 1));
      body.setVelocity(v.x, v.y);
    }
    if (vx > 0.2) this.facing = 1; else if (vx < -0.2) this.facing = -1;
    const moving = Math.abs(vx) + Math.abs(vy) > 0 || (this.state.working && this.tweens.isTweening(this.player));
    const bob = moving ? -Math.round(Math.abs(Math.sin(time / 90))) : 0;
    const px = Math.round(this.player.x), py = Math.round(this.player.y + 3 + bob);
    this.emp.setPosition(px, py).setFlipX(this.facing < 0).setDepth(this.player.y).setAngle(this.state.dead ? 90 : 0);
    this.giftImg.setPosition(px, py).setFlipX(this.facing < 0).setDepth(this.player.y + 0.5);
    this.nameTag.setPosition(px, py - 16);
    this.updateWeapon(time);

    this.halo.y = ABNO_POS.y - 2 + this.abnoBob.y;
    this.abnoSprite.y = ABNO_POS.y + Math.round(this.abnoBob.y);
    this.overhead.setPosition(px, py - 16).setText(this.state.panic ? "!" : "");

    // break room slowly restores SP
    if (this.started && !this.state.panic && this.player.x > BREAK_ROOM.x1 && this.player.x < BREAK_ROOM.x2 && this.player.y > BREAK_ROOM.y1 && this.player.y < BREAK_ROOM.y2) {
      this._rest = (this._rest || 0) + delta;
      if (this._rest > 1500 && e.sp < maxSp(e)) { this._rest = 0; e.sp = Math.min(maxSp(e), e.sp + 1); this.ui.renderHud(); }
    }

    // contextual prompt
    const o = this.canAct() ? this.nearest() : null;
    if (o) {
      let extra = "";
      if (o.id === "console" && this.cooldownLeft() > 0) extra = ` <span class="dim">(정비 중 ${Math.ceil(this.cooldownLeft() / 1000)}초)</span>`;
      if (o.id === "endday") extra = this.dayEnergy >= this.quota() ? ' <span class="good">가능</span>' : ` <span class="dim">(${this.dayEnergy}/${this.quota()})</span>`;
      this.ui.prompt(`<b>[E]</b> ${o.label}${extra}`, () => this.interact(o));
    } else this.ui.prompt(null);
  }

  onModalClosed() { /* hook for future use */ }
}
