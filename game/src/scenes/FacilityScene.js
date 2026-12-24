import Phaser from "phaser";
import ONE_SIN from "../data/one_sin.json";

const T = 16; // tile size (px)

// # wall  . floor  c containment floor   (row 8 holds the three doors onto the corridor)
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

const WORKS = [
  { id: "instinct", name: "본능" },
  { id: "insight", name: "통찰" },
  { id: "attachment", name: "애착" },
  { id: "repression", name: "억압" },
];
const PREF_KO = { high: "높음", common: "보통", low: "낮음" };
const PREF_RATE = { high: 0.7, common: 0.55, low: 0.4 }; // base success per PE-box at employee level I

const ABNO_POS = { x: 15 * T + 8, y: 3 * T + 12 };
const WORK_SPOT = { x: 15 * T + 8, y: 6 * T + 12 };
const CONSOLE = { x: 15 * T + 8, y: 9 * T + 4 };

const $ = (id) => document.getElementById(id);

export default class FacilityScene extends Phaser.Scene {
  constructor() { super("facility"); }

  preload() {
    this.load.image("employee", "assets/employee.png");
    this.load.image("baton", "assets/baton.png");
    this.load.image("one_sin", "assets/one_sin.png");
    this.load.spritesheet("halo", "assets/abno-halo.png", { frameWidth: 64, frameHeight: 64 });
  }

  create() {
    this.started = false;
    window.addEventListener("lc:start", () => { this.started = true; });

    this.stats = { hpMax: 20, hp: 20, spMax: 20, sp: 20, level: 1 };
    this.energy = 0;
    this.abno = { works: 0, discovered: {}, cooldownUntil: 0 };
    this.state = { working: false, menu: false, panicUntil: 0 };
    this.facing = 1;

    this.makeTextures();
    this.buildMap();
    this.buildAbnormality();
    this.buildPlayer();
    this.buildLabels();
    this.setupInput();
    this.setupCamera();
    this.bindMenu();
    this.updateHud();
  }

  // ---------- textures (placeholder tiles drawn in code) ----------
  makeTextures() {
    const g = this.add.graphics();
    const tile = (key, draw) => { g.clear(); draw(g); g.generateTexture(key, T, T); };
    tile("floor", (g) => {
      g.fillStyle(0x24252e).fillRect(0, 0, T, T);
      g.fillStyle(0x2c2d38).fillRect(0, 0, T, 1).fillRect(0, 0, 1, T);
    });
    tile("floor_c", (g) => {
      g.fillStyle(0x30323d).fillRect(0, 0, T, T);
      g.fillStyle(0x3a3c49).fillRect(0, 0, T, 1).fillRect(0, 0, 1, T);
      g.fillStyle(0x2a2c36).fillRect(7, 7, 2, 2);
    });
    tile("wall_top", (g) => { g.fillStyle(0x15151c).fillRect(0, 0, T, T); });
    tile("wall_face", (g) => {
      g.fillStyle(0x15151c).fillRect(0, 0, T, 4);
      g.fillStyle(0x4a4c5c).fillRect(0, 4, T, 2);
      g.fillStyle(0x393a48).fillRect(0, 6, T, 9);
      g.fillStyle(0x2a2b36).fillRect(0, 15, T, 1);
    });
    tile("hazard", (g) => {
      g.fillStyle(0x30323d).fillRect(0, 0, T, T);
      for (let i = -T; i < T * 2; i += 6) { g.fillStyle(0xc9a227); g.fillTriangle(i, T, i + 3, T, i + T + 3, 0); g.fillTriangle(i, T, i + T, 0, i + T + 3, 0); }
    });
    g.clear(); g.fillStyle(0xffffff).fillRect(0, 0, 1, 1); g.generateTexture("px", 1, 1);
    g.clear(); g.fillStyle(0x1a1a22).fillRect(0, 0, 10, 8); g.fillStyle(0x4fd17a).fillRect(1, 1, 8, 3); g.fillStyle(0x6a6c7c).fillRect(2, 5, 6, 2); g.generateTexture("console", 10, 8);
    g.clear(); g.fillStyle(0x0c0c12).fillRect(0, 0, 5, 5); g.fillStyle(0x4fd17a).fillRect(1, 1, 3, 3); g.fillStyle(0x9ff0b8).fillRect(1, 1, 1, 1); g.generateTexture("pebox", 5, 5);
    g.destroy();
  }

  buildMap() {
    this.walls = this.physics.add.staticGroup();
    const H = MAP.length, W = MAP[0].length;
    this.mapW = W * T; this.mapH = H * T;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const ch = MAP[y][x], px = x * T, py = y * T;
        if (ch === "#") {
          const below = y + 1 < H ? MAP[y + 1][x] : "#";
          this.add.image(px, py, below === "#" ? "wall_top" : "wall_face").setOrigin(0).setDepth(below === "#" ? -5 : py + T);
          const r = this.add.rectangle(px + T / 2, py + T / 2, T, T).setVisible(false);
          this.physics.add.existing(r, true);
          this.walls.add(r);
        } else {
          this.add.image(px, py, ch === "c" ? "floor_c" : "floor").setOrigin(0).setDepth(-10);
        }
      }
    }
    // hazard stripe at the containment door
    this.add.image(15 * T, 8 * T, "hazard").setOrigin(0).setDepth(-9);
    this.add.image(CONSOLE.x + 12, CONSOLE.y - 2, "console").setDepth(CONSOLE.y);
  }

  buildAbnormality() {
    this.anims.create({ key: "halo", frames: this.anims.generateFrameNumbers("halo", { start: 0, end: 179 }), frameRate: 30, repeat: -1 });
    this.halo = this.add.sprite(ABNO_POS.x, ABNO_POS.y, "halo").play("halo").setBlendMode(Phaser.BlendModes.ADD).setDepth(ABNO_POS.y - 1);
    this.abnoSprite = this.add.image(ABNO_POS.x, ABNO_POS.y, "one_sin").setDepth(ABNO_POS.y);
    this.abnoBob = { y: 0 };
    this.tweens.add({ targets: this.abnoBob, y: -2, duration: 1600, yoyo: true, repeat: -1, ease: "Sine.inOut" });
    this.workText = this.add.text(ABNO_POS.x, ABNO_POS.y - 20, "", { fontFamily: "Galmuri7", fontSize: "8px", color: "#e8e6e0", stroke: "#0c0c12", strokeThickness: 2 })
      .setOrigin(0.5, 1).setDepth(10000);
  }

  buildPlayer() {
    this.player = this.physics.add.image(5 * T + 8, 4 * T + 8, "px").setVisible(false);
    this.player.body.setSize(8, 5);
    this.physics.add.collider(this.player, this.walls);
    this.emp = this.add.image(this.player.x, this.player.y, "employee").setOrigin(0.5, 1);
    this.weapon = this.add.image(this.player.x + 9, this.player.y - 9, "baton").setOrigin(0.5, 0.85);
    this.swing = null; this.lastSwing = 0;
    this.overhead = this.add.text(0, 0, "", { fontFamily: "Galmuri7", fontSize: "8px", color: "#e8574a", stroke: "#0c0c12", strokeThickness: 2 }).setOrigin(0.5, 1).setDepth(10001);
  }

  buildLabels() {
    const lbl = (x, y, s, c = "#6c6a7c") => this.add.text(x, y, s, { fontFamily: "Galmuri7", fontSize: "8px", color: c }).setOrigin(0.5).setDepth(-8);
    lbl(5 * T + 8, 1 * T + 6, "관제실");
    lbl(24 * T + 8, 1 * T + 6, "휴게실");
    lbl(15 * T + 8, 9 * T + 14, "O-03-03", "#4fd17a");
  }

  setupInput() {
    this.keys = this.input.keyboard.addKeys("W,A,S,D,UP,DOWN,LEFT,RIGHT,E,SPACE,ESC");
    this.keys.E.on("down", () => this.onInteract());
    this.keys.SPACE.on("down", () => this.startSwing());
    this.keys.ESC.on("down", () => this.closeMenu());
  }

  setupCamera() {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.mapW, this.mapH);
    cam.startFollow(this.player, true, 0.15, 0.15);
    cam.setRoundPixels(true);
    const fit = () => {
      const w = this.scale.width, h = this.scale.height;
      cam.setZoom(Math.max(2, Math.round(Math.min(w / 384, h / 224))));
    };
    fit();
    this.scale.on("resize", fit);
  }

  // ---------- interaction & work ----------
  nearConsole() {
    return Phaser.Math.Distance.Between(this.player.x, this.player.y, CONSOLE.x, CONSOLE.y) < 18;
  }

  onInteract() {
    if (!this.started || this.state.working || this.state.menu || this.isPanicking()) return;
    if (this.nearConsole() && this.time.now >= this.abno.cooldownUntil) this.openMenu();
  }

  bindMenu() {
    const box = $("works");
    box.innerHTML = "";
    this.workButtons = {};
    for (const w of WORKS) {
      const b = document.createElement("button");
      b.addEventListener("click", () => this.startWork(w.id));
      box.appendChild(b);
      this.workButtons[w.id] = b;
    }
    $("closeMenu").addEventListener("click", () => this.closeMenu());
  }

  obsLevel() { return Math.min(4, Math.floor(this.abno.works / 2)); }
  obsBonus() {
    const lv = this.obsLevel(); let rate = 0, speed = 0;
    for (const o of ONE_SIN.observation_bonus) if (o.level <= lv) { rate += o.bonus.success_rate || 0; speed += o.bonus.work_speed || 0; }
    return { rate, speed };
  }

  openMenu() {
    this.state.menu = true;
    this.player.body.setVelocity(0, 0);
    $("obsLv").textContent = this.obsLevel();
    for (const w of WORKS) {
      const pref = ONE_SIN.work_preference[w.id][this.stats.level - 1];
      const known = this.abno.discovered[w.id];
      this.workButtons[w.id].innerHTML = `${w.name} 작업<span class="pref ${known ? pref : ""}">선호도: ${known ? PREF_KO[pref] : "???"}</span>`;
    }
    $("workMenu").classList.remove("hidden");
  }

  closeMenu() {
    this.state.menu = false;
    $("workMenu").classList.add("hidden");
  }

  startWork(type) {
    this.closeMenu();
    this.state.working = true;
    this.player.body.enable = false;
    const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, WORK_SPOT.x, WORK_SPOT.y);
    this.tweens.add({
      targets: this.player, x: WORK_SPOT.x, y: WORK_SPOT.y, duration: Math.max(200, (d / 70) * 1000),
      onComplete: () => { this.player.body.reset(WORK_SPOT.x, WORK_SPOT.y); this.runWork(type); },
    });
  }

  runWork(type) {
    const pref = ONE_SIN.work_preference[type][this.stats.level - 1];
    const bonus = this.obsBonus();
    const rate = Math.min(0.95, PREF_RATE[pref] + bonus.rate);
    const tickMs = Math.max(350, 650 - bonus.speed * 10);
    const max = ONE_SIN.pe_box_max;
    let ticks = 0, pe = 0, aborted = false;
    const name = WORKS.find((w) => w.id === type).name;
    this.workText.setText(`${name} 작업 · PE 0/${max}`);

    this.workTimer = this.time.addEvent({
      delay: tickMs, repeat: max - 1,
      callback: () => {
        if (aborted) return;
        ticks++;
        if (Math.random() < rate) { pe++; this.spawnPeBox(); }
        else {
          const { min, max: dmax } = ONE_SIN.work_damage;
          this.damageSp(Phaser.Math.Between(min, dmax));
        }
        this.workText.setText(`${name} 작업 · PE ${pe}/${max}`);
        if (this.stats.sp <= 0) { aborted = true; this.workTimer.remove(); this.finishWork(type, pe, true); return; }
        if (ticks >= max) this.finishWork(type, pe, false);
      },
    });
  }

  spawnPeBox() {
    const b = this.add.image(ABNO_POS.x + Phaser.Math.Between(-6, 6), ABNO_POS.y - 4, "pebox").setDepth(10000);
    this.tweens.add({ targets: b, y: b.y - 14, alpha: 0, duration: 700, ease: "Quad.out", onComplete: () => b.destroy() });
  }

  damageSp(n) {
    this.stats.sp = Math.max(0, this.stats.sp - n);
    this.emp.setTintFill(0xffffff);
    this.time.delayedCall(80, () => this.emp.clearTint());
    this.floatText(`-${n}`, "#cfc6ff");
    this.updateHud();
  }

  floatText(s, color) {
    const t = this.add.text(this.player.x, this.player.y - 18, s, { fontFamily: "Galmuri7", fontSize: "8px", color, stroke: "#0c0c12", strokeThickness: 2 }).setOrigin(0.5).setDepth(10002);
    this.tweens.add({ targets: t, y: t.y - 10, alpha: 0, duration: 800, onComplete: () => t.destroy() });
  }

  finishWork(type, pe, panicked) {
    const o = ONE_SIN.outcome;
    const result = pe >= o.good[0] ? "good" : pe >= o.normal[0] ? "normal" : "bad";
    const label = { good: "좋음", normal: "보통", bad: "나쁨" }[result];
    this.energy += pe;
    this.abno.works++;
    this.abno.discovered[type] = true;
    this.abno.cooldownUntil = this.time.now + 6000;

    const lines = [`<div class="big ${result}">작업 결과: ${label}</div>`, `PE-박스 ${pe}개 획득`];
    if (!panicked && result === "good") {
      this.stats.sp = Math.min(this.stats.spMax, this.stats.sp + 10);
      lines.push("가시관 아래의 해골이 축복을 내렸다. 정신력이 회복되었다.");
    }
    if (!panicked && pe >= ONE_SIN.pe_box_max) {
      this.stats.sp = this.stats.spMax;
      lines.push("부서의 모든 직원이 마음의 평온을 되찾았다.");
    }
    if (panicked) {
      lines.push(`<span class="bad">정신력이 바닥났다. 패닉 상태!</span>`);
      this.state.panicUntil = this.time.now + 5000;
      this.time.delayedCall(5000, () => { this.stats.sp = 6; this.updateHud(); });
    }
    this.workText.setText("");
    this.state.working = false;
    this.player.body.enable = true;
    this.toast(lines.join("<br>"));
    this.updateHud();
  }

  isPanicking() { return this.time.now < this.state.panicUntil; }

  toast(html) {
    const el = $("toast");
    el.innerHTML = html; el.classList.remove("hidden");
    clearTimeout(this._toastT);
    this._toastT = setTimeout(() => el.classList.add("hidden"), 3200);
  }

  updateHud() {
    const s = this.stats;
    $("hp").style.width = `${(s.hp / s.hpMax) * 100}%`; $("hpTxt").textContent = `${s.hp}/${s.hpMax}`;
    $("sp").style.width = `${(s.sp / s.spMax) * 100}%`; $("spTxt").textContent = `${s.sp}/${s.spMax}`;
    $("energy").textContent = this.energy;
  }

  // ---------- weapon ----------
  startSwing() {
    if (!this.started || this.state.working || this.state.menu || this.isPanicking()) return;
    if (this.time.now - this.lastSwing < 350) return;
    this.lastSwing = this.time.now;
    this.swing = { start: this.time.now, dur: 240, dir: this.facing };
  }

  updateWeapon(time) {
    const cx = this.player.x, cy = this.player.y - 8;
    if (this.swing) {
      const p = (time - this.swing.start) / this.swing.dur;
      if (p >= 1) { this.swing = null; }
      else {
        const e = p < 0.2 ? -0.08 * Math.sin((p / 0.2) * Math.PI) : Phaser.Math.Easing.Cubic.Out((p - 0.2) / 0.8);
        const th = Phaser.Math.DegToRad(-110 + 170 * e);
        const f = this.swing.dir, dx = f * Math.cos(th), dy = Math.sin(th);
        this.weapon.setPosition(cx + dx * 7, cy + dy * 7);
        this.weapon.setRotation(Math.atan2(dx, -dy));
        this.weapon.setDepth(this.emp.depth + (dy < -0.3 ? -1 : 1));
        return;
      }
    }
    // idle: float beside the employee, lagging slightly behind
    const tx = cx + this.facing * 9, ty = cy - 1 + Math.sin(time / 380) * 1.2;
    this.weapon.x += (tx - this.weapon.x) * 0.2;
    this.weapon.y += (ty - this.weapon.y) * 0.2;
    this.weapon.setRotation(this.weapon.rotation * 0.7);
    this.weapon.setDepth(this.emp.depth + 1);
  }

  // ---------- loop ----------
  update(time) {
    const k = this.keys, body = this.player.body;
    const canMove = this.started && !this.state.working && !this.state.menu && !this.isPanicking();
    let vx = 0, vy = 0;
    if (canMove) {
      vx = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0);
      vy = (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0);
    }
    if (body.enable) {
      const v = new Phaser.Math.Vector2(vx, vy).normalize().scale(64);
      body.setVelocity(v.x, v.y);
    }
    if (vx !== 0) this.facing = vx;
    const moving = vx !== 0 || vy !== 0 || this.state.working && this.tweens.isTweening(this.player);
    const bob = moving ? -Math.round(Math.abs(Math.sin(time / 90))) : 0;
    this.emp.setPosition(Math.round(this.player.x), Math.round(this.player.y + 3 + bob));
    this.emp.setFlipX(this.facing < 0);
    this.emp.setDepth(this.player.y);
    this.updateWeapon(time);

    this.halo.y = ABNO_POS.y - 2 + this.abnoBob.y;
    this.abnoSprite.y = ABNO_POS.y + Math.round(this.abnoBob.y);

    this.overhead.setPosition(this.player.x, this.player.y - 14).setText(this.isPanicking() ? "패닉" : "");

    // prompt
    const pr = $("prompt");
    if (this.started && !this.state.working && !this.state.menu && this.nearConsole()) {
      const cd = this.abno.cooldownUntil - this.time.now;
      pr.textContent = cd > 0 ? `격리실 정비 중 (${Math.ceil(cd / 1000)}초)` : "[E] 작업 지시 — 단 한 번의 악과 수백 가지의 선행";
      pr.classList.remove("hidden");
    } else pr.classList.add("hidden");
  }
}
