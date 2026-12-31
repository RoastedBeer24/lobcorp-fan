// Shared scene constants
export const REGEN_MS = 15000, REGEN_AMOUNT = 6;    // original: heals 6 HP/SP when the gauge fills
export const MELTDOWN_MS = 60000;                   // original: 60 s before the meltdown resolves
export const LOCKDOWN_MS = 30000;                   // fan rule: a failed meltdown locks a unit without a Qliphoth counter
export const AUTO_DELAY = 7000;                     // NPCs wait this long after a unit frees up, so players get first pick
export const HEART_MIN_MS = 30000;                  // original: returning The Heart of Aspiration before 30 s → murder panic
export const SFX = ["ui_click", "work_start", "pe_success", "pe_fail", "result_good", "result_normal", "result_bad", "swing", "panic", "day_start", "extract"];
export const inRect = (p, r) => p.x > r.x1 && p.x < r.x2 && p.y > r.y1 && p.y < r.y2;
export const ROMAN = ["", "I", "II", "III", "IV", "V"];
// PixelFX sprite sheets (assets/fx/impacts/*.js rendered with vendor/pixelfx): frames, frame size, pivot
export const FXDEF = { blast: [28, 96, 84, 48, 64], song: [31, 88, 60, 44, 32], petals: [43, 88, 72, 44, 48], tremor: [13, 40, 32, 20, 16], tremorburst: [19, 72, 60, 36, 38], gas: [43, 56, 40, 28, 34], sink: [16, 36, 36, 18, 16], parry: [10, 48, 40, 24, 20], drink: [19, 36, 44, 18, 38], muzzle: [7, 36, 36, 18, 18], splash: [11, 32, 30, 16, 15], bleed: [14, 32, 28, 16, 14], devour: [19, 64, 56, 32, 30], shield: [21, 44, 52, 22, 46], stage: [18, 44, 48, 22, 42], slash: [10, 48, 32, 24, 18], finisher: [13, 56, 56, 28, 28], pillar: [24, 44, 100, 22, 92], telegraph: [19, 40, 24, 20, 12], slam: [16, 48, 32, 24, 18], calm: [16, 24, 28, 12, 20], suppress: [28, 44, 64, 22, 40], hit: [9, 24, 22, 11, 10], run: [15, 22, 20, 14, 17], fear: [19, 18, 16, 9, 15], lift: [16, 22, 34, 11, 30], radio_burst: [8, 32, 32, 16, 16], soda_wave: [15, 48, 30, 24, 28], soda_can: [10, 12, 18, 6, 17], faith: [10, 36, 36, 18, 18], shot: [8, 18, 12, 3, 7], dash: [11, 34, 18, 26, 15], daze: [37, 26, 14, 13, 12] };
// effects with several coloured variants: sheet key fx_<name>_<variant>
export const FX_VARIANTS = { hit: ["RED", "WHITE", "BLACK", "PALE"], fear: ["1", "2", "3", "4"], soda_can: ["cherry", "regular", "grape"], faith: ["gold", "black"] };
// looping panic aura per panic type (status/lc-panic): [frames, w, h, ox, oy]
export const PANIC_FX = { frames: 18, w: 24, h: 18, ox: 12, oy: 16, types: ["fortitude", "prudence", "temperance", "justice"] };   // run: moves/lc-run-dust
// effects that belong to the one they happen to: when that is me, the first-person view shows them in front of the
// camera instead of at my own feet (where I would never see them)
export const SELF_FX = ["stage", "shield", "drink", "parry"];
export const HIT_TYPES = ["RED", "WHITE", "BLACK", "PALE"];
export const AURAS = ["blue", "sky", "orange", "red"];   // Crumbling Armor piece: 북돋아진 용기 → 무모해진 용기 (PixelFX status/lc-aura)

export const fxKeys = (n) => FX_VARIANTS[n] ? FX_VARIANTS[n].map((v) => `fx_${n}_${v}`) : [`fx_${n}`];
