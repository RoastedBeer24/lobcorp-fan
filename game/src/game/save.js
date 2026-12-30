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
      weapon: "baton", suit: "standard", gifts: {}, dept: 0,   // the host starts in 지휘팀 (as its 팀장)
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
  // each department's upgrade set changes over versions: keep what still exists, refund LOB for what no longer does
  const OLD_COST = { regen: [2, 3, 4], cap: [2, 3], security: [2, 3, 4] };
  g.floors.forEach((fl, f) => {
    const T = upTable(f), up = { ...(fl.up || {}) };
    if (up.move != null) { up.buff = Math.max(up.buff || 0, up.move); delete up.move; }   // 기동 강화 → the department's 소속 버프
    for (const [k, lv] of Object.entries(up)) if (!T[k]) for (let i = 0; i < lv; i++) g.lob += OLD_COST[k]?.[i] || 0;
    // research that lost levels (TT2 프로토콜 was 4 × 3 LOB, now one 3 LOB research): keep the top level, refund the rest
    for (const [k, lv] of Object.entries(up)) if (T[k] && lv > T[k].cost.length) { for (let i = T[k].cost.length; i < lv; i++) g.lob += T[k].cost[T[k].cost.length - 1]; up[k] = T[k].cost.length; }
    fl.up = { ...newUps(f), ...Object.fromEntries(Object.entries(up).filter(([k]) => T[k])) };
    if (fl.leader === undefined) fl.leader = null;
  });
  if (typeof g.employee.dept !== "number") g.employee.dept = 0;
  if (!g.floors.some((fl) => fl.leader === "me") && g.floors[0].leader == null && g.employee.dept === 0) g.floors[0].leader = "me";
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

// save slots: slot 1 keeps the original key (older saves keep working); the chosen slot is remembered
export const SLOTS = 3;
const slotKey = (n) => (n === 1 ? KEY : `${KEY}.s${n}`);
let slot = (() => { try { return Math.min(SLOTS, Math.max(1, +localStorage.getItem("lcfan.slot") || 1)); } catch { return 1; } })();
export const getSlot = () => slot;
export function setSlot(n) { slot = Math.min(SLOTS, Math.max(1, n | 0)); try { localStorage.setItem("lcfan.slot", String(slot)); } catch { /* ignore */ } }
const parse = (s) => { try { const g = s ? JSON.parse(s) : null; return g && g.v === 2 ? migrate(g) : null; } catch { return null; } };
export function loadGame(n = slot) { try { return parse(localStorage.getItem(slotKey(n))); } catch { return null; } }
export function saveGame(g, n = slot) { try { g.savedAt = Date.now(); localStorage.setItem(slotKey(n), JSON.stringify(g)); } catch { /* unavailable */ } }
export function clearGame(n = slot) { try { localStorage.removeItem(slotKey(n)); } catch { /* ignore */ } }
// what the slot list shows
export function slotInfo(n) {
  const g = loadGame(n); if (!g) return null;
  return { day: g.day, name: g.employee?.name, lob: g.lob, units: (g.units || []).filter(Boolean).length, staff: (g.staff || []).length, savedAt: g.savedAt || null };
}
// export / import as a file (the whole save, JSON)
export function exportSlot(n = slot) {
  const g = loadGame(n); if (!g) return false;
  const a = document.createElement("a"), d = new Date();
  a.href = URL.createObjectURL(new Blob([JSON.stringify(g, null, 1)], { type: "application/json" }));
  a.download = `격리근무_${g.employee?.name || "save"}_${g.day}일차_${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}.json`;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  return true;
}
export function importText(text, n = slot) {
  const g = parse(text); if (!g) return null;
  saveGame(g, n); return g;
}

export const DEFAULT_KEYS = { up: "W", down: "S", left: "A", right: "D", run: "SHIFT", interact: "E", reload: "R", equip: "I", info: "C", menu: "ESC" };
export const KEY_LABELS = { up: "위로 이동", down: "아래로 이동", left: "왼쪽 이동", right: "오른쪽 이동", run: "달리기 (짧게: 회피)", interact: "상호작용", reload: "장전", equip: "장비 창", info: "직원 정보", menu: "메뉴" };
export const DEFAULT_SETTINGS = {
  master: 0.8, sfx: 0.8, ui: 0.7, zoom: "auto",
  keys: { ...DEFAULT_KEYS }, arrows: true,
  shake: true, damageNumbers: true, soloPanicRecover: true, attackButton: "left", runMode: "hold", aiOn: true, aiModel: "claude-haiku-5-5", aiGuests: true, autoFull: true, softCursor: true,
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
