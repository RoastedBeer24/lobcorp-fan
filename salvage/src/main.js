import { Sim, NO_CMD } from "./sim/sim.js";
import { View } from "./view/view.js";
import { ready } from "./view/bb.js";
import { Input } from "./ui/input.js";
import { Hud, k, clock } from "./ui/hud.js";
import { Sound, SFX } from "./ui/audio.js";
import { LIFT, FLOOD, PAY } from "./sim/data.js";
import { KIND } from "./sim/ents/index.js";
const $ = (s) => document.querySelector(s), menu = $("#menu"), hudEl = $("#hud"), load = (n, d) => { try { return { ...d, ...JSON.parse(localStorage.getItem(n) || "{}") }; } catch { return d; } }, save = (n, v) => { try { localStorage.setItem(n, JSON.stringify(v)); } catch { /* private window */ } };
const opt = load("salvage.opt", { sens: 1, bright: 1, volume: 0.8, fov: 76, bob: 1, quality: "mid", invert: false }), co = load("salvage.co", { cash: 0, runs: 0, lost: 0 }), q = new URLSearchParams(location.search);
const input = new Input($("#c"), opt), snd = new Sound(opt); let G = null, last = 0;

const KEYS = [["WASD", "이동"], ["Shift", "달리기 (진동·소리)"], ["C", "웅크리기 (무소음)"], ["F", "헤드램프"], ["E", "줍기·작동·일으키기"], ["좌클릭", "공격"], ["Q", "쇠지레 ↔ 권총"], ["R", "재장전"], ["G", "마지막 물자 내려놓기"], ["H", "구급 키트"], ["Z V X B", "따라오기·흩어져 회수·대기·철수"], ["Tab", "지도와 관찰 기록"]];
const keys = () => `<div class="keys">${KEYS.map(([a, b]) => `<div>${k(a)}${b}</div>`).join("")}</div>`;
const sets = () => { const r = (id, n, lo, hi, st, f) => `<label for="${id}">${n}</label><input id="${id}" data-o="${id}" type="range" min="${lo}" max="${hi}" step="${st}" value="${opt[id]}"><span>${f(opt[id])}</span>`; return `<div class="set">${r("sens", "마우스 감도", 0.2, 3, 0.05, (v) => (+v).toFixed(2))}${r("bright", "밝기", 0.6, 2, 0.05, (v) => (+v).toFixed(2))}${r("volume", "음량", 0, 1, 0.05, (v) => Math.round(v * 100) + "%")}${r("fov", "시야각", 60, 100, 1, (v) => v + "°")}${r("bob", "걸음 흔들림", 0, 1, 0.1, (v) => Math.round(v * 100) + "%")}<label for="quality">그래픽</label><select id="quality" data-o="quality">${[["low", "낮음"], ["mid", "보통"], ["high", "높음"]].map(([v, n]) => `<option value="${v}" ${opt.quality === v ? "selected" : ""}>${n}</option>`).join("")}</select><span></span></div>`; };
menu.addEventListener("input", (e) => { const o = e.target.dataset.o; if (!o) return; opt[o] = o === "quality" ? e.target.value : +e.target.value; save("salvage.opt", opt); const s = e.target.nextElementSibling; if (s && o !== "quality") s.textContent = o === "fov" ? opt[o] + "°" : o === "volume" || o === "bob" ? Math.round(opt[o] * 100) + "%" : opt[o].toFixed(2); snd.volume(); if (o === "quality") G?.view.resize(); });
menu.addEventListener("click", (e) => { const a = e.target.closest("button")?.dataset.a; if (!a) return; snd.start(); snd.play(null, ...SFX.ui()); ({ go: () => deploy(), resume: () => input.lock(), title, quit: title, set: () => show(`<h2>설정</h2>${sets()}<div class="btns"><button data-a="${G ? "pause" : "title"}">돌아가기</button></div>`), pause }[a] || (() => {}))(); });
function show(html, solid = false) { menu.hidden = false; menu.className = solid ? "solid" : ""; menu.innerHTML = `<div class="card">${html}</div>`; }
function title() { end(); hudEl.hidden = true; show(`<h1>회수반</h1><p>버려진 지하 환승시설에 다섯 명이 내려간다. 물자를 회수함에 싣고, 물이 차기 전에 승강기로 돌아온다.<br>아래에 사는 것들은 저마다 다른 것에 반응한다. 무엇에 반응하는지 알아내면 피할 수 있다.</p><p style="color:var(--dim)">회사 잔고 ₡${co.cash} · 투입 ${co.runs}회 · 인력 손실 ${co.lost}명</p>${keys()}<div class="btns"><button data-a="go">투입</button><button class="alt" data-a="set">설정</button></div>`, true); }
function pause() { show(`<h2>일시 정지</h2>${keys()}<div class="btns"><button data-a="resume">계속</button><button class="alt" data-a="set">설정</button><button class="alt" data-a="quit">투입 포기</button></div>`); }
function end() { if (!G) return; G.view.dispose(); G = null; input.active = false; snd.ambience(0); input.unlock(); }

async function deploy(seed = +q.get("seed") || (Math.random() * 1e9) | 0) {
  if (!deploy.ok) { show("<h2>장비 점검 중…</h2>", true); await ready; deploy.ok = true; }
  end(); const ev = [], sim = new Sim({ seed, humans: [{ id: "me" }], emit: (t, d) => ev.push([t, d]) }), me = sim.people[0]; window.__evs = ev;
  const T0 = performance.now(); G = { sim, me, ev, view: new View($("#c"), sim, me, opt), hud: new Hud(hudEl, sim, me), paused: false, acc: 0, creak: 12 }; G.builtMs = performance.now() - T0; window.__game = G; input.yaw = me.yaw = 0; input.pitch = 0; input.once = []; input.active = true; hudEl.hidden = false; menu.hidden = true; snd.ambience(1); if (!q.has("nolock")) input.lock();
  G.hud.toast("물자를 찾아 승강기 옆 회수함에 싣는다", "", 7); G.hud.toast(`할당량 ₡${PAY.quota} · 침수까지 ${clock(FLOOD.from)}`, "", 7);
}
input.onLock = (on) => { if (!G || q.has("nolock")) return; G.paused = !on && !G.sim.over; if (on) menu.hidden = true; else if (!G.sim.over) pause(); };
$("#c").addEventListener("click", () => { if (G && !input.locked && menu.hidden && !q.has("nolock")) input.lock(); }); addEventListener("resize", () => G?.view.resize());

function results(o) {
  co.cash += o.net; co.runs++; co.lost += o.dead.length; save("salvage.co", co); input.active = false; input.unlock(); const row = (n, v) => `<tr><td>${n}</td><td class="${v < 0 ? "neg" : ""}">${v < 0 ? "−" : ""}₡${Math.abs(v)}</td></tr>`, K = Object.entries(o.known);
  show(`<h2>${o.out.length ? (o.met ? "할당량 달성" : "회수 완료 — 할당량 미달") : "회수반 전멸"}</h2><p>${clock(o.time)} 동안 투입 · 탈출 ${o.out.length}명${o.dead.length ? ` · 사망 ${o.dead.map((d) => `${d.name}(${d.why})`).join(", ")}` : ""}</p><table>${row(`회수 물자 ${o.items.length}개`, o.haul)}${row("장비 대여료", -o.rent)}${o.dead.length ? row(`인력 손실 처리비 ${o.dead.length}명`, -o.loss) + row(`장비 분실 ${o.dead.length}벌`, -o.gear) : ""}<tr class="sum"><td>정산</td><td class="${o.net < 0 ? "neg" : "pos"}">${o.net < 0 ? "−" : ""}₡${Math.abs(o.net)}</td></tr></table><p>${K.length ? "관찰 기록: " + K.map(([id, v]) => `${KIND[id].name}${v.lines.length ? ` (${v.lines.length})` : ""}`).join(", ") : ""}</p><div class="btns"><button data-a="go">다시 투입</button><button class="alt" data-a="title">처음으로</button></div>`);
}
const MAP = { shot: "shot", swing: "swing", thud: "thud", click: "click", light: "light", draw: "draw", reload: "reload", pick: "pick", bank: "bank", drop: "drop", heal: "heal", hurt: "hurt", down: "down", revive: "heal", rowgrow: "rowgrow", rowwake: "rowwake", break: "brk", drip: "drip", ceilshake: "ceilshake", ceilfall: "ceilfall", teethstir: "teethstir", teethout: "teethout", bite: "bite", windup: "windup", lash: "lash", rewinddead: "rewinddead", echo: "echo", estep: "estep", flood: "flood", order: "order" };
function sound(t, d) {
  if (!snd.x) return; const S = G.sim, w = G.view.watch || G.me; let o = null; const p = d.id && S.people.find((z) => z.id === d.id); if (p && p !== w) o = { x: p.x, z: p.z, y: 1 }; else if (!p && d.x !== undefined) o = { x: d.x, z: d.z, y: 1 };
  if (o) { const dist = Math.hypot(o.x - w.x, o.z - w.z); if (dist > (t === "step" ? 14 : 60)) return; o.wall = !S.nav.see(w.x, w.z, o.x, o.z, 9); o.ref = { shot: 5, ceilfall: 4, echo: 4, rowwake: 3, rewinddead: 3 }[t] || 1.6; }
  if (t === "step") return snd.play(o, ...SFX[d.wet ? "wet" : d.run ? "run" : "step"]().map((n) => ({ ...n, v: n.v * (d.crouch ? 0.2 : 1) }))); if (t === "lift") { const L = S.map.lift; return snd.play({ x: L.x, z: L.z, ref: 7, y: 1.5 }, ...SFX[{ called: "lcall", open: "lopen", gone: "lgone" }[d.state]]()); } if (MAP[t]) snd.play(o, ...SFX[MAP[t]]());
}
const ORD = { KeyZ: "follow", KeyV: "spread", KeyX: "hold", KeyB: "leave" };
function keysPressed(p) {
  const S = G.sim; for (const c of input.take()) { if (c === "KeyF") S.act(p, "light"); else if (c === "KeyQ" || c === "Wheel") S.act(p, "weapon", p.weapon === "gun" ? "bar" : "gun"); else if (c === "Digit1") S.act(p, "weapon", "bar"); else if (c === "Digit2") S.act(p, "weapon", "gun"); else if (c === "KeyR") S.act(p, "reload"); else if (c === "KeyG") S.act(p, "drop"); else if (c === "KeyH") S.act(p, "heal"); else if (ORD[c]) S.act(p, "order", { mode: ORD[c] }); else if (c === "Escape" && q.has("nolock")) G.paused = !G.paused; }
  G.hud.mapOn = input.down.has("Tab");
}
function tick(now) {
  requestAnimationFrame(tick); const dt = Math.min(0.1, (now - last) / 1000 || 0.016); last = now; if (!G) return; const { sim, me, view, hud } = G;
  if (!G.paused && !sim.over) {
    if (me.state === "ok" || me.state === "down") keysPressed(me); else { input.take(); if (input.click) { input.click = false; const L = sim.alive(); if (L.length) view.spec = L[(L.indexOf(view.watch) + 1) % L.length]; } }
    const fast = !["ok", "down"].includes(me.state) && input.down.has("Space") ? 6 : 1; let left = dt * fast; while (left > 1e-5 && !sim.over) { const h = Math.min(left, 1 / 50); me.cmd = me.state === "ok" ? input.cmd(me) : NO_CMD(); sim.step(h); left -= h; } if (me.state === "ok") { me.yaw = input.yaw; me.pitch = input.pitch; }
    view.sway.x = Math.max(-0.05, Math.min(0.05, view.sway.x + input.dx * 0.16)); view.sway.y = Math.max(-0.04, Math.min(0.04, view.sway.y - input.dy * 0.16)); input.dx = input.dy = 0;
    if ((G.creak -= dt) < 0) { G.creak = 9 + Math.random() * 22; const a = Math.random() * 6.3; snd.play({ x: me.x + Math.cos(a) * 12, z: me.z + Math.sin(a) * 12, wall: true, ref: 4, verb: 1 }, ...SFX.creak()); }
  }
  view.aim = me.state === "ok" ? sim.target(me) : null; if (view.watch) snd.listen(view.watch); for (const [t, d] of G.ev.splice(0)) { view.on(t, d); hud.on(t, d); sound(t, d); if (t === "over") setTimeout(() => G?.sim === sim && results(d), 1400); }
  if (!G) return; hud.explore(); if (!q.has("norender") || (G.f = (G.f || 0) + 1) % 10 === 1) view.frame(G.paused ? 0 : dt); hud.frame(dt, view, view.aim);
}
title(); requestAnimationFrame(tick); void LIFT;
if (q.has("auto")) deploy();
