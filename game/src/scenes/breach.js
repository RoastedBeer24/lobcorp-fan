// A breaching abnormality loose in the facility (e.g. Forsaken Murderer). Chases the nearest employee,
// telegraphs its attack (wind-up) so it can be dodged, and is suppressed when its HP reaches 0.
// Fan combat (data breach.lunge / stagger / regen): a telegraphed lunge at someone keeping their distance, a stagger
// when a group hits it hard in a short time, slow recovery when nobody has hurt it for a while.
// Phases: move → windup → recover | move → lwind → lunge → recover | any → stagger → move
// What it does while loose is data (breach.*): attack / lunge / stagger / regen as above, and
//   breach.bomb  { near, fuse: [min, max], dmg, type }   it does not fight: it walks to one marked employee, stops
//                 near them, and after the fuse blows up the whole room and is back in its unit (불타버린 소녀)  — phase "fuse"
//   breach.song  { cd, ticks, gap, dmg: [min, max], type } now and then it stops and sings: every tick hurts everyone
//                 in the room it is in (우주 속의 조각)                                                      — phase "sing"
//   breach.returnOnKill  it goes home by itself once it has killed someone (뽀대)
//   breach.ignored / hidden  employees do not go after it on their own / nothing announces it and it has no bar
//   breach.kind "bird"  (징벌 새: peck) it flits from one employee to the next pecking lightly and leaves; struck, it
//                 turns on the one who struck it — a bite that kills — until it lands, a minute passes, or it is put down
//   breach.kind "dream" (공허한 꿈: dream) drifts about throwing sleep in four directions and leaves; struck, it becomes
//                 the rooster, which stays, crows at the room (and wakes every sleeper into a panic)        — phase "crow"
//   breach.kind "trap"  (고기 초롱: trap) buried in a corridor, it bites whoever steps on it                — phase "snap"
import { areaOf, pathTo, floorOf as floorOf2 } from "./layout.js";

export class Breacher {
  constructor(scene, unit, data) {
    this.s = scene; this.unit = unit; this.data = data; this.b = data.breach;
    this.hpMax = this.b.hp; this.hp = this.hpMax; this.alive = true; this.isBreacher = true;
    this.x = unit.slot.door.x; this.y = unit.slot.door.y + (unit.slot.top ? 14 : -14); this.facing = 1;
    this.path = []; this.repath = 0; this.phase = "move"; this.t = 0; this.cd = 1.0; this.target = null;
    this.lungeCd = 3; this.staggerCd = 0; this.freeze = 0; this.dmgLog = []; this.lastHurt = 0; this.attackN = 0;
    if (this.b.kind === "bird") { const pk = this.b.peck; this.quota = pk.total[0] + Math.floor(Math.random() * (pk.total[1] - pk.total[0] + 1)); this.done = 0; this.leaveAt = scene.time.now + pk.stay * 1000; }
    if (this.b.kind === "dream") { const dr = this.b.dream; this.leaveAt = scene.time.now + (dr.stay[0] + Math.random() * (dr.stay[1] - dr.stay[0])) * 1000; this.orbCd = 2.5; this.crowCd = 3; }
    if (this.b.kind === "trap") { const p = scene.randomPointIn(`corridor@${unit.slot.floor}`); this.x = p.x; this.y = p.y; }
    this.name = data.name_ko; this.songCd = (this.b.song?.cd || 0) * 0.5; this.mark = null;
  }
  destroy() { this.alive = false; }
  get ignored() { return !!this.b.ignored && !this.angry; }
  get hidden() { return !!this.b.hidden; }
  speed() { return (this.spd || this.b.speed) * 1.25 * (this.s.time.now < (this.slowUntil || 0) ? 0.5 : 1); }   // 거미줄 (적안) slows it
  strikeBox() { const r = this.b.attack.range; return { x: this.x + this.facing * (r * 0.6), y: this.y - 4, w: r * 1.3, h: 14 }; }
  // the lunge's path as a box (telegraph, guests, NPC dodging)
  lungeBox() {
    const L = this.b.lunge, d = this.lunge?.dir || { x: this.facing, y: 0 }, len = L?.dist || 0;
    const cx = this.x + d.x * len / 2, cy = this.y - 4 + d.y * len / 2;
    return { x: cx, y: cy, w: Math.abs(d.x) * len + 12, h: Math.abs(d.y) * len + 12 };
  }
  // what is about to hit, for dodging: { box, id } while a strike or a lunge is being telegraphed
  threat() {
    if (this.phase === "snap") return { box: { x: this.x, y: this.y, w: this.b.trap.r * 2, h: this.b.trap.r * 2 }, id: `${this.unit.i}:${this.attackN}`, left: this.t };
    if (this.phase === "crow") return null;
    if (this.phase === "windup") return { box: this.strikeBox(), id: `${this.unit.i}:${this.attackN}`, left: this.t };
    if (this.phase === "fuse") return { box: this.s.areaBox(areaOf(this)), id: `${this.unit.i}:${this.attackN}`, left: this.t, room: true };
    if (this.phase === "lwind") return { box: this.lungeBox(), id: `${this.unit.i}:${this.attackN}`, left: this.t, lunge: this.lunge.dir };
    return null;
  }

  hit(amount, type, by, o = {}) {
    if (!this.alive) return 0;
    const dmg = Math.max(1, Math.round(amount * (this.b.resist[type] ?? 1) * (this.s.time.now < (this.vulnUntil || 0) ? 1.3 : 1)));
    this.hp -= dmg;
    if (this.sink > 0 && !o.dot) {   // 침잠: one stack spent, WHITE damage on top of the blow (rules.SINK)
      const ex = Math.max(1, Math.round(Math.max(1, Math.floor(this.sink / 4)) * (this.b.resist.WHITE ?? 1))); this.sink--; this.hp -= ex;
      if (this.s.settings.damageNumbers) this.s.floatTextAt(this.x + 6, this.y - 34, `-${ex}`, "#a890f0", 0.8);
    }
    const now = this.s.time.now; this.lastHurt = now;
    this.hitT = now;
    this.hitBig = !!o.big; this.hitDot = !!o.dot;
    if (this.s.settings.damageNumbers) this.s.floatTextAt(this.x + (Math.random() - 0.5) * 8, this.y - 26, `-${dmg}`, o.dot ? "#b0242a" : type === "PALE" ? "#4fc8d0" : type === "WHITE" ? "#f4f1e8" : "#e8574a", o.dot ? 0.75 : Math.min(2, 0.9 + dmg / 22 + (o.big ? 0.35 : 0)));
    if (by && by.alive !== false && this.hp > 0) { this.target = by; this.lastSeen = { x: by.x, y: by.y }; }   // turns on whoever hits it
    if (this.hp > 0 && !this.angry && (this.b.kind === "bird" || this.b.kind === "dream")) this.s.breacherAngered(this, by);
    if (this.hp <= 0) { this.s.onBreacherDown(this, by); return dmg; }
    // hit feel: a short freeze and a nudge away from the attacker (not while lunging)
    if (by && this.phase !== "lunge") { this.freeze = o.big ? 0.12 : 0.05; const dx = this.x - by.x, dy = this.y - by.y, n = Math.hypot(dx, dy) || 1, push = o.big ? 3 : 0.8, nx = this.x + (dx / n) * push, ny = this.y + (dy / n) * push; if (areaOf({ x: nx, y: ny }) === areaOf(this)) { this.x = nx; this.y = ny; } }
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
    if (this.phase === "fuse") return;   /* nothing stops the match once she has stopped walking — only putting her down */
    this.phase = "stagger"; this.t = st.ms; this.staggerCd = st.cd; this.dmgLog = []; this.path = []; this.lunge = null;
    this.s.playFx("daze", this.x, this.y - 22, { depth: 10001 });
    this.s.floatTextAt(this.x, this.y - 30, "휘청!", "#f5c030");
    this.s.sfx("swing", "sfx", 0.4);
  }

  // 불타버린 소녀: straight to the one she has marked, past everyone else; no one left to mark → the main room
  bombWalk(time, dt) {
    const s = this.s, bm = this.b.bomb;
    if (time > this.repath) {
      this.repath = time + 500;
      if (!s.bombTargetOk(this, this.mark)) { this.mark = s.pickBombTarget(this); if (this.mark) s.onBombMark(this, this.mark); }
      const to = this.mark ? { x: this.mark.x, y: this.mark.y } : (this.fallback ||= s.randomPointIn(`main@${this.unit.slot.floor}`));
      this.path = areaOf(to) === areaOf(this) ? [to] : pathTo(this, to);
    }
    const to = this.mark || this.fallback;
    if (to && areaOf(to) === areaOf(this) && Math.hypot(to.x - this.x, to.y - this.y) < bm.near) {
      this.phase = "fuse"; this.t = bm.fuse[0] + Math.random() * (bm.fuse[1] - bm.fuse[0]); this.fuseT = this.t; this.path = []; this.attackN++;
      s.onFuse(this); return;
    }
    if (this.path.length) {
      const p = this.path[0], dx = p.x - this.x, dy = p.y - this.y, d = Math.hypot(dx, dy), st = this.speed() * dt;
      if (d <= st) { this.x = p.x; this.y = p.y; this.path.shift(); } else { this.x += (dx / d) * st; this.y += (dy / d) * st; if (Math.abs(dx) > 0.5) this.facing = dx > 0 ? 1 : -1; }
    }
  }
  stepPath(dt) {
    if (!this.path.length) return;
    const p = this.path[0], dx = p.x - this.x, dy = p.y - this.y, d = Math.hypot(dx, dy), st = this.speed() * dt;
    if (d <= st) { this.x = p.x; this.y = p.y; this.path.shift(); } else { this.x += (dx / d) * st; this.y += (dy / d) * st; if (Math.abs(dx) > 0.5) this.facing = dx > 0 ? 1 : -1; }
  }
  goTo(time, tg, every = 400) { if (time > this.repath) { this.repath = time + every; this.path = areaOf(tg) === areaOf(this) ? [{ x: tg.x, y: tg.y }] : pathTo(this, { x: tg.x, y: tg.y }); } }
  // 징벌 새
  birdMind(time, dt) {
    const s = this.s, pk = this.b.peck, near = (o) => Math.hypot(o.x - this.x, o.y - this.y);
    if (this.angry) {
      const foe = this.foe;
      if (!foe || !foe.alive || time > this.angryUntil) return s.breacherGone(this, `${this.name}가 화를 가라앉히고 격리실로 돌아갔다.`);
      if (this.phase === "windup") { this.t -= dt; if (this.t <= 0) { if (near(foe) < pk.biteReach + 5 && !s.dodged(foe)) return s.birdBite(this, foe); this.phase = "recover"; this.t = 0.9; s.sfx("swing", "sfx", 0.7); } return; }
      if (this.phase === "recover") { this.t -= dt; if (this.t <= 0) this.phase = "move"; return; }
      if (areaOf(foe) === areaOf(this) && near(foe) < pk.biteReach) { this.phase = "windup"; this.t = this.b.attack.windup; this.attackN++; this.path = []; this.facing = foe.x >= this.x ? 1 : -1; return; }
      this.goTo(time, foe, 300); this.stepPath(dt); return;
    }
    if (this.done >= this.quota || time > this.leaveAt) return s.breacherGone(this, `${this.name}가 제 발로 격리실에 돌아갔다.`);
    if (this.forPanic && !(this.mark?.alive && this.mark.isPanicking())) return s.breacherGone(this, `${this.name}가 제 발로 격리실에 돌아갔다.`);
    const tg = this.mark;
    if (this.phase === "peck") {
      this.t -= dt; this.tick -= dt;
      if (!tg?.alive || areaOf(tg) !== areaOf(this)) { this.phase = "move"; return; }
      this.x += (tg.x - 6 * this.facing - this.x) * Math.min(1, dt * 8); this.y += (tg.y - this.y) * Math.min(1, dt * 8);
      if (this.tick <= 0) { this.tick += pk.gap; s.birdPeck(this, tg); }
      if (this.t <= 0) { this.phase = "move"; if (!this.forPanic) { this.last = tg; this.mark = null; } }
      return;
    }
    if (!tg?.alive || floorOf2(tg) !== floorOf2(this)) { if (this.forPanic) return s.breacherGone(this, `${this.name}가 제 발로 격리실에 돌아갔다.`); this.mark = s.birdTarget(this); if (!this.mark) { if (time > (this._wanderT || 0)) { this._wanderT = time + 3000; this.path = pathTo(this, s.randomSpotAnywhere(this)); } this.stepPath(dt); return; } }
    if (areaOf(this.mark) === areaOf(this) && near(this.mark) < 12) { this.phase = "peck"; this.t = pk.time; this.tick = 0.4; this.path = []; this.facing = this.mark.x >= this.x ? 1 : -1; return; }
    this.goTo(time, this.mark); this.stepPath(dt);
  }
  // 공허한 꿈
  dreamMind(time, dt) {
    const s = this.s, dr = this.b.dream;
    if (this.angry) {
      this.crowCd -= dt;
      if (this.phase === "crow") { this.t -= dt; if (this.t <= 0) { s.roosterCrow(this); this.phase = "recover"; this.t = 0.7; this.crowCd = dr.crowCd; } return; }
      if (this.phase === "recover") { this.t -= dt; if (this.t <= 0) this.phase = "move"; return; }
      if (this.crowCd <= 0 && s.everyone().some((o) => o.alive && s.sameArea(o, this))) { this.phase = "crow"; this.t = dr.crowWind; this.attackN++; this.path = []; return; }
      if (time > this.repath) { this.repath = time + 900; const to = s.sleeperFor(this) || s.victimNear(this, 9999, true); if (to) this.path = areaOf(to) === areaOf(this) ? [{ x: to.x - Math.sign(to.x - this.x || 1) * 14, y: to.y }] : pathTo(this, { x: to.x, y: to.y }); else if (!this.path.length) this.path = pathTo(this, s.randomSpotAnywhere(this)); }
      this.stepPath(dt); return;
    }
    if (time > this.leaveAt) return s.breacherGone(this, `${this.name}이 제 발로 격리실에 돌아갔다.`);
    this.orbCd -= dt; if (this.orbCd <= 0) { this.orbCd = dr.orbCd[0] + Math.random() * (dr.orbCd[1] - dr.orbCd[0]); s.dreamOrbs(this, dr.orbs); }
    if (!this.path.length && time > (this._wanderT || 0)) { this._wanderT = time + 2500; this.path = pathTo(this, s.randomSpotAnywhere(this)); }
    this.stepPath(dt);
  }
  // 고기 초롱
  trapMind(time, dt) {
    const s = this.s, tr = this.b.trap;
    if (this.phase === "snap") { this.t -= dt; if (this.t <= 0) { s.trapBite(this); this.phase = "recover"; this.t = tr.cd; } return; }
    if (this.phase === "recover") { this.t -= dt; if (this.t <= 0) this.phase = "move"; return; }
    if (s.everyone().some((o) => o.alive && Math.hypot(o.x - this.x, o.y - this.y) < tr.r - 2)) { this.phase = "snap"; this.t = tr.wind; this.attackN++; }
  }
  update(time, dt) {
    if (!this.alive) return;
    const s = this.s, atk = this.b.attack, L = this.b.lunge;
    if (this.freeze > 0) { this.freeze -= dt; return; }
    this.cd = Math.max(0, this.cd - dt); this.lungeCd = Math.max(0, this.lungeCd - dt); this.staggerCd = Math.max(0, this.staggerCd - dt);
    // out of combat for a while: slowly recovers (fan rule)
    const rg = this.b.regen;
    if (rg && this.hp < this.hpMax && s.time.now - this.lastHurt > rg.after * 1000) this.hp = Math.min(this.hpMax, this.hp + this.hpMax * rg.pct * dt);
    this.songCd = Math.max(0, this.songCd - dt);
    if (this.b.kind === "bird") return this.birdMind(time, dt);
    if (this.b.kind === "dream") return this.dreamMind(time, dt);
    if (this.b.kind === "trap") return this.trapMind(time, dt);
    if (this.phase === "stagger") { this.t -= dt; if (this.t <= 0) { this.phase = "move"; this.cd = Math.max(this.cd, 0.4); } }
    else if (this.phase === "fuse") { this.t -= dt; if (this.t <= 0) s.breacherBlast(this); }
    else if (this.phase === "sing") {
      const so = this.b.song; this.t -= dt; this.tick -= dt;
      if (this.tick <= 0) { this.tick += so.gap; s.breacherSong(this); }
      if (this.t <= 0) { this.phase = "recover"; this.t = 0.5; this.songCd = so.cd; }
    }
    else if (this.b.bomb && this.phase === "move") this.bombWalk(time, dt);
    else if (this.phase === "windup") {
      this.t -= dt; const bx = this.strikeBox();
      if (this.t <= 0) {
        this.phase = "recover"; this.t = 0.35; this.cd = atk.cd;
        s.sfx("swing", "sfx", 0.8); s.shake(0.5);
        s.breacherStrike(this, bx);
      }
    } else if (this.phase === "lwind") {
      this.t -= dt;
      if (this.t <= 0) { this.phase = "lunge"; this.lunge.left = L.dist; this.lunge.hitSet = new Set(); s.sfx("swing", "sfx", 0.9); }
    } else if (this.phase === "lunge") {
      const lg = this.lunge, st = Math.min(lg.left, L.speed * dt), nx = this.x + lg.dir.x * st, ny = this.y + lg.dir.y * st;
      if (areaOf({ x: nx, y: ny }) !== lg.area) lg.left = 0;   // stops at a wall / door
      else { this.x = nx; this.y = ny; lg.left -= st; }
      s.breacherLungeHits(this, lg.hitSet);
      if (s.time.now > (lg.dust || 0)) { lg.dust = s.time.now + 60; s.runDust(this, this.x, this.y, this.facing); }
      if (lg.left <= 0) { this.phase = "recover"; this.t = L.recover; this.cd = Math.max(this.cd, 0.6); this.lungeCd = L.cd; this.lunge = null; s.shake(0.5); }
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
      const so = this.b.song;
      if (so && this.songCd <= 0 && this.cd <= 0 && s.everyone().some((o) => o.alive && s.sameArea(o, this))) {   // someone to hear it: it stops and sings
        this.phase = "sing"; this.t = so.gap * so.ticks; this.tick = so.gap * 0.6; this.path = []; this.attackN++; s.floatTextAt(this.x, this.y - 34, "♪", "#e84a9a", 1.4);
      } else if (tg && tg.alive) {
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
      }
}
