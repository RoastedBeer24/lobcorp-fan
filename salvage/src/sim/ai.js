// The AI agents. They follow an order (따라오기 / 흩어져 회수 / 대기 / 철수), look after one another, and use what the crew has
// learned: lights out under wet ceilings, no running near the beds, no staring at the line.
import { ITEMS, SLOTS, FLOOD, BAR } from "./data.js";
import { W, cellOf, idx, centre } from "./map.js";
import { angDiff, NO_CMD, fwd } from "./sim.js";

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const FULL = 15;
export function think(s, p, dt) {
  const A = p.ai; if ((A.cd -= dt) <= 0) { A.cd = 0.25; plan(s, p, A); } drive(s, p, A, dt);
}
function plan(s, p, A) {
  const up = s.up(), leader = s.people.find((q) => q.human && q.state === "ok") || up[0], L = s.lift, home = s.map.lift, full = p.inv.length >= SLOTS || s.weight(p) >= FULL;
  let mode = s.orders.mode; const noHuman = !s.people.some((q) => q.human && (q.state === "ok" || q.state === "down"));
  if (noHuman || s.t > FLOOD.from + 20) mode = "leave";
  A.job = null; A.foe = null; A.back = null; const go = (x, z, near, job, extra) => { A.job = { x, z, near, job, ...extra }; };

  // something is on us
  let foe = null, fd = 1e9; for (const e of s.ents) { if (e.type === "row" && e.awake) for (const f of e.fig) { const d = dist(p, f); if (d < fd && d < 9) { fd = d; foe = { e, q: f }; } } if (e.type === "rewind" && e.state !== "dead" && e.known) { const d = dist(p, e); if (d < 5.5 && d < fd) { fd = d; foe = { e, q: e }; } } }
  if (foe && s.nav.see(p.x, p.z, foe.q.x, foe.q.z)) {
    const fight = foe.e.type === "row" ? p.hp > 30 : p.hp > 55 && (foe.e.mad || fd < 2); if (fight) { A.foe = foe; A.back = foe.e.wind > 0 && fd < 2.3 ? foe.q : null; return go(foe.q.x, foe.q.z, 1.3, "fight", { run: fd > 3 }); }
    if (fd < 4.5) { A.back = foe.q; }
  }
  // someone is down
  const hurt = s.people.filter((q) => q.state === "down" && !s.people.some((o) => o !== p && o.ai?.job?.job === "revive" && o.ai.job.id === q.id && dist(o, q) < dist(p, q))).sort((a, b) => dist(p, a) - dist(p, b))[0];
  if (hurt && dist(p, hurt) < 32 && !(foe && fd < 3)) return go(hurt.x, hurt.z, 1.1, "revive", { id: hurt.id, run: true });
  if (p.hp < 50 && p.medkits) s.act(p, "heal");
  if (p.battery < 45) { const b = s.items.filter((i) => i.kind === "battery" && dist(i, p) < 9 && s.seenRooms.has(i.room)).sort((a, c) => dist(a, p) - dist(c, p))[0]; if (b) return go(b.x, b.z, 1.25, "take", { id: b.id }); }

  // the way out
  if (L.state === "open" && (mode === "leave" || (!leader?.ai && s.inLift(leader)) || L.t < 16)) { const spot = [[-0.95, 0.75], [0.95, 0.75], [-0.95, 1.75], [0.95, 1.75], [0, 1.9]][p.n]; if (s.inLift(p) && noHuman && up.every((q) => s.inLift(q)) && !s.people.some((q) => q.state === "down")) { s.depart(); return; } return go(home.x + spot[0], home.doorZ + 0.3 + spot[1], 0.25, "board", { run: true }); }
  if (mode === "leave") {
    if (p.inv.length && L.state !== "open") return go(s.map.bin.x, s.map.bin.z - 1.15, 0.7, "bank");
    const w = home.wait, a = p.n * 1.25; if (L.state === "idle" && noHuman && dist(p, home.panel) < 9 && up[0] === p) return go(home.panel.x, home.panel.z - 0.9, 0.5, "call"); return go(w.x + Math.cos(a) * 1.5, w.z - Math.abs(Math.sin(a)) * 1.5, 0.5, "wait", { run: s.t > FLOOD.from });
  }
  if (mode === "hold") { A.post ||= { x: p.x, z: p.z }; return go(A.post.x, A.post.z, 0.6, "hold"); } A.post = null;

  if (full && (mode === "spread" || dist(p, s.map.bin) < 9)) return go(s.map.bin.x, s.map.bin.z - 1.15, 0.7, "bank");
  // things worth taking
  const claimed = new Set(s.people.filter((q) => q !== p && q.ai?.job?.job === "take").map((q) => q.ai.job.id)), reach = mode === "spread" ? 60 : 6;
  if (!full) {
    let best = null, bv = -1e9; for (const i of s.items) { const I = ITEMS[i.kind]; if (claimed.has(i.id) || (A.skip?.get(i.id) || 0) > s.t || !s.seenRooms.has(i.room) && i.room >= 0) continue; if (I.supply && !(i.kind === "battery" ? p.battery < 50 : i.kind === "medkit" ? p.medkits < 1 : p.spare < 9 && false)) continue; if (!I.supply && s.weight(p) + I.w > FULL + 3) continue; const d = dist(i, mode === "spread" ? p : leader); if (d > reach || (mode !== "spread" && dist(p, i) > 9)) continue; const v = (I.v || 120) / 30 - dist(p, i) * 0.55; if (v > bv) { bv = v; best = i; } }
    if (best) return go(best.x, best.z, 1.25, "take", { id: best.id });
  }
  if (mode === "spread" && (p.human || !leader?.human)) {   // (they fetch from rooms that have been seen; going first is the player's part)
    // the nearest room nobody has been in and nobody is heading for
    const taken = new Set(s.people.filter((q) => q !== p && q.ai?.job?.job === "scout").map((q) => q.ai.job.room)); const r = s.map.rooms.filter((q) => !s.seenRooms.has(q.i) && !taken.has(q.i)).sort((a, b) => Math.hypot(a.cx * 1.5 - p.x, a.cy * 1.5 - p.z) - Math.hypot(b.cx * 1.5 - p.x, b.cy * 1.5 - p.z))[0];
    if (!r && p.inv.length) return go(s.map.bin.x, s.map.bin.z - 1.15, 0.7, "bank"); if (r) { const c = centre(...s.nav.nearestFree(...Object.values(centre(r.cx, r.cy)))); return go(c.x, c.z, 1, "scout", { room: r.i }); }
  }
  if (mode === "spread" && p.inv.length > 1) return go(s.map.bin.x, s.map.bin.z - 1.15, 0.7, "bank");
  // with the leader: a loose fan behind them, out of their way
  if (leader && leader !== p) { const a = leader.yaw + Math.PI + [0, 0.75, -0.75, 0.32, -0.32][p.n], r = [0, 2, 2, 3.2, 3.2][p.n]; let x = leader.x - Math.sin(a) * r, z = leader.z - Math.cos(a) * r; if (s.nav.blocked(...cellOf(x, z)) || !s.nav.see(leader.x, leader.z, x, z, 0.3)) { x = leader.x; z = leader.z; } const d = dist(p, leader); if (d < 4 && leader.moved < 0.4 && d > 1.2) return go(p.x, p.z, 1, "idle"); return go(x, z, x === leader.x ? 1.7 : 0.7, "follow", { run: d > 6.5 }); }
}
function drive(s, p, A, dt) {
  const c = NO_CMD(), J = A.job; p.cmd = c;
  // lights: out near a wet ceiling we know of, on otherwise
  let dark = false; for (const e of s.ents) if (e.type === "ceiling" && e.known && (e.state === "hang" || e.state === "shake")) { const d = Math.min(...e.cells.map((q) => Math.hypot(q.x - p.x, q.z - p.z))); if (d < 9.5 && (d < 3 || e.cells.some((q) => s.lit({ ...p, light: true, state: "ok" }, q.x, e.h, q.z, 9.5)))) dark = true; }
  if (dark) A.darkT = s.t; const want = !dark && s.t - (A.darkT ?? -9) > 1.2 && p.battery > 0; if (want !== p.light && s.t - (A.lt ?? -9) > 0.3) { A.lt = s.t; s.act(p, "light"); }
  if (!J) return; let gx = J.x, gz = J.z, d = Math.hypot(gx - p.x, gz - p.z), look = null;
  if (J.job === "take") { const it = s.items.find((i) => i.id === J.id); if (!it) { A.cd = 0; return; } look = it; }
  if (J.job === "revive") look = s.people.find((q) => q.id === J.id); if (J.job === "bank") look = s.map.bin; if (J.job === "call") look = s.map.lift.panel; if (A.foe) look = A.foe.q;
  if (A.back && !(A.foe && p.cd <= 0 && !A.foe.e.wind)) { const b = A.back, dx = p.x - b.x, dz = p.z - b.z, l = Math.hypot(dx, dz) || 1; let bx = dx / l, bz = dz / l; if (s.nav.blocked(...cellOf(p.x + bx * 0.9, p.z + bz * 0.9))) { const q = bx; bx = -bz; bz = q; if (s.nav.blocked(...cellOf(p.x + bx * 0.9, p.z + bz * 0.9))) { bx = -bx; bz = -bz; } } c.mx = bx; c.mz = bz; c.run = l < 3; look = b; }
  else if (d > J.near) {
    A.rp = (A.rp || 0) - dt; if (!A.path || A.rp <= 0 || Math.hypot(A.px - gx, A.pz - gz) > 1.2) { A.rp = 0.9 + p.n * 0.07; A.px = gx; A.pz = gz; const cost = (k) => { let v = 0; for (const e of s.ents) if (e.cost && e.known !== false) v += e.cost(k, W); return v; }; A.path = s.nav.path(p.x, p.z, gx, gz, cost); if (!A.path && J.id) (A.skip ||= new Map()).set(J.id, s.t + 25); }
    const P = A.path; if (P?.length) { while (P.length > 1 && Math.hypot(P[0].x - p.x, P[0].z - p.z) < 0.45) P.shift(); let t = P[0]; const risky = (q) => s.ents.some((e) => e.known && e.cost?.(q.k, W) > 0); for (let i = Math.min(P.length - 1, 5); i > 0; i--) if (!P.slice(0, i + 1).some(risky) && s.nav.clear(p.x, p.z, P[i].x, P[i].z)) { t = P[i]; break; }
      const dx = t.x - p.x, dz = t.z - p.z, l = Math.hypot(dx, dz) || 1; c.mx = dx / l; c.mz = dz / l; if (l < 0.5) { c.mx *= l * 2; c.mz *= l * 2; }
      const tr = s.ents.some((e) => e.type === "teeth" && e.known && e.near(p.x, p.z) < 7); c.run = !!J.run && !tr && d > 2.5 && p.stamina > 25; if (!look || d > 3.5) look = { x: p.x + dx, z: p.z + dz };
      if (s.ents.some((e) => e.type === "teeth" && e.under(p) && e.known) && s.weight(p) > 14) c.crouch = true; }
    A.wd = (A.wd || 0) + dt; if (A.wd > 1.2) { if (Math.hypot(p.x - (A.wx ?? 1e9), p.z - (A.wz ?? 1e9)) < 0.25) { A.side = 0.6; A.sd = s.R.chance(0.5) ? 1 : -1; A.path = null; A.jam = (A.jam || 0) + 1; if (A.jam > 4 && J.id && J.job === "take") { (A.skip ||= new Map()).set(J.id, s.t + 25); A.jam = 0; } } else A.jam = 0; A.wd = 0; A.wx = p.x; A.wz = p.z; }
    if (A.side > 0) { A.side -= dt; const q = c.mx; c.mx = c.mx * 0.3 - c.mz * A.sd; c.mz = c.mz * 0.3 + q * A.sd; }
  } else { A.path = null; A.wd = 0; if (J.job === "idle" || J.job === "hold" || J.job === "wait" || J.job === "follow") { A.gl = (A.gl || 0) - dt; if (A.gl <= 0) { A.gl = s.R.range(1.5, 4); A.ga = s.R.range(-1.2, 1.2) + (s.people.find((q) => q.human && q.state === "ok")?.yaw ?? p.yaw); } if (!look) { const f = fwd(A.ga ?? p.yaw); look = { x: p.x + f.x * 3, z: p.z + f.z * 3 }; } } }
  // hands
  if (J.job === "take" && d < 1.9) c.use = true; if (J.job === "revive" && d < 1.7) c.use = true; if (J.job === "bank" && d < 1) c.use = true; if (J.job === "call" && d < 1) c.use = true; if (c.use && (A.ut = (A.ut || 0) + dt) > 0.5 && J.job !== "revive") { A.ut = 0; c.use = false; }
  if (look) { const dx = look.x - p.x, dz = look.z - p.z; let y = Math.atan2(-dx, -dz); // eyes off the line while it is asleep
    if (!A.foe) for (const e of s.ents) if (e.type === "row" && e.known && !e.awake && dist(p, e) < 11) { const a = Math.atan2(-(e.x - p.x), -(e.z - p.z)), o = angDiff(y, a); if (Math.abs(o) < 0.7) y = a + (o >= 0 ? 0.75 : -0.75); }
    p.yaw += angDiff(y, p.yaw) * Math.min(1, dt * 7); const ty = look.y !== undefined ? look.y + 0.1 : c.use ? 0.4 : 1.35, l = Math.max(0.6, Math.hypot(dx, dz)), want = d < 2.2 && c.use ? Math.atan2(ty - 1.6, l) : -0.1; p.pitch += (want - p.pitch) * Math.min(1, dt * 6); }
  if (A.foe && dist(p, A.foe.q) - A.foe.q.r < BAR.range - 0.25 && Math.abs(angDiff(Math.atan2(-(A.foe.q.x - p.x), -(A.foe.q.z - p.z)), p.yaw)) < 0.5) { if (p.weapon !== "bar") s.act(p, "weapon", "bar"); c.fire = true; }
}
