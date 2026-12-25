// Work minigames (rebuilt). One PE-box = one short task (1~3 s): clear it → PE-box, fail or run out of time → NE-box.
// - Work success rate (stats, preference, risk, Qliphoth overload, department wipe) sets the difficulty d.tier 0..1
//   (rules.workDifficulty).
// - Work speed sets how far a quick clear can cut the box's time: the box ends at max(clear time, d.floor); the time
//   limit is d.limit. A fail ends the box no sooner than 75% of the limit, so failing is never a shortcut.
// Every task can be cleared faster by playing better (no games that just make you wait). Mouse / touch / Space only,
// so WASD stays free. Each work type has six games; the official work phrase shown picks one (GROUPS).
// Effects are PixelFX sprite sheets drawn onto the canvas (assets/fx).
import PHRASES from "../data/work_phrases.json";

const W = 360, H = 150;
const C = { bg: "#0e0e14", grid: "#191923", line: "#33343f", ink: "#e8e6e0", dim: "#7e7c8c", amber: "#f0b429", green: "#4fd17a",
  red: "#e8574a", cyan: "#4fc8d0", purple: "#a070d8", blue: "#5a8ad8", flesh: "#3a2626", steel: "#5c5f70", pink: "#e070a8" };
const FONT = (px) => `${px}px Galmuri9, monospace`;

const rnd = (a, b) => a + Math.random() * (b - a);
const irnd = (a, b) => Math.floor(rnd(a, b + 1));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const lerp = (a, b, t) => a + (b - a) * t;
function segX(a, b, c, e) { // do segments ab and ce intersect
  const o = (p, q, r) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  return o(a, b, c) !== o(a, b, e) && o(c, e, a) !== o(c, e, b);
}
// spread points that don't overlap (for targets)
function spots(n, r, box = { x: 24, y: 22, w: W - 48, h: H - 44 }, tries = 400) {
  const out = [];
  for (let k = 0; k < tries && out.length < n; k++) {
    const p = { x: rnd(box.x, box.x + box.w), y: rnd(box.y, box.y + box.h) };
    if (out.every((q) => dist(p.x, p.y, q.x, q.y) > r * 2.4)) out.push(p);
  }
  while (out.length < n) out.push({ x: rnd(box.x, box.x + box.w), y: rnd(box.y, box.y + box.h) });
  return out;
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
  g.closePath(); g.fill(); g.restore();
}
// a simple abnormality silhouette many games share (body blob with two eyes)
function blob(g, x, y, r, c = C.flesh, eyes = true, open = 1) {   // fallback before the sprite loads
  g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r * 1.1, r, 0, 0, Math.PI * 2); g.fill();
  if (eyes) for (const s of [-1, 1]) { rect(g, x + s * r * 0.4 - 3, y - r * 0.25 - 3 * open, 6, Math.max(1, 6 * open), C.ink); if (open > 0.4) rect(g, x + s * r * 0.4 - 1, y - r * 0.25 - 1, 2, 2, "#111"); }
}

// ---------- PixelFX sheets on the canvas ----------
// [frames, w, h, originX, originY] — same sheets as the game world (scenes/consts.js FXDEF)
const MFX = { pebox: [19, 40, 40, 20, 30], nebox: [18, 44, 36, 22, 24], hit_RED: [9, 24, 22, 11, 10], hit_WHITE: [9, 24, 22, 11, 10], hit_PALE: [9, 24, 22, 11, 10],
  mgpop_bubbles: [19, 40, 40, 20, 28], mgpop_steam: [19, 40, 40, 20, 28], mgpop_spark: [19, 40, 40, 20, 28], mgpop_splash: [19, 40, 40, 20, 28], mgpop_heart: [19, 40, 40, 20, 28], mgpop_shock: [19, 40, 40, 20, 28],
  calm: [16, 24, 28, 12, 20], slam: [16, 48, 32, 24, 18], shot: [8, 18, 12, 3, 7], dash: [11, 34, 18, 26, 15], daze: [37, 26, 14, 13, 12], lift: [16, 22, 34, 11, 30], run: [15, 22, 20, 14, 17] };
const fxImg = {};
function fxSheet(key) {
  if (!fxImg[key]) { const im = new Image(); im.src = `assets/fx/fx_${key}.png`; fxImg[key] = im; }
  return fxImg[key];
}
export function preloadMiniFx() { for (const k of [...Object.keys(MFX), "mgprops", ...WORKS4.map((w) => `mgbd_${w}`)]) fxSheet(k); }
// PixelFX prop atlas (ui/lc-mg-props): one 24×24 object per frame
const PROPS = ["meat", "syringe", "vial", "needle", "sponge", "nozzle", "lamp", "pipe", "card", "gift", "shackle_open", "shackle", "shard", "valve", "heart", "panel", "eye", "bubble", "bowl", "hand", "dust", "grime", "clamp", "seal"];
const WORKS4 = ["instinct", "insight", "attachment", "repression"];
function prop(g, name, x, y, sc = 1, rot = 0, flip = false) {
  const im = fxSheet("mgprops"), i = PROPS.indexOf(name); if (i < 0 || !im.complete || !im.naturalWidth) return;
  const cols = Math.floor(im.naturalWidth / 24);
  g.save(); g.translate(Math.round(x), Math.round(y)); if (rot) g.rotate(rot); if (flip) g.scale(-1, 1);
  g.drawImage(im, (i % cols) * 24, Math.floor(i / cols) * 24, 24, 24, -12 * sc, -12 * sc, 24 * sc, 24 * sc); g.restore();
}
// looping work-type background (ui/lc-mg-backdrop, 180×75 at 8 fps, drawn ×2)
function backdrop(g, work, t) {
  const im = fxSheet(`mgbd_${work}`); if (!im.complete || !im.naturalWidth) return false;
  const cols = Math.floor(im.naturalWidth / 180), i = Math.floor(t * 8) % 16;
  g.drawImage(im, (i % cols) * 180, Math.floor(i / cols) * 75, 180, 75, 0, 0, W, H); return true;
}
// the abnormality being worked on (its own sprite), standing in for the generic blob
const subjImg = {};
function subject(g, url, x, y, r, fallback = C.flesh, open = 1) {
  const im = url && (subjImg[url] ||= Object.assign(new Image(), { src: url }));
  if (!im || !im.complete || !im.naturalWidth) return blob(g, x, y, r, fallback, true, open);
  const h = r * 2.3, w = (im.naturalWidth / im.naturalHeight) * h;
  g.drawImage(im, Math.round(x - w / 2), Math.round(y - h / 2), Math.round(w), Math.round(h));
}

// ---------- phrase → game ----------
// The official work phrases (data/work_phrases.json), grouped onto the six games of each work type.
export const GROUPS = {
  // 본능
  feed: ["영양요구량 변화율 체크", "영양공급 시퀀스 가동", "수분섭취도 조절", "생리적 욕구 완화 시도", "생리적 만족도 증가 유도", "본능 해소적 소비 프로세스"],
  dose: ["코기토 37% 할당", "진해 작용율 검토", "무기상태 회귀율 분석", "유기상태 지속율 분석", "생체유지력 강화 조절"],
  suture: ["표피 강도 체크", "붕괴조직 복구", "개체 보존적 현상 도움"],
  reflex: ["생득적 유발기구 체크", "조건 자극 테스트", "신체적 고정반응 억제"],
  mix: ["고전적 조건부여", "도구적 조건부여", "오퍼런트 조건부여", "중성자극 강화", "환경자극 인과 분석", "이솔로지적 관점 적용"],
  wash: ["바이탈 싸인 체크", "신경계 조직 분석", "생득적 특질 확인"],
  // 통찰
  vacuum: ["대기 중 이물질 제거", "청결 프로세스 절차 가동", "바닥 오염도 중화", "대기 환경 분석"],
  light: ["격리실 조명 강도 조절", "환경 시각적 패턴 만족도 체크", "최적 환경 구성 검토"],
  odd: ["형태성 판단도 체크", "게슈탈트성 성립 여부 체크", "심리 및 물리적 동형설 체크", "현상학적 관찰", "현존재 분석", "발견적 사고 테스트", "내발적 동기율 체크", "지적욕구율 체크"],
  pipe: ["격리실 기능 점검", "스트레스 원인 분석", "외계 인식 요구도 분석", "계통적 경사도 영향 체크"],
  sort: ["사고 과정 전달 가능 테스트", "사고 과정 객관화 테스트", "환경분석을 통한 추리 시도"],
  memory: ["행동 패턴 분석", "다각적 개체 분석 시도", "지각 및 기억 조정율 체크"],
  // 애착
  emotion: ["감정상태 분석", "스트레스 테스트", "의식상태 정도 점검", "불안정 저항 애착 정도 체크"],
  approach: ["직접적 접촉 가능여부 확인", "불안정 회피 애착 정도 체크", "교류적 괴리 테스트"],
  pet: ["정서적 교감 시도", "옥시토신 및 바소프레신 수용체 체크"],
  gift: ["해당개체 선호도 분석", "우호적 행동 리스트 출력", "애착 행동 목표 수정 확인", "애착 유형 분석"],
  talk: ["이성적 회화 시도", "내적 표상 구체화 시도", "내적 자동모델 체크", "심리적 매커니즘 분석", "인지이론 응용 프로세스", "관계 형성 인과 분석", "표출환동적 성향 테스트", "자아수준 강화 시도", "애착 단계 체크"],
  gaze: ["상호 신뢰도 테스트", "안정 애착 정도 체크", "관계적 욕구 해소 시도"],
  // 억압
  mash: ["클리포트 억지력 강화", "상위자아 주입", "에너지 대립 가속", "일점회귀 가속", "망각 가속"],
  crack: ["근원구조 중화", "사상고립 시도", "히스테리 축출", "욕구 이원화"],
  shard: ["의식 축출", "충동행위 축출", "관념표상 축출", "욕망 소거 절차 진행", "욕망소거 시도"],
  vent: ["노이로제 억제", "회귀 억제", "본능 억제", "죽음충동 억제", "이차억압 진행"],
  cut: ["충동회로 소거", "반복회귀 연쇄 파괴", "애착 붕괴", "개념복합체 분회", "리비도 분화"],
  shackle: ["관념 봉인", "원형 억제"],
};
export const WORK_GAMES = {
  instinct: ["feed", "dose", "suture", "reflex", "mix", "wash"],
  insight: ["vacuum", "light", "odd", "pipe", "sort", "memory"],
  attachment: ["emotion", "approach", "pet", "gift", "talk", "gaze"],
  repression: ["mash", "crack", "shard", "vent", "cut", "shackle"],
};
export const GAME_KO = {
  feed: "급식", dose: "투약", suture: "봉합", reflex: "반사 검사", mix: "영양 배합", wash: "세척",
  vacuum: "먼지 흡입", light: "조명 조절", odd: "다른 것 찾기", pipe: "배관 연결", sort: "기록 정렬", memory: "경로 기억",
  emotion: "감정 응답", approach: "다가가기", pet: "쓰다듬기", gift: "선물 고르기", talk: "대화 잇기", gaze: "눈 맞추기",
  mash: "연타 제압", crack: "균열 봉쇄", shard: "파편 파괴", vent: "압력 배출", cut: "회로 절단", shackle: "족쇄 채우기",
};
export const ARCH_OF = {};
for (const [k, list] of Object.entries(GROUPS)) for (const p of list) ARCH_OF[p] = k;
export const ARCHETYPES = Object.keys(GROUPS);
const FALLBACK = { instinct: "feed", insight: "vacuum", attachment: "emotion", repression: "mash" };

export const HELP = {
  feed: "움직이는 입 위에서 클릭해 먹이를 떨어뜨리세요",
  dose: "누르고 있으면 차오릅니다. 초록 구간에서 떼세요",
  suture: "번호 순서대로 봉합점을 클릭",
  reflex: "나타나는 반응점을 사라지기 전에 클릭",
  mix: "위에 나온 색 순서대로 아래 밸브를 클릭",
  wash: "누른 채로 문질러 얼룩을 모두 지우세요",
  vacuum: "누르고 있는 동안 커서 주변 먼지를 빨아들입니다",
  light: "막대를 끌어 초록 구간에 맞추고 떼세요",
  odd: "하나만 다른 것을 클릭",
  pipe: "관 타일을 클릭해 돌려 모두 가로로 이으세요",
  sort: "작은 수부터 차례로 클릭",
  memory: "깜빡인 칸을 같은 순서로 클릭",
  emotion: "표정에 맞는 응답 카드를 고르세요",
  approach: "누르면 다가갑니다. 눈을 뜨면 떼세요",
  pet: "화살표 방향으로 차례로 쓸어 주세요",
  gift: "말풍선과 같은 선물을 클릭",
  talk: "말 조각을 순서대로 클릭해 문장을 완성",
  gaze: "움직이는 눈동자를 커서로 따라가 머무르세요",
  mash: "연타해서 게이지를 끝까지 밀어붙이세요",
  crack: "생기는 균열을 다 벌어지기 전에 클릭",
  shard: "바깥 경계에 닿기 전에 파편을 클릭",
  vent: "붉게 찬 관을 클릭해 배출. 한계선을 넘으면 실패",
  cut: "누른 채로 그어 붉은 회로만 끊으세요",
  shackle: "움직이는 팔다리를 클릭해 족쇄를 채우세요",
};

export function pickPhrase(workId) { return pick(PHRASES[workId]); }
export const START_PHRASE = PHRASES.common;

// =====================================================================================
// Games. Each factory gets the kernel k and returns { draw(g), update?(dt), press?(x,y), move?(x,y), up?(x,y) }.
// k.d.tier (0 easy .. 1 hard), k.cnt(lo, hi) scales a count by the tier, k.finish(ok), k.fx(key, x, y, opts), k.sfx(key).
const MOODS = [
  { id: "joy", ko: "기쁨", c: C.amber, resp: "star", rko: "함께 웃기" },
  { id: "anger", ko: "분노", c: C.red, resp: "square", rko: "거리 두기" },
  { id: "sad", ko: "슬픔", c: C.blue, resp: "heart", rko: "위로" },
  { id: "fear", ko: "두려움", c: C.purple, resp: "circle", rko: "안심" },
];
const TALK = [
  ["오늘은", "기분이", "어떤가요"], ["여기는", "안전한", "곳입니다"], ["천천히", "숨을", "쉬어요"], ["우리는", "당신을", "돕고", "싶어요"],
  ["무엇이", "당신을", "괴롭히나요"], ["조금만", "더", "기다려", "주세요"], ["당신의", "이야기를", "들려주세요"], ["아무도", "당신을", "해치지", "않아요"],
];
const PAL4 = [C.red, C.amber, C.cyan, C.purple];

const GAMES = {
  // ---------------- 본능 ----------------
  feed(k) {
    const mw = lerp(46, 26, k.d.tier), sp = lerp(70, 160, k.d.tier);
    let mx = rnd(60, W - 60), dir = Math.random() < 0.5 ? 1 : -1, food = null, misses = k.d.tier < 0.5 ? 1 : 0;
    return {
      update(dt) {
        mx += dir * sp * dt; if (mx < 40 || mx > W - 40) { dir *= -1; mx = clamp(mx, 40, W - 40); }
        if (food) { food.y += 300 * dt; if (food.y >= 112) { if (Math.abs(food.x - mx) <= mw / 2) { k.fx("mgpop_heart", mx, 108); k.finish(true); } else { k.fx("hit_RED", food.x, 118); food = null; if (misses-- <= 0) k.finish(false); } } }
      },
      press(x) { if (!food) { food = { x: clamp(x, 10, W - 10), y: 18 }; k.sfx("ui_click", 0.4); } },
      draw(g) {
        rect(g, 0, 126, W, 24, "#15151c");
        g.fillStyle = C.flesh; g.beginPath(); g.ellipse(mx, 124, mw / 2 + 6, 14, 0, Math.PI, 0); g.fill(); rect(g, mx - mw / 2, 114, mw, 6, "#140c0c");
        const hx = food ? food.x : clamp(k.mouse.x, 10, W - 10);
        line(g, hx, 0, hx, food ? 0 : 14, C.steel, 1);
        prop(g, "meat", hx, food ? food.y : 18, 1, food ? food.y / 40 : 0);
        if (!food) line(g, hx, 26, hx, 110, "#2a2a36", 1);
        if (misses > 0) text(g, `여유 ${misses}`, W - 8, 10, C.dim, 9, "right");
      },
    };
  },
  dose(k) {
    const zw = lerp(0.24, 0.1, k.d.tier), z0 = rnd(0.38, 0.88 - zw), fill = lerp(0.85, 1.4, k.d.tier);
    let v = 0, holding = false;
    return {
      press() { holding = true; },
      up() { if (!holding) return; holding = false; if (v >= z0 && v <= z0 + zw) { k.fx("mgpop_splash", 60 + 240 * v, 76); k.finish(true); } else { k.fx("nebox", W / 2, 76); k.finish(false); } },
      update(dt) { if (holding) { v += fill * dt * (0.6 + v); if (v > 1) { k.finish(false); } } },
      draw(g) {
        
        const x = 60, y = 64, w = 240, h = 22;
        rect(g, x, y, w, h, "#1a1a24"); rect(g, x + w * z0, y - 4, w * zw, h + 8, "#1f5a37"); rect(g, x, y, w * clamp(v), h, holding ? C.cyan : C.blue);
        frame(g, x, y, w, h, C.line);
        rect(g, x + w * clamp(v) - 1, y - 6, 2, h + 12, C.ink);
        text(g, `${Math.round(clamp(v) * 100)}%`, W / 2, 42, C.ink, 13);
        prop(g, "syringe", 34, y + h / 2, 1.4);
        if (holding && Math.random() < 0.3) k.fx("mgpop_bubbles", x + w * clamp(v) - 6, y + h);
      },
    };
  },
  suture(k) {
    const n = k.cnt(3, 5), r = lerp(12, 8, k.d.tier);
    const x0 = 50, x1 = W - 50, base = rnd(55, 95);
    const pts = Array.from({ length: n }, (_, i) => ({ x: lerp(x0, x1, (i + 0.5) / n) + rnd(-12, 12), y: base + Math.sin(i * 1.7) * 22 + rnd(-6, 6) }));
    const order = k.d.tier > 0.55 ? shuffle(pts.map((_, i) => i)) : pts.map((_, i) => i);
    let at = 0;
    return {
      press(x, y) {
        const hit = pts.findIndex((p) => dist(x, y, p.x, p.y) <= r + 3); if (hit < 0) return;
        if (hit !== order[at]) { k.fx("hit_RED", pts[hit].x, pts[hit].y); return k.finish(false); }
        k.fx("hit_WHITE", pts[hit].x, pts[hit].y); at++; k.sfx("ui_click", 0.4); if (at >= n) k.finish(true);
      },
      draw(g) {
        
        g.strokeStyle = "#5a2a2a"; g.lineWidth = 3; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.stroke();
        for (let i = 0; i < at; i++) { const a = pts[order[i]], b = pts[order[i + 1]] || a; if (i + 1 < at) line(g, a.x, a.y, b.x, b.y, C.ink, 2); }
        if (k.mouse.inside) prop(g, "needle", k.mouse.x + 6, k.mouse.y - 4);
        pts.forEach((p, i) => { const k2 = order.indexOf(i), done = k2 < at; circ(g, p.x, p.y, r, done ? C.green : "#2a1a1a"); circ(g, p.x, p.y, r, done ? C.green : C.amber, false, 2); text(g, String(k2 + 1), p.x, p.y + 1, done ? "#102" : C.ink, 10); });
      },
    };
  },
  reflex(k) {
    const n = k.cnt(3, 5), r = lerp(13, 8, k.d.tier), life = lerp(1.3, 0.7, k.d.tier);
    let got = 0, cur = null;
    const next = () => { cur = { ...spots(1, r)[0], age: 0 }; };
    next();
    return {
      update(dt) { cur.age += dt; if (cur.age > life) { k.fx("nebox", cur.x, cur.y); k.finish(false); } },
      press(x, y) { if (dist(x, y, cur.x, cur.y) <= r + 4) { k.fx("mgpop_shock", cur.x, cur.y + 6); got++; k.sfx("ui_click", 0.4); if (got >= n) k.finish(true); else next(); } },
      draw(g) {
        const f = 1 - cur.age / life;
        glow(g, cur.x, cur.y, r * 2.5, C.cyan, 0.4); circ(g, cur.x, cur.y, r, C.cyan); circ(g, cur.x, cur.y, r + 6 * f, C.cyan, false, 1);
        pips(g, got, n, W / 2, H - 10);
      },
    };
  },
  mix(k) {
    const n = k.cnt(3, 5), cols = shuffle(PAL4), seq = Array.from({ length: n }, () => irnd(0, 3));
    let at = 0;
    const btn = (i) => ({ x: 45 + i * 90, y: 112, w: 70, h: 26 });
    return {
      press(x, y) {
        for (let i = 0; i < 4; i++) { const b = btn(i); if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
          if (PAL4.indexOf(cols[i]) !== seq[at]) { k.fx("nebox", b.x + b.w / 2, b.y); return k.finish(false); }
          k.fx("mgpop_splash", W / 2, 84); at++; k.sfx("ui_click", 0.4); if (at >= n) k.finish(true); return; } }
      },
      draw(g) {
        
        seq.forEach((c, i) => { const x = W / 2 + (i - (n - 1) / 2) * 34; glyph(g, "drop", x, 40, 11, i < at ? "#2a2a36" : PAL4[c]); if (i === at) frame(g, x - 15, 24, 30, 34, C.ink); });
        for (let i = 0; i < 4; i++) { const b = btn(i); rect(g, b.x, b.y, b.w, b.h, cols[i]); frame(g, b.x, b.y, b.w, b.h, "#0008"); prop(g, "valve", b.x + 13, b.y + b.h / 2, 0.8); }
        prop(g, "bowl", W / 2, 84, 1.5);
      },
    };
  },
  wash(k) {
    const n = k.cnt(5, 9), br = lerp(16, 11, k.d.tier);
    const dirt = spots(n, 10, { x: 90, y: 30, w: 180, h: 90 }).map((p) => ({ ...p, r: rnd(7, 11), hp: 1 }));
    let last = null;
    const scrub = (x, y) => { for (const d of dirt) if (d.hp > 0 && dist(x, y, d.x, d.y) < br + d.r) { const mv = last ? Math.min(30, dist(x, y, last.x, last.y)) : 0; d.hp -= 0.02 + mv * lerp(0.035, 0.022, k.d.tier); if (d.hp <= 0) k.fx("calm", d.x, d.y + 6); } };
    return {
      press(x, y) { last = { x, y }; scrub(x, y); },
      move(x, y) { if (!k.mouse.down) return; scrub(x, y); if (Math.random() < 0.08) k.fx("mgpop_bubbles", x, y + 8); last = { x, y }; if (dirt.every((d) => d.hp <= 0)) k.finish(true); },
      up() { last = null; },
      draw(g) {
        k.subject(g, W / 2, 78, 58, "#4a3a3a", true);
        for (const d of dirt) if (d.hp > 0) { g.globalAlpha = 0.35 + 0.65 * d.hp; prop(g, "grime", d.x, d.y, d.r / 9); g.globalAlpha = 1; }
        if (k.mouse.inside) { circ(g, k.mouse.x, k.mouse.y, br, k.mouse.down ? C.cyan : C.dim, false, 1); prop(g, "sponge", k.mouse.x, k.mouse.y, 1); }
        pips(g, dirt.filter((d) => d.hp <= 0).length, n, W / 2, H - 8);
      },
    };
  },
  // ---------------- 통찰 ----------------
  vacuum(k) {
    const n = k.cnt(8, 14), R = lerp(46, 32, k.d.tier), sp = lerp(14, 40, k.d.tier);
    const ps = Array.from({ length: n }, () => ({ x: rnd(16, W - 16), y: rnd(16, H - 16), vx: rnd(-1, 1) * sp, vy: rnd(-1, 1) * sp, got: false }));
    return {
      update(dt) {
        for (const p of ps) {
          if (p.got) continue;
          const d = dist(p.x, p.y, k.mouse.x, k.mouse.y);
          if (k.mouse.down && d < R) { const pull = 260 * (1 - d / R) + 60; p.x += ((k.mouse.x - p.x) / (d || 1)) * pull * dt; p.y += ((k.mouse.y - p.y) / (d || 1)) * pull * dt; if (d < 6) { p.got = true; } }
          else { p.x += p.vx * dt; p.y += p.vy * dt; if (p.x < 8 || p.x > W - 8) p.vx *= -1; if (p.y < 8 || p.y > H - 8) p.vy *= -1; }
        }
        if (ps.every((p) => p.got)) { k.fx("calm", k.mouse.x, k.mouse.y + 6); k.finish(true); }
      },
      draw(g) {
        
        for (const p of ps) if (!p.got) prop(g, "dust", p.x, p.y);
        if (k.mouse.inside) { circ(g, k.mouse.x, k.mouse.y, R, k.mouse.down ? C.cyan : "#333", false, 1); if (k.mouse.down) glow(g, k.mouse.x, k.mouse.y, R, C.cyan, 0.12); prop(g, "nozzle", k.mouse.x, k.mouse.y - 6); }
        pips(g, ps.filter((p) => p.got).length, n, W / 2, H - 8, C.cyan);
      },
    };
  },
  light(k) {
    const bw = lerp(0.18, 0.08, k.d.tier), drift = lerp(0.04, 0.22, k.d.tier);
    let z = rnd(0.2, 0.8 - bw), zd = Math.random() < 0.5 ? 1 : -1, v = rnd(0, 1) < 0.5 ? 0.05 : 0.95, drag = false;
    const X = 50, Wb = 260, Y = 92;
    const toV = (x) => clamp((x - X) / Wb);
    return {
      update(dt) { z += zd * drift * dt; if (z < 0.05 || z > 0.95 - bw) { zd *= -1; z = clamp(z, 0.05, 0.95 - bw); } },
      press(x) { drag = true; v = toV(x); },
      move(x) { if (drag) v = toV(x); },
      up() { if (!drag) return; drag = false; if (v >= z && v <= z + bw) { k.fx("lift", X + Wb * v, Y); k.finish(true); } else { k.fx("nebox", X + Wb * v, Y); k.finish(false); } },
      draw(g) {
        const lum = Math.round(20 + 200 * v);
        glow(g, W / 2, 34, 60, `rgb(${lum},${lum},${Math.round(lum * 0.8)})`, 0.2 + 0.6 * v); g.globalAlpha = 0.4 + 0.6 * v; prop(g, "lamp", W / 2, 32, 1.6); g.globalAlpha = 1;
        rect(g, X, Y - 5, Wb, 10, "#22222c"); rect(g, X + Wb * z, Y - 8, Wb * bw, 16, "#1f5a37"); rect(g, X + Wb * v - 4, Y - 12, 8, 24, drag ? C.amber : C.ink);
        text(g, "어둡게", X, Y + 22, C.dim, 9, "left"); text(g, "밝게", X + Wb, Y + 22, C.dim, 9, "right");
      },
    };
  },
  odd(k) {
    const n = k.cnt(4, 9), cols = Math.min(n, 5), rows = Math.ceil(n / cols), shapes = ["circle", "square", "diamond", "tri", "star", "heart"];
    const hard = k.d.tier > 0.5, base = pick(hard ? shapes.filter((s) => s !== "circle") : shapes), oddI = irnd(0, n - 1);
    const other = hard ? base : pick(shapes.filter((s) => s !== base)), col = pick(PAL4);
    const cells = Array.from({ length: n }, (_, i) => ({ x: W / 2 + ((i % cols) - (cols - 1) / 2) * 56, y: H / 2 + (Math.floor(i / cols) - (rows - 1) / 2) * 50, odd: i === oddI }));
    const rot = hard ? lerp(0.6, 0.25, k.d.tier) : 0;
    return {
      press(x, y) { const c = cells.find((c2) => Math.abs(x - c2.x) < 24 && Math.abs(y - c2.y) < 22); if (!c) return; if (c.odd) { k.fx("hit_WHITE", c.x, c.y); k.finish(true); } else { k.fx("nebox", c.x, c.y); k.finish(false); } },
      draw(g) {
        
        for (const c of cells) { rect(g, c.x - 24, c.y - 22, 48, 44, "#181820"); glyph(g, c.odd ? other : base, c.x, c.y, 13, col, c.odd ? rot : 0); }
      },
    };
  },
  pipe(k) {
    const n = k.cnt(4, 6), w = 40, x0 = W / 2 - (n * w) / 2, y = 64;
    const rots = Array.from({ length: n }, () => irnd(0, 3)); if (rots.every((r) => r % 2 === 0)) rots[irnd(0, n - 1)] = 1;
    return {
      press(x, yy) { if (yy < y - 4 || yy > y + w + 4) return; const i = Math.floor((x - x0) / w); if (i < 0 || i >= n) return; rots[i] = (rots[i] + 1) % 4; k.sfx("ui_click", 0.3); if (rots.every((r) => r % 2 === 0)) { k.fx("mgpop_splash", W - 14, y + w / 2 + 8); k.finish(true); } },
      draw(g) {
        
        rect(g, 8, y + w / 2 - 5, x0 - 8, 10, C.cyan); rect(g, x0 + n * w, y + w / 2 - 5, W - 8 - x0 - n * w, 10, "#2a2a36");
        circ(g, 14, y + w / 2, 8, C.cyan); circ(g, W - 14, y + w / 2, 8, rots.every((r) => r % 2 === 0) ? C.green : C.amber);
        rots.forEach((r, i) => {
          const cx = x0 + i * w + w / 2, cy = y + w / 2, ok = r % 2 === 0;
          rect(g, x0 + i * w + 1, y + 1, w - 2, w - 2, "#1a1a24"); frame(g, x0 + i * w + 1, y + 1, w - 2, w - 2, C.line);
          g.globalAlpha = ok ? 1 : 0.55; prop(g, "pipe", cx, cy, w / 24, (r * Math.PI) / 2); g.globalAlpha = 1;
        });
      },
    };
  },
  sort(k) {
    const n = k.cnt(4, 7), big = k.d.tier > 0.45;
    const vals = shuffle(big ? Array.from({ length: 99 }, (_, i) => i + 1).slice(0) : Array.from({ length: n }, (_, i) => i + 1)).slice(0, n);
    const ps = spots(n, 16, { x: 30, y: 26, w: W - 60, h: H - 52 }).map((p, i) => ({ ...p, v: vals[i], done: false }));
    const order = [...vals].sort((a, b) => a - b); let at = 0;
    return {
      press(x, y) {
        const c = ps.find((p) => !p.done && Math.abs(x - p.x) < 18 && Math.abs(y - p.y) < 14); if (!c) return;
        if (c.v !== order[at]) { k.fx("nebox", c.x, c.y); return k.finish(false); }
        c.done = true; at++; k.fx("hit_WHITE", c.x, c.y); k.sfx("ui_click", 0.4); if (at >= n) k.finish(true);
      },
      draw(g) {
        
        for (const p of ps) { g.globalAlpha = p.done ? 0.35 : 1; prop(g, "card", p.x, p.y, 1.4); g.globalAlpha = 1; text(g, String(p.v), p.x - 1, p.y + 1, p.done ? C.green : "#222", 12); }
      },
    };
  },
  memory(k) {
    const cols = k.d.tier > 0.5 ? 4 : 3, rows = 3, len = k.cnt(3, 5), cw = 46, x0 = W / 2 - (cols * cw) / 2, y0 = 6;
    const seq = []; while (seq.length < len) { const c = irnd(0, cols * rows - 1); if (c !== seq[seq.length - 1]) seq.push(c); }
    const flash = lerp(0.38, 0.26, k.d.tier); let at = 0, showT = 0, showing = true, hot = -1, hotT = 0;
    return {
      update(dt) { if (showing) { showT += dt; if (showT > len * flash + 0.15) showing = false; } if (hotT > 0) hotT -= dt; },
      press(x, y) {
        if (showing) { showing = false; }   // tap to skip the rest of the show (you remembered it)
        const c = Math.floor((x - x0) / cw), r = Math.floor((y - y0) / cw); if (c < 0 || c >= cols || r < 0 || r >= rows) return;
        const i = r * cols + c; hot = i; hotT = 0.15;
        if (i !== seq[at]) { k.fx("nebox", x0 + c * cw + cw / 2, y0 + r * cw + cw / 2); return k.finish(false); }
        at++; k.sfx("ui_click", 0.4); if (at >= len) { k.fx("lift", x0 + c * cw + cw / 2, y0 + r * cw + cw); k.finish(true); }
      },
      draw(g) {
        
        const lit = showing ? seq[Math.floor(showT / flash)] : -1;
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
          const i = r * cols + c, x = x0 + c * cw, y = y0 + r * cw;
          rect(g, x + 2, y + 2, cw - 4, cw - 4, i === lit ? C.amber : i === hot && hotT > 0 ? C.cyan : "#1e1e28");
        }
        text(g, showing ? "기억하세요" : `${at}/${len}`, x0 - 8, H / 2, C.dim, 9, "right");
      },
    };
  },
  // ---------------- 애착 ----------------
  emotion(k) {
    const n = k.d.tier > 0.55 ? 4 : 3, mood = pick(MOODS), opts = shuffle([mood, ...shuffle(MOODS.filter((m) => m !== mood)).slice(0, n - 1)]);
    const legend = k.d.tier < 0.4;
    const card = (i) => ({ x: W / 2 + (i - (n - 1) / 2) * 76 - 32, y: 92, w: 64, h: 44 });
    return {
      press(x, y) { for (let i = 0; i < n; i++) { const b = card(i); if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { if (opts[i] === mood) { k.fx("mgpop_heart", 70, 40); k.finish(true); } else { k.fx("nebox", b.x + b.w / 2, b.y + 10); k.finish(false); } return; } } },
      draw(g) {
        k.subject(g, 70, 46, 26, "#3a2a34", true, mood.id === "anger" ? 0.5 : 1);
        prop(g, "bubble", 116, 22, 1.6); circ(g, 112, 18, 5, mood.c); text(g, mood.ko, 116, 30, "#222", 8);
        if (legend) MOODS.forEach((m, i) => { text(g, `${m.ko} → ${m.rko}`, W - 10, 14 + i * 13, C.dim, 9, "right"); });
        opts.forEach((m, i) => { const b = card(i); rect(g, b.x, b.y, b.w, b.h, "#1c1c26"); frame(g, b.x, b.y, b.w, b.h, C.line); glyph(g, m.resp, b.x + b.w / 2, b.y + 16, 9, C.ink); text(g, m.rko, b.x + b.w / 2, b.y + 35, C.ink, 9); });
      },
    };
  },
  approach(k) {
    const warn = lerp(0.5, 0.28, k.d.tier), sp = lerp(0.6, 0.48, k.d.tier);
    let p = 0, phase = "calm", t = 0, nextAlert = rnd(0.5, 1.3);
    return {
      update(dt) {
        t += dt;
        if (phase === "calm" && t > nextAlert) { phase = "warn"; t = 0; }
        else if (phase === "warn" && t > warn) { phase = "alert"; t = 0; }
        else if (phase === "alert" && t > rnd(0.45, 0.8)) { phase = "calm"; t = 0; nextAlert = rnd(0.4, 1.3); }
        if (k.mouse.down) { if (phase === "alert") { k.fx("nebox", 70 + p * 210, 80); return k.finish(false); } p += sp * dt; if (p >= 1) { k.fx("mgpop_heart", 300, 60); k.finish(true); } }
      },
      press() {}, up() {},
      draw(g) {
        rect(g, 0, 100, W, 50, "#18181e");
        k.subject(g, 300, 74, 30, "#3a2a3a", true, phase === "alert" ? 1 : phase === "warn" ? (Math.floor(t * 20) % 2 ? 0.5 : 0.2) : 0.1);
        if (phase === "alert") { glow(g, 300, 66, 40, C.red, 0.3); text(g, "!", 300, 30, C.red, 14); }
        const hx = 50 + p * 220; rect(g, 0, 89, hx - 8, 6, "#c8a890"); prop(g, "hand", hx, 90, 1.3);
        bar(g, 40, 130, 280, 5, p, C.pink);
      },
    };
  },
  pet(k) {
    const n = k.cnt(2, 4), dirs = [[1, 0, "→"], [-1, 0, "←"], [0, 1, "↓"], [0, -1, "↑"]];
    const seq = Array.from({ length: n }, () => pick(dirs)); let at = 0, start = null;
    return {
      press(x, y) { start = { x, y }; },
      up(x, y) {
        if (!start) return; const dx = x - start.x, dy = y - start.y; start = null; if (Math.hypot(dx, dy) < 30) return;
        const d = Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)], want = seq[at];
        if (d[0] !== want[0] || d[1] !== want[1]) { k.fx("nebox", W / 2, 80); return k.finish(false); }
        at++; k.fx("mgpop_heart", W / 2 + rnd(-30, 30), 70); k.sfx("ui_click", 0.4); if (at >= n) k.finish(true);
      },
      draw(g) {
        k.subject(g, W / 2, 86, 46, "#3a3040", true, 0.3 + 0.7 * (at / n));
        seq.forEach((d, i) => text(g, d[2], W / 2 + (i - (n - 1) / 2) * 30, 18, i < at ? "#2a2a36" : i === at ? C.amber : C.ink, 16));
        if (start && k.mouse.down) line(g, start.x, start.y, k.mouse.x, k.mouse.y, C.pink, 2);
      },
    };
  },
  gift(k) {
    const kinds = [{ s: "heart", c: C.pink }, { s: "star", c: C.amber }, { s: "drop", c: C.cyan }, { s: "diamond", c: C.purple }];
    const want = pick(kinds), sp = lerp(0, 70, k.d.tier), n = 4;
    const items = shuffle([want, ...shuffle(kinds.filter((x) => x !== want)).slice(0, n - 1)]).map((it, i) => ({ ...it, x: 50 + i * 86 }));
    const tricky = k.d.tier > 0.6;   // the decoys share the wanted colour, so you must read the shape
    if (tricky) items.forEach((it) => { if (it !== want) it.c = want.c; });
    return {
      update(dt) { for (const it of items) { it.x += sp * dt; if (it.x > W + 20) it.x -= W + 40; } },
      press(x, y) { const it = items.find((i2) => Math.abs(x - i2.x) < 22 && Math.abs(y - 104) < 22); if (!it) return; if (it.s === want.s) { k.fx("mgpop_heart", it.x, 96); k.finish(true); } else { k.fx("nebox", it.x, 104); k.finish(false); } },
      draw(g) {
        k.subject(g, 60, 40, 22, "#3a2a34", true);
        glyph(g, want.s, 116, 26, 9, want.c);
        rect(g, 0, 124, W, 4, "#22222c");
        prop(g, "bubble", 119, 30, 2.4);
        for (const it of items) { prop(g, "gift", it.x, 100, 1.8); glyph(g, it.s, it.x, 108, 7, it.c); }
      },
    };
  },
  talk(k) {
    const words = pick(TALK.filter((s) => (k.d.tier > 0.5 ? s.length === 4 : true))), chunks = shuffle(words.map((w, i) => ({ w, i })));
    let at = 0;
    const pos = (j) => ({ x: W / 2 + (j - (chunks.length - 1) / 2) * 82 - 36, y: 92, w: 72, h: 28 });
    return {
      press(x, y) {
        for (let j = 0; j < chunks.length; j++) { const b = pos(j), c = chunks[j]; if (c.done || x < b.x || x > b.x + b.w || y < b.y || y > b.y + b.h) continue;
          if (c.i !== at) { k.fx("nebox", b.x + b.w / 2, b.y); return k.finish(false); }
          c.done = true; at++; k.sfx("ui_click", 0.4); if (at >= words.length) { k.fx("mgpop_heart", 22, 30); k.finish(true); } return; }
      },
      draw(g) {
        k.subject(g, 22, 40, 14, "#3a2a34", true); rect(g, 44, 20, W - 64, 40, "#f4f1e8"); frame(g, 44, 20, W - 64, 40, "#c8c4b8");
        text(g, words.slice(0, at).join(" ") + (at < words.length ? " _" : ""), W / 2 + 7, 40, "#222", 12);
        chunks.forEach((c, j) => { const b = pos(j); rect(g, b.x, b.y, b.w, b.h, c.done ? "#16161c" : "#2a2436"); text(g, c.w, b.x + b.w / 2, b.y + b.h / 2, c.done ? "#333" : C.ink, 11); });
      },
    };
  },
  gaze(k) {
    const R = lerp(20, 12, k.d.tier), sp = lerp(50, 120, k.d.tier), need = 0.7;
    let ex = W / 2, ey = H / 2, tx = rnd(40, W - 40), ty = rnd(30, H - 30), held = 0;
    return {
      update(dt) {
        const d = dist(ex, ey, tx, ty); if (d < 4) { tx = rnd(40, W - 40); ty = rnd(30, H - 30); } else { ex += ((tx - ex) / d) * sp * dt; ey += ((ty - ey) / d) * sp * dt; }
        if (k.mouse.inside && dist(k.mouse.x, k.mouse.y, ex, ey) < R) { held += dt; if (held >= need) { k.fx("calm", ex, ey + 8); k.finish(true); } } else held = Math.max(0, held - dt * 0.5);
      },
      draw(g) {
        
        g.fillStyle = "#e8e0d0"; g.beginPath(); g.ellipse(ex, ey, R + 12, R + 4, 0, 0, Math.PI * 2); g.fill();
        circ(g, ex, ey, R * 0.7, "#5a2a3a"); circ(g, ex, ey, R * 0.35, "#111");
        circ(g, ex, ey, R + 16, C.pink, false, 2); g.strokeStyle = C.green; g.lineWidth = 3; g.beginPath(); g.arc(ex, ey, R + 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (held / need)); g.stroke();
      },
    };
  },
  // ---------------- 억압 ----------------
  mash(k) {
    const push = lerp(0.07, 0.05, k.d.tier), back = lerp(0.22, 0.5, k.d.tier);
    let v = 0.4, shake = 0;
    return {
      press() { v += push; shake = 0.08; k.sfx("swing", 0.25); if (Math.random() < 0.35) k.fx("mgpop_shock", 40 + 210 * v, 76); if (v >= 1) { k.fx("slam", W / 2, 90); k.finish(true); } },
      update(dt) { v -= back * dt * (0.6 + v); shake = Math.max(0, shake - dt); if (v <= 0) { k.fx("nebox", W / 2, 80); k.finish(false); } },
      draw(g) {
        const sx = shake > 0 ? rnd(-2, 2) : 0;
        k.subject(g, 290 + sx, 70, 34, "#4a2a2a", true, 1 - v * 0.7);
        rect(g, 40, 62, 210 * v, 16, C.blue); rect(g, 40 + 210 * v - 4 + sx, 54, 8, 32, C.ink);
        frame(g, 40, 58, 214, 24, C.line); bar(g, 40, 120, 280, 6, v, v > 0.7 ? C.green : C.amber);
      },
    };
  },
  crack(k) {
    const n = k.cnt(4, 7), grow = lerp(1.6, 0.85, k.d.tier), every = lerp(0.5, 0.28, k.d.tier), slots = 6;
    let sealed = 0, spawn = 0.1, cracks = [], seals = [];
    const slotX = (i) => 40 + i * 56;
    return {
      update(dt) {
        spawn -= dt;
        if (spawn <= 0 && cracks.length < 3 && sealed + cracks.length < n) { const free = [...Array(slots).keys()].filter((i) => !cracks.some((c) => c.i === i)); if (free.length) cracks.push({ i: pick(free), age: 0 }); spawn = every; }
        for (const c of cracks) { c.age += dt; if (c.age > grow) { k.fx("nebox", slotX(c.i), 70); return k.finish(false); } }
      },
      press(x, y) { const c = cracks.find((c2) => Math.abs(x - slotX(c2.i)) < 26 && y > 20 && y < 125); if (!c) return; cracks = cracks.filter((c2) => c2 !== c); sealed++; seals.push({ i: c.i }); if (seals.length > 3) seals.shift(); k.fx("mgpop_spark", slotX(c.i), 78); k.sfx("ui_click", 0.4); if (sealed >= n) k.finish(true); },
      draw(g) {
        
        for (let i = 0; i < slots; i++) { g.save(); g.translate(slotX(i), 72); g.scale(50 / 22, 100 / 22); g.translate(-slotX(i), -72); prop(g, "panel", slotX(i), 72); g.restore(); }
        for (const sd of seals) prop(g, "seal", slotX(sd.i), 72, 1.4);
        for (const c of cracks) { const f = c.age / grow, x = slotX(c.i); g.strokeStyle = f > 0.7 ? C.red : C.amber; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 72 - 46 * f); g.lineTo(x - 6, 60); g.lineTo(x + 5, 78); g.lineTo(x, 72 + 46 * f); g.stroke(); glow(g, x, 72, 30 * f, C.red, 0.3 * f); }
        pips(g, sealed, n, W / 2, H - 10);
      },
    };
  },
  shard(k) {
    const n = k.cnt(4, 7), sp = lerp(36, 80, k.d.tier), every = lerp(0.55, 0.32, k.d.tier), R = 64;
    let broken = 0, spawn = 0, ps = [];
    return {
      update(dt) {
        spawn -= dt; if (spawn <= 0 && broken + ps.length < n) { const a = rnd(0, Math.PI * 2); ps.push({ a, r: 6, rot: 0 }); spawn = every; }
        for (const p of ps) { p.r += sp * dt; p.rot += dt * 6; if (p.r > R * 1.5) { k.fx("nebox", W / 2 + Math.cos(p.a) * p.r, H / 2 + Math.sin(p.a) * p.r * 0.55); return k.finish(false); } }
      },
      press(x, y) { const p = ps.find((q) => dist(x, y, W / 2 + Math.cos(q.a) * q.r, H / 2 + Math.sin(q.a) * q.r * 0.55) < 14); if (!p) return; ps = ps.filter((q) => q !== p); broken++; k.fx("hit_RED", W / 2 + Math.cos(p.a) * p.r, H / 2 + Math.sin(p.a) * p.r * 0.55); k.sfx("swing", 0.3); if (broken >= n) k.finish(true); },
      draw(g) {
        g.strokeStyle = "#5a2a2a"; g.lineWidth = 2; g.beginPath(); g.ellipse(W / 2, H / 2, R * 1.5, R * 1.5 * 0.55, 0, 0, Math.PI * 2); g.stroke();
        k.subject(g, W / 2, H / 2, 16, "#4a2a3a", true);
        for (const p of ps) prop(g, "shard", W / 2 + Math.cos(p.a) * p.r, H / 2 + Math.sin(p.a) * p.r * 0.55, 1, p.rot);
        pips(g, broken, n, W / 2, H - 8, C.red);
      },
    };
  },
  vent(k) {
    const tubes = k.d.tier > 0.5 ? 5 : 4, need = k.cnt(5, 8), rates = Array.from({ length: tubes }, () => rnd(0.14, 0.3) * lerp(1, 1.7, k.d.tier));
    const v = Array.from({ length: tubes }, () => rnd(0.05, 0.4)); let vented = 0;
    const tx = (i) => W / 2 + (i - (tubes - 1) / 2) * 52;
    return {
      update(dt) { for (let i = 0; i < tubes; i++) { v[i] += rates[i] * dt; if (v[i] >= 1) { k.fx("nebox", tx(i), 30); return k.finish(false); } } },
      press(x, y) {
        const i = [...Array(tubes).keys()].find((j) => Math.abs(x - tx(j)) < 20 && y > 10 && y < 135); if (i == null) return;
        if (v[i] >= 0.45) { vented++; k.fx("mgpop_steam", tx(i), 30); k.sfx("ui_click", 0.4); if (vented >= need) return k.finish(true); }
        v[i] = 0;
      },
      draw(g) {
        line(g, 20, 22, W - 20, 22, C.red, 1);
        for (let i = 0; i < tubes; i++) prop(g, "valve", tx(i), 136, 0.7);
        for (let i = 0; i < tubes; i++) { const x = tx(i), h = 110 * v[i]; rect(g, x - 16, 22, 32, 110, "#1c1c26"); rect(g, x - 14, 132 - h, 28, h, v[i] >= 0.45 ? (v[i] > 0.8 ? C.red : C.amber) : C.steel); frame(g, x - 16, 22, 32, 110, C.line); }
        text(g, `${vented}/${need}`, W - 8, H - 8, C.dim, 9, "right");
      },
    };
  },
  cut(k) {
    const reds = k.cnt(2, 3), blues = k.cnt(1, 3), n = reds + blues;
    const xs = shuffle(Array.from({ length: n }, (_, i) => 40 + (i + 0.5) * ((W - 80) / n)));
    const wires = xs.map((x, i) => ({ red: i < reds, pts: [{ x: x + rnd(-14, 14), y: 8 }, { x: x + rnd(-24, 24), y: H / 2 }, { x: x + rnd(-14, 14), y: H - 8 }], cut: false }));
    let last = null;
    const slash = (a, b) => {
      for (const w of wires) if (!w.cut && (segX(a, b, w.pts[0], w.pts[1]) || segX(a, b, w.pts[1], w.pts[2]))) {
        w.cut = true; k.fx(w.red ? "mgpop_spark" : "nebox", (a.x + b.x) / 2, (a.y + b.y) / 2 + 6);
        if (!w.red) return k.finish(false);
        if (wires.every((x) => !x.red || x.cut)) return k.finish(true);
      }
    };
    return {
      press(x, y) { last = { x, y }; },
      move(x, y) { if (!k.mouse.down || !last) return; const p = { x, y }; slash(last, p); last = p; },
      up() { last = null; },
      draw(g) {
        
        for (const w of wires) { g.strokeStyle = w.red ? C.red : C.blue; g.lineWidth = 3; g.globalAlpha = w.cut ? 0.25 : 1; g.beginPath(); g.moveTo(w.pts[0].x, w.pts[0].y); g.lineTo(w.pts[1].x, w.pts[1].y); g.lineTo(w.pts[2].x, w.pts[2].y); g.stroke(); g.globalAlpha = 1; }
        if (last && k.mouse.down) circ(g, k.mouse.x, k.mouse.y, 3, C.ink);
      },
    };
  },
  shackle(k) {
    const n = k.cnt(2, 4), sp = lerp(1.2, 2.6, k.d.tier), r = lerp(12, 8, k.d.tier);
    let misses = k.d.tier < 0.5 ? 1 : 0;
    const limbs = Array.from({ length: n }, (_, i) => ({ a: (i / n) * Math.PI * 2, d: rnd(42, 58), w: rnd(0.7, 1.3) * (Math.random() < 0.5 ? 1 : -1), locked: false }));
    const pos = (l) => ({ x: W / 2 + Math.cos(l.a) * l.d * 1.6, y: H / 2 + Math.sin(l.a) * l.d * 0.85 });
    return {
      update(dt) { for (const l of limbs) if (!l.locked) l.a += l.w * sp * dt; },
      press(x, y) {
        const l = limbs.find((q) => !q.locked && dist(x, y, pos(q).x, pos(q).y) < r + 4);
        if (!l) { k.fx("hit_RED", x, y); if (misses-- <= 0) k.finish(false); return; }
        l.locked = true; const p = pos(l); k.fx("slam", p.x, p.y + 4); k.sfx("swing", 0.3); if (limbs.every((q) => q.locked)) k.finish(true);
      },
      draw(g) {
        k.subject(g, W / 2, H / 2, 22, "#4a2a2a", true);
        for (const l of limbs) { const p = pos(l); line(g, W / 2, H / 2, p.x, p.y, "#3a2222", 5); circ(g, p.x, p.y, r, C.flesh); prop(g, l.locked ? "shackle" : "shackle_open", p.x, p.y, 0.9); if (!l.locked) circ(g, p.x, p.y, r + 3, C.amber, false, 1); }
        if (misses > 0) text(g, `여유 ${misses}`, W - 8, 10, C.dim, 9, "right");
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
    preloadMiniFx();
  }

  hide() { this.stop?.(); this.el.classList.add("hidden"); this.el.classList.remove("melt"); this.el.innerHTML = ""; }
  /** short stamp over the round that just ended */
  verdict(text_, good) {
    const v = document.createElement("div");
    v.className = `verdict ${good ? "good" : "bad"}`; v.textContent = text_;
    this.el.appendChild(v);
  }
  abort() { if (this._finish) this._finish(false, true); }

  /** Shows the start sequence line briefly. */
  intro(ms = 900) {
    this.el.classList.remove("hidden");
    this.el.innerHTML = `<div class="miniHead"><b>${START_PHRASE}</b></div><div class="miniArea intro"><div class="scan"></div></div>`;
    return new Promise((r) => setTimeout(r, ms));
  }

  /** One PE-box task. diff = { tier, limit, floor } (ms). Resolves true (PE) or false (NE) when the box ends:
   *  a clear ends it at max(clear time, floor), a fail at max(fail time, 75% of the limit).
   *  this.lastTime = the box's length (ms), this.lastAcc = how early it was cleared (0..1). */
  play(workId, diff, label, phrase, melt = false, forceArch = null, subjectUrl = null) {
    const arch = forceArch || ARCH_OF[phrase] || FALLBACK[workId];
    const limitS = (diff.limit || 5000) / 1000, floorS = Math.min(limitS, (diff.floor || 1500) / 1000);
    this.el.classList.remove("hidden");
    this.el.classList.toggle("melt", !!melt);
    this.el.innerHTML = `<div class="miniHead"><b>${phrase}</b><span class="sp"></span>${melt ? '<span class="small9 bad">클리포트 폭주&nbsp;</span>' : ""}<span class="small9 dim">${label}</span></div>
      <canvas class="mg" id="mgc"></canvas><div class="mgTimer"><i id="mgt"></i><b id="mgf" style="left:${(floorS / limitS) * 100}%"></b></div>
      <div class="small9 dim miniHelp" id="mgh">${GAME_KO[arch]} — ${HELP[arch]}</div>`;
    const cv = document.getElementById("mgc"), bar_ = document.getElementById("mgt"), dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    cv.width = W * dpr; cv.height = H * dpr;
    const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.imageSmoothingEnabled = false;
    const GRACE = 0.35;   // a short "ready" beat: clicks still coming from the previous box don't land in this one
    return new Promise((resolve) => {
      let done = false, ended = false, ok = false, raf = 0, t = 0, endAt = 0, last = performance.now(), grace = GRACE;
      const cleanup = [], fxs = [];
      const on = (tg, ev, fn, o) => { tg.addEventListener(ev, fn, o); cleanup.push(() => tg.removeEventListener(ev, fn, o)); };
      const mouse = { x: -99, y: -99, down: false, inside: false };
      const end = () => {
        if (ended) return; ended = true;
        cancelAnimationFrame(raf); cleanup.forEach((f) => f());
        this._finish = null; this.stop = null;
        resolve(ok);
      };
      const finish = (res, silent) => {
        if (done) return; done = true; ok = !!res;
        this.lastTime = Math.round((ok ? Math.max(t, floorS) : Math.max(t, limitS * 0.75)) * 1000);
        this.lastAcc = ok ? clamp(1 - t / limitS) : 0;
        if (silent) { end(); return; }
        endAt = this.lastTime / 1000;
        cv.classList.add(ok ? "ok" : "ng");
        fxs.push({ key: ok ? "pebox" : "nebox", x: W - 26, y: 34, t: 0 });
        this.sfx?.(ok ? "pe_success" : "pe_fail", 0.5);
      };
      this._finish = (res, silent) => finish(res, silent);
      this.stop = () => finish(false, true);
      const k = {
        W, H, d: diff, phrase, mouse,
        get t() { return t; },
        cnt: (lo, hi) => Math.round(lo + (hi - lo) * diff.tier),
        fx: (key, x, y, o = {}) => { if (MFX[key]) fxs.push({ key, x, y, t: 0, flip: !!o.flip }); },
        sfx: (key, v) => this.sfx?.(key, v),
        finish: (res) => finish(res),
        subject: (g2, x, y, r, c, _eyes, open = 1) => subject(g2, subjectUrl, x, y, r, c, open),
      };
      const game = GAMES[arch](k);
      const pos = (e) => { const r = cv.getBoundingClientRect(); mouse.x = ((e.clientX - r.left) / r.width) * W; mouse.y = ((e.clientY - r.top) / r.height) * H; mouse.inside = mouse.x >= 0 && mouse.x <= W && mouse.y >= 0 && mouse.y <= H; };
      on(cv, "pointerdown", (e) => { e.preventDefault(); if (done || grace > 0) return; pos(e); mouse.down = true; try { cv.setPointerCapture(e.pointerId); } catch { /* synthetic */ } game.press?.(mouse.x, mouse.y); });
      on(window, "pointermove", (e) => { pos(e); if (!done && grace <= 0) game.move?.(mouse.x, mouse.y); });
      on(window, "pointerup", (e) => { if (!mouse.down) return; pos(e); mouse.down = false; if (!done && grace <= 0) game.up?.(mouse.x, mouse.y); });
      on(cv, "pointerleave", () => { mouse.inside = false; });
      on(cv, "contextmenu", (e) => e.preventDefault());
      on(window, "keydown", (e) => { if (e.code !== "Space") return; e.preventDefault(); if (e.repeat || done || grace > 0) return; mouse.down = true; game.press?.(mouse.x, mouse.y); });
      on(window, "keyup", (e) => { if (e.code !== "Space") return; mouse.down = false; if (!done) game.up?.(mouse.x, mouse.y); });
      const render = () => {
        g.clearRect(0, 0, W, H); rect(g, 0, 0, W, H, C.bg);
        if (backdrop(g, workId, performance.now() / 1000)) { g.fillStyle = "rgba(8,8,12,0.3)"; g.fillRect(0, 0, W, H); }
        game.draw(g);
        if (grace > 0) {   // ready beat: the task is shown but not live yet
          g.fillStyle = "rgba(8,8,12,0.5)"; g.fillRect(0, 0, W, H);
          text(g, "준비", W / 2, H / 2, C.amber, 14); bar(g, W / 2 - 40, H / 2 + 14, 80, 3, 1 - grace / GRACE, C.amber);
        }
        for (const f of fxs) {
          const [frames, fw, fh, ox, oy] = MFX[f.key], im = fxSheet(f.key), i = Math.min(frames - 1, Math.floor(f.t * 30));
          if (!im.complete || !im.naturalWidth) continue;
          const cols = Math.max(1, Math.floor(im.naturalWidth / fw)), sx = (i % cols) * fw, sy = Math.floor(i / cols) * fh;
          g.save(); if (f.flip) { g.translate(f.x * 2, 0); g.scale(-1, 1); }
          g.drawImage(im, sx, sy, fw, fh, Math.round(f.x - ox), Math.round(f.y - oy), fw, fh); g.restore();
        }
        if (done) {   // the box is being processed: shows how much time the clear saved
          g.fillStyle = "rgba(10,10,14,0.45)"; g.fillRect(0, 0, W, H);
          text(g, ok ? "PE-박스" : "NE-박스", W / 2, H / 2 - 8, ok ? C.green : C.red, 14);
          if (ok) text(g, `${(limitS - endAt).toFixed(1)}초 단축`, W / 2, H / 2 + 10, C.ink, 10);
        }
        const shown = done ? endAt : t;
        bar_.style.width = `${Math.max(0, 100 - (shown / limitS) * 100)}%`;
        bar_.className = done ? (ok ? "ok" : "ng") : t > floorS ? "late" : "";
      };
      const step = (now) => {
        if (ended) return;
        const dt = clamp((now - last) / 1000, 0, 0.05); last = now;
        if (grace > 0) { grace -= dt; render(); raf = requestAnimationFrame(step); return; }
        t += dt;
        for (const f of fxs) f.t += dt;
        for (let i = fxs.length - 1; i >= 0; i--) if (fxs[i].t * 30 > MFX[fxs[i].key][0] + 2) fxs.splice(i, 1);
        if (!done) { game.update?.(dt); if (!done && t >= limitS) finish(false); }
        else if (t >= endAt) { end(); return; }
        render();
        raf = requestAnimationFrame(step);
      };
      render();
      raf = requestAnimationFrame(step);
    });
  }
}
