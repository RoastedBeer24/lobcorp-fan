import { newFloors, newUps, upTable, FLOORS, UNITS_PER_FLOOR, TOOL_SLOT } from "../scenes/layout.js";
import { ABNOS } from "../data/abnos.js";
// Persistent state in localStorage (per browser). Wrapped in try/catch: storage can be unavailable.
const KEY = "lcfan.save.v2";
const SKEY = "lcfan.settings.v2";

export function newGame(name, look, stats) {
  return {
    v: 2,
    day: 1,
    employee: {
      name, look, stats: { ...stats },
      hp: stats.fortitude, sp: stats.prudence,
      weapon: "baton", suit: "standard", gifts: {},
    },
    pendingGains: {},
    stock: { weapons: {}, suits: {} },
    abno: { one_sin: { works: 0, uniquePE: 0, info: { basic: false, pref: {}, tips: {}, escape: false } } },
    totals: { works: 0, energy: 0 },
    lob: 1,             // the facility starts with 1 LOB point
    staff: [],          // hired NPC employees; m.dept = department (floor) index
    nextStaffId: 1,
    units: ["one_sin", ...new Array(FLOORS * UNITS_PER_FLOOR - 1).fill(null)],   // unit slots: floor * 4 + k (k = 3 is the tool unit)
    floors: newFloors(),   // departments: unlocked + LOB upgrades
    guests: {},         // characters of friends who joined this facility (multiplayer), by character id
  };
}

// fill fields added after a save was made
function migrate(g) {
  if (g.lob == null) g.lob = 0;
  if (!g.staff) g.staff = [];
  if (!g.nextStaffId) g.nextStaffId = 1;
  if (!g.guests) g.guests = {};
  if (!g.units) g.units = ["one_sin"];
  if (g.units.length !== FLOORS * UNITS_PER_FLOOR) {   // old single-room saves: re-seat abnormalities floor by floor (tools in tool units)
    const ids = g.units.filter(Boolean), out = new Array(FLOORS * UNITS_PER_FLOOR).fill(null);
    for (const id of ids) {
      const tool = !!ABNOS[id]?.tool, i = out.findIndex((x, j) => x === null && (j % UNITS_PER_FLOOR === TOOL_SLOT) === tool);
      if (i >= 0) out[i] = id;
    }
    g.units = out;
  }
  if (!g.floors) { g.floors = newFloors(); for (let i = 0; i < g.units.length; i++) if (g.units[i]) g.floors[Math.floor(i / UNITS_PER_FLOOR)].unlocked = true; }
  // each department's upgrade set (지휘팀 got its own three): refund LOB for levels of upgrades that no longer exist there
  g.floors.forEach((fl, f) => {
    const T = upTable(f), up = fl.up || {};
    for (const [k, lv] of Object.entries(up)) if (!T[k]) { const old = f === 0 ? upTable(1)[k] : null; if (old) for (let i = 0; i < lv; i++) g.lob += old.cost[i] || 0; }
    fl.up = { ...newUps(f), ...Object.fromEntries(Object.entries(up).filter(([k]) => T[k])) };
  });
  for (const m of g.staff) if (typeof m.dept !== "number") m.dept = 0;
  g.nextStaffId = Math.max(g.nextStaffId || 1, ...g.staff.map((m) => (+m.id || 0) + 1));   // ids must never repeat (textures are keyed by id)
  const fixGift = (m) => { if (!m) return; if (!m.gifts) m.gifts = m.gift ? { hat: m.gift } : {}; delete m.gift; };
  fixGift(g.employee); (g.staff || []).forEach(fixGift); Object.values(g.guests).forEach(fixGift);
  return g;
}

const NAMES = ["김하늘", "이도윤", "박서진", "최민재", "정유나", "강지호", "윤채원", "장태오", "임소율", "한결", "오세린", "서준", "신다온", "권하람",
  "황보미", "안지후", "송이안", "류가온", "전새벽", "홍은재", "문시우", "배나래", "조이든", "남궁별"];
export function randomName(taken = []) {
  const free = NAMES.filter((n) => !taken.includes(n));
  return (free.length ? free : NAMES)[Math.floor(Math.random() * (free.length || NAMES.length))];
}

export function loadGame() {
  try { const s = localStorage.getItem(KEY); const g = s ? JSON.parse(s) : null; return g && g.v === 2 ? migrate(g) : null; } catch { return null; }
}
export function saveGame(g) { try { localStorage.setItem(KEY, JSON.stringify(g)); } catch { /* unavailable */ } }
export function clearGame() { try { localStorage.removeItem(KEY); } catch { /* ignore */ } }

export const DEFAULT_KEYS = { up: "W", down: "S", left: "A", right: "D", run: "SHIFT", interact: "E", equip: "I", info: "C", menu: "ESC" };
export const KEY_LABELS = { up: "위로 이동", down: "아래로 이동", left: "왼쪽 이동", right: "오른쪽 이동", run: "달리기 (누르고 있기)", interact: "상호작용", equip: "장비 창", info: "직원 정보", menu: "메뉴" };
export const DEFAULT_SETTINGS = {
  master: 0.8, sfx: 0.8, ui: 0.7, zoom: "auto",
  keys: { ...DEFAULT_KEYS }, arrows: true,
  shake: true, damageNumbers: true, soloPanicRecover: true, attackButton: "left",
};
export function loadSettings() {
  try {
    const s = JSON.parse(localStorage.getItem(SKEY) || "{}");
    return { ...DEFAULT_SETTINGS, ...s, keys: { ...DEFAULT_KEYS, ...(s.keys || {}) } };
  } catch { return { ...DEFAULT_SETTINGS, keys: { ...DEFAULT_KEYS } }; }
}
export function saveSettings(s) { try { localStorage.setItem(SKEY, JSON.stringify(s)); } catch { /* ignore */ } }

// the character this browser brings when joining someone else's facility
const GKEY = "lcfan.guestchar.v1";
export function loadGuestChar() { try { return JSON.parse(localStorage.getItem(GKEY) || "null"); } catch { return null; } }
export function saveGuestChar(c) { try { localStorage.setItem(GKEY, JSON.stringify(c)); } catch { /* ignore */ } }
export function newGuestChar(name, look, stats) {
  return { id: Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4), name, look, stats, weapon: "baton", suit: "standard", gifts: {} };
}
