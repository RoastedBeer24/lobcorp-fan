// Facility layout: departments stacked as floors, each with its rooms, containment unit slots and elevators.
// All floors live in one world (floor f is offset by f * FLOOR_H tiles), so everything keeps simulating;
// people change floors only by elevator (players) — NPCs and breaching abnormalities stay on their floor.
export const T = 16;
export const FLOOR_H = 22;          // tiles per floor
export const FLOORS = 4;
export const UNITS_PER_FLOOR = 4;   // 3 abnormality units + 1 tool unit
export const TOOL_SLOT = 3;         // index of the tool unit on each floor

// departments by floor (the first one is 지휘팀); later ones follow the original's department names
export const DEPTS = [
  { id: "command", name: "지휘팀", color: "#f0b429", unlock: 0 },
  { id: "info", name: "정보팀", color: "#a070d8", unlock: 4 },
  { id: "safety", name: "안전팀", color: "#4fd17a", unlock: 8 },
  { id: "training", name: "교육팀", color: "#e8a040", unlock: 12 },
];

// # wall  . floor  c containment floor  D containment door  E elevator (solid, drawn as a lift door)
// top row: office (F1: control room) | main room (a side door joins the two) | tool unit ;
// corridor with elevators at both ends ; bottom row: units 0 · 1 · 2   (layout drawn by the user)
const FLOOR_MAP = [
  "###############################",
  "#.........#.........#ccccccccc#",
  "#.........#.........#ccccccccc#",
  "#.........#.........#ccccccccc#",
  "#.........#.........#ccccccccc#",
  "#.........#.........#ccccccccc#",
  "#.........#.........#ccccccccc#",
  "#.........#.........#ccccccccc#",
  "#####.#########.#########D#####",
  "#.............................#",
  "E.............................E",
  "E.............................E",
  "#.............................#",
  "#####D#########D#########D#####",
  "#ccccccccc#ccccccccc#ccccccccc#",
  "#ccccccccc#ccccccccc#ccccccccc#",
  "#ccccccccc#ccccccccc#ccccccccc#",
  "#ccccccccc#ccccccccc#ccccccccc#",
  "#ccccccccc#ccccccccc#ccccccccc#",
  "#ccccccccc#ccccccccc#ccccccccc#",
  "#ccccccccc#ccccccccc#ccccccccc#",
  "###############################",
].map((r, y) => (y === 4 ? r.slice(0, 10) + "." + r.slice(11) : r));   // door between the control room/office and the main room
export const MAP_W = FLOOR_MAP[0].length;
export const MAP = Array.from({ length: FLOORS }, () => FLOOR_MAP).flat();

const oy = (f) => f * FLOOR_H * T;
const P = (x, y, f = 0) => ({ x: x * T, y: y * T + oy(f) });
const R = (x1, y1, x2, y2, f) => ({ x1: x1 * T, x2: x2 * T, y1: y1 * T + oy(f), y2: y2 * T + oy(f) });

function unit(cx, top, f, k) {
  const x = cx * T + 8, o = oy(f);
  const base = top
    ? { rect: R(cx - 4, 1, cx + 5, 9, f), door: { x, y: 8.5 * T + o }, out: { x, y: 9.6 * T + o }, console: { x, y: 9 * T + 6 + o },
        consoleImg: { x: x + 12, y: 9 * T + 4 + o }, workSpot: { x, y: 6.75 * T + o }, abno: { x, y: 3.75 * T + o }, label: { x, y: 10 * T + o } }
    : { rect: R(cx - 4, 13, cx + 5, 21, f), door: { x, y: 13.5 * T + o }, out: { x, y: 12.4 * T + o }, console: { x, y: 12 * T + 10 + o },
        consoleImg: { x: x + 12, y: 12 * T + 12 + o }, workSpot: { x, y: 15.3 * T + o }, abno: { x, y: 18.7 * T + o }, label: { x, y: 12 * T + 2 + o } };
  return { top, x, floor: f, k, tool: k === TOOL_SLOT, ...base };
}
// global slot index = floor * UNITS_PER_FLOOR + k
export const UNIT_SLOTS = Array.from({ length: FLOORS }, (_, f) => [unit(5, false, f, 0), unit(15, false, f, 1), unit(25, false, f, 2), unit(25, true, f, 3)]).flat();

export const FLOOR_RECT = (f) => ({ x1: 0, x2: MAP_W * T, y1: oy(f), y2: oy(f) + FLOOR_H * T });
export const CTRL_F = (f) => R(1, 1, 10, 8, f);
export const MAIN_F = (f) => R(10, 1, 20, 8, f);   // includes the side doorway from the control room
export const CTRL = CTRL_F(0), MAIN = MAIN_F(0);
export const SPAWN = P(6.5, 4.5, 0);                 // the shift starts in the control room (F1)
export const END_TERM = { x: 3 * T + 8, y: 1 * T + 14 };
// solid furniture standing in the rooms — the one list both the collisions and the 3D view are built from.
// x: centre, y: the front (south) edge, w × d: footprint
export const FURNITURE = (f) => { const o = oy(f); return [
  { kind: "bench", x: 13 * T + 4, y: 3 * T + 8 + o, w: 26, d: 6 }, { kind: "table", x: 17 * T + 8, y: 4 * T + 6 + o, w: 18, d: 6 }, { kind: "bench", x: 13 * T + 4, y: 6 * T + 8 + o, w: 26, d: 6 },
  ...(f > 0 ? [{ kind: "table", x: 5 * T + 8, y: 4 * T + 2 + o, w: 18, d: 6 }] : []),   // department office
]; };
// how much room a contained abnormality takes (nobody walks through it); default 11
export const ABNO_RADIUS = { wellcheers: 19, mhz176: 15, spider_bud: 12, armor: 12, shy_look: 24, beauty_beast: 16, bloodbath: 14, old_lady: 13, wall_lady: 13, cherry_grave: 16, scorched_girl: 9, universe_fragment: 13, punishing_bird: 9, ppodae: 9, void_dream: 14, meat_lantern: 11, woodsman: 13, helper: 10, rudolta: 16, scarecrow: 9, butterfly: 11, porccubus: 12, schadenfreude: 11, red_shoes: 9, bracelet: 9, adjust: 9, prophecy: 9, theresia: 9 };
export const REGEN_POS = (f) => ({ x: 18 * T + 4, y: 1 * T + 10 + oy(f) });
// elevators at both ends of each corridor (interaction point and where you step out)
export const ELEVATORS = Array.from({ length: FLOORS }, (_, f) => [{ floor: f, side: 0, x: 1.4 * T, y: 11 * T + oy(f), door: P(0.5, 11, f) }, { floor: f, side: 1, x: (MAP_W - 1.4) * T, y: 11 * T + oy(f), door: P(MAP_W - 0.5, 11, f) }]).flat();

const NAV_F = (f) => ({ mainCol: 15.5 * T, mainExitIn: P(15.5, 7.6, f), mainExitOut: P(15.5, 9.6, f), ctrlIn: P(5.5, 7.4, f), ctrlOut: P(5.5, 9.6, f), o: oy(f) });
export const IDLE_F = (f) => [P(15.5, 2.6, f), P(12.4, 4.6, f), P(17.8, 5.8, f), P(17.6, 2.9, f), P(15.5, 5.2, f)];
export const IDLE_SPOTS = IDLE_F(0);

export const floorOf = (p) => Math.max(0, Math.min(FLOORS - 1, Math.floor(p.y / (FLOOR_H * T))));
const inR = (p, r) => p.x > r.x1 && p.x < r.x2 && p.y > r.y1 && p.y < r.y2;
// "<area>@<floor>": main / ctrl / corridor / u<global slot>
export function areaOf(p) {
  const f = floorOf(p), o = oy(f);
  if (inR(p, MAIN_F(f))) return `main@${f}`;
  if (inR(p, CTRL_F(f))) return `ctrl@${f}`;
  for (let k = 0; k < UNITS_PER_FLOOR; k++) {
    const i = f * UNITS_PER_FLOOR + k, u = UNIT_SLOTS[i];
    if (inR(p, u.rect) && !(u.top ? p.y > 8 * T + 4 + o : p.y < 13 * T + 12 + o)) return `u${i}@${f}`;
  }
  return `corridor@${f}`;
}
const kind = (a) => a.split("@")[0];
/** the floor rectangle of an area as a centred box { x, y, w, h } (room-wide telegraphs) */
export function areaBox(area) {
  const [k, fs] = area.split("@"), f = +fs || 0, o = oy(f), u = k[0] === "u" ? UNIT_SLOTS[+k.slice(1)] : null;
  const r = k === "main" ? MAIN_F(f) : k === "ctrl" ? CTRL_F(f) : u ? u.rect : { x1: T, x2: (MAP_W - 1) * T, y1: 8 * T + 4 + o, y2: 13 * T + 12 + o };
  return { x: (r.x1 + r.x2) / 2, y: (r.y1 + r.y2) / 2, w: r.x2 - r.x1, h: r.y2 - r.y1 };
}
export const unitOfArea = (a) => (a && a[0] === "u" ? UNIT_SLOTS[+kind(a).slice(1)] : null);

// path from a point to a target on the same floor, through the room doors (safe nodes only)
export function pathTo(from, to) {
  const a = areaOf(from), b = areaOf(to), pts = [], N = NAV_F(floorOf(from));
  const leave = (area, p) => {
    const k = kind(area);
    if (k === "main") pts.push({ x: N.mainCol, y: p.y }, { x: N.mainCol, y: 7.4 * T + N.o }, N.mainExitIn, N.mainExitOut);
    else if (k === "ctrl") pts.push(N.ctrlIn, N.ctrlOut);
    else { const u = unitOfArea(area); if (u) pts.push(u.door, u.out); }
  };
  const enter = (area, p) => {
    const k = kind(area);
    if (k === "main") pts.push(N.mainExitOut, N.mainExitIn, { x: N.mainCol, y: 7.4 * T + N.o }, { x: N.mainCol, y: p.y });
    else if (k === "ctrl") pts.push(N.ctrlOut, N.ctrlIn);
    else { const u = unitOfArea(area); if (u) pts.push(u.out, u.door); }
  };
  if (a === b) { if (kind(a) === "main") pts.push({ x: N.mainCol, y: from.y }, { x: N.mainCol, y: to.y }); }
  else { leave(a, from); enter(b, to); }
  pts.push(to);
  return pts;
}

const between = (a, b) => a + Math.random() * (b - a);
export function randomPointIn(area) {
  const [k, fs] = area.split("@"), f = +fs || 0, o = oy(f);
  if (k === "main") { const s = IDLE_F(f); return s[Math.floor(Math.random() * s.length)]; }
  if (k === "ctrl") return { x: between(2 * T, 9 * T), y: between(2 * T, 7.2 * T) + o };
  const u = unitOfArea(area);
  if (u) return { x: between(u.rect.x1 + 16, u.rect.x2 - 16), y: (u.top ? between(5 * T, 7.4 * T) : between(14.4 * T, 16.8 * T)) + o };
  return { x: between(2 * T, (MAP_W - 2) * T), y: between(9.3 * T, 12.4 * T) + o };
}

// a spot to stroll to (idle wandering): anywhere open in the main room (clear of the regenerator), control room or corridor
export function wanderPoint(area) {
  const [k, fs] = area.split("@"), f = +fs || 0, o = oy(f);
  if (k === "main") { for (let i = 0; i < 8; i++) { const p = { x: between(11.4 * T, 19.2 * T), y: between(2.3 * T, 7 * T) + o }, r = REGEN_POS?.(f); if (!r || Math.hypot(p.x - r.x, p.y - r.y) > 18) return p; } }
  return randomPointIn(area);
}
export const slotFloor = (i) => Math.floor(i / UNITS_PER_FLOOR);
export const isToolSlot = (i) => i % UNITS_PER_FLOOR === TOOL_SLOT;
// a random walkable spot on one floor (wandering panics stay on their floor)
export function randomSpotOnFloor(f) { const k = ["main", "corridor", "ctrl"][Math.floor(Math.random() * 3)]; return randomPointIn(`${k}@${f}`); }

// 소속 버프 (original "Continued Service Benefits", fan progression): base level, raised with LOB; a 팀장 gets ×1.5 (rounded down)
export const LEADER_MULT = 1.5;
// prices (user): 지휘팀 3 LOB, 정보팀 4 LOB, 안전·교육팀 5 LOB per purchase (each level)
const cost = (n, p) => new Array(n).fill(p);
const lead = (v) => Math.floor(v * LEADER_MULT);
const buffUp = (ko, val, p, desc, unit = "") => ({ ko: `소속 버프: ${ko}`, cost: cost(3, p), val, buff: true, show: (v) => `${desc} +${v}${unit} (팀장 +${lead(v)}${unit})` });
// 교육팀: growth +5/+10/+15%, the last level replaces it with all stats +4 (original captain bonus; buffs don't stack)
const trainUp = { ko: "소속 버프: 성장률 → 전 능력치", cost: cost(3, 5), val: [5, 10, 15, 4], buff: true,
  show: (v, lv) => (lv === 3 ? `부서 직원 모든 능력치 +4 (팀장 +${lead(4)})` : `부서 직원 작업 성장률 +${v}% (팀장 +${lead(v)}%)`) };
export const DEPT_BUFF = [
  { up: buffUp("이동 속도", [3, 5, 7, 10], 3, "부서 직원 이동 속도"), fx: (v) => [{ sub: "move", v }] },                       // 지휘팀
  { up: buffUp("절제", [3, 5, 7, 10], 4, "부서 직원 절제"), fx: (v) => [{ stat: "temperance", v }] },                            // 정보팀
  { up: buffUp("용기·지혜", [3, 5, 7, 10], 5, "부서 직원 용기·지혜"), fx: (v) => [{ stat: "fortitude", v }, { stat: "prudence", v }] }, // 안전팀
  { up: trainUp, fx: (v, lv) => (lv === 3 ? ["fortitude", "prudence", "temperance", "justice"].map((stat) => ({ stat, v })) : [{ growth: v }]) },   // 교육팀
];
// department upgrades bought with LOB (fan rule)
export const FLOOR_UP = {};   // (old temporary upgrades — 재생로·인원·보안 — were replaced by the departments' research)
export const SAFETY_UP = {   // 안전팀 research (original)
  regenHp: { ko: "재생로 MK2", cost: cost(1, 5), val: [6, 12], show: (v) => `재생로 체력 회복 ${v}` },
  regenSp: { ko: "정신 오염 중화 가스", cost: cost(1, 5), val: [6, 12], show: (v) => `재생로 정신력 회복 ${v}` },
  regenInvaded: { ko: "재생로 판별식 수정", cost: cost(1, 5), val: [0, 1], show: (v) => (v ? "환상체가 침입해도 절반 속도로 작동" : "환상체가 침입하면 재생로 정지") },
};
export const TRAIN_UP = {   // 교육팀 research (original)
  manuals: { ko: "교육 매뉴얼 보급", cost: cost(1, 5), val: [0, 50], show: (v) => (v ? `작업으로 얻는 능력치 +${v}% (전 직원)` : "작업 성장 그대로") },
  clerkEdu: { ko: "직무 교육 강화", cost: cost(1, 5), val: [0, 1], show: (v) => (v ? "사무직 체력·정신력 15~21, 권총 강화 (RED 3~4 · 8발 · 빠른 장전 · 명중률↑)" : "사무직 기본 권총 (RED 2~3 · 6발 · 장전 2.5초)") },
  hiring: { ko: "고용 절차 강화", cost: cost(1, 5), val: [0, 5], show: (v) => (v ? `새로 고용한 직원 기본 능력치 +${v}` : "고용 직원 능력치 그대로") },
};
export const TT2_SPEEDS = [1, 1.25, 1.5, 1.75, 2];   // speeds the TT2 protocol unlocks (one research)
export const CMD_UP = {   // 지휘팀
  tt2: { ko: "TT2 프로토콜", cost: cost(1, 3), val: [0, 1], show: (v) => (v ? "호스트가 배속 설정 가능 (×1~×2)" : "배속 없음") },
  joint: { ko: "합동 지휘", cost: cost(1, 3), val: [0, 1], show: (v) => (v ? "다른 부서 환상체에도 NPC 작업 지시 가능" : "NPC는 자기 부서 환상체만") },
  recall: { ko: "소집 호출", cost: cost(1, 3), val: [0, 1], show: (v) => (v ? "전 직원에게 소속 부서 복귀 명령 가능" : "소집 호출 없음") },
};
export const INFO_UP = {   // 정보팀 research (original)
  govis: { ko: "G.O 시각화", cost: cost(1, 4), val: [0, 1], show: (v) => (v ? "직원 체력·정신력, 탈출한 환상체 체력이 원형 게이지로 보임" : "다른 직원·환상체의 체력이 보이지 않음") },
  dmgnorm: { ko: "피해 정규화", cost: cost(1, 4), val: [0, 1], show: (v) => (v ? "피해·회복 수치가 숫자로 정확히 보임" : "피해 숫자가 보이지 않음") },
  manual: { ko: "환상체 대응 매뉴얼", cost: cost(1, 4), val: [0, 1], show: (v) => (v ? "사무직이 WAW 등급까지는 환상체를 보고도 바로 패닉하지 않음" : "사무직은 TETH 이상 환상체를 보면 거의 즉시 패닉") },
};
const DEPT_UPS = [CMD_UP, INFO_UP, SAFETY_UP, TRAIN_UP];
export const upTable = (f) => ({ buff: DEPT_BUFF[f].up, ...DEPT_UPS[f] });
export const deptCapBase = 5;   // every department holds at most 5 people (players included)
export const newUps = (f) => Object.fromEntries(Object.keys(upTable(f)).map((k) => [k, 0]));
export const newFloors = () => DEPTS.map((d, f) => ({ unlocked: f === 0, up: newUps(f), leader: f === 0 ? "me" : null }));   // the host starts as 지휘팀 팀장

// ---- sight (fan rule after the user): a circle around each person, blocked by walls; unit interiors are seen
// through the window in their door (door tiles are see-through, walls and elevators are not) ----
export const SIGHT = 8 * T;
const opaque = (x, y) => { const r = MAP[Math.floor(y / T)]; const c = r ? r[Math.floor(x / T)] : "#"; return c === "#" || c === "E" || c === undefined; };
// visibility polygon for drawing the local player's sight: rays out to the range, stopped by walls
export function sightPolygon(o, range = SIGHT, rays = 144) {
  const ex = o.x, ey = o.y - 6, pts = [];
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a);
    let d = 0; while (d < range) { const nd = Math.min(range, d + 3); if (opaque(ex + dx * nd, ey + dy * nd)) { d = nd + 2; break; } d = nd; }   // +2: show the wall face it hit
    pts.push({ x: ex + dx * Math.min(range, d), y: ey + dy * Math.min(range, d) });
  }
  return pts;
}
/** the tile at a point is a wall or a lift shaft (stops sight, blows and bullets alike) */
export const opaqueAt = opaque;
export function canSee(a, b, range = SIGHT) {
  const ax = a.x, ay = a.y - 6, bx = b.x, by = b.y - 6, d = Math.hypot(bx - ax, by - ay);
  if (d > range) return false;
  const n = Math.ceil(d / 4);
  for (let i = 1; i < n; i++) { const t = i / n; if (opaque(ax + (bx - ax) * t, ay + (by - ay) * t)) return false; }
  return true;
}

// clerks (original): 5 per open department; benefit by how many are alive and sane (I / II / III), Korean wiki values
export const CLERKS_PER_DEPT = 5;
export const CLERK_BENEFIT = [
  { ko: "전 직원 이동 속도", vals: [1, 3, 5], unit: "", fx: (v) => [{ sub: "move", v }] },          // 지휘팀
  { ko: "전 직원 작업 성공률", vals: [1, 3, 5], unit: "%", fx: (v) => [{ sub: "rate", v }] },       // 정보팀
  { ko: "전 직원 회복 효율", vals: [10, 30, 50], unit: "%", recovery: true },                         // 안전팀 (regenerator)
  { ko: "전 직원 능력치 상승", vals: [1, 3, 5], unit: "%", fx: (v) => [{ growth: v }] },            // 교육팀
];
