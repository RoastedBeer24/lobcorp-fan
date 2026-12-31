// The rules of one deployment. No rendering, no DOM: it runs in the browser for a solo run and can run on a LAN host.
// People are moved by `cmd` (what their hands ask for); everything that happens is announced through `emit`.
import { rng } from "./rng.js";
import { CELL, PARTY, BODY_R, ITEMS, SLOTS, MOVE, LIGHT, GUN, BAR, DOWN_T, REVIVE_T, LIFT, FLOOD, PAY, CALLSIGNS, COLORS } from "./data.js";
import { buildMap, cellOf, idx, W } from "./map.js";
import { Nav } from "./nav.js";
import { spawnEntities } from "./ents/index.js";
import { think } from "./ai.js";

export const NO_CMD = () => ({ mx: 0, mz: 0, run: false, crouch: false, fire: false, use: false });
export const fwd = (yaw) => ({ x: -Math.sin(yaw), z: -Math.cos(yaw) });
export const angDiff = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

export class Sim {
  constructor({ seed = 1, humans = [{ id: "p1" }], emit = () => {} } = {}) {
    this.R = rng(seed ^ 0x5bd1e995); this.map = buildMap(seed); this.nav = new Nav(this.map); this.emit = emit; this.t = 0; this.over = null; this.uid = 0;
    this.lift = { state: "idle", t: 0, trips: 0 }; this.level = 0; this.banked = []; this.items = []; this.ents = []; this.seenRooms = new Set(); this.known = {}; this.orders = { mode: "follow", x: 0, z: 0 }; this.shotsFired = 0;
    const names = this.R.shuffle(CALLSIGNS);
    this.people = Array.from({ length: PARTY }, (_, i) => {
      const h = humans[i], a = (i / PARTY) * Math.PI * 2, s = this.map.start;
      return { id: h?.id || "ai" + i, n: i, name: h?.name || names[i], color: COLORS[i], human: !!h, x: s.x + (i ? Math.sin(a) * 1.0 : 0), z: s.z - (i ? Math.cos(a) * 0.8 : 0) - 0.6, vx: 0, vz: 0, yaw: 0, pitch: 0, hp: 100, state: "ok", light: true, battery: 100, stamina: 100, crouch: false, running: false,
        weapon: "bar", mag: GUN.mag, spare: GUN.spare, inv: [], medkits: i === 0 ? 1 : 0, cd: 0, swing: 0, reload: 0, slow: 0, held: 0, downT: 0, use: null, useT: 0, stepD: 0, hurtT: -9, cmd: NO_CMD(), ai: h ? null : { cd: i * 0.05 } };
    });
    this.scatterLoot(); spawnEntities(this); this.nav.slide(this.people[0]);
  }

  // ---- things lying about
  scatterLoot() {
    const R = this.R, m = this.map, used = new Set(); const kinds = (d) => Object.keys(ITEMS).filter((k) => !ITEMS[k].supply && ITEMS[k].tier <= 2 && Math.abs(ITEMS[k].tier - d * 2.2) < 1.15);
    for (const s of R.shuffle(m.spots)) { const r = m.rooms[s.room]; if (r.type === "hall" || used.size > 30) continue; const nIn = this.items.filter((i) => i.room === s.room).length; if (nIn > 2 || !R.chance(0.2 + r.depth * 0.25)) continue; used.add(s); this.addItem(R.pick(kinds(r.depth)), s.x, s.y, s.z, s.rot, s.room); }
    for (const [k, n] of [["battery", 9], ["ammo", 5], ["medkit", 5]]) { let c = n; for (const s of R.shuffle(m.spots)) { if (!c) break; if (used.has(s) || m.rooms[s.room].type === "hall") continue; used.add(s); this.addItem(k, s.x, s.y, s.z, s.rot, s.room); c--; } }
  }
  addItem(kind, x, y, z, rot = 0, room = -1) { const it = { id: ++this.uid, kind, x, y, z, rot, room }; this.items.push(it); return it; }
  // set something down near a point: on open floor, never inside furniture or on another thing
  dropAt(kind, x, z) {
    for (let n = 0; n < 40; n++) { const a = n * 2.4, r = 0.12 + n * 0.055, o = { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r }, b = { ...o }; this.nav.slide(b, 0.24); if (Math.hypot(b.x - o.x, b.z - o.z) > 0.01 || this.nav.wall(...cellOf(o.x, o.z)) || !this.nav.see(x, z, o.x, o.z, 0.1)) continue; if (this.items.some((i) => Math.abs(i.y) < 0.1 && Math.hypot(i.x - o.x, i.z - o.z) < 0.46)) continue; return this.addItem(kind, o.x, 0, o.z, a); }
    return this.addItem(kind, x, 0, z);
  }
  weight(p) { return p.inv.reduce((s, k) => s + ITEMS[k].w, 0); }
  value(list) { return list.reduce((s, k) => s + (ITEMS[k].v || 0), 0); }
  alive() { return this.people.filter((p) => p.state === "ok" || p.state === "down"); }
  up() { return this.people.filter((p) => p.state === "ok"); }

  // ---- what makes a sound: heard by whatever listens for it. kind: step run shot hit crash lift drop
  noise(x, z, radius, kind, by = null) { this.emit("noise", { x, z, radius, kind, by: by?.id }); for (const e of this.ents) e.hear?.(this, { x, z, radius, kind, by }); }
  say(p, key, text) { const k = `${p.id}:${key}`; this._said ||= {}; if (this.t - (this._said[k] ?? -99) < 14 || p.state === "dead") return; this._said[k] = this.t; this.emit("say", { id: p.id, name: p.name, text }); }
  learn(id, line) { const K = (this.known[id] ||= { seen: true, lines: [] }); if (line && !K.lines.includes(line)) { K.lines.push(line); this.emit("learn", { id, line }); } }

  hurt(p, dmg, why, from = null) {
    if (p.state !== "ok" || this.over) return;
    p.hp -= dmg; p.hurtT = this.t; p.useT = 0; this.emit("hurt", { id: p.id, dmg, why, x: from?.x, z: from?.z });
    if (p.hp <= 0) { p.hp = 0; p.state = "down"; p.downT = DOWN_T; p.why = why; p.light = false; p.vx = p.vz = 0; this.emit("down", { id: p.id, name: p.name, why }); }
  }
  kill(p, why) { if (p.state === "dead" || p.state === "out") return; p.state = "dead"; p.why = why || p.why; p.light = false; for (const k of p.inv.splice(0)) this.dropAt(k, p.x, p.z); this.emit("dead", { id: p.id, name: p.name, why: p.why }); }

  // is this point inside someone's beam (or in the beam's reach)?
  lit(p, x, y, z, range = LIGHT.range) {
    if (!p.light || p.state !== "ok") return false; const dx = x - p.x, dz = z - p.z, dy = y - (p.crouch ? 1.05 : 1.6), d = Math.hypot(dx, dy, dz); if (d > range) return false;
    const cp = Math.cos(p.pitch), f = fwd(p.yaw), dot = (dx * f.x * cp + dz * f.z * cp + dy * Math.sin(p.pitch)) / (d || 1); return dot > Math.cos(LIGHT.cone) && this.nav.see(p.x, p.z, x, z);
  }
  // does this person have it in view? (lit or close enough to make out)
  looking(p, x, z, range = 13, arc = 0.62) { if (p.state !== "ok") return false; const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d > range) return false; const f = fwd(p.yaw); if ((dx * f.x + dz * f.z) / (d || 1) < Math.cos(arc)) return false; return (p.light || d < 5) && this.nav.see(p.x, p.z, x, z); }

  // ---- one-off requests (keys pressed once)
  act(p, a, arg) {
    if (this.over) return; if (a === "order") { Object.assign(this.orders, arg); this.emit("order", { mode: arg.mode, by: p.id }); return; }
    if (p.state !== "ok") return;
    if (a === "light") { if (!p.light && p.battery <= 0) { this.emit("click", { id: p.id }); return; } p.light = !p.light; this.emit("light", { id: p.id, on: p.light }); }
    else if (a === "weapon") { if (p.weapon !== arg && !p.reload) { p.weapon = arg; p.cd = Math.max(p.cd, 0.35); p.swing = 0; this.emit("draw", { id: p.id, w: arg }); } }
    else if (a === "reload") { if (p.weapon === "gun" && !p.reload && p.mag < GUN.mag && p.spare > 0) { p.reload = GUN.reload; this.emit("reload", { id: p.id }); } }
    else if (a === "drop") { const k = p.inv.pop(); if (k) { const f = fwd(p.yaw); const it = this.dropAt(k, p.x + f.x * 0.55, p.z + f.z * 0.55); this.noise(p.x, p.z, 5, "drop", p); this.emit("drop", { id: p.id, item: it.id, kind: k }); } }
    else if (a === "heal") { if (p.medkits > 0 && p.hp < 100) { p.medkits--; p.hp = Math.min(100, p.hp + 45); this.emit("heal", { id: p.id }); } }
  }
  // what E would do for this person right now
  target(p) {
    if (p.state !== "ok") return null; const f = fwd(p.yaw), L = this.lift, ML = this.map.lift; let best = null, bs = -1e9;
    const cp = Math.cos(p.pitch), ey = p.crouch ? 1.05 : 1.6;
    const cand = (t, x, y, z, reach, bias = 0) => { const dx = x - p.x, dy = y - ey, dz = z - p.z, d = Math.hypot(dx, dz); if (d > reach) return; const l = Math.hypot(d, dy) || 1, dot = (dx * f.x * cp + dz * f.z * cp + dy * Math.sin(p.pitch)) / l; if (dot < (d < 0.9 ? 0.45 : 0.8)) return; const s = dot * 3 - d * 0.4 + bias; if (s > bs) { bs = s; best = { ...t, x, y, z }; } };
    for (const o of this.people) if (o !== p && o.state === "down") cand({ type: "revive", id: o.id, name: o.name, hold: REVIVE_T }, o.x, 0.35, o.z, 2, 0.6);
    for (const i of this.items) if (Math.abs(i.x - p.x) < 2.2 && Math.abs(i.z - p.z) < 2.2) cand({ type: "item", id: i.id, kind: i.kind }, i.x, i.y + 0.15, i.z, 2);
    const b = this.map.bin; cand({ type: "bin", n: p.inv.length }, b.x, 0.9, b.z - 0.2, 2.1);
    if (L.state === "idle") cand({ type: "call" }, ML.panel.x, ML.panel.y, ML.panel.z, 2);
    if (this.inLift(p) && L.state === "open") cand({ type: "go", hold: 1 }, ML.x - 1.4, 1.3, ML.z - 0.9, 3.2);
    return best;
  }
  inLift(p) { const L = this.map.lift; return Math.abs(p.x - L.x) < L.w / 2 && p.z > L.doorZ + 0.15; }
  doUse(p, t) {
    if (t.type === "item") {
      const i = this.items.findIndex((q) => q.id === t.id); if (i < 0) return; const it = this.items[i], I = ITEMS[it.kind];
      if (it.kind === "battery") { if (p.battery > 90) return this.emit("full", { id: p.id, why: "전지가 거의 가득 찼다" }); p.battery = Math.min(100, p.battery + 50); }
      else if (it.kind === "ammo") p.spare = Math.min(32, p.spare + 8); else if (it.kind === "medkit") { if (p.medkits >= 2) return this.emit("full", { id: p.id, why: "구급 키트는 2개까지" }); p.medkits++; }
      else { if (p.inv.length >= SLOTS) return this.emit("full", { id: p.id, why: "더 들 수 없다 — 회수함에 넣거나 내려놓기 [G]" }); p.inv.push(it.kind); }
      this.items.splice(i, 1); this.emit("pick", { id: p.id, kind: it.kind, name: I.name });
    } else if (t.type === "bin") { if (!p.inv.length) return; const v = this.value(p.inv); this.banked.push(...p.inv.splice(0)); this.noise(p.x, p.z, 6, "drop", p); this.emit("bank", { id: p.id, value: v, total: this.value(this.banked) }); }
    else if (t.type === "call") this.callLift(p);
    else if (t.type === "go") this.depart();
    else if (t.type === "revive") { const o = this.people.find((q) => q.id === t.id); if (o?.state === "down") { o.state = "ok"; o.hp = 35; o.light = o.battery > 0; o.cd = 0.6; this.emit("revive", { id: o.id, name: o.name, by: p.id }); } }
  }
  callLift(p) { const L = this.lift; if (L.state !== "idle") return; L.state = "called"; L.t = LIFT.travel; this.emit("lift", { state: "called" }); this.noise(this.map.lift.x, this.map.lift.z, LIFT.noise, "lift", p); }
  depart() {
    const L = this.lift; if (L.state !== "open") return; const on = this.up().filter((p) => this.inLift(p)); for (const p of this.people) if (p.state === "down" && this.inLift(p)) on.push(p);
    L.state = "idle"; L.t = 0; L.trips++; this.nav.liftOpen = false;
    for (const p of on) { p.state = "out"; p.light = false; this.banked.push(...p.inv.splice(0)); }   // (what was carried goes up with the carrier)
    if (on.length) this.carried = true; for (const p of this.people) if (!on.includes(p)) this.nav.slide(p);
    this.emit("lift", { state: "gone", n: on.length, ids: on.map((p) => p.id) });
  }

  // ---- fighting
  hitTargets(p, range, arc) { const f = fwd(p.yaw), out = []; for (const e of this.ents) for (const q of e.targets?.() || []) { const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) - q.r; if (d > range) continue; const off = Math.abs(angDiff(Math.atan2(-dx, -dz), p.yaw)); if (off > arc(Math.max(0.3, d + q.r), q.r) || !this.nav.see(p.x, p.z, q.x, q.z)) continue; out.push({ e, q, d }); } return out.sort((a, b) => a.d - b.d); }
  attack(p) {
    if (p.cd > 0 || p.reload || p.held > 0) return;
    if (p.weapon === "bar") { p.cd = BAR.gap; p.swing = BAR.gap; p.hitAt = this.t + BAR.hit; this.emit("swing", { id: p.id }); return; }
    if (p.mag <= 0) { p.cd = 0.3; this.emit("click", { id: p.id }); if (p.spare > 0) this.act(p, "reload"); return; }
    p.mag--; p.cd = GUN.gap; this.shotsFired++; const hit = this.hitTargets(p, GUN.range, (d, r) => Math.atan2(r + 0.08, d))[0], f = fwd(p.yaw); let d = hit ? hit.d : GUN.range; if (!hit) for (let s = 0.3; s < GUN.range; s += 0.25) if (this.nav.blocked(...cellOf(p.x + f.x * s, p.z + f.z * s))) { d = s; break; }
    this.emit("shot", { id: p.id, x: p.x, z: p.z, tx: p.x + f.x * d, tz: p.z + f.z * d, hit: !!hit });
    if (hit) hit.e.damage(this, hit.q, GUN.dmg, p); this.noise(p.x, p.z, GUN.noise, "shot", p);
  }

  // ---- time
  step(dt) {
    if (this.over) return; this.t += dt;
    for (const p of this.people) if (p.ai && (p.state === "ok")) think(this, p, dt);
    for (const p of this.people) this.stepPerson(p, dt);
    this.separate(); for (const e of this.ents) e.step(this, dt);
    const L = this.lift; if (L.t > 0) { L.t -= dt; if (L.t <= 0) { if (L.state === "called") { L.state = "open"; L.t = LIFT.open; this.nav.liftOpen = true; this.emit("lift", { state: "open" }); this.noise(this.map.lift.x, this.map.lift.z, 14, "lift"); } else if (L.state === "open") this.depart(); } }
    this.level = this.t < FLOOD.from ? 0 : Math.min(1, (this.t - FLOOD.from) / (FLOOD.full - FLOOD.from)) * FLOOD.depth;
    if (!this._w1 && this.t > FLOOD.from - 60) { this._w1 = true; this.emit("flood", { stage: 1 }); } if (!this._w2 && this.t > FLOOD.from) { this._w2 = true; this.emit("flood", { stage: 2 }); }
    for (const r of this.map.rooms) if (!this.seenRooms.has(r.i)) for (const p of this.up()) { const [x, y] = cellOf(p.x, p.z); if (this.map.roomAt[y * W + x] === r.i) { this.seenRooms.add(r.i); break; } }
    if (!this.people.some((p) => p.state === "ok" || p.state === "down")) this.finish();
  }
  finish() {
    const out = this.people.filter((p) => p.state === "out"), dead = this.people.filter((p) => p.state === "dead"), haul = out.length ? this.value(this.banked) : 0;
    const rent = PARTY * PAY.rent, loss = dead.length * PAY.loss, gear = dead.length * PAY.gear;
    this.over = { out: out.map((p) => p.name), dead: dead.map((p) => ({ name: p.name, why: p.why })), haul, items: out.length ? [...this.banked] : [], rent, loss, gear, net: haul - rent - loss - gear, quota: PAY.quota, met: haul >= PAY.quota, time: this.t, known: this.known }; this.emit("over", this.over);
  }
  speed(p) { const w = this.weight(p); let v = p.crouch ? MOVE.crouch : p.running ? MOVE.run : MOVE.walk; v *= 1 - Math.min(0.42, w / 62); if (p.slow > 0) v *= 0.45; if (this.level > 0.3) v *= 1 - Math.min(0.4, (this.level - 0.3) * 0.5); return v; }
  stepPerson(p, dt) {
    if (p.state === "down") { p.downT -= dt * (this.level > 0.5 ? 2.5 : 1); if (p.downT <= 0) this.kill(p); return; }
    if (p.state !== "ok") return; const c = p.cmd;
    for (const k of ["cd", "swing", "slow", "held"]) if (p[k] > 0) p[k] = Math.max(0, p[k] - dt);
    if (p.reload > 0) { p.reload -= dt; if (p.reload <= 0) { p.reload = 0; const n = Math.min(GUN.mag - p.mag, p.spare); p.mag += n; p.spare -= n; } }
    if (p.hitAt && this.t >= p.hitAt) { p.hitAt = 0; const h = this.hitTargets(p, BAR.range, () => BAR.arc)[0]; if (h) { h.e.damage(this, h.q, BAR.dmg, p); this.emit("thud", { id: p.id, x: h.q.x, z: h.q.z }); this.noise(p.x, p.z, 8, "hit", p); } else this.noise(p.x, p.z, BAR.noise, "swing", p); }
    if (p.light) { p.battery -= LIGHT.drain * dt; if (p.battery <= 0) { p.battery = 0; p.light = false; this.emit("light", { id: p.id, on: false, dead: true }); } }
    const l = Math.hypot(c.mx, c.mz), mv = l > 0.05; p.crouch = !!c.crouch;
    p.running = !!c.run && mv && !p.crouch && p.stamina > 0 && !p.tired && p.slow <= 0; if (p.running) { p.stamina -= dt * (15 + this.weight(p) * 0.35); if (p.stamina <= 0) { p.stamina = 0; p.tired = true; } } else { p.stamina = Math.min(100, p.stamina + dt * (mv ? 11 : 18)); if (p.stamina > 28) p.tired = false; }
    const v = p.held > 0 ? 0 : this.speed(p), k = Math.min(1, MOVE.accel * dt), n = Math.max(1, l); p.vx += ((c.mx / n) * v - p.vx) * k; p.vz += ((c.mz / n) * v - p.vz) * k;
    const ox = p.x, oz = p.z; p.x += p.vx * dt; p.z += p.vz * dt; for (const e of this.ents) e.block?.(p); this.nav.slide(p);
    const d = Math.hypot(p.x - ox, p.z - oz); p.moved = d / dt; p.stepD += d; const stride = p.running ? 1.25 : 0.85; if (p.stepD > stride) { p.stepD = 0; if (!p.crouch) this.noise(p.x, p.z, p.running ? 9 : 2.5, p.running ? "run" : "step", p); this.emit("step", { id: p.id, x: p.x, z: p.z, run: p.running, crouch: p.crouch, wet: this.level > 0.05 }); }
    if (c.fire) this.attack(p);
    if (c.use) { const t = this.target(p); if (t && p.use && p.use.type === t.type && p.use.id === t.id) p.useT += dt; else { p.use = t; p.useT = 0; p.useDone = false; } if (t && !p.useDone && (!t.hold || p.useT >= t.hold)) { p.useDone = true; this.doUse(p, t); } if (!t) p.use = null; } else { p.use = null; p.useT = 0; p.useDone = false; }
    if (this.t > FLOOD.drown) { this._dr ||= {}; if (this.t - (this._dr[p.id] || 0) > 1) { this._dr[p.id] = this.t; this.hurt(p, 7, "침수"); } }
  }
  // people do not stand in one another
  separate() {
    const L = this.people.filter((p) => p.state === "ok"); for (let n = 0; n < 4; n++) { let any = false; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; let dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); const R = BODY_R * 2; if (d >= R - 1e-3) continue; any = true; if (d < 1e-4) { dx = 0.01; dz = 0.005 * (i + 1); d = Math.hypot(dx, dz); } const o = (R - d) / d, wa = a.human === b.human ? 0.5 : a.human ? 0.12 : 0.88; a.x -= dx * o * wa; a.z -= dz * o * wa; b.x += dx * o * (1 - wa); b.z += dz * o * (1 - wa); }
      if (!any) break; for (const p of L) this.nav.slide(p); }
  }
}
