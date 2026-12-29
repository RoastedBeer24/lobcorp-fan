// Work as something you do in the unit, in first person (replaces the old minigames). One PE-box = one stretch of the
// work's own activity; done properly → PE-box, time runs out or you blunder → NE-box.
//   본능 돌보기:  go to the spot the abnormality wants, one after another
//   통찰 관찰하기: stand still and keep your eyes on the marked part
//   애착 곁에 머물기: walk beside the marker circling it, facing the abnormality
//   억압 제압하기: look at the glowing restraint and strike it; step off the floor when it lashes back
// rules.workDifficulty(rate, tick) → { tier 0..1 (from the success rate: how exacting), limit / floor ms (from the work
// speed: how long a box may / must take) }. The 3D view draws `cur`'s markers (view.js syncWork).
import PHRASES from "../data/work_phrases.json";
import { T, ABNO_RADIUS } from "../scenes/layout.js";

const pick = (a) => a[Math.floor(Math.random() * a.length)];
export function pickPhrase(workId) { return pick(PHRASES[workId]); }
export const START_PHRASE = PHRASES.common;
export const WORK_HELP = { instinct: "바닥에 켜진 지점으로 가십시오", insight: "멈춰 서서 표시된 곳을 계속 바라보십시오", attachment: "곁을 도는 표시를 따라 걸으며 환상체를 바라보십시오", repression: "빛나는 구속점을 바라보고 공격하십시오 · 붉은 바닥에서는 벗어나십시오" };
const EYE = 21, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** the walkable inside of a unit */
export const unitInside = (sl) => ({ x1: sl.rect.x1 + 7, x2: sl.rect.x2 - 7, y1: sl.top ? sl.rect.y1 + 7 : sl.rect.y1 + T + 7, y2: sl.top ? sl.rect.y2 - T - 7 : sl.rect.y2 - 7 });

export class WorkAction {
  constructor(scene) {
    this.s = scene; this.cur = null;
    this.el = document.createElement("div"); this.el.id = "workHud"; this.el.className = "workHud hidden"; document.getElementById("stage").appendChild(this.el);
    scene.events.on("update", (t, d) => this.tick(d));
  }
  unit() { const s = this.s, p = s.player; return s.state.unit || s.units.find((u) => p.x > u.slot.rect.x1 && p.x < u.slot.rect.x2 && p.y > u.slot.rect.y1 && p.y < u.slot.rect.y2) || null; }
  hide() { this.cur = null; this.el.classList.add("hidden"); this.el.innerHTML = ""; }
  abort() { this._finish?.(false, true); }
  show(html) { this.el.classList.remove("hidden"); this.el.innerHTML = html; }
  verdict(text) { this.show(`<div class="whHead"><b>${text}</b></div>`); }
  intro(ms = 900) { this.show(`<div class="whHead"><b>${START_PHRASE}</b></div>`); return new Promise((r) => this.s.time.delayedCall(ms, r)); }
  // one PE-box; resolves true (PE) or false (NE)
  play(workId, diff, label, phrase, melt = false) {
    return new Promise((res) => {
      const u = this.unit(), tier = diff.tier, need = workId === "insight" ? clamp(diff.floor, 1100, 2600) : workId === "attachment" ? clamp(diff.floor * 1.1, 1400, 3200) : 0;
      const c = this.cur = { workId, u, tier, t: 0, fill: 0, need, hits: 0, hitsNeed: 2 + Math.round(tier * 2), mark: null, ring: null, target: null, zone: null,
        limit: workId === "instinct" ? diff.limit * 1.15 + 500 : workId === "repression" ? diff.limit * 1.3 + 1500 : Math.max(diff.limit, need * 1.8), swingN: this.s.swingN || 0, dir: Math.random() < 0.5 ? 1 : -1 };
      this.show(`<div class="whHead"><b>${label}</b><span>${phrase || ""}</span></div><div class="whBar"><i id="whFill"></i></div><div class="whBar time"><i id="whTime"></i></div><div class="whHelp">${WORK_HELP[workId] || ""}</div>`);
      this.el.classList.toggle("melt", !!melt);
      this._finish = (ok) => { if (this.cur !== c) return; this.cur = null; this._finish = null; this.s.sfx?.(ok ? "pe_success" : "pe_fail", "sfx", 0.6); this.el.classList.add(ok ? "ok" : "bad"); this.s.time.delayedCall(260, () => this.el.classList.remove("ok", "bad")); res(ok); };
      if (u) this.begin(c);
    });
  }
  abnoR(c) { return ABNO_RADIUS[c.u.data?.id] || 11; }
  begin(c) {
    const s = this.s, p = s.player, A = c.u.slot.abno, R = this.abnoR(c);
    if (c.workId === "instinct") this.newSpot(c);
    else if (c.workId === "attachment") { c.R = Math.min(R + 15, 36); c.ang = Math.atan2(p.y - A.y, p.x - A.x); c.ring = { x: A.x, y: A.y, r: c.R }; }
    else this.newTarget(c);
  }
  newSpot(c) {
    const p = this.s.player, A = c.u.slot.abno, I = unitInside(c.u.slot), want = 34 + c.tier * 50, R = this.abnoR(c) + 10; let best = null;
    for (let i = 0; i < 40; i++) { const x = I.x1 + Math.random() * (I.x2 - I.x1), y = I.y1 + Math.random() * (I.y2 - I.y1); if (Math.hypot(x - A.x, y - A.y) < R) continue; const e = Math.abs(Math.hypot(x - p.x, y - p.y) - want); if (!best || e < best.e) best = { x, y, e }; }
    c.mark = best ? { x: best.x, y: best.y } : { x: c.u.slot.workSpot.x, y: c.u.slot.workSpot.y };
  }
  newTarget(c) { const R = this.abnoR(c); c.target = { x: c.u.slot.abno.x + (Math.random() - 0.5) * R * 1.2, h: 9 + Math.random() * 16, y: c.u.slot.abno.y, ok: false }; c.retarget = c.t + 2200 - 900 * c.tier; }
  // angle between where the player looks and a point (0 when no first-person view is running)
  lookErr(x, h, y) {
    const v = this.s.view3d, p = this.s.player; if (!v) return 0;
    const dx = x - p.x, dy = h - EYE, dz = y - p.y, n = Math.hypot(dx, dy, dz) || 1, cp = Math.cos(v.pitch);
    return Math.acos(clamp((dx * -Math.sin(v.yaw) * cp + dy * Math.sin(v.pitch) + dz * -Math.cos(v.yaw) * cp) / n, -1, 1));
  }
  tick(delta) {
    const c = this.cur, s = this.s; if (!c || !c.u) return;
    const p = s.player, A = c.u.slot.abno, dt = Math.min(100, delta); c.t += dt;
    const still = Math.hypot(p.body.velocity.x, p.body.velocity.y) < 4;
    if (c.workId === "instinct") { if (Math.hypot(p.x - c.mark.x, p.y - c.mark.y) < 8) return this._finish(true); c.fill = 0; }
    else if (c.workId === "insight") {
      if (c.t > c.retarget) this.newTarget(c);
      const ok = c.target.ok = still && this.lookErr(c.target.x, c.target.h, c.target.y) < 0.2 - 0.1 * c.tier;
      c.fill = Math.max(0, c.fill + (ok ? dt : still ? -dt * 0.6 : -dt * 1.5)); if (c.fill >= c.need) return this._finish(true);
    } else if (c.workId === "attachment") {
      c.ang += c.dir * (0.35 + 0.45 * c.tier) * dt / 1000; c.mark = { x: A.x + Math.cos(c.ang) * c.R, y: A.y + Math.sin(c.ang) * c.R };
      const ok = c.mark.ok = Math.hypot(p.x - c.mark.x, p.y - c.mark.y) < 11 && this.lookErr(A.x, EYE, A.y) < 0.6;
      c.fill = Math.max(0, c.fill + (ok ? dt : -dt * 0.5)); if (c.fill >= c.need) return this._finish(true);
    } else if (c.workId === "repression") {
      const aim = this.lookErr(c.target.x, c.target.h, c.target.y) < 0.3 - 0.1 * c.tier, near = Math.hypot(p.x - A.x, p.y - A.y) < this.abnoR(c) + 31; c.target.ok = aim && near;
      if ((s.swingN || 0) !== c.swingN) { c.swingN = s.swingN || 0;
        if (aim && near) { c.hits++; s.playFx?.("hit", c.target.x, c.target.y, { v: "RED", local: true }); if (c.hits >= c.hitsNeed) return this._finish(true); this.newTarget(c); if (Math.random() < 0.25 + 0.45 * c.tier) c.zone = { x: p.x, y: p.y, r: 15, at: c.t + 800, from: c.t }; } }
      if (c.zone) { c.zone.k = (c.t - c.zone.from) / (c.zone.at - c.zone.from); if (c.t >= c.zone.at) { const hit = Math.hypot(p.x - c.zone.x, p.y - c.zone.y) < c.zone.r; s.playFx?.("slam", c.zone.x, c.zone.y, { local: true }); c.zone = null; if (hit) return this._finish(false); } }
      c.fill = c.hits; c.need = c.hitsNeed;
    }
    if (c.t >= c.limit) return this._finish(false);
    const f = document.getElementById("whFill"), tm = document.getElementById("whTime");
    if (f) f.style.width = `${c.need ? clamp(c.fill / c.need, 0, 1) * 100 : 0}%`; if (tm) tm.style.width = `${clamp(1 - c.t / c.limit, 0, 1) * 100}%`;
  }
}
