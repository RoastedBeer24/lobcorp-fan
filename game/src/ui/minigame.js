// Work minigames. Every PE-box shows one official work phrase; the round is the activity that phrase describes,
// drawn on a small canvas. Mouse / Space only, so WASD stays free for walking around the unit.
// Difficulty (rules.workDifficulty): d.tier 0..1 (preference, risk, day, meltdown) adds items, variants and speed,
// d.zone is the size of windows/targets, d.speed the pace, d.time extra time from 절제.
// Each game reports an accuracy 0..1 of its own (timing closeness, mistakes, time inside a zone...).
import PHRASES from "../data/work_phrases.json";

const W = 360, H = 150;
const C = { bg: "#0e0e14", grid: "#191923", line: "#33343f", ink: "#e8e6e0", dim: "#7e7c8c", amber: "#f0b429", green: "#4fd17a",
  red: "#e8574a", cyan: "#4fc8d0", purple: "#a070d8", blue: "#5a8ad8", flesh: "#3a2626", steel: "#5c5f70" };
const FONT = (px) => `${px}px Galmuri9, monospace`;

const rnd = (a, b) => a + Math.random() * (b - a);
const irnd = (a, b) => Math.floor(rnd(a, b + 1));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const avg = (a, dflt = 0.7) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : dflt);
const acc01 = (v) => 0.35 + 0.65 * clamp(v);                       // map a 0..1 quality to an accuracy
function segX(a, b, c, e) { // do segments ab and ce intersect
  const o = (p, q, r) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  return o(a, b, c) !== o(a, b, e) && o(c, e, a) !== o(c, e, b);
}

// ---------- drawing helpers ----------
const rect = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
const frame = (g, x, y, w, h, c, lw = 1) => { g.strokeStyle = c; g.lineWidth = lw; g.strokeRect(Math.round(x) + 0.5, Math.round(y) + 0.5, Math.round(w) - 1, Math.round(h) - 1); };
const circ = (g, x, y, r, c, fill = true, lw = 2) => { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, Math.PI * 2); if (fill) { g.fillStyle = c; g.fill(); } else { g.strokeStyle = c; g.lineWidth = lw; g.stroke(); } };
const line = (g, x1, y1, x2, y2, c, lw = 2) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
const text = (g, s, x, y, c = C.ink, px = 11, align = "center") => { g.fillStyle = c; g.font = FONT(px); g.textAlign = align; g.textBaseline = "middle"; g.fillText(s, x, y); };
const glow = (g, x, y, r, c, a = 0.35) => { if (!Number.isFinite(x + y + r) || r <= 0) return; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, c); gr.addColorStop(1, "transparent"); g.globalAlpha = a; g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; };
const gridBg = (g, step = 12, c = C.grid) => { g.strokeStyle = c; g.lineWidth = 1; g.beginPath(); for (let x = 0; x <= W; x += step) { g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, H); } for (let y = 0; y <= H; y += step) { g.moveTo(0, y + 0.5); g.lineTo(W, y + 0.5); } g.stroke(); };
const pips = (g, done, total, x, y, c = C.green) => { for (let i = 0; i < total; i++) circ(g, x + (i - (total - 1) / 2) * 10, y, 3, i < done ? c : C.line); };
const bar = (g, x, y, w, h, v, c) => { rect(g, x, y, w, h, "#1c1c26"); rect(g, x, y, w * clamp(v), h, c); };
function glyph(g, kind, x, y, s, c, rot = 0) {
  g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = c; g.strokeStyle = c; g.lineWidth = 2; g.beginPath();
  if (kind === "circle") g.arc(0, 0, s, 0, Math.PI * 2);
  else if (kind === "square") g.rect(-s * 0.85, -s * 0.85, s * 1.7, s * 1.7);
  else if (kind === "diamond") { g.moveTo(0, -s); g.lineTo(s, 0); g.lineTo(0, s); g.lineTo(-s, 0); }
  else if (kind === "tri") { g.moveTo(0, -s); g.lineTo(s * 0.95, s * 0.75); g.lineTo(-s * 0.95, s * 0.75); }
  else if (kind === "star") { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? s * 0.45 : s; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } }
  else if (kind === "cross") { const w = s * 0.38; g.rect(-w, -s, w * 2, s * 2); g.rect(-s, -w, s * 2, w * 2); }
  else if (kind === "heart") { g.moveTo(0, s * 0.8); g.bezierCurveTo(-s * 1.3, -s * 0.1, -s * 0.6, -s * 1.1, 0, -s * 0.35); g.bezierCurveTo(s * 0.6, -s * 1.1, s * 1.3, -s * 0.1, 0, s * 0.8); }
  else if (kind === "drop") { g.moveTo(0, -s); g.quadraticCurveTo(s, s * 0.2, 0, s); g.quadraticCurveTo(-s, s * 0.2, 0, -s); }
  else if (kind === "bell") { g.moveTo(-s * 0.8, s * 0.6); g.quadraticCurveTo(-s * 0.7, -s, 0, -s); g.quadraticCurveTo(s * 0.7, -s, s * 0.8, s * 0.6); g.closePath(); g.moveTo(s * 0.18, s * 0.85); g.arc(0, s * 0.85, s * 0.18, 0, Math.PI * 2); }
  g.closePath(); g.fill(); g.restore();
}

// ---------- phrase → game ----------
export const GROUPS = {
  // 본능
  vital: ["바이탈 싸인 체크", "신경계 조직 분석", "생득적 특질 확인"],
  reflex: ["생득적 유발기구 체크", "조건 자극 테스트", "신체적 고정반응 억제"],
  supply: ["영양요구량 변화율 체크", "영양공급 시퀀스 가동", "수분섭취도 조절", "생리적 욕구 완화 시도", "생리적 만족도 증가 유도", "본능 해소적 소비 프로세스"],
  dose: ["코기토 37% 할당", "진해 작용율 검토", "무기상태 회귀율 분석", "유기상태 지속율 분석", "생체유지력 강화 조절"],
  tissue: ["표피 강도 체크", "붕괴조직 복구", "개체 보존적 현상 도움"],
  condition: ["고전적 조건부여", "도구적 조건부여", "오퍼런트 조건부여", "중성자극 강화", "환경자극 인과 분석", "이솔로지적 관점 적용"],
  // 통찰
  dust: ["대기 중 이물질 제거", "청결 프로세스 절차 가동", "바닥 오염도 중화", "대기 환경 분석"],
  light: ["격리실 조명 강도 조절", "환경 시각적 패턴 만족도 체크", "최적 환경 구성 검토"],
  pattern: ["행동 패턴 분석", "다각적 개체 분석 시도", "지각 및 기억 조정율 체크"],
  trace: ["사고 과정 전달 가능 테스트", "사고 과정 객관화 테스트", "환경분석을 통한 추리 시도"],
  panel: ["격리실 기능 점검", "스트레스 원인 분석", "외계 인식 요구도 분석", "계통적 경사도 영향 체크"],
  oddone: ["형태성 판단도 체크", "게슈탈트성 성립 여부 체크", "심리 및 물리적 동형설 체크", "현상학적 관찰", "현존재 분석", "발견적 사고 테스트", "내발적 동기율 체크", "지적욕구율 체크"],
  // 애착
  emotion: ["감정상태 분석", "스트레스 테스트", "의식상태 정도 점검", "불안정 저항 애착 정도 체크"],
  prefer: ["해당개체 선호도 분석", "우호적 행동 리스트 출력", "애착 행동 목표 수정 확인", "애착 유형 분석"],
  heartbeat: ["정서적 교감 시도", "옥시토신 및 바소프레신 수용체 체크"],
  breath: ["상호 신뢰도 테스트", "안정 애착 정도 체크", "관계적 욕구 해소 시도"],
  approach: ["직접적 접촉 가능여부 확인", "불안정 회피 애착 정도 체크", "교류적 괴리 테스트"],
  dialogue: ["이성적 회화 시도", "내적 표상 구체화 시도", "내적 자동모델 체크", "심리적 매커니즘 분석", "인지이론 응용 프로세스", "관계 형성 인과 분석", "표출환동적 성향 테스트", "자아수준 강화 시도", "애착 단계 체크"],
  // 억압
  reinforce: ["클리포트 억지력 강화", "상위자아 주입", "에너지 대립 가속", "일점회귀 가속", "망각 가속"],
  seal: ["관념 봉인", "원형 억제"],
  barrier: ["근원구조 중화", "사상고립 시도", "히스테리 축출", "욕구 이원화"],
  expel: ["의식 축출", "충동행위 축출", "관념표상 축출", "욕망 소거 절차 진행", "욕망소거 시도"],
  suppress: ["노이로제 억제", "회귀 억제", "본능 억제", "죽음충동 억제", "이차억압 진행"],
  sever: ["충동회로 소거", "반복회귀 연쇄 파괴", "애착 붕괴", "개념복합체 분회", "리비도 분화"],
};
export const ARCH_OF = {};
for (const [k, list] of Object.entries(GROUPS)) for (const p of list) ARCH_OF[p] = k;
export const ARCHETYPES = Object.keys(GROUPS);
const FALLBACK = { instinct: "vital", insight: "dust", attachment: "emotion", repression: "seal" };

export const HELP = {
  vital: "정점(QRS)이 스캔선에 닿을 때 클릭 / Space",
  reflex: "빛나는 반응점을 빠르게 클릭",
  supply: "누르고 있으면 밸브가 열립니다. 흐름이 남으니 미리 떼서 목표 구간에 맞추세요",
  dose: "바늘이 목표 구간에 들어올 때 클릭 / Space",
  tissue: "초록 점에서 시작해, 누른 채로 균열을 따라 끝까지 봉합하세요",
  condition: "종 신호에만 클릭 / Space. 다른 자극에는 반응하지 마세요",
  dust: "누르고 있는 동안 흡입합니다. 이물질을 모두 빨아들이세요",
  light: "마우스로 반사판을 조준해, 움직이는 센서에 빛을 계속 비추세요",
  pattern: "환상체의 이동 경로를 기억했다가 같은 순서로 클릭",
  trace: "번호 순서대로 지점을 이어 사고 과정을 재구성하세요",
  panel: "배관 타일을 클릭해 돌려, 왼쪽 전원과 오른쪽 장치를 연결하세요",
  oddone: "하나만 다른 것을 찾아 클릭",
  emotion: "누르고 있으면 감정이 오르고, 떼면 가라앉습니다. 안정 구간에 머무르세요",
  prefer: "환상체의 반응과 같은 행동 카드를 고르세요",
  heartbeat: "박동이 심장에 닿는 순간 클릭 / Space",
  breath: "누르면 내 호흡이 커지고, 떼면 작아집니다. 환상체의 호흡 고리에 겹쳐 두세요",
  approach: "손을 천천히 움직여 환상체에게 다가가 머무르세요. 급하게 움직이면 움츠러듭니다",
  dialogue: "문장을 이루는 말을 순서대로 클릭",
  reinforce: "연타해서 억지력을 밀어붙이세요. 환상체가 되밀어 옵니다",
  seal: "고리의 틈이 위쪽 표식에 맞을 때 클릭 / Space — 바깥부터 차례로 잠급니다",
  barrier: "균열이 생긴 격벽을 클릭해 막으세요. 세 번 뚫리면 실패",
  expel: "경계선을 벗어나기 전에 파편을 클릭해 부수세요",
  suppress: "치솟는 압력관을 클릭해 배출하세요. 한계선을 넘으면 실패",
  sever: "누른 채로 그어 붉은 충동회로만 끊으세요. 푸른 회로는 건드리지 마세요",
};

export function pickPhrase(workId) { return pick(PHRASES[workId]); }
export const START_PHRASE = PHRASES.common;

// =====================================================================================
// games: each returns { draw(g,t), update?(dt,t), press?(x,y), down?(x,y), up?(x,y), move?(x,y), timeout?() }
// =====================================================================================
const GAMES = {
  // ------------------------------- 본능 -------------------------------
  // ECG scrolls past a scan line; hit each QRS peak, ignore red arrhythmia bumps
  vital(k) {
    const d = k.d, need = k.cnt(3, 4), win = 8 + d.zone * 30, speed = (70 + 50 * d.speed) / d.time, scan = 96, base = H * 0.6;
    const arr = d.tier > 0.4;
    if (arr) k.help("초록 정점이 스캔선에 닿을 때 클릭 / Space · 붉은 부정맥 파형에서는 누르지 마세요");
    const beats = []; let x = W + 30, real = 0;
    while (real < need) { const fake = arr && beats.length > 0 && k.chance(0.35); beats.push({ x, fake, hit: false, gone: false }); if (!fake) real++; x += rnd(75, 115) * (fake ? 0.8 : 1); }
    k.limit((x - scan) / speed + 0.6);
    let hits = 0, miss = 0; const q = [];
    const allow = d.tier < 0.35 ? 1 : 0;
    const lose = () => { if (++miss > allow) k.finish(false); };
    const shape = (u, b) => {
      if (b.fake) return Math.abs(u) < 16 ? -20 * Math.cos((u / 16) * Math.PI / 2) : 0;
      if (u > -14 && u < -8) return -4 * Math.sin(((u + 14) / 6) * Math.PI);
      if (u > -3 && u < 0) return 6 * ((u + 3) / 3);
      if (u >= 0 && u < 4) return -46 * (1 - Math.abs(u - 2) / 2);
      if (u >= 4 && u < 7) return 8 * (1 - (u - 4) / 3);
      if (u > 14 && u < 26) return -7 * Math.sin(((u - 14) / 12) * Math.PI);
      return 0;
    };
    return {
      press() {
        let best = null, bd = 1e9;
        for (const b of beats) if (!b.hit && !b.gone) { const dd = Math.abs(b.x + 2 - scan); if (dd < bd) { bd = dd; best = b; } }
        if (best && bd <= win) {
          if (best.fake) { k.sfx("pe_fail", 0.4); return k.finish(false); }
          best.hit = true; hits++; q.push(1 - bd / win); k.sfx("pe_success", 0.25);
          if (hits >= need) k.finish(true, acc01(avg(q)));
        } else { k.sfx("pe_fail", 0.25); lose(); }
      },
      update(dt) {
        for (const b of beats) {
          b.x -= speed * dt;
          if (!b.hit && !b.gone && b.x + 2 < scan - win) { b.gone = true; if (!b.fake) lose(); }
        }
        if (beats.every((b) => b.hit || b.gone) && hits < need) k.finish(false);
      },
      draw(g) {
        gridBg(g, 10, "#102018");
        rect(g, scan - win, 0, win * 2, H, "rgba(79,209,122,0.10)");
        g.lineWidth = 2; g.beginPath();
        for (let px = 0; px <= W; px += 1) {
          let y = base; for (const b of beats) { const u = px - b.x; if (u > -20 && u < 30) y += shape(u, b); }
          px ? g.lineTo(px, y) : g.moveTo(px, y);
        }
        g.strokeStyle = C.green; g.stroke();
        for (const b of beats) if (b.fake && b.x > -20 && b.x < W + 20) { g.strokeStyle = C.red; g.beginPath(); for (let u = -16; u <= 16; u++) { const y = base + shape(u, b); u === -16 ? g.moveTo(b.x + u, y) : g.lineTo(b.x + u, y); } g.stroke(); }
        line(g, scan, 0, scan, H, C.ink, 2);
        for (const b of beats) if (b.hit) circ(g, b.x + 2, base - 46, 4, C.amber);
        pips(g, hits, need, W - 50, 12);
        text(g, "ECG", 18, 12, C.dim, 9);
      },
    };
  },

  // reflex points on a body light up one by one; click them fast
  reflex(k) {
    const d = k.d, need = k.cnt(4, 6), window_ = (1.05 - 0.45 * d.tier) * d.time, allow = d.tier < 0.5 ? 1 : 0;
    const pts = [[180, 30], [158, 58], [202, 58], [140, 84], [220, 84], [168, 104], [192, 104], [166, 132], [194, 132], [180, 70]];
    k.limit(need * (window_ + 0.35) + 1);
    let cur = null, wait = 0.5, hits = 0, miss = 0; const q = []; let flash = null;
    const next = () => { let p; do p = irnd(0, pts.length - 1); while (cur && p === cur.p); cur = { p, t: 0 }; };
    const lose = () => { k.sfx("pe_fail", 0.3); cur = null; wait = 0.35; if (++miss > allow) k.finish(false); };
    return {
      down(x, y) {
        if (!cur) return lose();
        const [px, py] = pts[cur.p];
        if (dist(x, y, px, py) <= 11 + d.zone * 10) { hits++; q.push(1 - cur.t / window_); flash = { x: px, y: py, t: 0 }; k.sfx("pe_success", 0.25); cur = null; wait = rnd(0.15, 0.4); if (hits >= need) k.finish(true, acc01(avg(q))); }
        else lose();
      },
      update(dt) {
        if (flash) { flash.t += dt; if (flash.t > 0.3) flash = null; }
        if (cur) { cur.t += dt; if (cur.t > window_) lose(); } else if ((wait -= dt) <= 0) next();
      },
      draw(g, t) {
        rect(g, 0, 0, W, H, "#120f14");
        g.fillStyle = "#2a2230"; circ(g, 180, 26, 14, "#2a2230");
        g.beginPath(); g.moveTo(160, 44); g.lineTo(200, 44); g.lineTo(208, 108); g.lineTo(152, 108); g.closePath(); g.fill();
        line(g, 160, 48, 136, 92, "#2a2230", 9); line(g, 200, 48, 224, 92, "#2a2230", 9); line(g, 168, 108, 164, 144, "#2a2230", 10); line(g, 192, 108, 196, 144, "#2a2230", 10);
        for (const [x, y] of pts) circ(g, x, y, 3, C.line);
        if (cur) { const [x, y] = pts[cur.p], f = 1 - cur.t / window_; glow(g, x, y, 26, C.amber, 0.5); circ(g, x, y, 5 + f * 12, C.amber, false, 2); circ(g, x, y, 4, C.amber); }
        if (flash) circ(g, flash.x, flash.y, 6 + flash.t * 40, `rgba(79,209,122,${1 - flash.t / 0.3})`, false, 2);
        pips(g, hits, need, 300, 20); text(g, `오반응 ${miss}/${allow}`, 300, 36, C.dim, 9);
        text(g, "반사 반응점", 52, 16, C.dim, 9);
      },
    };
  },

  // a valve pours into the vessel with lag; stop so the level settles in the (drifting) band
  supply(k) {
    const d = k.d, bandH = 0.08 + d.zone * 0.22, drift = d.tier > 0.45;
    let b0 = rnd(0.42, 0.88 - bandH), level = 0, flow = 0, open = false, used = false, settle = 0;
    const lag = 3.5 + d.tier * 2, maxFlow = (0.32 + 0.12 * d.speed) / d.time;
    k.limit(7 * d.time);
    const band = (t) => (drift ? clamp(b0 + 0.06 * Math.sin(t * 1.1), 0.05, 0.95 - bandH) : b0);
    const vx = 230, vy = 18, vw = 80, vh = 118;
    const drops = [];
    return {
      down() { if (!used || open) { open = true; used = true; } },
      up() { open = false; },
      update(dt, t) {
        flow += ((open ? maxFlow : 0) - flow) * Math.min(1, dt * lag);
        level += flow * dt;
        if (flow > 0.01 && Math.random() < 0.6) drops.push({ x: vx + vw / 2 + rnd(-2, 2), y: 26, v: 0 });
        for (const p of drops) { p.v += 400 * dt; p.y += p.v * dt; }
        while (drops.length && drops[0].y > vy + vh * (1 - level)) drops.shift();
        if (level > 1) return k.finish(false);
        if (used && !open && flow < 0.004) {
          if ((settle += dt) > 0.25) { const b = band(t), c = b + bandH / 2; k.finish(level >= b && level <= b + bandH, acc01(1 - Math.abs(level - c) / (bandH / 2))); }
        } else settle = 0;
      },
      draw(g, t) {
        gridBg(g, 15);
        rect(g, 20, 14, vx + vw / 2 - 20, 8, C.steel); rect(g, vx + vw / 2 - 4, 14, 8, 14, C.steel);
        circ(g, 120, 18, 9, open ? C.green : C.red); text(g, open ? "OPEN" : "CLOSE", 120, 36, C.dim, 9);
        bar(g, 40, 118, 140, 6, flow / maxFlow, C.amber); text(g, "유량", 40, 108, C.dim, 9, "left");
        const b = band(t);
        rect(g, vx, vy, vw, vh, "#181822"); frame(g, vx, vy, vw, vh, C.line, 2);
        rect(g, vx + 2, vy + vh * (1 - level), vw - 4, vh * level, "rgba(216,160,74,0.85)");
        rect(g, vx + 2, vy + vh * (1 - level), vw - 4, 2, "#f4cc7a");
        rect(g, vx - 6, vy + vh * (1 - b - bandH), 4, vh * bandH, C.green); rect(g, vx + vw + 2, vy + vh * (1 - b - bandH), 4, vh * bandH, C.green);
        g.globalAlpha = 0.18; rect(g, vx, vy + vh * (1 - b - bandH), vw, vh * bandH, C.green); g.globalAlpha = 1;
        for (const p of drops) rect(g, p.x, p.y, 2, 4, "#f4cc7a");
      },
    };
  },

  // a dial needle swings; stop it inside the target arc (the phrase's % if it names one)
  dose(k) {
    const d = k.d, m = k.phrase.match(/(\d+)%/), target = m ? +m[1] : irnd(15, 85), tol = Math.round(2 + d.zone * 12);
    const wob = d.tier > 0.5; let ph = Math.random() * Math.PI * 2, v = 0;
    const spd = (1.1 + 0.9 * d.speed) / d.time;
    k.limit(6 * d.time);
    const cx = 180, cy = 128, R = 100, ang = (val) => Math.PI + (val / 100) * Math.PI;
    return {
      press() { const e = Math.abs(v - target); k.sfx(e <= tol ? "pe_success" : "pe_fail", 0.3); k.finish(e <= tol, acc01(1 - e / tol)); },
      update(dt, t) { ph += dt * spd * (wob ? 0.6 + 0.8 * Math.abs(Math.sin(t * 1.7)) : 1); v = 50 - 50 * Math.cos(ph); },
      draw(g) {
        rect(g, 0, 0, W, H, "#101018");
        g.lineWidth = 12; g.strokeStyle = "#1e1e2a"; g.beginPath(); g.arc(cx, cy, R, Math.PI, 0); g.stroke();
        g.strokeStyle = C.green; g.beginPath(); g.arc(cx, cy, R, ang(Math.max(0, target - tol)), ang(Math.min(100, target + tol))); g.stroke();
        for (let i = 0; i <= 10; i++) { const a = ang(i * 10); line(g, cx + Math.cos(a) * (R - 12), cy + Math.sin(a) * (R - 12), cx + Math.cos(a) * (R - 20), cy + Math.sin(a) * (R - 20), C.dim, 1); }
        const a = ang(v); line(g, cx, cy, cx + Math.cos(a) * (R + 4), cy + Math.sin(a) * (R + 4), C.amber, 3); circ(g, cx, cy, 6, C.amber);
        text(g, `${Math.round(v)}%`, cx, cy - 34, C.ink, 18); text(g, `목표 ${target}% ±${tol}`, cx, cy - 14, C.dim, 9);
      },
    };
  },

  // stitch along a crack: press on the start and drag along it; straying breaks the thread
  tissue(k) {
    const d = k.d, tol = 7 + d.zone * 20, allow = d.tier < 0.5 ? 2 : 1, n = k.cnt(4, 7);
    const pts = []; for (let i = 0; i < n; i++) pts.push({ x: 30 + (300 * i) / (n - 1), y: i === 0 || i === n - 1 ? rnd(55, 95) : rnd(30, 120) });
    const segs = []; let L = 0;
    for (let i = 0; i < n - 1; i++) { const a = pts[i], b = pts[i + 1], l = dist(a.x, a.y, b.x, b.y); segs.push({ a, b, l, s0: L }); L += l; }
    const at = (s) => { for (const sg of segs) if (s <= sg.s0 + sg.l) { const u = (s - sg.s0) / sg.l; return { x: sg.a.x + (sg.b.x - sg.a.x) * u, y: sg.a.y + (sg.b.y - sg.a.y) * u }; } return pts[n - 1]; };
    let s = 0, drag = false, miss = 0, devs = []; const jag = segs.map(() => [rnd(-3, 3), rnd(-3, 3)]);
    k.limit((3 + n * 0.7) * d.time);
    const proj = (x, y) => {
      let best = null;
      for (const sg of segs) {
        if (sg.s0 > s + 40 || sg.s0 + sg.l < s - 10) continue;
        const dx = sg.b.x - sg.a.x, dy = sg.b.y - sg.a.y, u = clamp(((x - sg.a.x) * dx + (y - sg.a.y) * dy) / (sg.l * sg.l));
        const ps = sg.s0 + u * sg.l; if (ps > s + 40) continue;
        const dd = dist(x, y, sg.a.x + dx * u, sg.a.y + dy * u);
        if (!best || dd < best.d) best = { d: dd, s: ps };
      }
      return best;
    };
    return {
      down(x, y) { const p = at(s); if (dist(x, y, p.x, p.y) <= tol + 6) drag = true; },
      up() { drag = false; },
      move(x, y) {
        if (!drag) return;
        const p = proj(x, y);
        if (!p || p.d > tol) { drag = false; k.sfx("pe_fail", 0.3); if (++miss > allow) k.finish(false); return; }
        devs.push(1 - p.d / tol);
        if (p.s > s) s = p.s;
        if (s >= L - 3) { k.sfx("pe_success", 0.3); k.finish(true, acc01(0.5 * avg(devs) + 0.5 * k.tacc()) * (1 - 0.15 * miss)); }
      },
      draw(g, t) {
        rect(g, 0, 0, W, H, C.flesh);
        for (let i = 0; i < 40; i++) rect(g, (i * 97) % W, (i * 53) % H, 2, 2, "#442e2e");
        g.lineWidth = 4; g.strokeStyle = "#7a2020"; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x + (jag[i - 1]?.[0] || 0), p.y + (jag[i - 1]?.[1] || 0)) : g.moveTo(p.x, p.y))); g.stroke();
        g.lineWidth = 2; g.strokeStyle = C.red; g.stroke();
        // stitches
        for (let q = 8; q < s; q += 12) { const p = at(q); line(g, p.x - 5, p.y - 5, p.x + 5, p.y + 5, C.ink, 2); line(g, p.x - 5, p.y + 5, p.x + 5, p.y - 5, C.ink, 2); }
        const p = at(s); circ(g, p.x, p.y, tol, "rgba(79,209,122,0.15)"); circ(g, p.x, p.y, 5, drag ? C.amber : C.green);
        circ(g, pts[n - 1].x, pts[n - 1].y, 4, C.ink, false, 2);
        text(g, `실 끊김 ${miss}/${allow}`, W - 40, 12, C.dim, 9);
      },
    };
  },

  // go/no-go: respond to the bell, ignore everything else (high tier: a red bell lure)
  condition(k) {
    const d = k.d, n = k.cnt(6, 9), on = (0.95 - 0.35 * d.tier) * d.time, gap = 0.32, allow = d.tier < 0.35 ? 1 : 0;
    const lure = d.tier > 0.5;
    const seq = []; let goes = 0;
    for (let i = 0; i < n; i++) { const go = i === n - 1 && goes < 3 ? true : Math.random() < 0.55; if (go) goes++; seq.push(go ? { go: true, kind: "bell", c: C.amber } : lure && Math.random() < 0.4 ? { go: false, kind: "bell", c: C.red } : { go: false, kind: pick(["circle", "square", "tri", "drop"]), c: pick([C.blue, C.purple, C.cyan]) }); }
    k.limit(n * (on + gap) + 1);
    let i = -1, ph = "gap", tt = 0, miss = 0, answered = false; const rts = [];
    const lose = () => { k.sfx("pe_fail", 0.3); if (++miss > allow) k.finish(false); };
    return {
      press() {
        if (ph === "show" && !answered) { answered = true; if (seq[i].go) { rts.push(tt / on); k.sfx("pe_success", 0.25); } else lose(); }
        else lose();
      },
      update(dt) {
        tt += dt;
        if (ph === "gap" && tt > gap) { i++; if (i >= n) return k.finish(true, acc01(1 - avg(rts, 0.5)) * (1 - 0.2 * miss)); ph = "show"; tt = 0; answered = false; }
        else if (ph === "show" && tt > on) { if (seq[i].go && !answered) lose(); ph = "gap"; tt = 0; }
      },
      draw(g) {
        rect(g, 0, 0, W, H, "#111118");
        frame(g, 130, 18, 100, 100, C.line, 2);
        if (ph === "show") { const s = seq[i]; glow(g, 180, 68, 60, s.c, 0.25); glyph(g, s.kind, 180, 68, 26, s.c); if (answered) frame(g, 130, 18, 100, 100, s.go ? C.green : C.red, 3); bar(g, 130, 122, 100, 4, 1 - tt / on, C.dim); }
        for (let j = 0; j < n; j++) circ(g, 180 + (j - (n - 1) / 2) * 12, 138, 3, j < i ? C.ink : j === i ? C.amber : C.line);
        glyph(g, "bell", 40, 50, 12, C.amber); text(g, "= 반응", 72, 50, C.dim, 9, "left");
        text(g, `실수 ${miss}/${allow}`, W - 40, 16, C.dim, 9);
      },
    };
  },

  // ------------------------------- 통찰 -------------------------------
  // vacuum the floor: hold to suck particles in a radius around the cursor
  dust(k) {
    const d = k.d, n = k.cnt(10, 18), R = 20 + d.zone * 34, flee = d.tier > 0.5;
    const ps = [...Array(n)].map(() => ({ x: rnd(20, W - 20), y: rnd(20, H - 20), vx: rnd(-1, 1) * 18 * d.speed / d.time, vy: rnd(-1, 1) * 12 * d.speed / d.time, s: rnd(2, 4), gone: false }));
    let suck = false, got = 0;
    k.limit((4 + n * 0.15) * d.time);
    return {
      down() { suck = true; }, up() { suck = false; },
      update(dt) {
        const m = k.mouse;
        for (const p of ps) {
          if (p.gone) continue;
          const dd = dist(p.x, p.y, m.x, m.y);
          if (suck && dd < R) { const f = 260 * (1 - dd / R) + 40; p.x += ((m.x - p.x) / (dd || 1)) * f * dt; p.y += ((m.y - p.y) / (dd || 1)) * f * dt; if (dd < 5) { p.gone = true; got++; k.sfx("ui_click", 0.12); } }
          else {
            if (flee && !suck && dd < R * 1.4 && m.inside) { p.vx += ((p.x - m.x) / (dd || 1)) * 120 * dt; p.vy += ((p.y - m.y) / (dd || 1)) * 120 * dt; }
            p.vx *= 0.995; p.vy *= 0.995; p.x += p.vx * dt; p.y += p.vy * dt;
            if (p.x < 8 || p.x > W - 8) p.vx *= -1; if (p.y < 8 || p.y > H - 12) p.vy *= -1;
            p.x = clamp(p.x, 8, W - 8); p.y = clamp(p.y, 8, H - 12);
          }
        }
        if (got >= n) k.finish(true, acc01(k.tacc()));
      },
      draw(g, t) {
        for (let y = 0; y < H; y += 30) for (let x = 0; x < W; x += 30) rect(g, x, y, 29, 29, (x / 30 + y / 30) % 2 ? "#15151d" : "#181821");
        for (const p of ps) if (!p.gone) { rect(g, p.x - p.s / 2 + 1, p.y - p.s / 2 + 2, p.s, p.s, "#0a0a0e"); rect(g, p.x - p.s / 2, p.y - p.s / 2, p.s, p.s, "#9a8a6a"); }
        const m = k.mouse;
        if (m.inside) { g.setLineDash([4, 4]); g.lineDashOffset = -t * 30; circ(g, m.x, m.y, R, suck ? C.cyan : C.line, false, suck ? 2 : 1); g.setLineDash([]); if (suck) glow(g, m.x, m.y, R, C.cyan, 0.18); }
        text(g, `${got}/${n}`, W - 26, 12, C.dim, 9);
      },
    };
  },

  // aim a mirror (it turns with lag) so the reflected beam stays on a moving sensor
  light(k) {
    const d = k.d, sw = 14 + d.zone * 44, need = 1.6, sp = (0.5 + 0.5 * d.speed) / d.time;
    const mx = 180, my = H - 22; let a = -Math.PI / 2, prog = 0, inT = 0;
    k.limit(6 * d.time);
    const sensorX = (t) => W / 2 + (W / 2 - 40) * Math.sin(t * sp + 0.6) * (d.tier > 0.5 ? (0.7 + 0.3 * Math.sin(t * 2.3)) : 1);
    return {
      update(dt, t) {
        const m = k.mouse, want = m.inside ? Math.atan2(Math.min(m.y, my - 8) - my, m.x - mx) : a;
        const turn = (2.6 - d.tier) * dt; let diff = want - a; while (diff > Math.PI) diff -= 2 * Math.PI; while (diff < -Math.PI) diff += 2 * Math.PI;
        a += clamp(diff, -turn, turn); a = clamp(a, -Math.PI + 0.25, -0.25);
        const hx = mx + Math.cos(a) * ((my - 14) / -Math.sin(a)), sx = sensorX(t);
        const hit = Math.abs(hx - sx) <= sw / 2; this.hit = hit; this.hx = hx;
        if (hit) { prog += dt; inT += dt; } else prog = Math.max(0, prog - dt * 0.6);
        if (prog >= need) k.finish(true, acc01(need / Math.max(need, t) + 0.2));
      },
      draw(g, t) {
        rect(g, 0, 0, W, H, "#0c0c12");
        const sx = sensorX(t);
        rect(g, 0, 10, W, 4, "#1e1e2a"); rect(g, sx - sw / 2, 8, sw, 8, this.hit ? C.green : C.steel); if (this.hit) glow(g, sx, 12, 40, C.green, 0.35);
        // lamp + incoming beam
        rect(g, 8, my - 8, 14, 16, C.steel); glow(g, 22, my, 30, C.amber, 0.4);
        line(g, 22, my, mx, my, "rgba(240,180,41,0.8)", 2);
        const hx = this.hx ?? mx; line(g, mx, my, hx, 14, "rgba(240,180,41,0.9)", 2); glow(g, hx, 14, 18, C.amber, 0.3);
        const ma = (a + Math.PI) / 2 + Math.PI / 2; // mirror surface angle (bisector)
        line(g, mx - Math.cos(ma) * 16, my - Math.sin(ma) * 16, mx + Math.cos(ma) * 16, my + Math.sin(ma) * 16, C.cyan, 4);
        rect(g, mx - 3, my, 6, 16, C.steel);
        bar(g, 250, H - 14, 100, 5, prog / need, C.green); text(g, "조도 유지", 250, H - 24, C.dim, 9, "left");
      },
    };
  },

  // the abnormality walks a path on a 3x3 grid; repeat it (sometimes in reverse)
  pattern(k) {
    const d = k.d, len = k.cnt(3, 5), rev = d.tier > 0.5 && k.chance(0.5);
    if (rev) k.help("이동 경로를 기억했다가 <b>역순으로</b> 클릭");
    const path = [irnd(0, 8)];
    while (path.length < len) { const c = path[path.length - 1], nb = [c - 3, c + 3, c % 3 ? c - 1 : -1, c % 3 < 2 ? c + 1 : -1].filter((x) => x >= 0 && x < 9 && !path.includes(x)); if (!nb.length) break; path.push(pick(nb)); }
    const want = rev ? [...path].reverse() : path;
    const step = 0.55 * d.time / d.speed, showT = step * (path.length + 0.6);
    let ph = "show", inStart = 0, i = 0; const lit = new Map();
    const cell = (c) => ({ x: 120 + (c % 3) * 42, y: 12 + Math.floor(c / 3) * 42 });
    k.limit(showT + (1.6 + len * 0.8) * d.time);
    return {
      down(x, y) {
        if (ph !== "input") return;
        for (let c = 0; c < 9; c++) { const p = cell(c); if (x >= p.x && x < p.x + 38 && y >= p.y && y < p.y + 38) {
          lit.set(c, 0.25);
          if (c !== want[i]) { k.sfx("pe_fail", 0.3); return k.finish(false); }
          k.sfx("pe_success", 0.2); if (++i >= want.length) k.finish(true, acc01(1 - (k.t - inStart) / ((1.6 + len * 0.8) * d.time)));
          return;
        } }
      },
      update(dt, t) { for (const [c, v] of lit) { if (v - dt <= 0) lit.delete(c); else lit.set(c, v - dt); } if (ph === "show" && t > showT) { ph = "input"; inStart = t; } },
      draw(g, t) {
        rect(g, 0, 0, W, H, "#101016");
        for (let c = 0; c < 9; c++) { const p = cell(c); rect(g, p.x, p.y, 38, 38, lit.has(c) ? "#2e5a3e" : "#1b1b25"); frame(g, p.x, p.y, 38, 38, C.line); }
        if (ph === "show") {
          const f = t / step, n = Math.min(path.length - 1, Math.floor(f)), u = clamp(f - n);
          for (let j = 0; j < n; j++) { const a = cell(path[j]), b = cell(path[j + 1]); line(g, a.x + 19, a.y + 19, b.x + 19, b.y + 19, "rgba(160,112,216,0.6)", 3); }
          const a = cell(path[n]), b = cell(path[Math.min(path.length - 1, n + 1)]);
          const x = a.x + 19 + (b.x - a.x) * (n < path.length - 1 ? u : 0), y = a.y + 19 + (b.y - a.y) * (n < path.length - 1 ? u : 0);
          glow(g, x, y, 22, C.purple, 0.6); circ(g, x, y, 7, C.purple);
          text(g, "관찰 중…", 60, 70, C.dim, 10);
        } else { text(g, rev ? "역순 입력" : "순서 입력", 60, 64, rev ? C.amber : C.ink, 10); pips(g, i, want.length, 60, 82, C.purple); }
      },
    };
  },

  // connect numbered nodes in order (high tier: numbers fade, remember them)
  trace(k) {
    const d = k.d, n = k.cnt(5, 8), allow = d.tier < 0.4 ? 1 : 0, mem = d.tier > 0.55;
    const nodes = []; let guard = 0;
    while (nodes.length < n && guard++ < 500) { const p = { x: rnd(24, W - 24), y: rnd(20, H - 20) }; if (nodes.every((q) => dist(p.x, p.y, q.x, q.y) > 42)) nodes.push(p); }
    const hideAt = mem ? (1.1 + 0.25 * n) * d.time : Infinity;
    if (mem) k.help("번호를 외워 두세요 — 곧 사라집니다. 순서대로 이어 사고 과정을 재구성");
    let i = 0, miss = 0, bad = null;
    k.limit((2.2 + n * 0.65) * d.time + (mem ? hideAt : 0));
    return {
      down(x, y) {
        const hit = nodes.findIndex((p) => dist(x, y, p.x, p.y) < 13);
        if (hit < 0) return;
        if (hit === i) { i++; k.sfx("pe_success", 0.2); if (i >= nodes.length) k.finish(true, acc01(k.tacc()) * (1 - 0.2 * miss)); }
        else if (hit > i) { bad = { p: hit, t: 0.3 }; k.sfx("pe_fail", 0.3); if (++miss > allow) k.finish(false); }
      },
      update(dt) { if (bad && (bad.t -= dt) <= 0) bad = null; },
      draw(g, t) {
        gridBg(g, 18);
        for (let j = 1; j < i; j++) line(g, nodes[j - 1].x, nodes[j - 1].y, nodes[j].x, nodes[j].y, C.cyan, 2);
        if (i > 0 && i < nodes.length && k.mouse.inside) { g.setLineDash([3, 4]); line(g, nodes[i - 1].x, nodes[i - 1].y, k.mouse.x, k.mouse.y, "rgba(79,200,208,0.5)", 1); g.setLineDash([]); }
        nodes.forEach((p, j) => {
          const done = j < i;
          circ(g, p.x, p.y, 11, done ? "#1f4a50" : bad?.p === j ? "#5a2020" : "#1e1e2a"); circ(g, p.x, p.y, 11, done ? C.cyan : C.line, false, 2);
          if (done || t < hideAt) text(g, String(j + 1), p.x, p.y + 1, done ? C.cyan : C.ink, 11);
          else text(g, "?", p.x, p.y + 1, C.dim, 10);
        });
        text(g, `오류 ${miss}/${allow}`, W - 34, 10, C.dim, 9);
      },
    };
  },

  // rotate pipe tiles so power flows from the source (left) to the device (right)
  panel(k) {
    const d = k.d, cols = d.tier > 0.5 ? 5 : 4, rows = 3, N = 1, E = 2, S = 4, Wd = 8;
    const rot = (m) => ((m << 1) | (m >> 3)) & 15, opp = { 1: 4, 2: 8, 4: 1, 8: 2 };
    const r0 = irnd(0, rows - 1), r1 = irnd(0, rows - 1);
    // random walk path from (0,r0) to (cols-1,r1)
    let path = null;
    for (let tries = 0; tries < 200 && !path; tries++) {
      const p = [[0, r0]], seen = new Set(["0," + r0]);
      while (p.length < 40) {
        const [x, y] = p[p.length - 1]; if (x === cols - 1 && y === r1) { path = p; break; }
        const nb = [[x + 1, y], [x, y - 1], [x, y + 1], [x - 1, y]].filter(([a, b]) => a >= 0 && a < cols && b >= 0 && b < rows && !seen.has(a + "," + b));
        if (!nb.length) break;
        const w = nb.map(([a]) => (a > x ? 3 : 1)), tot = w.reduce((s, v) => s + v, 0); let r = Math.random() * tot, c = nb[0];
        for (let j = 0; j < nb.length; j++) { r -= w[j]; if (r <= 0) { c = nb[j]; break; } }
        p.push(c); seen.add(c[0] + "," + c[1]);
      }
    }
    const tiles = [...Array(rows)].map(() => [...Array(cols)].map(() => pick([5, 10, 3, 6, 12, 9])));
    const dirTo = (a, b) => (b[0] > a[0] ? E : b[0] < a[0] ? Wd : b[1] > a[1] ? S : N);
    path.forEach((c, j) => { const prev = j === 0 ? [c[0] - 1, c[1]] : path[j - 1], next = j === path.length - 1 ? [c[0] + 1, c[1]] : path[j + 1]; tiles[c[1]][c[0]] = dirTo(c, prev) | dirTo(c, next); });
    const onPath = new Set(path.map((c) => c[0] + "," + c[1]));
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { let r = irnd(0, 3); while (r--) tiles[y][x] = rot(tiles[y][x]); }
    const powered = () => {
      const on = new Set(); if (!(tiles[r0][0] & Wd)) return { on, ok: false };
      const st = [[0, r0]]; on.add("0," + r0); let ok = false;
      while (st.length) { const [x, y] = st.pop(), m = tiles[y][x]; if (x === cols - 1 && y === r1 && m & E) ok = true;
        for (const [dd, dx, dy] of [[N, 0, -1], [E, 1, 0], [S, 0, 1], [Wd, -1, 0]]) { const a = x + dx, b = y + dy; if (!(m & dd) || a < 0 || a >= cols || b < 0 || b >= rows) continue; if (!(tiles[b][a] & opp[dd]) || on.has(a + "," + b)) continue; on.add(a + "," + b); st.push([a, b]); } }
      return { on, ok };
    };
    if (powered().ok) { const [x, y] = path[0]; tiles[y][x] = rot(tiles[y][x]); }
    const ts = 38, ox = (W - cols * ts) / 2, oy = (H - rows * ts) / 2;
    let state = powered(), moves = 0;
    k.limit((5 + (cols - 4) * 3 + path.length * 0.5) * d.time);
    return {
      down(x, y) {
        const cx = Math.floor((x - ox) / ts), cy = Math.floor((y - oy) / ts);
        if (cx < 0 || cx >= cols || cy < 0 || cy >= rows) return;
        tiles[cy][cx] = rot(tiles[cy][cx]); moves++; k.sfx("ui_click", 0.25); state = powered();
        if (state.ok) { k.sfx("pe_success", 0.35); k.finish(true, acc01(0.6 * k.tacc() + 0.4 * clamp(path.length * 1.2 / moves))); }
      },
      draw(g) {
        rect(g, 0, 0, W, H, "#101016");
        rect(g, ox - 22, oy + r0 * ts + ts / 2 - 9, 18, 18, C.amber); text(g, "⚡", ox - 13, oy + r0 * ts + ts / 2, "#101016", 10);
        rect(g, ox + cols * ts + 4, oy + r1 * ts + ts / 2 - 9, 18, 18, state.ok ? C.green : C.steel);
        for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
          const px = ox + x * ts, py = oy + y * ts, m = tiles[y][x], lit = state.on.has(x + "," + y), c = lit ? C.green : "#6a6c7c", cx = px + ts / 2, cy = py + ts / 2;
          rect(g, px + 1, py + 1, ts - 2, ts - 2, "#1b1b25");
          if (m & N) line(g, cx, cy, cx, py + 1, c, 6); if (m & S) line(g, cx, cy, cx, py + ts - 1, c, 6);
          if (m & E) line(g, cx, cy, px + ts - 1, cy, c, 6); if (m & Wd) line(g, cx, cy, px + 1, cy, c, 6);
          circ(g, cx, cy, 4, c);
        }
        if (onPath.size === 0) text(g, "?", 10, 10);
      },
    };
  },

  // find the one that differs (shape / colour / orientation, harder at higher tiers)
  oddone(k) {
    const d = k.d, n = d.tier < 0.3 ? 9 : d.tier < 0.6 ? 12 : 15, cols = n === 9 ? 3 : n === 12 ? 4 : 5, rows = n / cols;
    const mode = d.tier < 0.3 ? "shape" : pick(d.tier < 0.6 ? ["shape", "color", "rot"] : ["color", "rot", "rot"]);
    const kinds = shuffle(["circle", "square", "diamond", "tri", "star", "cross", "heart", "drop"]);
    const base = mode === "rot" ? pick(["tri", "heart", "drop", "bell"]) : kinds[0], col = pick([C.amber, C.cyan, C.purple, C.green]);
    const odd = irnd(0, n - 1), cw = 34, ox = (W - cols * cw) / 2, oy = (H - rows * cw) / 2 + 2;
    const shade = (hex, f) => { const v = parseInt(hex.slice(1), 16), r = (v >> 16) & 255, g2 = (v >> 8) & 255, b = v & 255; return `rgb(${clamp(r * f, 0, 255) | 0},${clamp(g2 * f, 0, 255) | 0},${clamp(b * f, 0, 255) | 0})`; };
    const items = [...Array(n)].map((_, i) => ({ kind: i === odd && mode === "shape" ? kinds[1] : base, c: i === odd && mode === "color" ? shade(col, 1 - (0.35 - d.tier * 0.15)) : col, r: (i === odd && mode === "rot" ? Math.PI : 0) + rnd(-0.18, 0.18) * (mode === "rot" ? 0.5 : 1), bob: Math.random() * 6 }));
    k.limit((2.6 + d.zone * 3 + n * 0.08) * d.time);
    let wrong = -1;
    return {
      down(x, y) { const cx = Math.floor((x - ox) / cw), cy = Math.floor((y - oy) / cw); if (cx < 0 || cx >= cols || cy < 0 || cy >= rows) return; const i = cy * cols + cx; if (i === odd) { k.sfx("pe_success", 0.3); k.finish(true, acc01(k.tacc())); } else { wrong = i; k.sfx("pe_fail", 0.3); k.finish(false); } },
      draw(g, t) {
        rect(g, 0, 0, W, H, "#101016");
        items.forEach((it, i) => { const x = ox + (i % cols) * cw + cw / 2, y = oy + Math.floor(i / cols) * cw + cw / 2 + Math.sin(t * 2 + it.bob) * 1; rect(g, x - 15, y - 15, 30, 30, i === wrong ? "#3a1a1a" : "#181822"); glyph(g, it.kind, x, y, 10, it.c, it.r); });
      },
    };
  },

  // ------------------------------- 애착 -------------------------------
  // keep a turbulent mood orb inside the calm band (which drifts); history scrolls on the right
  emotion(k) {
    const d = k.d, bh = 0.14 + d.zone * 0.5, need = 1.6;
    let y = 0.3, v = 0, up = false, prog = 0, noise = 0; const hist = [];
    k.limit(6 * d.time);
    const band = (t) => clamp(0.5 + 0.28 * Math.sin(t * 0.9 * d.speed / d.time) + 0.08 * Math.sin(t * 2.7), bh / 2, 1 - bh / 2);
    return {
      down() { up = true; }, up() { up = false; },
      update(dt, t) {
        noise += (rnd(-1, 1) * 3 - noise) * dt * 2;
        v += ((up ? 2.2 : -1.9) + noise * d.tier) * dt; v *= Math.pow(0.15, dt); y = clamp(y + v * dt);
        if (y <= 0 || y >= 1) v = 0;
        const c = band(t), inside = Math.abs(y - c) <= bh / 2; this.inside = inside;
        prog = inside ? prog + dt : Math.max(0, prog - dt * 0.5);
        hist.push({ y, inside }); if (hist.length > 220) hist.shift();
        if (prog >= need) k.finish(true, acc01(need / Math.max(need, t) + 0.15));
      },
      draw(g, t) {
        rect(g, 0, 0, W, H, "#101018");
        const tx = 24, ty = 12, th = H - 24, c = band(t);
        const gr = g.createLinearGradient(0, ty, 0, ty + th); gr.addColorStop(0, "#5a2030"); gr.addColorStop(0.5, "#202030"); gr.addColorStop(1, "#1a2a4a");
        g.fillStyle = gr; g.fillRect(tx, ty, 18, th);
        rect(g, tx - 3, ty + th * (1 - c - bh / 2), 24, th * bh, this.inside ? "rgba(79,209,122,0.45)" : "rgba(79,209,122,0.22)");
        circ(g, tx + 9, ty + th * (1 - y), 7, this.inside ? C.green : C.ink); glow(g, tx + 9, ty + th * (1 - y), 18, this.inside ? C.green : C.red, 0.3);
        text(g, "흥분", tx + 34, ty + 4, C.dim, 9, "left"); text(g, "침체", tx + 34, ty + th - 4, C.dim, 9, "left");
        g.lineWidth = 2; g.beginPath(); hist.forEach((h, i) => { const x = 80 + i * 1.2, yy = ty + th * (1 - h.y); i ? g.lineTo(x, yy) : g.moveTo(x, yy); }); g.strokeStyle = C.purple; g.stroke();
        bar(g, 250, H - 14, 100, 5, prog / need, C.green);
      },
    };
  },

  // the abnormality shows a reaction (icon + colour); choose the action card that matches it
  prefer(k) {
    const d = k.d, n = k.cnt(3, 5), both = d.tier > 0.45, mem = d.tier > 0.6 && k.chance(0.6);
    const icons = shuffle(["heart", "drop", "star", "diamond", "circle"]), cols = shuffle([C.red, C.cyan, C.amber, C.purple, C.green]);
    const acts = shuffle(["가까이 앉기", "말 걸기", "물건 건네기", "조용히 기다리기", "눈 맞추기", "노래 들려주기", "쓰다듬기"]);
    const want = { i: icons[0], c: cols[0] };
    const cards = [{ i: want.i, c: want.c, ok: true }];
    while (cards.length < n) {
      const c = both ? (Math.random() < 0.5 ? { i: want.i, c: pick(cols.slice(1)) } : { i: pick(icons.slice(1)), c: want.c }) : { i: icons[cards.length], c: cols[cards.length] };
      if (!cards.some((x) => x.i === c.i && x.c === c.c)) cards.push(c);
    }
    const order = shuffle(cards.map((_, i) => i)), cw = Math.min(80, (W - 20) / n - 6), ox = (W - order.length * (cw + 6) + 6) / 2;
    if (mem) k.help("반응을 잘 봐 두세요 — 곧 가려집니다");
    k.limit((2.6 + n * 0.4) * d.time + (mem ? 1 : 0));
    return {
      down(x, y) {
        if (y < 72) return;
        const j = Math.floor((x - ox) / (cw + 6)); if (j < 0 || j >= order.length) return;
        const c = cards[order[j]]; k.sfx(c.ok ? "pe_success" : "pe_fail", 0.3); k.finish(!!c.ok, acc01(k.tacc()));
      },
      draw(g, t) {
        rect(g, 0, 0, W, H, "#111118");
        frame(g, 140, 6, 80, 58, C.line, 2); text(g, "환상체 반응", 180, 14, C.dim, 9);
        if (!mem || t < 1.0 * d.time) { glow(g, 180, 40, 30, want.c, 0.3); glyph(g, want.i, 180, 40, 14, want.c); } else text(g, "?", 180, 40, C.dim, 18);
        order.forEach((ci, j) => { const c = cards[ci], x = ox + j * (cw + 6), hov = k.mouse.inside && k.mouse.y > 72 && k.mouse.x >= x && k.mouse.x < x + cw;
          rect(g, x, 76, cw, 62, hov ? "#24243a" : "#1a1a26"); frame(g, x, 76, cw, 62, hov ? C.ink : C.line); glyph(g, c.i, x + cw / 2, 98, 9, c.c); text(g, acts[j], x + cw / 2, 124, C.ink, 9); });
      },
    };
  },

  // rhythm lane: beats travel to the heart; press as each one lands (high tier: syncopation)
  heartbeat(k) {
    const d = k.d, n = k.cnt(4, 6), per = (0.72 - 0.12 * d.tier) * d.time, win = (0.05 + d.zone * 0.2) * Math.sqrt(d.time), sync = d.tier > 0.5;
    const allow = d.tier < 0.3 ? 2 : 1, travel = 1.4 * d.time / d.speed, hx = 50, ly = 80;
    const notes = []; let tt = travel + 0.4;
    for (let i = 0; i < n; i++) { notes.push({ at: tt, hit: false, gone: false }); tt += sync && Math.random() < 0.4 ? per / 2 : per; }
    k.limit(tt + 0.6);
    let miss = 0, pulse = 0; const q = [];
    const lose = () => { k.sfx("pe_fail", 0.25); if (++miss > allow) k.finish(false); };
    return {
      press() {
        let best = null, bd = 1e9; for (const nt of notes) if (!nt.hit && !nt.gone) { const dd = Math.abs(k.t - nt.at); if (dd < bd) { bd = dd; best = nt; } }
        if (best && bd <= win) { best.hit = true; q.push(1 - bd / win); pulse = 1; k.sfx("pe_success", 0.3); } else lose();
      },
      update(dt, t) {
        pulse = Math.max(0, pulse - dt * 4);
        for (const nt of notes) if (!nt.hit && !nt.gone && t > nt.at + win) { nt.gone = true; lose(); }
        if (notes.every((nt) => nt.hit || nt.gone)) k.finish(notes.filter((x) => x.hit).length >= n - allow, acc01(avg(q)) * (1 - 0.15 * miss));
      },
      draw(g, t) {
        rect(g, 0, 0, W, H, "#140f16");
        rect(g, hx, ly - 14, W - hx, 28, "#1e1824"); line(g, hx, ly - 14, W, ly - 14, C.line, 1); line(g, hx, ly + 14, W, ly + 14, C.line, 1);
        const s = 18 + pulse * 6; glow(g, hx, ly, 40, C.red, 0.25 + pulse * 0.4); glyph(g, "heart", hx, ly, s, pulse ? "#ff7a6a" : C.red); circ(g, hx, ly, s + 6, "rgba(232,87,74,0.5)", false, 1);
        for (const nt of notes) { if (nt.hit || nt.gone) continue; const x = hx + (nt.at - t) / travel * (W - hx); if (x < W + 10) glyph(g, "heart", x, ly, 7, C.ink); }
        text(g, `놓침 ${miss}/${allow}`, W - 40, 16, C.dim, 9); text(g, "교감 박동", 90, 16, C.dim, 9);
      },
    };
  },

  // breathing: your ring grows while held and shrinks when released; keep it on the abnormality's breath ring
  breath(k) {
    const d = k.d, tol = 5 + d.zone * 16, need = 2.2, irr = d.tier > 0.5;
    let r = 24, held = false, prog = 0, tgt = 30, ph = 0, perHalf = (1.5 - 0.3 * d.tier) * d.time / d.speed, inT = 0;
    k.limit(8 * d.time);
    const cx = 180, cy = 75;
    return {
      down() { held = true; }, up() { held = false; },
      update(dt, t) {
        ph += dt / perHalf; if (ph >= 2) { ph -= 2; if (irr) perHalf = (1.5 - 0.3 * d.tier) * d.time / d.speed * rnd(0.7, 1.3); }
        tgt = 24 + 34 * (0.5 - 0.5 * Math.cos(Math.PI * ph));
        r = clamp(r + (held ? 40 : -40) * dt, 14, 66);
        const ok = Math.abs(r - tgt) <= tol; this.ok = ok;
        if (ok) { prog += dt; inT += dt; } else prog = Math.max(0, prog - dt * 0.5);
        if (prog >= need) k.finish(true, acc01(inT / t + 0.1));
      },
      draw(g, t) {
        rect(g, 0, 0, W, H, "#0f1218");
        glow(g, cx, cy, tgt + 20, C.cyan, 0.15);
        circ(g, cx, cy, tgt + tol, "rgba(79,200,208,0.12)"); circ(g, cx, cy, Math.max(0, tgt - tol), "#0f1218");
        circ(g, cx, cy, tgt, C.cyan, false, 2);
        circ(g, cx, cy, r, this.ok ? C.green : C.ink, false, 3);
        text(g, ph < 1 ? "들숨 ▲" : "날숨 ▼", cx, 10, C.dim, 10);
        bar(g, 250, H - 14, 100, 5, prog / need, C.green); text(g, "호흡 동조", 250, H - 24, C.dim, 9, "left");
      },
    };
  },

  // approach with your hand slowly; fast movement makes it flinch and costs trust
  approach(k) {
    const d = k.d, R = 16 + d.zone * 30, maxV = 90 + d.zone * 220, need = 1.2, drift = d.tier > 0.4;
    let hx = 20, hy = H / 2, sp = 0, trust = 1, prog = 0, shake = 0, entered = false;
    k.limit(7 * d.time);
    const pos = (t) => (drift ? { x: 230 + 40 * Math.sin(t * 0.7), y: 75 + 22 * Math.sin(t * 1.1) } : { x: 240, y: 75 });
    return {
      update(dt, t) {
        const m = k.mouse; if (m.inside) entered = true;
        const nx = entered ? m.x : hx, ny = entered ? m.y : hy;
        const v = dist(nx, ny, hx, hy) / Math.max(dt, 1e-3); sp = sp * 0.8 + v * 0.2; hx = nx; hy = ny;
        const p = pos(t), near = dist(hx, hy, p.x, p.y) < 80;
        if (near && sp > maxV) { trust = Math.max(0, trust - dt * 1.6); shake = 0.3; prog = Math.max(0, prog - dt * 2); }
        shake = Math.max(0, shake - dt);
        const inside = dist(hx, hy, p.x, p.y) <= R && sp <= maxV; this.inside = inside;
        if (inside) prog += dt; else prog = Math.max(0, prog - dt * 0.3);
        if (trust <= 0) return k.finish(false);
        if (prog >= need) k.finish(true, acc01(trust * 0.6 + 0.4 * k.tacc()));
      },
      draw(g, t) {
        rect(g, 0, 0, W, H, "#0e0e14");
        const p = pos(t), sx = shake ? rnd(-3, 3) : 0;
        glow(g, p.x + sx, p.y, 60, C.amber, 0.25); circ(g, p.x + sx, p.y, R, this.inside ? "rgba(79,209,122,0.2)" : "rgba(240,180,41,0.08)"); circ(g, p.x + sx, p.y, R, this.inside ? C.green : C.line, false, 1);
        rect(g, p.x + sx - 2, p.y - 22, 4, 36, "#e8e0c8"); rect(g, p.x + sx - 12, p.y - 12, 24, 4, "#e8e0c8"); circ(g, p.x + sx, p.y - 2, 5, "#d8d0b8");
        // hand
        g.fillStyle = sp > maxV ? C.red : C.ink; g.beginPath(); g.arc(hx, hy, 6, 0, Math.PI * 2); g.fill(); for (let f = -2; f <= 2; f++) rect(g, hx - 6, hy + f * 3 - 1, -6, 2, sp > maxV ? C.red : C.ink);
        bar(g, 14, 12, 90, 5, trust, C.amber); text(g, "신뢰", 14, 24, C.dim, 9, "left");
        bar(g, 250, H - 14, 100, 5, prog / need, C.green);
      },
    };
  },

  // words of the sentence float as chips; say them in order (high tier: decoy words, drifting)
  dialogue(k) {
    const d = k.d, words = k.phrase.split(/\s+/), dec = d.tier > 0.45 ? (d.tier > 0.7 ? 2 : 1) : 0, allow = d.tier < 0.3 ? 1 : 0;
    const pool = Object.values(GROUPS).flat().join(" ").split(/\s+/).filter((w) => !words.includes(w));
    const chips = shuffle([...words.map((w, i) => ({ word: w, i })), ...[...Array(dec)].map(() => ({ word: pick(pool), i: -1 }))]);
    const placed = [];
    for (const c of chips) {
      const pw = c.word.length * 11 + 16; let spot = null;
      for (let tries = 0; tries < 80 && !spot; tries++) {
        const x = rnd(10, W - 10 - pw), y = rnd(52, H - 28);
        if (placed.every((p) => x + pw < p.x - 6 || x > p.x + p.pw + 6 || y + 20 < p.y - 4 || y > p.y + 24)) spot = { x, y };
      }
      spot = spot || { x: rnd(10, W - 10 - pw), y: rnd(52, H - 28) };
      placed.push({ ...c, ...spot, pw, vx: rnd(-8, 8), vy: rnd(-5, 5), gone: false, bad: 0 });
    }
    const said = []; let i = 0, miss = 0;
    const hit = (p, x, y) => x >= p.x && x <= p.x + p.pw && y >= p.y && y <= p.y + 20;
    k.limit((2.4 + words.length * 0.9 + dec * 0.6) * d.time);
    return {
      down(x, y) {
        const c = placed.find((p) => !p.gone && hit(p, x, y)); if (!c) return;
        if (c.i === i) { c.gone = true; said.push(c.word); i++; k.sfx("pe_success", 0.2); if (i >= words.length) k.finish(true, acc01(k.tacc()) * (1 - 0.2 * miss)); }
        else { k.sfx("pe_fail", 0.3); c.bad = 0.3; if (++miss > allow) k.finish(false); }
      },
      update(dt) {
        for (const p of placed) {
          if (d.tier > 0.5) {
            p.x += p.vx * dt; p.y += p.vy * dt;
            if (p.x < 6 || p.x > W - 6 - p.pw) { p.vx *= -1; p.x = clamp(p.x, 6, W - 6 - p.pw); }
            if (p.y < 50 || p.y > H - 26) { p.vy *= -1; p.y = clamp(p.y, 50, H - 26); }
          }
          if (p.bad) p.bad = Math.max(0, p.bad - dt);
        }
      },
      draw(g) {
        rect(g, 0, 0, W, H, "#101016");
        rect(g, 10, 8, W - 20, 30, "#1c1c28"); frame(g, 10, 8, W - 20, 30, C.line);
        g.fillStyle = "#1c1c28"; g.beginPath(); g.moveTo(40, 37); g.lineTo(54, 37); g.lineTo(42, 46); g.fill();
        text(g, said.join(" ") || "…", 20, 23, C.amber, 11, "left");
        for (const p of placed) {
          if (p.gone) continue;
          const hov = k.mouse.inside && hit(p, k.mouse.x, k.mouse.y);
          rect(g, p.x, p.y, p.pw, 20, p.bad ? "#4a1a1a" : hov ? "#2a2a3e" : "#20202e"); frame(g, p.x, p.y, p.pw, 20, hov ? C.ink : C.line);
          text(g, p.word, p.x + p.pw / 2, p.y + 10, C.ink, 11);
        }
        if (allow) text(g, `실수 ${miss}/${allow}`, W - 40, 48, C.dim, 9);
      },
    };
  },

  // ------------------------------- 억압 -------------------------------
  // tug of war: mash to push the containment field; the abnormality surges back
  reinforce(k) {
    const d = k.d, push = 0.06 + d.zone * 0.06;
    let x = 0.45, surge = 0, sparks = [];
    k.limit(6 * d.time);
    return {
      press() { x += push; k.sfx("swing", 0.12); for (let i = 0; i < 4; i++) sparks.push({ x: 0, y: 0, vx: rnd(-80, 80), vy: rnd(-90, 30), t: 0.35 }); if (x >= 1) k.finish(true, acc01(k.tacc() + 0.1)); },
      update(dt, t) {
        surge = Math.max(0, surge - dt); if (Math.random() < dt * (0.5 + d.tier)) surge = rnd(0.25, 0.6);
        x -= (0.06 + 0.07 * d.speed + (surge ? 0.22 * d.tier + 0.1 : 0)) / d.time * dt;
        for (const s of sparks) { s.t -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 260 * dt; } sparks = sparks.filter((s) => s.t > 0);
        if (x <= 0) k.finish(false);
      },
      draw(g, t) {
        rect(g, 0, 0, W, H, "#100c16");
        const y = 75, px = 20 + x * (W - 40);
        const gl = g.createLinearGradient(20, 0, px, 0); gl.addColorStop(0, "#3a1a4a"); gl.addColorStop(1, C.purple); g.fillStyle = gl; g.fillRect(20, y - 10, px - 20, 20);
        const gr = g.createLinearGradient(px, 0, W - 20, 0); gr.addColorStop(0, C.cyan); gr.addColorStop(1, "#12333a"); g.fillStyle = gr; g.fillRect(px, y - 10, W - 20 - px, 20);
        glow(g, px, y, 34 + (surge ? 10 : 0), "#ffffff", 0.5); rect(g, px - 2, y - 18, 4, 36, "#fff");
        for (const s of sparks) rect(g, px + s.x, y + s.y, 2, 2, C.ink);
        text(g, "환상체", 34, y - 26, C.purple, 9, "left"); text(g, "억지력", W - 34, y - 26, C.cyan, 9, "right");
        if (surge) text(g, "역류!", px, y + 30, C.red, 10);
        rect(g, W - 24, y - 16, 4, 32, C.cyan);
      },
    };
  },

  // concentric lock rings rotate; press when the current ring's gap is under the top notch
  seal(k) {
    const d = k.d, n = k.cnt(2, 3), win = (0.12 + d.zone * 0.4), allow = d.tier < 0.4 ? 1 : 0;
    const rings = [...Array(n)].map((_, i) => ({ r: 58 - i * 16, a: rnd(0, Math.PI * 2), sp: (i % 2 ? -1 : 1) * rnd(1.4, 2.0) * d.speed / d.time, lock: false }));
    let cur = 0, miss = 0; const q = [];
    const cx = 180, cy = 75, top = -Math.PI / 2;
    const off = (a) => { let x = (a - top) % (Math.PI * 2); if (x > Math.PI) x -= Math.PI * 2; if (x < -Math.PI) x += Math.PI * 2; return Math.abs(x); };
    k.limit((3 + n * 2.2) * d.time);
    return {
      press() {
        const r = rings[cur], e = off(r.a);
        if (e <= win) { r.lock = true; r.a = top; q.push(1 - e / win); k.sfx("swing", 0.4); if (++cur >= n) k.finish(true, acc01(avg(q))); else if (d.tier > 0.5) rings[cur].sp *= rnd(1.0, 1.3); }
        else { k.sfx("pe_fail", 0.3); if (++miss > allow) k.finish(false); }
      },
      update(dt) { for (const r of rings) if (!r.lock) r.a += r.sp * dt; },
      draw(g) {
        rect(g, 0, 0, W, H, "#0f0f16");
        glow(g, cx, cy, 30, C.purple, 0.5); circ(g, cx, cy, 8, C.purple);
        rings.forEach((r, i) => {
          const gap = 0.32;
          g.lineWidth = 7; g.strokeStyle = r.lock ? C.green : i === cur ? C.ink : C.steel;
          g.beginPath(); g.arc(cx, cy, r.r, r.a + gap, r.a + Math.PI * 2 - gap); g.stroke();
          if (i === cur) { g.lineWidth = 1; g.strokeStyle = "rgba(240,180,41,0.3)"; g.beginPath(); g.arc(cx, cy, r.r, top - win, top + win); g.stroke(); }
        });
        g.fillStyle = C.amber; g.beginPath(); g.moveTo(cx - 6, 2); g.lineTo(cx + 6, 2); g.lineTo(cx, 12); g.fill();
        pips(g, cur, n, 300, 20, C.green); text(g, `실수 ${miss}/${allow}`, 300, 36, C.dim, 9);
      },
    };
  },

  // breaches open on a ring of bulkheads around the core; patch them before they give way
  barrier(k) {
    const d = k.d, segN = 8, dur = (4 + d.tier * 1.5) * d.time, every = (1.1 - 0.5 * d.tier) * d.time / d.speed, hold = (1.9 - 0.7 * d.tier) * d.time;
    const segs = [...Array(segN)].map(() => ({ br: -1 })); let next = 0.4, leaks = 0; const rts = [];
    const cx = 180, cy = 75, R1 = 38, R2 = 60;
    k.limit(dur + 0.2);
    k.onTimeout(() => k.finish(true, acc01(1 - 0.25 * leaks - 0.4 * avg(rts, 0.3))));
    return {
      down(x, y) {
        const dd = dist(x, y, cx, cy); if (dd < R1 - 8 || dd > R2 + 10) return;
        const a = (Math.atan2(y - cy, x - cx) + Math.PI * 2) % (Math.PI * 2), i = Math.floor(a / (Math.PI * 2 / segN));
        if (segs[i].br >= 0) { rts.push(segs[i].br / hold); segs[i].br = -1; k.sfx("swing", 0.3); }
      },
      update(dt) {
        if ((next -= dt) <= 0) { next = every * rnd(0.7, 1.2); const free = segs.filter((s) => s.br < 0); if (free.length) pick(free).br = 0; }
        for (const s of segs) if (s.br >= 0 && (s.br += dt) > hold) { s.br = -1; leaks++; k.sfx("pe_fail", 0.4); if (leaks >= 3) k.finish(false); }
      },
      draw(g, t) {
        rect(g, 0, 0, W, H, "#0e0c14");
        glow(g, cx, cy, 34, C.purple, 0.6); circ(g, cx, cy, 14 + Math.sin(t * 5) * 2, C.purple);
        segs.forEach((s, i) => {
          const a0 = (i * Math.PI * 2) / segN + 0.04, a1 = ((i + 1) * Math.PI * 2) / segN - 0.04, f = s.br >= 0 ? s.br / hold : 0;
          g.lineWidth = R2 - R1; g.strokeStyle = s.br >= 0 ? (Math.floor(t * 10) % 2 ? "#7a2a2a" : "#5a1e1e") : "#3a3c4a";
          g.beginPath(); g.arc(cx, cy, (R1 + R2) / 2, a0, a1); g.stroke();
          if (s.br >= 0) { const am = (a0 + a1) / 2; for (let j = 0; j < 3; j++) line(g, cx + Math.cos(am) * R1, cy + Math.sin(am) * R1, cx + Math.cos(am + (j - 1) * 0.15 * f) * (R1 + (R2 - R1) * f), cy + Math.sin(am + (j - 1) * 0.15 * f) * (R1 + (R2 - R1) * f), C.red, 2); }
        });
        for (let i = 0; i < 3; i++) circ(g, 300 + i * 12, 18, 4, i < leaks ? C.red : C.line);
        text(g, "누출", 300, 34, C.dim, 9, "left");
      },
    };
  },

  // shards burst from the core; destroy them before they cross the boundary
  expel(k) {
    const d = k.d, n = k.cnt(4, 7), size = 6 + d.zone * 10, allow = d.tier < 0.4 ? 1 : 0, Rb = 64, cx = 180, cy = 75;
    const shards = [...Array(n)].map((_, i) => { const a = rnd(0, Math.PI * 2), sp = rnd(22, 34) * d.speed / d.time; return { a, sp, r: 0, at: i * (0.55 - 0.2 * d.tier) * d.time, gone: false, out: false, spin: rnd(-6, 6) }; });
    let killed = 0, out = 0; const bursts = [];
    k.limit(shards[n - 1].at + Rb / shards[n - 1].sp + 1);
    const sp_ = (s) => ({ x: cx + Math.cos(s.a) * s.r, y: cy + Math.sin(s.a) * s.r });
    return {
      down(x, y) {
        for (const s of shards) { if (s.gone || s.out || k.t < s.at) continue; const p = sp_(s); if (dist(x, y, p.x, p.y) <= size + 5) { s.gone = true; killed++; bursts.push({ ...p, t: 0 }); k.sfx("swing", 0.3); break; } }
        if (killed + out >= n) k.finish(out <= allow, acc01(k.tacc() + 0.2) * (1 - 0.25 * out));
      },
      update(dt, t) {
        for (const s of shards) { if (s.gone || s.out || t < s.at) continue; s.r += s.sp * dt; if (s.r > Rb) { s.out = true; out++; k.sfx("pe_fail", 0.3); if (out > allow) return k.finish(false); } }
        for (const b of bursts) b.t += dt;
        if (killed + out >= n) k.finish(out <= allow, acc01(k.tacc() + 0.2) * (1 - 0.25 * out));
      },
      draw(g, t) {
        rect(g, 0, 0, W, H, "#0f0c14");
        g.setLineDash([5, 5]); circ(g, cx, cy, Rb, C.red, false, 1); g.setLineDash([]);
        glow(g, cx, cy, 30, C.purple, 0.6); circ(g, cx, cy, 10, C.purple);
        for (const s of shards) { if (s.gone || s.out || t < s.at) continue; const p = sp_(s); line(g, cx + Math.cos(s.a) * Math.max(0, s.r - 14), cy + Math.sin(s.a) * Math.max(0, s.r - 14), p.x, p.y, "rgba(160,112,216,0.4)", 2);
          g.save(); g.translate(p.x, p.y); g.rotate(t * s.spin); g.fillStyle = C.ink; g.beginPath(); g.moveTo(0, -size); g.lineTo(size * 0.6, 0); g.lineTo(0, size * 0.8); g.lineTo(-size * 0.7, -size * 0.2); g.fill(); g.restore(); }
        for (const b of bursts) if (b.t < 0.3) circ(g, b.x, b.y, 4 + b.t * 50, `rgba(232,230,224,${1 - b.t / 0.3})`, false, 2);
        text(g, `${killed}/${n}`, 26, 14, C.dim, 9); text(g, `이탈 ${out}/${allow}`, W - 40, 14, C.dim, 9);
      },
    };
  },

  // pressure tubes rise with spikes; click a tube to vent it; survive until the timer ends
  suppress(k) {
    const d = k.d, n = k.cnt(4, 6), dur = (3.4 + d.tier) * d.time, lim = 0.86;
    const lv = [...Array(n)].map(() => rnd(0.1, 0.35)), sp = [...Array(n)].map(() => rnd(0.07, 0.16)), steam = [];
    let peak = 0; const tw = 30, gap = 14, ox = (W - n * tw - (n - 1) * gap) / 2;
    k.limit(dur); k.onTimeout(() => k.finish(true, acc01(1 - peak / lim + 0.3)));
    return {
      down(x) { const i = Math.floor((x - ox) / (tw + gap)); if (i < 0 || i >= n || x - ox - i * (tw + gap) > tw) return; lv[i] = Math.max(0, lv[i] - (0.32 + d.zone * 0.45)); k.sfx("swing", 0.15); for (let j = 0; j < 6; j++) steam.push({ x: ox + i * (tw + gap) + tw / 2 + rnd(-6, 6), y: 14, vy: rnd(-30, -10), t: 0.6 }); },
      update(dt, t) {
        for (let i = 0; i < n; i++) { lv[i] += sp[i] * (1 + t * 0.12) * d.speed * dt / d.time * (Math.random() < 0.015 * (1 + d.tier * 2) ? 8 : 1); peak = Math.max(peak, lv[i]); if (lv[i] >= lim) return k.finish(false); }
        for (const s of steam) { s.t -= dt; s.y += s.vy * dt; } while (steam.length && steam[0].t <= 0) steam.shift();
      },
      draw(g) {
        rect(g, 0, 0, W, H, "#100e16");
        const top = 18, h = H - 32;
        for (let i = 0; i < n; i++) { const x = ox + i * (tw + gap), v = lv[i], hot = v > lim - 0.15;
          rect(g, x, top, tw, h, "#1c1c28"); frame(g, x, top, tw, h, hot ? C.red : C.line, 2);
          rect(g, x + 3, top + h * (1 - v), tw - 6, h * v - 3, hot ? "#8a3040" : C.purple); rect(g, x - 2, top - 6, tw + 4, 6, C.steel); }
        line(g, ox - 8, top + h * (1 - lim), ox + n * (tw + gap) - gap + 8, top + h * (1 - lim), C.red, 1);
        for (const s of steam) circ(g, s.x, s.y, 3, `rgba(232,230,224,${s.t})`);
      },
    };
  },

  // drag a slash across red impulse circuits; don't touch the blue ones (they sway at higher tiers)
  sever(k) {
    const d = k.d, n = k.cnt(5, 7), red = k.cnt(2, 4), allow = d.tier < 0.4 ? 1 : 0, sway = d.tier > 0.5;
    const ys = shuffle([...Array(n)].map((_, i) => 18 + (i * (H - 36)) / (n - 1)));
    const wires = ys.map((y, i) => ({ y1: y, y2: clamp(y + rnd(-50, 50), 14, H - 14), red: i < red, cut: false, ph: rnd(0, 6) }));
    let a = null, b = null, cutN = 0, miss = 0, flash = 0;
    k.limit((3.5 + red * 0.8) * d.time);
    const endY = (w, t) => ({ y1: w.y1 + (sway ? 8 * Math.sin(t * 1.4 + w.ph) : 0), y2: w.y2 + (sway ? 10 * Math.sin(t * 1.1 + w.ph * 2) : 0) });
    return {
      down(x, y) { a = { x, y }; b = { x, y }; },
      move(x, y) { if (a) b = { x, y }; },
      up() {
        if (!a || dist(a.x, a.y, b.x, b.y) < 12) { a = b = null; return; }
        let blue = false, got = 0;
        for (const w of wires) { if (w.cut) continue; const e = endY(w, k.t); if (segX(a, b, { x: 30, y: e.y1 }, { x: W - 30, y: e.y2 })) { w.cut = true; if (w.red) got++; else blue = true; } }
        a = b = null;
        if (blue) { flash = 0.3; k.sfx("pe_fail", 0.4); if (++miss > allow) return k.finish(false); }
        if (got) { cutN += got; k.sfx("swing", 0.4); }
        if (cutN >= red) k.finish(true, acc01(k.tacc()) * (1 - 0.25 * miss));
      },
      update(dt) { flash = Math.max(0, flash - dt); },
      draw(g, t) {
        rect(g, 0, 0, W, H, flash ? "#2a1218" : "#0f0f16");
        rect(g, 18, 8, 12, H - 16, C.steel); rect(g, W - 30, 8, 12, H - 16, C.steel);
        for (const w of wires) { const e = endY(w, t), c = w.red ? C.red : C.blue;
          if (!w.cut) { if (w.red) { g.globalAlpha = 0.25 + 0.2 * Math.sin(t * 8 + w.ph); line(g, 30, e.y1, W - 30, e.y2, c, 6); g.globalAlpha = 1; } line(g, 30, e.y1, W - 30, e.y2, c, 2); }
          else { const mx = (30 + W - 30) / 2, my = (e.y1 + e.y2) / 2; line(g, 30, e.y1, mx - 8, my + 14, c, 2); line(g, W - 30, e.y2, mx + 8, my + 14, c, 2); }
          circ(g, 30, e.y1, 3, c); circ(g, W - 30, e.y2, 3, c); }
        if (a && b) { line(g, a.x, a.y, b.x, b.y, "rgba(255,255,255,0.9)", 2); glow(g, b.x, b.y, 14, "#fff", 0.4); }
        text(g, `${cutN}/${red}`, W / 2, 8, C.dim, 9);
      },
    };
  },
};

// =====================================================================================
export class Minigame {
  constructor(stage, sfx) {
    this.sfx = sfx;
    this.el = document.createElement("div");
    this.el.id = "mini";
    this.el.className = "frame thin mini hidden";
    stage.appendChild(this.el);
  }

  hide() { this.stop?.(); this.el.classList.add("hidden"); this.el.classList.remove("melt"); this.el.innerHTML = ""; }
  /** short stamp over the round that just ended (e.g. cleared the minigame but lost the success roll) */
  verdict(text_, good) {
    const v = document.createElement("div");
    v.className = `verdict ${good ? "good" : "bad"}`; v.textContent = text_;
    this.el.appendChild(v);
  }
  abort() { if (this._finish) this._finish(false, 0, true); }

  /** Shows the start sequence line briefly. */
  intro(ms = 1200) {
    this.el.classList.remove("hidden");
    this.el.innerHTML = `<div class="miniHead"><b>${START_PHRASE}</b></div><div class="miniArea intro"><div class="scan"></div></div>`;
    return new Promise((r) => setTimeout(r, ms));
  }

  /** resolves true (PE) or false (NE); this.lastAcc holds the accuracy (0..1) of a cleared round */
  play(workId, diff, label, phrase, melt = false, forceArch = null) {
    const arch = forceArch || ARCH_OF[phrase] || FALLBACK[workId];
    this.el.classList.remove("hidden");
    this.el.classList.toggle("melt", melt);
    this.el.innerHTML = `<div class="miniHead"><b>${phrase}</b><span class="sp"></span>${melt ? '<span class="small9 bad">클리포트 폭주&nbsp;</span>' : ""}<span class="small9 dim">${label}</span></div>
      <canvas class="mg" id="mgc"></canvas><div class="small9 dim miniHelp" id="mgh">${HELP[arch]}</div>`;
    const cv = document.getElementById("mgc"), dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    cv.width = W * dpr; cv.height = H * dpr;
    const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    return new Promise((resolve) => {
      let done = false, raf = 0, t = 0, last = performance.now(), limit = 0, onTimeout = null;
      const cleanup = [];
      const on = (tg, ev, fn, o) => { tg.addEventListener(ev, fn, o); cleanup.push(() => tg.removeEventListener(ev, fn, o)); };
      const mouse = { x: -99, y: -99, down: false, inside: false };
      const finish = (ok, acc, silent) => {
        if (done) return; done = true;
        if (acc == null) acc = limit ? 1 - 0.6 * Math.min(1, t / limit) : 0.7;
        this.lastAcc = ok ? clamp(acc) : 0;
        cancelAnimationFrame(raf); cleanup.forEach((f) => f());
        this._finish = null; this.stop = null;
        if (!silent) { cv.classList.add(ok ? "ok" : "ng"); render(); }
        setTimeout(() => resolve(ok), silent ? 0 : 320);
      };
      this._finish = (ok, acc, silent) => finish(ok, acc, silent);
      this.stop = () => finish(false, 0, true);
      const k = {
        W, H, d: diff, phrase, mouse,
        get t() { return t; },
        cnt: (lo, hi) => Math.round(lo + (hi - lo) * diff.tier),
        chance: (p) => Math.random() < p,
        limit: (sec) => { limit = sec; },
        onTimeout: (fn) => { onTimeout = fn; },
        tacc: () => (limit ? 1 - Math.min(1, t / limit) : 0.6),
        help: (h) => { const el = document.getElementById("mgh"); if (el) el.innerHTML = h; },
        sfx: (key, v) => this.sfx?.(key, v),
        finish: (ok, acc) => finish(ok, acc),
      };
      const game = GAMES[arch](k);
      const pos = (e) => { const r = cv.getBoundingClientRect(); mouse.x = ((e.clientX - r.left) / r.width) * W; mouse.y = ((e.clientY - r.top) / r.height) * H; mouse.inside = mouse.x >= 0 && mouse.x <= W && mouse.y >= 0 && mouse.y <= H; };
      const press = (x, y) => { if (game.down) game.down(x, y); else game.press?.(x, y); };
      on(cv, "pointerdown", (e) => { e.preventDefault(); pos(e); mouse.down = true; press(mouse.x, mouse.y); });
      on(window, "pointermove", (e) => { pos(e); game.move?.(mouse.x, mouse.y); });
      on(window, "pointerup", (e) => { if (!mouse.down) return; pos(e); mouse.down = false; game.up?.(mouse.x, mouse.y); });
      on(cv, "pointerleave", () => { mouse.inside = false; });
      on(cv, "contextmenu", (e) => e.preventDefault());
      on(window, "keydown", (e) => { if (e.code !== "Space") return; e.preventDefault(); if (e.repeat) return; mouse.down = true; press(mouse.x, mouse.y); });
      on(window, "keyup", (e) => { if (e.code !== "Space") return; mouse.down = false; game.up?.(mouse.x, mouse.y); });
      const render = () => {
        g.clearRect(0, 0, W, H); rect(g, 0, 0, W, H, C.bg);
        game.draw(g, t);
        if (limit) { rect(g, 0, H - 3, W, 3, "#1c1c26"); rect(g, 0, H - 3, W * Math.max(0, 1 - t / limit), 3, t / limit > 0.75 ? C.red : C.amber); }
      };
      const step = (now) => {
        if (done) return;
        const dt = clamp((now - last) / 1000, 0, 0.05); last = now; t += dt; // rAF time can precede the setup time
        game.update?.(dt, t);
        if (!done && limit && t > limit) { if (onTimeout) onTimeout(); else finish(false); }
        if (done) return;
        render();
        raf = requestAnimationFrame(step);
      };
      render();
      raf = requestAnimationFrame(step);
    });
  }
}
