// Persistent game state in localStorage (per browser). Wrapped in try/catch: storage can be unavailable.
const KEY = "lcfan.save.v1";
const SKEY = "lcfan.settings.v1";

export function newGame(name, hair) {
  return {
    v: 1,
    day: 1,
    employee: {
      name, hair,
      stats: { fortitude: 20, prudence: 20, temperance: 18, justice: 17 },
      hp: 20, sp: 20,
      weapon: "baton", suit: "standard", gift: null,
      owned: { weapons: ["baton"], suits: ["standard"] },
    },
    abno: { one_sin: { works: 0, discovered: {}, uniquePE: 0, extracted: { weapon: false, suit: false } } },
    totals: { works: 0, energy: 0 },
  };
}

export function loadGame() {
  try { const s = localStorage.getItem(KEY); return s ? JSON.parse(s) : null; } catch { return null; }
}
export function saveGame(g) {
  try { localStorage.setItem(KEY, JSON.stringify(g)); } catch { /* storage unavailable */ }
}
export function clearGame() {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}

export const DEFAULT_SETTINGS = { master: 0.8, sfx: 0.8, zoom: "auto" };
export function loadSettings() {
  try { return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(SKEY) || "{}") }; } catch { return { ...DEFAULT_SETTINGS }; }
}
export function saveSettings(s) {
  try { localStorage.setItem(SKEY, JSON.stringify(s)); } catch { /* ignore */ }
}
