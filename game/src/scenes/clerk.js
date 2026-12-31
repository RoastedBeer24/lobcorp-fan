// Clerks (사무직, original): not hired and not controllable. Five per open department, refilled every morning; those who
// die stay dead for the day. They wander their own department and shoot abnormalities they see with a pistol (fan rule:
// 6 rounds, reload, keep their distance; 교육팀 '직무 교육 강화' upgrades the pistol), and panic easily: always the wandering panic first (harmless), with a 10%
// chance every 30 s to turn suicidal (almost at once). Their department's clerk benefit depends on how many are
// alive and sane (sys/clerks.js).
import { Agent } from "./staff.js";
import { maxSp, CLERK_GUN } from "../game/rules.js";
import { floorOf, areaOf } from "./layout.js";

const GREEK = ["알파", "베타", "감마", "델타", "엡실론", "제타", "에타", "세타", "이오타", "카파", "람다", "뮤", "뉴", "크시", "오미크론", "파이", "로", "시그마", "타우", "입실론", "피", "카이", "프시", "오메가"];
const rnd = (a, b) => a + Math.random() * (b - a), irnd = (a, b) => Math.floor(rnd(a, b + 1));

// clerks share a small pool of looks, so 20 clerks don't each build 16 textures every morning
export const CLERK_LOOKS = 8;
export function clerkData(f, n, look, edu) {
  const hs = edu ? () => irnd(15, 21) : () => irnd(10, 14);   // 직무 교육 강화: HP·SP 15~21 (Korean wiki); fan base 10~14
  return { id: `c${f}_${n}`, clerk: true, dept: f, lookIdx: (f * 5 + n * 3 + Math.floor(Math.random() * CLERK_LOOKS)) % CLERK_LOOKS, name: `${GREEK[irnd(0, GREEK.length - 1)]}-${irnd(1, 99)}`, look, suit: "clerk",
    weapon: "pistol", pistol: true, gunUp: !!edu, auto: false, stats: { fortitude: hs(), prudence: hs(), temperance: 15, justice: 15 }, effects: [] };
}

export class ClerkAgent extends Agent {
  constructor(scene, m, spot) {
    super(scene, m, spot);
    this.isClerk = true;
  }
  get busy() { return this.state === "panic" || this.state === "dead"; }
  gun() { return this.m.gunUp ? CLERK_GUN.up : CLERK_GUN.base; }
  update(time, dt) {
    if (this.alive && !this.panic && !this.captive && !this.asleep && this.state !== "gone" && !this.sidestep) this.combat(time);
    super.update(time, dt);
  }
  // a breaching abnormality in sight on this floor: keep 40~85 px away, shoot, reload when empty
  combat(time) {
    const s = this.s;
    if (time > (this._seeT || 0)) { this._seeT = time + 300; this._br = s.breachers.find((b) => b.alive && !b.ignored && floorOf(b) === floorOf(this) && s.sees(this, b)) || null; }
    const br = this._br;
    if (!br || !br.alive) {   // no threat in sight: a moment's watchfulness, then the pistol goes back in its holster
      if (this.fighting) { this.fighting = false; this.calmAt = time; }
      if (this.drawn && time - (this.calmAt || 0) > 1500 && !this.reloadEnd) { this.drawn = false; s.cue?.("holster"); }
      if (this.reloadEnd && time > this.reloadEnd) { this.reloadEnd = 0; this.ammo = this.gun().mag; }
      return;
    }
    if (!this.drawn) { this.drawn = true; this.drawAt = time; s.cue?.("draw"); }   // drawing takes a moment before the first shot
    this.fighting = true; this.state = "idle";
    const G = this.gun(); if (this.ammo == null) this.ammo = G.mag;
    if (this.reloadEnd && time > this.reloadEnd) { this.reloadEnd = 0; this.ammo = G.mag; }
    const dx = br.x - this.x, dy = br.y - this.y, d = Math.hypot(dx, dy), same = areaOf(this) === areaOf(br);
    if (d < 40) {   // too close: back off
      if (time > (this._moveT || 0)) {
        this._moveT = time + 300;
        const away = { x: this.x - Math.sign(dx || 1) * 28, y: this.y - Math.sign(dy) * 6 };
        this.path = areaOf(away) === areaOf(this) ? [away] : [];
        if (!this.path.length && !this.area().startsWith("main")) this.goHome();
      }
    } else if (d > 85 || !same) {
      if (time > (this._moveT || 0)) { this._moveT = time + 500; this.go({ x: br.x - Math.sign(dx || 1) * 64, y: br.y }); }
    } else this.path = [];
    if (d <= 90 && !this.reloadEnd && time - this.drawAt > 420 && this.canSwing(time)) {
      this.swing(time, br.x);
      s.clerkShoot(this, br, G);
      if (--this.ammo <= 0) { this.reloadEnd = time + G.reload; if (s.visibleToMe?.(this)) s.floatTextAt(this.x, this.y - 20, "장전", "#c8c4b8"); }
    }
  }
  think(time) {
    if (this.fighting) return;
    if (this.task && this.wandering) { this.wandering = false; this.path = []; this.onArrive = null; this.state = "idle"; }
    if (this.state === "idle") this.wander(time);
  }
  startPanic() {
    if (this.panic || !this.alive) return;
    if (this.captive) { this.captive = null; this.task = null; }
    const now = this.s.time.now;
    this.panic = { type: "temperance", lv: 1, clerk: true, next: 0, start: now, nextRoll: now + 30000, recoverAt: now + rnd(25000, 40000) };
    this.state = "panic"; this.path = []; this.onArrive = null; this.panicSeen = new Set(); this.drawn = false; this.fighting = false;
    this.s.onClerkPanic(this);
  }
  endPanic(bySuppress) {
    this.panic = null; this.sp = maxSp(this.m); this.state = "idle"; this.path = [];
    this.s.onClerkRecover(this, bySuppress);
  }
  updatePanic(time) {
    const p = this.panic, s = this.s;
    if (p.suicideAt) { if (time > p.suicideAt) { s.ui.log(`사무직 ${this.name}이(가) 스스로 목숨을 끊었다.`, "bad"); this.hp = 0; this.die(); } return; }
    if (time > p.nextRoll) {   // original: 10% every 30 s to turn suicidal, and then almost at once
      p.nextRoll = time + 30000;
      if (Math.random() < 0.1) { p.type = "prudence"; p.suicideAt = time + 1500; this.path = []; return; }
    }
    if (time > p.recoverAt && !s.breachers.some((b) => b.alive && floorOf(b) === floorOf(this))) { this.endPanic(false); return; }   // calms down once it is safe (fan timing)
    if (!this.path.length && time > p.next) { p.next = time + rnd(500, 1300); this.go(s.clerkSpot(this)); }
  }
}
