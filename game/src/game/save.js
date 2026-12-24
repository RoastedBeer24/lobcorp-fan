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
      weapon: "baton", suit: "standard", gift: null,
    },
    pendingGains: {},
    stock: { weapons: { penitence: 0 }, suits: { penitence: 0 } },
    abno: { one_sin: { works: 0, uniquePE: 0, info: { basic: false, pref: {}, tips: {}, escape: false } } },
    totals: { works: 0, energy: 0 },
  };
}

export function loadGame() {
  try { const s = localStorage.getItem(KEY); const g = s ? JSON.parse(s) : null; return g && g.v === 2 ? g : null; } catch { return null; }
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
