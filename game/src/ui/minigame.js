// Work minigames built from the original work phrases: every PE-box shows one phrase of the chosen work type,
// and the round you play is the activity that phrase describes. Mouse / Space only, so WASD stays free.
// Difficulty: `zone` (from the box success rate: preference + 절제 + observation) widens windows / targets,
// `time` (from 절제) gives more time and slows things down.
import PHRASES from "../data/work_phrases.json";

const $ = (id) => document.getElementById(id);
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };

// archetype for every phrase (grouped by what the phrase describes)
const GROUPS = {
  vital:      ["바이탈 싸인 체크", "신경계 조직 분석", "생득적 특질 확인", "생득적 유발기구 체크", "조건 자극 테스트"],
  supply:     ["영양요구량 변화율 체크", "영양공급 시퀀스 가동", "수분섭취도 조절", "생리적 욕구 완화 시도", "생리적 만족도 증가 유도", "본능 해소적 소비 프로세스"],
  dose:       ["코기토 37% 할당", "진해 작용율 검토", "무기상태 회귀율 분석", "유기상태 지속율 분석", "생체유지력 강화 조절"],
  tissue:     ["표피 강도 체크", "붕괴조직 복구", "신체적 고정반응 억제", "개체 보존적 현상 도움"],
  condition:  ["고전적 조건부여", "도구적 조건부여", "오퍼런트 조건부여", "중성자극 강화", "환경자극 인과 분석", "이솔로지적 관점 적용"],
  dust:       ["대기 중 이물질 제거", "청결 프로세스 절차 가동", "바닥 오염도 중화", "대기 환경 분석"],
  light:      ["격리실 조명 강도 조절", "환경 시각적 패턴 만족도 체크", "최적 환경 구성 검토"],
  pattern:    ["행동 패턴 분석", "다각적 개체 분석 시도", "지각 및 기억 조정율 체크", "사고 과정 전달 가능 테스트", "사고 과정 객관화 테스트"],
  panel:      ["격리실 기능 점검", "스트레스 원인 분석", "외계 인식 요구도 분석", "계통적 경사도 영향 체크"],
  oddone:     ["형태성 판단도 체크", "게슈탈트성 성립 여부 체크", "심리 및 물리적 동형설 체크", "현상학적 관찰", "현존재 분석", "발견적 사고 테스트", "환경분석을 통한 추리 시도", "내발적 동기율 체크", "지적욕구율 체크"],
  emotion:    ["감정상태 분석", "스트레스 테스트", "의식상태 정도 점검", "불안정 저항 애착 정도 체크"],
  prefer:     ["해당개체 선호도 분석", "우호적 행동 리스트 출력", "애착 행동 목표 수정 확인", "애착 유형 분석"],
  heartbeat:  ["정서적 교감 시도", "옥시토신 및 바소프레신 수용체 체크", "상호 신뢰도 테스트", "안정 애착 정도 체크"],
  approach:   ["직접적 접촉 가능여부 확인", "불안정 회피 애착 정도 체크", "관계적 욕구 해소 시도", "교류적 괴리 테스트"],
  dialogue:   ["이성적 회화 시도", "내적 표상 구체화 시도", "내적 자동모델 체크", "심리적 매커니즘 분석", "인지이론 응용 프로세스", "관계 형성 인과 분석", "표출환동적 성향 테스트", "자아수준 강화 시도", "애착 단계 체크"],
  reinforce:  ["클리포트 억지력 강화", "상위자아 주입", "에너지 대립 가속", "일점회귀 가속", "망각 가속"],
  seal:       ["관념 봉인", "원형 억제", "근원구조 중화", "사상고립 시도"],
  expel:      ["의식 축출", "충동행위 축출", "히스테리 축출", "관념표상 축출", "욕망 소거 절차 진행", "욕망소거 시도"],
  suppress:   ["노이로제 억제", "회귀 억제", "본능 억제", "죽음충동 억제", "이차억압 진행"],
  sever:      ["충동회로 소거", "반복회귀 연쇄 파괴", "애착 붕괴", "욕구 이원화", "개념복합체 분회", "리비도 분화"],
};
const ARCH_OF = {};
for (const [k, list] of Object.entries(GROUPS)) for (const p of list) ARCH_OF[p] = k;

const HELP = {
  vital: "심박 파형의 정점이 표시선에 닿을 때 클릭 / Space",
  supply: "누르고 있으면 공급됩니다. 목표 구간에서 떼세요 (넘치면 실패)",
  dose: "수치가 목표값 근처일 때 클릭 / Space",
  tissue: "손상된(붉은) 조직만 모두 클릭. 정상 조직을 누르면 실패",
  condition: "초록 신호에만 클릭 / Space. 붉은 신호에 반응하면 실패",
  dust: "떠다니는 이물질을 시간 안에 모두 클릭",
  light: "누르고 있으면 밝아지고, 떼면 어두워집니다. 목표 밝기를 유지하세요",
  pattern: "깜빡이는 순서를 기억했다가 그대로 클릭",
  panel: "꺼진(붉은) 표시등을 모두 켜세요. 켜진 것을 누르면 다시 꺼집니다",
  oddone: "하나만 다른 도형을 찾아 클릭",
  emotion: "누르고 있으면 바늘이 오르고, 떼면 내려갑니다. 안정 구간 안에 유지하세요",
  prefer: "환상체의 반응과 같은 문양의 행동을 고르세요",
  heartbeat: "맥박이 가장 밝을 때 클릭 / Space (3회, 실수 2회까지)",
  approach: "커서를 천천히 움직여 원 안에 머무르세요. 빠르게 움직이면 신뢰가 떨어집니다",
  dialogue: "문장을 이루는 단어를 순서대로 클릭",
  reinforce: "빠르게 연타해 게이지를 끝까지 채우세요 (가만히 있으면 줄어듭니다)",
  seal: "줄어드는 고리가 노란 원에 겹칠 때 클릭 / Space (2회)",
  expel: "가장자리로 빠져나가기 전에 파편을 모두 클릭",
  suppress: "치솟는 파형을 클릭해 눌러 두세요. 한계선을 넘으면 실패",
  sever: "붉게 빛나는 회로만 끊으세요 (클릭). 푸른 회로를 끊으면 실패",
};

export function pickPhrase(workId) { return pick(PHRASES[workId]); }
export const START_PHRASE = PHRASES.common;

export class Minigame {
  constructor(stage, sfx) {
    this.sfx = sfx;
    this.el = document.createElement("div");
    this.el.id = "mini";
    this.el.className = "frame thin mini hidden";
    stage.appendChild(this.el);
  }

  hide() { this.el.classList.add("hidden"); this.el.classList.remove("melt"); this.el.innerHTML = ""; }
  /** short stamp over the round that just ended (e.g. cleared the minigame but lost the success roll) */
  verdict(text, good) {
    const v = document.createElement("div");
    v.className = `verdict ${good ? "good" : "bad"}`; v.textContent = text;
    this.el.appendChild(v);
  }
  abort() { if (this._finish) this._finish(false, true); }

  /** Shows the start sequence line briefly. */
  intro(ms = 1200) {
    this.el.classList.remove("hidden");
    this.el.innerHTML = `<div class="miniHead"><b>${START_PHRASE}</b></div><div class="miniArea intro"><div class="scan"></div></div>`;
    return new Promise((r) => setTimeout(r, ms));
  }

  /** resolves true (PE) or false (NE) */
  play(workId, diff, label, phrase, melt = false) {
    const arch = ARCH_OF[phrase] || { instinct: "vital", insight: "dust", attachment: "emotion", repression: "seal" }[workId];
    this.el.classList.remove("hidden");
    this.el.classList.toggle("melt", melt);
    this.el.innerHTML = `<div class="miniHead"><b>${phrase}</b><span class="sp"></span>${melt ? '<span class="small9 bad">클리포트 폭주&nbsp;</span>' : ""}<span class="small9 dim">${label}</span></div>
      <div class="miniArea" id="miniArea"></div><div class="small9 dim miniHelp">${HELP[arch]}</div>`;
    const area = $("miniArea");
    return new Promise((resolve) => {
      let done = false, raf = 0, used = -1, t0 = performance.now();
      const cleanup = [];
      // accuracy 0..1: an archetype may pass its own; otherwise it comes from how much of the time limit was used
      const finish = (ok, silent, acc) => {
        if (done) return; done = true;
        if (acc == null) {
          const frac = used >= 0 ? used : Math.min(1, (performance.now() - t0) / 1000 / (4 * diff.time));
          acc = 1 - 0.6 * frac;
        }
        this.lastAcc = ok ? Math.max(0, Math.min(1, acc)) : 0;
        cancelAnimationFrame(raf); cleanup.forEach((f) => f());
        this._finish = null;
        if (!silent) area.classList.add(ok ? "ok" : "ng");
        setTimeout(() => resolve(ok), silent ? 0 : 300);
      };
      this._finish = finish;
      const ctx = {
        area, d: diff, finish, phrase,
        on: (target, ev, fn, opts) => { target.addEventListener(ev, fn, opts); cleanup.push(() => target.removeEventListener(ev, fn, opts)); },
        press: (fn) => { // click on the area or Space
          area.onpointerdown = (e) => fn(e);
          ctx.on(window, "keydown", (e) => { if (e.code === "Space") { e.preventDefault(); if (!e.repeat) fn(e); } });
        },
        hold: (onDown, onUp) => {
          area.onpointerdown = () => onDown();
          ctx.on(window, "pointerup", () => onUp());
          ctx.on(window, "keydown", (e) => { if (e.code === "Space") { e.preventDefault(); if (!e.repeat) onDown(); } });
          ctx.on(window, "keyup", (e) => { if (e.code === "Space") onUp(); });
        },
        loop: (fn) => { const t0 = performance.now(); let last = 0; const step = (t) => { if (done) return; const s = (t - t0) / 1000; fn(s, Math.min(0.05, s - last)); last = s; raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); },
        timer: (t, limit) => { used = Math.min(1, t / limit); const el = $("mt"); if (el) el.style.width = `${Math.max(0, 1 - t / limit) * 100}%`; if (t > limit) finish(false); },
        sfx: (k, v) => this.sfx?.(k, v),
      };
      this[arch](ctx);
    });
  }

  // ===================== 본능 =====================
  // 바이탈: ECG spikes scroll left; hit when a spike crosses the line
  vital({ area, d, finish, press, loop, timer }) {
    area.innerHTML = `<div class="ecg" id="ecg"><div class="win" id="win"></div><div class="line"></div></div><div class="timer"><i id="mt"></i></div>`;
    const ecg = $("ecg"), speed = 0.45 / d.time, lineX = 0.3, win = 0.02 + d.zone * 0.12, limit = 4 * d.time;
    $("win").style.left = `${(lineX - win) * 100}%`; $("win").style.width = `${win * 2 * 100}%`;
    const spikes = []; let x = 0.75;
    for (let i = 0; i < 4; i++) { const s = document.createElement("i"); s.className = "spike"; ecg.appendChild(s); spikes.push({ el: s, x }); x += rnd(0.35, 0.55); }
    press(() => finish(spikes.some((s) => Math.abs(s.x - lineX) <= win)));
    loop((t, dt) => {
      for (const s of spikes) { s.x -= speed * dt; s.el.style.left = `${s.x * 100}%`; s.el.style.display = s.x < -0.05 || s.x > 1.05 ? "none" : ""; }
      timer(t, limit);
    });
  }

  // 공급: hold to pour, release inside the band
  supply({ area, d, finish, hold, loop, timer }) {
    area.innerHTML = `<div class="tank"><div class="band" id="mb"></div><div class="liquid" id="ml"></div></div><div class="timer"><i id="mt"></i></div>`;
    const z0 = rnd(0.45, 0.88 - d.zone); $("mb").style.bottom = `${z0 * 100}%`; $("mb").style.height = `${d.zone * 100}%`;
    let level = 0, pouring = false, started = false; const rate = 0.6 / d.time, limit = 3.6 * d.time;
    hold(() => { pouring = true; started = true; }, () => { if (pouring) { pouring = false; finish(level >= z0 && level <= z0 + d.zone); } });
    loop((t, dt) => {
      if (pouring) level += rate * dt;
      $("ml").style.height = `${Math.min(1, level) * 100}%`;
      if (level > 1) finish(false);
      if (!started) timer(t, limit);
    });
  }

  // 할당/수치: number sweeps up and down; stop near the target
  dose({ area, d, finish, press, loop, timer, phrase }) {
    const m = phrase.match(/(\d+)%/); const target = m ? +m[1] : Math.round(rnd(20, 80));
    const tol = Math.round(2 + d.zone * 14);
    area.innerHTML = `<div class="dose"><div class="dial"><b id="mv">0</b><span>%</span></div><div class="dim small9">목표 ${target}% (±${tol})</div><div class="scale"><i class="tgt" style="left:${Math.max(0, target - tol)}%;width:${tol * 2}%"></i><i class="cur" id="mc"></i></div></div><div class="timer"><i id="mt"></i></div>`;
    let v = 0; const speed = 42 / d.time, limit = 5 * d.time;
    press(() => finish(Math.abs(v - target) <= tol));
    loop((t) => { v = Math.round(Math.abs(((t * speed) % 200) - 100)); $("mv").textContent = v; $("mc").style.left = `${v}%`; timer(t, limit); });
  }

  // 조직: click only the damaged cells
  tissue({ area, d, finish, loop, timer, sfx }) {
    const cols = 6, rows = 3, n = cols * rows, bad = 3 + Math.round((1 - d.zone) * 2), limit = (2.4 + d.zone * 3) * d.time;
    const badSet = new Set(shuffle([...Array(n).keys()]).slice(0, bad));
    area.innerHTML = `<div class="cells" style="grid-template-columns:repeat(${cols},1fr)">${[...Array(n).keys()].map((i) => `<button class="cell ${badSet.has(i) ? "bad" : ""}"></button>`).join("")}</div><div class="timer"><i id="mt"></i></div>`;
    let left = bad;
    area.querySelectorAll(".cell").forEach((c) => c.onpointerdown = (e) => {
      e.stopPropagation();
      if (c.classList.contains("fixed")) return;
      if (!c.classList.contains("bad")) { finish(false); return; }
      c.classList.remove("bad"); c.classList.add("fixed"); sfx("pe_success", 0.2); if (--left === 0) finish(true);
    });
    loop((t) => timer(t, limit));
  }

  // 조건부여: go / no-go signals
  condition({ area, d, finish, press, loop }) {
    area.innerHTML = `<div class="signal"><div class="lamp" id="ml"></div><div class="small9 dim" id="ms">신호 대기</div></div>`;
    const seq = shuffle(["go", "go", "go", "no", "no"]); let i = -1, state = "wait", t0 = 0, goHit = 0;
    const on = 0.75 * d.time + d.zone * 0.6, off = 0.45;
    press(() => {
      if (state === "go") { goHit++; state = "done"; t0 = performance.now() / 1000 - 0; $("ml").className = "lamp hit"; doneAt = -1; }
      else if (state === "no") finish(false);
    });
    let doneAt = 0;
    loop((t) => {
      if (doneAt === -1) { doneAt = t; }
      if (state === "done") { if (t - doneAt > 0.25) { state = "wait"; t0 = t; doneAt = 0; $("ml").className = "lamp"; $("ms").textContent = "신호 대기"; } return; }
      if (state === "wait") {
        if (t - t0 > off) {
          i++; if (i >= seq.length) { finish(goHit >= 3); return; }
          state = seq[i]; t0 = t; $("ml").className = `lamp ${state}`; $("ms").textContent = state === "go" ? "반응 신호" : "무시 신호";
        }
      } else if (t - t0 > on) {
        if (state === "go") { finish(false); return; } // missed a go signal
        state = "wait"; t0 = t; $("ml").className = "lamp"; $("ms").textContent = "신호 대기";
      }
    });
  }

  // ===================== 통찰 =====================
  // 이물질: drifting particles to click
  dust({ area, d, finish, loop, timer, sfx }) {
    area.innerHTML = `<div class="field" id="mf"></div><div class="timer"><i id="mt"></i></div>`;
    const f = $("mf"), n = 4, size = Math.round(12 + d.zone * 22), limit = (2.6 + d.zone * 3) * d.time;
    const ps = [...Array(n)].map(() => {
      const b = document.createElement("button"); b.className = "mote"; b.style.width = b.style.height = `${size}px`; f.appendChild(b);
      const p = { el: b, x: rnd(10, 90), y: rnd(15, 85), vx: rnd(-14, 14) / d.time, vy: rnd(-10, 10) / d.time, gone: false };
      b.onpointerdown = (e) => { e.stopPropagation(); p.gone = true; b.remove(); sfx("pe_success", 0.2); if (ps.every((q) => q.gone)) finish(true); };
      return p;
    });
    loop((t, dt) => {
      for (const p of ps) { if (p.gone) continue; p.x += p.vx * dt; p.y += p.vy * dt; if (p.x < 6 || p.x > 94) p.vx *= -1; if (p.y < 10 || p.y > 90) p.vy *= -1; p.el.style.left = `${p.x}%`; p.el.style.top = `${p.y}%`; }
      timer(t, limit);
    });
  }

  // 조명: keep brightness on target
  light({ area, d, finish, hold, loop, timer }) {
    const target = rnd(0.35, 0.8), band = 0.06 + d.zone * 0.18;
    area.innerHTML = `<div class="lightBox"><div class="lamp2" id="mlp"></div><div class="col sp"><div class="lscale"><i class="tgt" style="left:${(target - band) * 100}%;width:${band * 200}%"></i><i class="cur" id="mc"></i></div><div class="small9 dim">목표 밝기 유지</div><div class="fill"><i id="mp"></i></div></div></div><div class="timer"><i id="mt"></i></div>`;
    let up = false, v = 0.1, prog = 0; const need = 1.3, limit = 4.2 * d.time;
    hold(() => { up = true; }, () => { up = false; });
    loop((t, dt) => {
      v = Math.max(0, Math.min(1, v + (up ? 0.55 : -0.45) * dt / d.time));
      const ok = Math.abs(v - target) <= band; prog = Math.max(0, prog + (ok ? dt : -dt * 0.4));
      $("mlp").style.opacity = 0.15 + v * 0.85; $("mc").style.left = `${v * 100}%`; $("mp").style.width = `${Math.min(1, prog / need) * 100}%`;
      if (prog >= need) finish(true); else timer(t, limit);
    });
  }

  // 패턴: memory sequence
  pattern({ area, d, finish, loop, sfx }) {
    const len = d.zone > 0.3 ? 3 : 4, idx = [...Array(len)].map(() => Math.floor(Math.random() * 6));
    area.innerHTML = `<div class="pads">${[...Array(6).keys()].map((i) => `<button class="pad"></button>`).join("")}</div><div class="small9 dim" id="ms">순서를 보세요</div>`;
    const pads = [...area.querySelectorAll(".pad")]; let phase = "show", k = 0, inputStart = 0;
    const step = 0.6 * d.time;
    pads.forEach((p, i) => p.onpointerdown = (e) => {
      e.stopPropagation(); if (phase !== "input") return;
      if (i !== idx[k]) { finish(false); return; }
      p.classList.add("lit"); setTimeout(() => p.classList.remove("lit"), 150); sfx("pe_success", 0.2);
      if (++k >= len) finish(true);
    });
    loop((t) => {
      if (phase === "show") {
        const n = Math.floor(t / step), on = (t % step) < step * 0.6;
        pads.forEach((p, i) => p.classList.toggle("lit", n < len && on && idx[n] === i));
        if (n >= len) { phase = "input"; inputStart = t; $("ms").textContent = "같은 순서로 클릭"; }
      } else if (t - inputStart > (2 + len) * d.time) finish(false);
    });
  }

  // 기능 점검: turn every indicator green
  panel({ area, d, finish, loop, timer, sfx }) {
    const n = 8, off = 3 + Math.round((1 - d.zone) * 2), limit = (2.8 + d.zone * 3) * d.time;
    const offSet = new Set(shuffle([...Array(n).keys()]).slice(0, off));
    area.innerHTML = `<div class="leds">${[...Array(n).keys()].map((i) => `<button class="led ${offSet.has(i) ? "off" : "on"}"></button>`).join("")}</div><div class="timer"><i id="mt"></i></div>`;
    const leds = [...area.querySelectorAll(".led")];
    leds.forEach((l) => l.onpointerdown = (e) => {
      e.stopPropagation(); l.classList.toggle("off"); l.classList.toggle("on"); sfx("ui_click", 0.3);
      if (leds.every((x) => x.classList.contains("on"))) finish(true);
    });
    loop((t) => timer(t, limit));
  }

  // 형태 판단: odd one out
  oddone({ area, d, finish, loop, timer }) {
    const shapes = ["◆", "●", "▲", "■", "★", "✚"];
    const [a, b] = shuffle(shapes); const n = d.zone > 0.3 ? 9 : 12, odd = Math.floor(Math.random() * n), limit = (2.4 + d.zone * 3) * d.time;
    area.innerHTML = `<div class="shapes" style="grid-template-columns:repeat(${n === 9 ? 3 : 4},1fr)">${[...Array(n).keys()].map((i) => `<button class="shape" data-i="${i}" style="transform:rotate(${Math.round(rnd(-25, 25))}deg)">${i === odd ? b : a}</button>`).join("")}</div><div class="timer"><i id="mt"></i></div>`;
    area.querySelectorAll(".shape").forEach((s) => s.onpointerdown = (e) => { e.stopPropagation(); finish(+s.dataset.i === odd); });
    loop((t) => timer(t, limit));
  }

  // ===================== 애착 =====================
  // 감정: keep the needle in the calm zone
  emotion({ area, d, finish, hold, loop, timer }) {
    area.innerHTML = `<div class="emo"><div class="vtrack"><div class="vzone" id="mz"></div><div class="needle" id="mn"></div></div><div class="col sp"><div class="small9 dim">감정 안정도</div><div class="fill"><i id="mp"></i></div><div class="timer"><i id="mt"></i></div></div></div>`;
    let up = false, y = 0.3, v = 0, prog = 0; const zh = Math.max(0.14, d.zone * 0.9), limit = 3.6 * d.time, need = 1.4;
    hold(() => { up = true; }, () => { up = false; });
    loop((t, dt) => {
      v += (up ? 2.4 : -2.2) * dt; v *= 0.92; y = Math.max(0, Math.min(1, y + v * dt * 2));
      const zc = 0.5 + 0.32 * Math.sin(t * 1.7 / d.time) + 0.08 * Math.sin(t * 4.3 / d.time), z0 = Math.max(0, Math.min(1 - zh, zc - zh / 2));
      const inside = y >= z0 && y <= z0 + zh; prog = Math.max(0, prog + (inside ? dt : -dt * 0.5));
      $("mz").style.bottom = `${z0 * 100}%`; $("mz").style.height = `${zh * 100}%`; $("mz").classList.toggle("in", inside);
      $("mn").style.bottom = `${y * 100}%`; $("mp").style.width = `${Math.min(1, prog / need) * 100}%`;
      if (prog >= need) finish(true); else timer(t, limit);
    });
  }

  // 선호도: pick the action with the same symbol as the reaction
  prefer({ area, d, finish, loop, timer }) {
    const sym = [["◆", "#e8574a"], ["●", "#5aa6e8"], ["▲", "#4fd17a"], ["■", "#f0b429"], ["★", "#c89af0"]];
    const opts = shuffle(sym).slice(0, d.zone > 0.3 ? 3 : 4), want = pick(opts), limit = (2.2 + d.zone * 3) * d.time;
    const acts = shuffle(["가까이 앉기", "말 걸기", "물건 건네기", "조용히 기다리기", "눈 맞추기"]);
    area.innerHTML = `<div class="prefer"><div class="react">환상체 반응 <b style="color:${want[1]}">${want[0]}</b></div><div class="acts">${opts.map((o, i) => `<button class="act" data-i="${i}"><b style="color:${o[1]}">${o[0]}</b> ${acts[i]}</button>`).join("")}</div></div><div class="timer"><i id="mt"></i></div>`;
    area.querySelectorAll(".act").forEach((b) => b.onpointerdown = (e) => { e.stopPropagation(); finish(opts[+b.dataset.i] === want); });
    loop((t) => timer(t, limit));
  }

  // 교감 박자: hit on the pulse
  heartbeat({ area, d, finish, press, loop, sfx }) {
    area.innerHTML = `<div class="pulseBox"><div class="pulse" id="mp"></div></div><div class="hits" id="mh">○○○ · 실수 0/2</div>`;
    const period = 0.95 * d.time, win = 0.06 + d.zone * 0.22; let hits = 0, miss = 0, lastHit = -9, now = 0;
    press(() => {
      const ph = now % period, dist = Math.min(ph, period - ph);
      if (dist <= win && now - lastHit > period * 0.5) { hits++; lastHit = now; sfx("pe_success", 0.3); } else miss++;
      $("mh").textContent = `${"●".repeat(hits)}${"○".repeat(Math.max(0, 3 - hits))} · 실수 ${miss}/2`;
      if (hits >= 3) finish(true); else if (miss >= 2) finish(false);
    });
    loop((t) => {
      now = t; const ph = t % period, dist = Math.min(ph, period - ph), k = Math.max(0, 1 - dist / (period / 2));
      const el = $("mp"); el.style.transform = `translate(-50%, -50%) scale(${0.6 + k * 0.5})`; el.style.opacity = 0.35 + k * 0.65; el.classList.toggle("on", dist <= win);
      if (t > period * 9) finish(false);
    });
  }

  // 접촉: approach slowly and stay inside
  approach({ area, d, finish, on, loop, timer }) {
    area.innerHTML = `<div class="approach" id="ma"><div class="aura" id="mr"></div></div><div class="fill"><i id="mp"></i></div><div class="timer"><i id="mt"></i></div>`;
    const box = $("ma"), ring = $("mr"), radius = 18 + d.zone * 40, maxSpeed = 120 + d.zone * 260, need = 1.3, limit = 4.5 * d.time;
    const cx = rnd(25, 75), cy = rnd(30, 70);
    ring.style.left = `${cx}%`; ring.style.top = `${cy}%`; ring.style.width = ring.style.height = `${radius * 2}px`;
    let mx = -999, my = -999, lx = -999, ly = -999, speed = 0, prog = 0;
    on(box, "pointermove", (e) => { const r = box.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; });
    loop((t, dt) => {
      const r = box.getBoundingClientRect(), tx = (cx / 100) * r.width, ty = (cy / 100) * r.height;
      if (dt > 0 && lx > -999) speed = speed * 0.8 + (Math.hypot(mx - lx, my - ly) / dt) * 0.2; lx = mx; ly = my;
      const inside = Math.hypot(mx - tx, my - ty) <= radius, calm = speed <= maxSpeed;
      prog = Math.max(0, prog + (inside && calm ? dt : inside ? -dt * 1.2 : -dt * 0.3));
      ring.classList.toggle("in", inside && calm); ring.classList.toggle("scared", inside && !calm);
      $("mp").style.width = `${Math.min(1, prog / need) * 100}%`;
      if (prog >= need) finish(true); else timer(t, limit);
    });
  }

  // 회화: click the words of the sentence in order
  dialogue({ area, d, finish, phrase, loop, timer, sfx }) {
    const words = phrase.split(/\s+/); const limit = (2.2 + words.length * 0.8 + d.zone * 2) * d.time;
    area.innerHTML = `<div class="dialog"><div class="said" id="ms">&nbsp;</div><div class="words">${shuffle(words.map((w, i) => ({ w, i }))).map((o) => `<button class="word" data-i="${o.i}">${o.w}</button>`).join("")}</div></div><div class="timer"><i id="mt"></i></div>`;
    let k = 0, said = [];
    area.querySelectorAll(".word").forEach((b) => b.onpointerdown = (e) => {
      e.stopPropagation();
      if (+b.dataset.i !== k) { finish(false); return; }
      b.remove(); said.push(words[k]); $("ms").textContent = said.join(" "); sfx("pe_success", 0.2);
      if (++k >= words.length) finish(true);
    });
    loop((t) => timer(t, limit));
  }

  // ===================== 억압 =====================
  // 강화/가속: mash against decay
  reinforce({ area, d, finish, press, loop, timer, sfx }) {
    area.innerHTML = `<div class="track big"><div class="charge seal" id="mc"></div></div><div class="timer"><i id="mt"></i></div>`;
    let fill = 0.15; const push = 0.07 + d.zone * 0.09, decay = 0.32, limit = 3.2 * d.time;
    press(() => { fill += push; sfx("swing", 0.12); if (fill >= 1) finish(true); });
    loop((t, dt) => { fill = Math.max(0, fill - decay * dt); $("mc").style.width = `${Math.min(1, fill) * 100}%`; timer(t, limit); });
  }

  // 봉인: shrinking ring
  seal({ area, d, finish, press, loop, sfx }) {
    area.innerHTML = `<div class="ringBox"><div class="target" id="mg"></div><div class="ring" id="mr"></div></div><div class="hits" id="mh">○○ · 실수 0/2</div>`;
    const R = 56, tr = 0.35, band = 0.08 + d.zone * 0.22, period = 1.5 * d.time;
    $("mg").style.width = $("mg").style.height = `${tr * 2 * R}px`;
    let hits = 0, miss = 0, start = 0, r = 1;
    press(() => {
      if (Math.abs(r - tr) <= band) { hits++; sfx("swing", 0.4); start = -1; } else miss++;
      $("mh").textContent = `${"●".repeat(hits)}${"○".repeat(Math.max(0, 2 - hits))} · 실수 ${miss}/2`;
      if (hits >= 2) finish(true); else if (miss >= 2) finish(false);
    });
    loop((t) => {
      if (start < 0) start = t;
      r = 1 - (((t - start) % period) / period) * 0.9;
      $("mr").style.width = $("mr").style.height = `${r * 2 * R}px`; $("mr").classList.toggle("near", Math.abs(r - tr) <= band);
      if (t > period * 4) finish(false);
    });
  }

  // 축출: fragments flee to the edges
  expel({ area, d, finish, loop, sfx }) {
    area.innerHTML = `<div class="field core" id="mf"></div>`;
    const f = $("mf"), n = 4, size = Math.round(12 + d.zone * 18);
    const ps = [...Array(n)].map((_, i) => {
      const b = document.createElement("button"); b.className = "frag"; b.style.width = b.style.height = `${size}px`; f.appendChild(b);
      const a = rnd(0, Math.PI * 2), sp = rnd(16, 24) / d.time;
      const p = { el: b, x: 50, y: 50, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.8, delay: i * 0.35 * d.time, gone: false };
      b.onpointerdown = (e) => { e.stopPropagation(); p.gone = true; b.remove(); sfx("swing", 0.3); if (ps.every((q) => q.gone)) finish(true); };
      return p;
    });
    loop((t, dt) => {
      for (const p of ps) {
        if (p.gone) continue;
        if (t < p.delay) { p.el.style.display = "none"; continue; } p.el.style.display = "";
        p.x += p.vx * dt; p.y += p.vy * dt; p.el.style.left = `${p.x}%`; p.el.style.top = `${p.y}%`;
        if (p.x < 2 || p.x > 98 || p.y < 4 || p.y > 96) { finish(false); return; }
      }
    });
  }

  // 억제: keep the rising waves below the limit
  suppress({ area, d, finish, loop, sfx }) {
    const n = 5, limitLine = 0.85, need = 3.2 * d.time;
    area.innerHTML = `<div class="bars5">${[...Array(n).keys()].map(() => `<button class="wave"><i></i></button>`).join("")}<div class="limit" style="bottom:${limitLine * 100}%"></div></div><div class="timer"><i id="mt"></i></div>`;
    const lv = [...Array(n)].map(() => rnd(0.1, 0.35)), sp = [...Array(n)].map(() => rnd(0.08, 0.2));
    const btns = [...area.querySelectorAll(".wave")];
    btns.forEach((b, i) => b.onpointerdown = (e) => { e.stopPropagation(); lv[i] = Math.max(0, lv[i] - (0.35 + d.zone * 0.4)); sfx("swing", 0.15); });
    loop((t, dt) => {
      for (let i = 0; i < n; i++) {
        lv[i] += sp[i] * (1 + t * 0.15) * dt / d.time * (Math.random() < 0.02 ? 6 : 1);
        btns[i].firstChild.style.height = `${Math.min(1, lv[i]) * 100}%`; btns[i].classList.toggle("hot", lv[i] > limitLine - 0.15);
        if (lv[i] >= limitLine) { finish(false); return; }
      }
      const el = $("mt"); if (el) el.style.width = `${Math.min(1, t / need) * 100}%`;
      if (t >= need) finish(true);
    });
  }

  // 회로 절단: cut only the red circuits
  sever({ area, d, finish, loop, timer, sfx }) {
    const n = 7, red = 3, limit = (2.6 + d.zone * 3) * d.time;
    const set = new Set(shuffle([...Array(n).keys()]).slice(0, red));
    area.innerHTML = `<div class="wires">${[...Array(n).keys()].map((i) => `<button class="wire ${set.has(i) ? "red" : "blue"}"></button>`).join("")}</div><div class="timer"><i id="mt"></i></div>`;
    let left = red;
    area.querySelectorAll(".wire").forEach((w) => w.onpointerdown = (e) => {
      e.stopPropagation();
      if (w.classList.contains("cut")) return;
      if (w.classList.contains("blue")) { finish(false); return; }
      w.classList.add("cut"); sfx("swing", 0.3); if (--left === 0) finish(true);
    });
    loop((t) => timer(t, limit));
  }
}
