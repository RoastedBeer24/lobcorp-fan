// Pieces several abnormalities share.
import { rankIndex, eff } from "../game/rules.js";
/** the counter drops on a Normal result with chance `n`, on a Bad one with chance `b` */
export const byResult = (n, b) => (s, { u, result }) => { const p = result === "bad" ? b : result === "normal" ? n : 0; if (p && Math.random() < p) s.lowerQliphoth(u, 1, `작업 결과 ${result === "bad" ? "나쁨" : "보통"}`); return false; };
/** a virtue's level, 1–5 */
export const lv = (e, stat) => rankIndex(eff(e)[stat]) + 1;
