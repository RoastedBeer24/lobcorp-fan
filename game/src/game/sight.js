// Sight for every entity, in one place so buffs, GIFTs, research or abnormality traits can widen or narrow it later.
//
//   employees     base EMPLOYEE_SIGHT tiles + sub-stat "sight" (GIFT `sub: { sight }` or effect `{ sub: "sight", v }`, in tiles)
//                 × every effect `{ sightMul }`  (e.g. darkness 0.5, a flare 1.5)
//   abnormalities `sight` on the breach data (tiles), else on the abnormality data, else ABNO_SIGHT;
//                 a breacher instance may carry `sightMul` / `sightBonus` for temporary changes
//
// Ranges are returned in world pixels. canSee(a, b, range) in layout.js does the wall test.
import { T } from "../scenes/layout.js";
import { subs } from "./rules.js";

export const EMPLOYEE_SIGHT = 8;   // tiles
export const ABNO_SIGHT = 8;       // tiles
export const MIN_SIGHT = 1;

export function employeeSight(m) {
  if (!m) return EMPLOYEE_SIGHT * T;
  let tiles = EMPLOYEE_SIGHT + (subs(m).sight || 0), mul = 1;
  for (const fx of m.effects || []) if (fx.sightMul) mul *= fx.sightMul;
  return Math.max(MIN_SIGHT, tiles * mul) * T;
}

export function abnoSight(data, inst = null) {
  const tiles = (data?.breach?.sight ?? data?.sight ?? ABNO_SIGHT) + (inst?.sightBonus || 0);
  return Math.max(MIN_SIGHT, tiles * (inst?.sightMul || 1)) * T;
}
