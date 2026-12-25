// Clerks (사무직, original): not hired and not controllable. Five per open department, refilled every morning; those who
// die stay dead for the day. They wander their own department, run from abnormalities they see (or shoot them once
// 교육팀 '직무 교육 강화' is researched), and panic easily: always the wandering panic first (harmless), with a 10%
// chance every 30 s to turn suicidal (almost at once). Their department's clerk benefit depends on how many are
// alive and sane (sys/clerks.js).
import { Agent } from "./staff.js";
import { maxSp } from "../game/rules.js";
import { floorOf } from "./layout.js";

const GREEK = ["알파", "베타", "감마", "델타", "엡실론", "제타", "에타", "세타", "이오타", "카파", "람다", "뮤", "뉴", "크시", "오미크론", "파이", "로", "시그마", "타우", "입실론", "피", "카이", "프시", "오메가"];
const rnd = (a, b) => a + Math.random() * (b - a), irnd = (a, b) => Math.floor(rnd(a, b + 1));

// clerks share a small pool of looks, so 20 clerks don't each build 16 textures every morning
export const CLERK_LOOKS = 8;
export function clerkData(f, n, look, edu) {
  const hs = edu ? () => irnd(15, 21) : () => irnd(10, 14);   // 직무 교육 강화: HP·SP 15~21 (Korean wiki); fan base 10~14
  return { id: `c${f}_${n}`, clerk: true, dept: f, lookIdx: (f * 5 + n * 3 + Math.floor(Math.random() * CLERK_LOOKS)) % CLERK_LOOKS, name: `${GREEK[irnd(0, GREEK.length - 1)]}-${irnd(1, 99)}`, look, suit: "clerk",
    weapon: edu ? "pistol" : "baton", pistol: !!edu, auto: false, stats: { fortitude: hs(), prudence: hs(), temperance: 15, justice: 15 }, effects: [] };
}

export class ClerkAgent extends Agent {
  constructor(scene, m, spot) {
    super(scene, m, spot);
    this.isClerk = true;
    if (!m.pistol) this.wpn.setVisible(false);
  }
  texKey() { return `clerk_look${this.m.lookIdx}${this.m.pistol ? "p" : ""}`; }
  buildTextures() { if (!this.s.textures.exists(`${this.key}_normal`)) super.buildTextures(); }   // shared: built once per look
  get busy() { return this.state === "panic" || this.state === "dead"; }
  think(time) {
    if (time < this.nextThink) return;
    this.nextThink = time + 600;
    const s = this.s, br = s.breachers.find((b) => b.alive && floorOf(b) === floorOf(this) && s.sees(this, b));
    if (br) {
      const d = Math.hypot(br.x - this.x, br.y - this.y);
      if (this.m.pistol && d < 80) { this.path = []; if (this.canSwing(time)) { this.swing(time, br.x); s.clerkShoot(this, br); } return; }
      if (!this.area().startsWith("main") && !this.path.length) this.goHome();   // run back to the main room
      return;
    }
    if (!this.path.length && Math.random() < 0.3) this.go(s.clerkSpot(this));
  }
  startPanic() {
    if (this.panic || !this.alive) return;
    const now = this.s.time.now;
    this.panic = { type: "temperance", lv: 1, clerk: true, next: 0, start: now, nextRoll: now + 30000, recoverAt: now + rnd(25000, 40000) };
    this.state = "panic"; this.path = []; this.onArrive = null; this.panicSeen = new Set();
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
