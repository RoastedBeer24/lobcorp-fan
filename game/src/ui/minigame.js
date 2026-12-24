// Work minigames: one round per PE-box. Mouse / Space only, so WASD movement inside the unit stays free.
// Difficulty comes from the box success rate (preference + 절제 + observation) and 절제 itself (more time).
const $ = (id) => document.getElementById(id);

export const MINI_INFO = {
  instinct:   { name: "본능 — 처치", help: "막대가 초록 구간에 왔을 때 클릭 또는 Space" },
  insight:    { name: "통찰 — 점검", help: "나타난 이상 지점을 시간 안에 모두 클릭" },
  attachment: { name: "애착 — 교감", help: "누르고 있으면 바늘이 오르고, 떼면 내려갑니다. 초록 구간 안에 유지하세요" },
  repression: { name: "억압 — 제압", help: "줄어드는 고리가 노란 원에 겹칠 때 클릭 또는 Space (2회)" },
};

export function difficulty(rate, temperance) {
  return {
    zone: 0.08 + rate * 0.34,                 // width of the success window (0..1 of the track)
    time: 1 + temperance / 100,               // 절제: more time / slower movement
  };
}

export class Minigame {
  constructor(stage, sfx) {
    this.sfx = sfx;
    this.el = document.createElement("div");
    this.el.id = "mini";
    this.el.className = "frame thin mini hidden";
    stage.appendChild(this.el);
  }

  hide() { this.el.classList.add("hidden"); this.el.innerHTML = ""; }
  abort() { if (this._finish) this._finish(false, true); }

  /** resolves true (PE) or false (NE) */
  play(type, diff, label) {
    const info = MINI_INFO[type];
    this.el.classList.remove("hidden");
    this.el.innerHTML = `<div class="miniHead"><b>${info.name}</b><span class="sp"></span><span class="small9 dim">${label}</span></div>
      <div class="miniArea" id="miniArea"></div><div class="small9 dim miniHelp">${info.help}</div>`;
    const area = $("miniArea");
    return new Promise((resolve) => {
      let done = false, raf = 0;
      const cleanup = [];
      const finish = (ok, silent) => {
        if (done) return; done = true;
        cancelAnimationFrame(raf); cleanup.forEach((f) => f());
        this._finish = null;
        if (!silent) { area.classList.add(ok ? "ok" : "ng"); }
        setTimeout(() => resolve(ok), silent ? 0 : 280);
      };
      this._finish = finish;
      const onKey = (fn) => { const h = (e) => { if (e.code === "Space") { e.preventDefault(); fn(); } }; window.addEventListener("keydown", h); cleanup.push(() => window.removeEventListener("keydown", h)); };
      const loop = (fn) => { const t0 = performance.now(); const step = (t) => { if (done) return; fn((t - t0) / 1000); raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); };
      this[type](area, diff, finish, onKey, loop, cleanup);
    });
  }

  // 본능: timing bar
  instinct(area, d, finish, onKey, loop) {
    area.innerHTML = `<div class="track"><div class="zone" id="mz"></div><div class="marker" id="mm"></div></div><div class="timer"><i id="mt"></i></div>`;
    const z0 = 0.15 + Math.random() * (0.85 - d.zone - 0.15);
    $("mz").style.left = `${z0 * 100}%`; $("mz").style.width = `${d.zone * 100}%`;
    const limit = 2.6 * d.time, speed = 1.3 / d.time; let pos = 0;
    const hit = () => finish(pos >= z0 && pos <= z0 + d.zone);
    onKey(hit); area.onpointerdown = hit;
    loop((t) => {
      pos = Math.abs(((t * speed) % 2) - 1) * 0.98; // ping-pong 0..1
      $("mm").style.left = `${pos * 100}%`; $("mt").style.width = `${Math.max(0, 1 - t / limit) * 100}%`;
      if (t > limit) finish(false);
    });
  }

  // 통찰: click the anomalies
  insight(area, d, finish, onKey, loop) {
    const n = 3, size = Math.round(12 + d.zone * 26), limit = (1.6 + d.zone * 3) * d.time;
    area.innerHTML = `<div class="field" id="mf"></div><div class="timer"><i id="mt"></i></div>`;
    const f = $("mf"); let left = n;
    const pts = [];
    while (pts.length < n) { // keep spots apart so they never overlap
      const p = { x: 8 + Math.random() * 84, y: 12 + Math.random() * 70 };
      if (pts.every((q) => Math.hypot(q.x - p.x, (q.y - p.y) * 0.5) > 14)) pts.push(p);
    }
    for (let i = 0; i < n; i++) {
      const b = document.createElement("button");
      b.className = "spot"; b.style.width = b.style.height = `${size}px`;
      b.style.left = `${pts[i].x}%`; b.style.top = `${pts[i].y}%`;
      b.onpointerdown = (e) => { e.stopPropagation(); b.remove(); this.sfx?.("pe_success", 0.25); if (--left === 0) finish(true); };
      f.appendChild(b);
    }
    loop((t) => { $("mt").style.width = `${Math.max(0, 1 - t / limit) * 100}%`; if (t > limit) finish(false); });
  }

  // 애착: keep the needle inside the moving zone (hold to rise)
  attachment(area, d, finish, onKey, loop, cleanup) {
    area.innerHTML = `<div class="vtrack"><div class="vzone" id="mz"></div><div class="needle" id="mn"></div></div><div class="fill"><i id="mp"></i></div><div class="timer"><i id="mt"></i></div>`;
    let holding = false, y = 0.3, v = 0, prog = 0, last = 0;
    const up = (e) => { if (!e || e.code === undefined || e.code === "Space") holding = false; };
    area.onpointerdown = () => { holding = true; }; window.addEventListener("pointerup", up);
    const kd = (e) => e.code === "Space" && (e.preventDefault(), holding = true); const ku = (e) => e.code === "Space" && (holding = false);
    window.addEventListener("keydown", kd); window.addEventListener("keyup", ku);
    cleanup.push(() => { window.removeEventListener("pointerup", up); window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); });
    const zh = Math.max(0.14, d.zone * 0.9), limit = 3.4 * d.time, need = 1.4;
    loop((t) => {
      const dt = Math.min(0.05, t - last); last = t;
      v += (holding ? 2.4 : -2.2) * dt; v *= 0.92; y = Math.max(0, Math.min(1, y + v * dt * 2));
      const zc = 0.5 + 0.32 * Math.sin(t * 1.7 / d.time) + 0.08 * Math.sin(t * 4.3 / d.time);
      const z0 = Math.max(0, Math.min(1 - zh, zc - zh / 2));
      const inside = y >= z0 && y <= z0 + zh;
      prog = Math.max(0, prog + (inside ? dt : -dt * 0.5));
      $("mz").style.bottom = `${z0 * 100}%`; $("mz").style.height = `${zh * 100}%`; $("mz").classList.toggle("in", inside);
      $("mn").style.bottom = `${y * 100}%`;
      $("mp").style.width = `${Math.min(1, prog / need) * 100}%`; $("mt").style.width = `${Math.max(0, 1 - t / limit) * 100}%`;
      if (prog >= need) finish(true); else if (t > limit) finish(false);
    });
  }

  // 억압: shrinking ring, hit twice
  repression(area, d, finish, onKey, loop) {
    area.innerHTML = `<div class="ringBox"><div class="target" id="mg"></div><div class="ring" id="mr"></div></div><div class="hits" id="mh">●○ · 실수 0/2</div>`;
    const band = 0.08 + d.zone * 0.22; // tolerance around the target radius (fraction of max)
    let hits = 0, miss = 0, start = 0, r = 1;
    const period = 1.5 * d.time, tr = 0.35;
    const R = 56; $("mg").style.width = $("mg").style.height = `${tr * 2 * R}px`;
    const press = () => {
      if (Math.abs(r - tr) <= band) { hits++; this.sfx?.("swing", 0.4); start = -1; } else miss++;
      $("mh").textContent = `${"●".repeat(hits)}${"○".repeat(Math.max(0, 2 - hits))} · 실수 ${miss}/2`;
      if (hits >= 2) finish(true); else if (miss >= 2) finish(false);
    };
    onKey(press); area.onpointerdown = press;
    loop((t) => {
      if (start < 0) start = t;
      const p = ((t - start) % period) / period;
      r = 1 - p * 0.9;
      $("mr").style.width = $("mr").style.height = `${r * 2 * R}px`;
      $("mr").classList.toggle("near", Math.abs(r - tr) <= band);
      if (t > period * 4) finish(false);
    });
  }
}
