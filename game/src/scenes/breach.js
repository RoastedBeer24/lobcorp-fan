// A breaching abnormality loose in the facility (e.g. Forsaken Murderer). Chases the nearest employee,
// telegraphs its attack (wind-up) so it can be dodged, and is suppressed when its HP reaches 0.
import { areaOf, pathTo } from "./layout.js";

// sprite-sheet motion for a breaching abnormality (also used by guests' puppets): crawl while moving,
// raise during the wind-up, slam on the strike; frame 0 when standing still
export function animBreacher(spr, key, phase, moving) {
  if (!key || !spr.anims) return;
  const want = phase === "windup" ? "windup" : phase === "recover" ? "slam" : moving ? "crawl" : "idle";
  if (spr._anim === want) return;
  spr._anim = want;
  if (want === "idle") { spr.stop(); spr.setFrame(0); } else spr.play(`${key}_${want}`);
}

export class Breacher {
  constructor(scene, unit, data) {
    this.s = scene; this.unit = unit; this.data = data; this.b = data.breach;
    this.hpMax = this.b.hp; this.hp = this.hpMax; this.alive = true; this.isBreacher = true;
    this.x = unit.slot.door.x; this.y = unit.slot.door.y + (unit.slot.top ? 14 : -14); this.facing = 1;
    this.path = []; this.repath = 0; this.phase = "move"; this.t = 0; this.cd = 1.0; this.target = null;
    this.anim = data.breach_anim && scene.textures.exists(data.breach_anim) ? data.breach_anim : null;
    this.img = (this.anim ? scene.add.sprite(this.x, this.y, this.anim, 0) : scene.add.image(this.x, this.y, data.breach_sprite || data.sprite)).setOrigin(0.5, 1);
    this.tele = scene.add.rectangle(0, 0, 18, 14, 0xd8282c, 0).setDepth(9500);
    this.bar = scene.add.graphics().setDepth(10002);
    this.name = data.name_ko;
  }
  destroy() { this.img.destroy(); this.tele.destroy(); this.bar.destroy(); this.alive = false; }
  speed() { return this.b.speed * 1.25; }
  strikeBox() { const r = this.b.attack.range; return { x: this.x + this.facing * (r * 0.6), y: this.y - 4, w: r * 1.3, h: 14 }; }

  hit(amount, type, by) {
    if (!this.alive) return 0;
    const dmg = Math.max(1, Math.round(amount * (this.b.resist[type] ?? 1)));
    this.hp -= dmg;
    this.img.setTintFill(0xffffff); this.s.time.delayedCall(70, () => this.img?.clearTint?.());
    if (this.s.settings.damageNumbers) this.s.floatTextAt(this.x, this.y - 26, `-${dmg}`, type === "PALE" ? "#4fc8d0" : type === "WHITE" ? "#f4f1e8" : "#e8574a");
    if (by && by.alive !== false && this.hp > 0) { this.target = by; this.lastSeen = { x: by.x, y: by.y }; }   // turns on whoever hits it
    if (this.hp <= 0) this.s.onBreacherDown(this, by);
    return dmg;
  }

  update(time, dt) {
    if (!this.alive) return;
    const s = this.s, atk = this.b.attack;
    this.cd = Math.max(0, this.cd - dt);
    if (this.phase === "windup") {
      this.t -= dt; const bx = this.strikeBox();

      if (this.t <= 0) {
        this.phase = "recover"; this.t = 0.35; this.cd = atk.cd;
        s.sfx("swing", "sfx", 0.8); if (s.settings.shake) s.cameras.main.shake(120, 0.004);
        s.breacherStrike(this, bx);
      }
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
        const d = Math.hypot(tg.x - this.x, tg.y - this.y), same = areaOf(tg) === areaOf(this);
        if (same && d < atk.range + 4 && this.cd <= 0) {
          this.facing = tg.x >= this.x ? 1 : -1; this.phase = "windup"; this.t = atk.windup; this.path = [];
          const bx = this.strikeBox(); s.playFx("telegraph", bx.x, bx.y + 2, { depth: bx.y - 4 });   // on the floor, under the bodies standing in it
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
    const lift = !this.anim && this.phase === "windup" ? -3 : 0;
    this.img.setPosition(Math.round(this.x), Math.round(this.y + 3 + bob + lift)).setFlipX(this.facing < 0).setDepth(this.y + 2);
    this.bar.clear();   // HP is shown by the scene's G.O ring (정보팀 research)
  }
}
