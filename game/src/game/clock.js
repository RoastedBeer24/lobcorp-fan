// The game's own clock, between the browser's frames and Phaser:
// - TT2 protocol speed: game time (timers, cooldowns, movement, animations) runs `speed`× faster.
// - Hidden app: normally the game simply pauses and resumes where it was (no time jump).
//   With background keep-alive on (solo or multiplayer host), a timer keeps stepping the game while the app is hidden,
//   and a near-silent sound keeps the browser from freezing the page (Android shows a media notification).
let speed = 1, vt = null, last = null, skipNext = false, keep = false, timer = 0, audio = null;

export function getSpeed() { return speed; }
export function setSpeed(s) { speed = Math.max(1, Math.min(2, +s || 1)); }

const SUB = 50, CATCH_UP = 120000;   // background: 50 ms sub-steps, at most 2 min of catch-up per wake
function tick(game, t, d, headless) {
  if (last === null) { last = t; vt = t; }
  let dt = t - last; last = t;
  if (dt < 0 || skipNext) { dt = 0; skipNext = false; }
  if (!headless) { vt += dt * speed; game.step(vt, Math.min(250, (d || dt) * speed)); return; }
  // hidden: the browser may wake us only every second (or minute) — replay the whole gap in small steps
  let rem = Math.min(dt * speed, CATCH_UP);
  while (rem > 0) { const s = Math.min(SUB, rem); vt += s; rem -= s; game.headlessStep(vt, s); }
}

export function installClock(game) {
  const wrap = () => {
    const lp = game.loop; if (lp._clock) return true;
    if (!lp.started || !lp.running) return false;   // before start() the callback is a placeholder that start() replaces
    lp.callback = (t, d) => tick(game, t, d, false); lp._clock = true; return true;
  };
  // the loop starts only after boot: attach on the first frames
  if (!wrap()) { const tryWrap = () => { if (wrap()) game.events.off("poststep", tryWrap); }; game.events.on("poststep", tryWrap); }
  // note: the first frame after attaching starts from the raw time, so game time never jumps backwards
  game.events.on("pause", () => { if (keep) startBackground(game); });
  game.__bgTick = (t) => tick(game, t, 0, true);   // tests: one late background wake (as a throttled browser would)
  // tests: run `ms` of game time right now in 50 ms steps (balance simulations), keeping the clock continuous
  game.__sim = (ms) => { if (vt === null) return; let rem = ms; while (rem > 0) { const st = Math.min(SUB, rem); vt += st; rem -= st; game.headlessStep(vt, st); } };
  game.events.on("resume", () => { stopBackground(); last = performance.now(); if (!keep) skipNext = true; });
}

// ---- background keep-alive ----
export function setBackgroundKeep(on) { keep = !!on; if (!keep) stopBackground(); }
export function backgroundKeep() { return keep; }

// the ticker runs in a Worker: a hidden page's own timers are throttled hard (1/s, then 1/min), a worker's are not
let worker = null;
function ticker(game) {
  if (worker === null) {
    try {
      const src = "let id=0;onmessage=(e)=>{clearInterval(id);if(e.data>0)id=setInterval(()=>postMessage(0),e.data);};";
      worker = new Worker(URL.createObjectURL(new Blob([src], { type: "text/javascript" })));
      worker.onmessage = () => tick(game, performance.now(), 0, true);
    } catch { worker = false; }
  }
  return worker;
}
function startBackground(game) {
  if (timer) return;
  last = performance.now();
  const w = ticker(game);
  if (w) { w.postMessage(SUB); timer = -1; } else timer = setInterval(() => tick(game, performance.now(), 0, true), SUB);
  playKeepAlive();
}
function stopBackground() { if (timer === -1) worker?.postMessage(0); else if (timer) clearInterval(timer); timer = 0; audio?.pause(); }

// a looping, practically inaudible sound (−60 dB noise): browsers treat a page playing sound as in use
function keepAliveAudio() {
  if (audio) return audio;
  const rate = 8000, n = rate * 2, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
  const s = (o, str) => [...str].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  s(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); s(8, "WAVE"); s(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
  v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  s(36, "data"); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.round((Math.random() * 2 - 1) * 32), true);
  audio = new Audio(URL.createObjectURL(new Blob([buf], { type: "audio/wav" })));
  audio.loop = true; audio.volume = 1;
  return audio;
}
// call from a tap (user gesture) once so the browser allows playing it later while hidden
let primed = false;
export function primeOnGesture(isOn) {   // every session: the first tap/key with the setting on unlocks the sound
  const h = () => { if (primed || !isOn()) return; primed = true; primeKeepAlive(); };
  window.addEventListener("pointerdown", h, true); window.addEventListener("keydown", h, true);
}
export function primeKeepAlive() { const a = keepAliveAudio(); a.play().then(() => { if (!document.hidden) a.pause(); }).catch(() => {}); }
function playKeepAlive() {
  const a = keepAliveAudio();
  a.play().catch(() => {});
  try {
    if ("mediaSession" in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: "격리 근무 — 시설 가동 중", artist: "백그라운드 유지 모드" });
      navigator.mediaSession.playbackState = "playing";
    }
  } catch { /* no media session */ }
}
