// A breaching abnormality loose in the facility (e.g. Forsaken Murderer). Chases the nearest employee,
// telegraphs its attack (wind-up) so it can be dodged, and is suppressed when its HP reaches 0.
// Fan combat (data breach.lunge / stagger / regen): a telegraphed lunge at someone keeping their distance, a stagger
// when a group hits it hard in a short time, slow recovery when nobody has hurt it for a while.
// Phases: move → windup → recover | move → lwind → lunge → recover | any → stagger → move
import { areaOf, pathTo } from "./layout.js";

// sprite-sheet motion for a breaching abnormality (also used by guests' puppets): crawl while moving,
// raise during the wind-ups, slam on the strike; frame 0 when standing still or staggered
export function animBreacher(spr, key, phase, moving) {
  if (!key || !spr.anims) return;
  const want = phase === "windup" || phase === "lwind" ? "windup" : phase === "recover" ? "slam" : phase === "lunge" || moving ? "crawl" : "idle";
  if (spr._anim === want) return;
  spr._anim = want;
  if (want === "idle") { spr.stop(); spr.setFrame(0); } else spr.play(`${key}_${want}`);
}

// attack warning (host breachers and guests' puppets alike): a pulsing red zone on the floor where the hit lands,
// with a border that closes in as the strike nears, a direction arrow for a lunge, and a "!" over the head
export function drawWarn(gfx, mark, phase, box, x, y, time, left = 0, total = 1, dir = null) {
  gfx.clear();
  const on = (phase === "windup" || phase === "lwind") && box;
  mark.setVisible(!!on);
  if (!on) return;
  const k = Math.max(0, Math.min(1, 1 - left / Math.max(0.01, total))), pulse = 0.5 + 0.5 * Math.sin(time / 45);
  gfx.fillStyle(0xd8282c, 0.16 + 0.22 * k + 0.08 * pulse).fillRect(box.x - box.w / 2, box.y - box.h / 2, box.w, box.h);
  gfx.lineStyle(1, 0xff5040, 0.9).strokeRect(box.x - box.w / 2 + 0.5, box.y - box.h / 2 + 0.5, box.w - 1, box.h - 1);
  const ix = (box.w / 2) * (1 - k), iy = (box.h / 2) * (1 - k);   // inner frame shrinks to the edge: the hit lands when they meet
  gfx.lineStyle(1, 0xffd0c0, 0.7).strokeRect(box.x - box.w / 2 + (box.w / 2 - ix), box.y - box.h / 2 + (box.h / 2 - iy), Math.max(1, ix * 2), Math.max(1, iy * 2));
  if (phase === "lwind" && dir) {   // lunge: chevrons along the path
    for (let i = 1; i <= 3; i++) {
      const d = (box.w > box.h ? box.w : box.h) * (i / 4) - 4, cx = x + dir.x * d, cy = y - 4 + dir.y * d, a = Math.atan2(dir.y, dir.x);
      const p = (q, r) => [cx + Math.cos(a + q) * r, cy + Math.sin(a + q) * r];
      const [ax, ay] = p(0, 4), [bx, by] = p(2.5, 4), [ex, ey] = p(-2.5, 4);
      gfx.lineStyle(2, 0xffe0a0, (Math.floor(time / 90) + i) % 3 === 0 ? 1 : 0.45).beginPath().moveTo(bx, by).lineTo(ax, ay).lineTo(ex, ey).strokePath();
    }
  }
  mark.setPosition(Math.round(x), Math.round(y - 30 - (Math.floor(time / 120) % 2))).setAlpha(0.6 + 0.4 * pulse);
}

export class Breacher {
  constructor(scene, unit, data) {
    this.s = scene; this.unit = unit; this.data = data; this.b = data.breach;
    this.hpMax = this.b.hp; this.hp = this.hpMax; this.alive = true; this.isBreacher = true;
    this.x = unit.slot.door.x; this.y = unit.slot.door.y + (unit.slot.top ? 14 : -14); this.facing = 1;
    this.path = []; this.repath = 0; this.phase = "move"; this.t = 0; this.cd = 1.0; this.target = null;
    this.lungeCd = 3; this.staggerCd = 0; this.freeze = 0; this.dmgLog = []; this.lastHurt = 0; this.attackN = 0;
    this.anim = data.breach_anim && scene.textures.exists(data.breach_anim) ? data.breach_anim : null;
    this.img = (this.anim ? scene.add.sprite(this.x, this.y, this.anim, 0) : scene.add.image(this.x, this.y, data.breach_sprite || data.sprite)).setOrigin(0.5, 1);
    this.tele = scene.add.rectangle(0, 0, 18, 14, 0xd8282c, 0).setDepth(9500);
    this.warn = scene.add.graphics().setDepth(9501);
    this.mark = scene.add.text(0, 0, "!", { fontFamily: "Galmuri11", fontSize: "12px", color: "#ff5040", stroke: "#1a0808", strokeThickness: 3 }).setOrigin(0.5, 1).setDepth(10003).setVisible(false);
    this.bar = scene.add.graphics().setDepth(10002);
    this.name = data.name_ko;
  }
  destroy() { this.img.destroy(); this.tele.destroy(); this.warn.destroy(); this.mark.destroy(); this.bar.destroy(); this.alive = false; }
  speed() { return this.b.speed * 1.25 * (this.s.time.now < (this.slowUntil || 0) ? 0.5 : 1); }   // 거미줄 (적안) slows it
  strikeBox() { const r = this.b.attack.range; return { x: this.x + this.facing * (r * 0.6), y: this.y - 4, w: r * 1.3, h: 14 }; }
  // the lunge's path as a box (telegraph, guests, NPC dodging)
  lungeBox() {
    const L = this.b.lunge, d = this.lunge?.dir || { x: this.facing, y: 0 }, len = L?.dist || 0;
    const cx = this.x + d.x * len / 2, cy = this.y - 4 + d.y * len / 2;
    return { x: cx, y: cy, w: Math.abs(d.x) * len + 12, h: Math.abs(d.y) * len + 12 };
  }
  // what is about to hit, for dodging: { box, id } while a strike or a lunge is being telegraphed
  threat() {
    if (this.phase === "windup") return { box: this.strikeBox(), id: `${this.unit.i}:${this.attackN}`, left: this.t };
    if (this.phase === "lwind") return { box: this.lungeBox(), id: `${this.unit.i}:${this.attackN}`, left: this.t, lunge: this.lunge.dir };
    return null;
  }

  hit(amount, type, by) {
    if (!this.alive) return 0;
    const dmg = Math.max(1, Math.round(amount * (this.b.resist[type] ?? 1) * (this.s.time.now < (this.vulnUntil || 0) ? 1.3 : 1)));
    this.hp -= dmg;
    const now = this.s.time.now; this.lastHurt = now;
    this.img.setTintFill(0xffffff); this.s.time.delayedCall(70, () => this.img?.clearTint?.());
    if (this.s.settings.damageNumbers) this.s.floatTextAt(this.x, this.y - 26, `-${dmg}`, type === "PALE" ? "#4fc8d0" : type === "WHITE" ? "#f4f1e8" : "#e8574a");
    if (by && by.alive !== false && this.hp > 0) { this.target = by; this.lastSeen = { x: by.x, y: by.y }; }   // turns on whoever hits it
    if (this.hp <= 0) { this.s.onBreacherDown(this, by); return dmg; }
    // hit feel: a short freeze and a nudge away from the attacker (not while lunging)
    if (by && this.phase !== "lunge") { this.freeze = 0.05; const k = Math.sign(this.x - by.x) || 1, nx = this.x + k * 1.5; if (areaOf({ x: nx, y: this.y }) === areaOf(this)) this.x = nx; }
    // stagger: enough damage within a few seconds (a group, not one agent) breaks its attack
    const st = this.b.stagger;
    if (st) {
      this.dmgLog.push({ t: now, d: dmg }); this.dmgLog = this.dmgLog.filter((e) => now - e.t < st.win * 1000);
      if (this.staggerCd <= 0 && this.phase !== "stagger" && this.dmgLog.reduce((a, e) => a + e.d, 0) >= st.pct * this.hpMax) this.startStagger();
    }
    return dmg;
  }
  startStagger() {
    const st = this.b.stagger;
    this.phase = "stagger"; this.t = st.ms; this.staggerCd = st.cd; this.dmgLog = []; this.path = []; this.lunge = null;
    this.tele.setAlpha(0); this.warn.clear(); this.mark.setVisible(false);
    this.s.playFx("daze", this.x, this.y - 22, { depth: 10001 });
    this.s.floatTextAt(this.x, this.y - 30, "휘청!", "#f5c030");
    this.s.sfx("swing", "sfx", 0.4);
  }

  update(time, dt) {
    if (!this.alive) return;
    const s = this.s, atk = this.b.attack, L = this.b.lunge;
    if (this.freeze > 0) { this.freeze -= dt; this.draw(time); return; }
    this.cd = Math.max(0, this.cd - dt); this.lungeCd = Math.max(0, this.lungeCd - dt); this.staggerCd = Math.max(0, this.staggerCd - dt);
    // out of combat for a while: slowly recovers (fan rule)
    const rg = this.b.regen;
    if (rg && this.hp < this.hpMax && s.time.now - this.lastHurt > rg.after * 1000) this.hp = Math.min(this.hpMax, this.hp + this.hpMax * rg.pct * dt);
    if (this.phase === "stagger") { this.t -= dt; if (this.t <= 0) { this.phase = "move"; this.cd = Math.max(this.cd, 0.4); } }
    else if (this.phase === "windup") {
      this.t -= dt; const bx = this.strikeBox();
      if (this.t <= 0) {
        this.phase = "recover"; this.t = 0.35; this.cd = atk.cd;
        s.sfx("swing", "sfx", 0.8); if (s.settings.shake) s.cameras.main.shake(120, 0.004);
        s.breacherStrike(this, bx);
      }
    } else if (this.phase === "lwind") {
      this.t -= dt;
      if (this.t <= 0) { this.phase = "lunge"; this.lunge.left = L.dist; this.lunge.hitSet = new Set(); this.tele.setAlpha(0); s.sfx("swing", "sfx", 0.9); }
    } else if (this.phase === "lunge") {
      const lg = this.lunge, st = Math.min(lg.left, L.speed * dt), nx = this.x + lg.dir.x * st, ny = this.y + lg.dir.y * st;
      if (areaOf({ x: nx, y: ny }) !== lg.area) lg.left = 0;   // stops at a wall / door
      else { this.x = nx; this.y = ny; lg.left -= st; }
      s.breacherLungeHits(this, lg.hitSet);
      if (s.time.now > (lg.dust || 0)) { lg.dust = s.time.now + 60; s.runDust(this, this.x, this.y, this.facing); }
      if (lg.left <= 0) { this.phase = "recover"; this.t = L.recover; this.cd = Math.max(this.cd, 0.6); this.lungeCd = L.cd; this.lunge = null; if (s.settings.shake) s.cameras.main.shake(100, 0.003); }
    } else if (this.phase === "recover") { this.t -= dt; if (this.t <= 0) this.phase = "move"; }
    else {
      // perception (game/sight.js): only people it can see; remember where it last saw one; wander when it knows of no one
      if (time > this.repath) {
        this.repath = time + 700;
        const seen = s.victimNear(this, 9999, true);
        if (seen) { this.target = seen; this.lastSeen = { x: seen.x, y: seen.y }; }
        else if (this.target && (!this.target.alive || !s.sees(this, this.target))) this.target = null;
      }
      const tg = this.target;
      if (!tg && this.phase === "move" && !this.path.length && time > (this._wanderT || 0)) {
        if (this.lastSeen) { this.path = pathTo(this, this.lastSeen); this.lastSeen = null; }
        else { this._wanderT = time + 2500 + Math.random() * 2500; this.path = pathTo(this, s.randomSpotAnywhere(this)); }
      }
      if (tg && tg.alive) {
        const dx = tg.x - this.x, dy = tg.y - this.y, d = Math.hypot(dx, dy), same = areaOf(tg) === areaOf(this);
        if (same && d < atk.range + 4 && this.cd <= 0) {
          this.facing = tg.x >= this.x ? 1 : -1; this.phase = "windup"; this.t = atk.windup; this.path = []; this.attackN++;
          const bx = this.strikeBox(); s.playFx("telegraph", bx.x, bx.y + 2, { depth: bx.y - 4 });   // on the floor, under the bodies standing in it
        } else if (L && same && d >= L.min && d <= L.max && this.lungeCd <= 0 && this.cd <= 0) {
          // lunge: mostly sideways (corridors and rooms are wide), aimed where the target stands now
          const ax = dx / d, ay = Math.max(-0.5, Math.min(0.5, dy / d)), n = Math.hypot(ax, ay);
          this.lunge = { dir: { x: ax / n, y: ay / n }, area: areaOf(this) };
          this.facing = ax >= 0 ? 1 : -1; this.phase = "lwind"; this.t = L.windup; this.path = []; this.attackN++;
        }
        else if (time > (this._pathT || 0)) { this._pathT = time + 400; this.path = same ? [{ x: tg.x - Math.sign(tg.x - this.x || 1) * 10, y: tg.y }] : pathTo(this, { x: tg.x, y: tg.y }); }
      }
      if (this.path.length) {
        const p = this.path[0], dx = p.x - this.x, dy = p.y - this.y, d = Math.hypot(dx, dy), st = this.speed() * dt;
        if (d <= st) { this.x = p.x; this.y = p.y; this.path.shift(); } else { this.x += (dx / d) * st; this.y += (dy / d) * st; if (Math.abs(dx) > 0.5) this.facing = dx > 0 ? 1 : -1; }
      }
    }
    this.draw(time);
  }
  draw(time) {
    const moving = this.phase === "move" && this.path.length > 0;
    animBreacher(this.img, this.anim, this.phase, moving);
    const bob = !this.anim && moving ? (Math.floor(time / 200) % 2 ? -1 : 0) : 0;
    const lift = !this.anim && (this.phase === "windup" || this.phase === "lwind") ? -3 : 0;
    const reel = this.phase === "stagger" ? (Math.floor(time / 90) % 2 ? 1 : -1) : 0;
    this.img.setPosition(Math.round(this.x + reel), Math.round(this.y + 3 + bob + lift)).setFlipX(this.facing < 0).setDepth(this.y + 2);
    this.bar.clear();   // HP is shown by the scene's G.O ring (정보팀 research)
    const th = this.threat?.();
    drawWarn(this.warn, this.mark, this.phase, th?.box, this.x, this.y, time, this.t, this.phase === "lwind" ? this.b.lunge.windup : this.b.attack.windup, this.lunge?.dir);
  }
}
