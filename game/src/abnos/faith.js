// Old Faith and Promise (T-09-97, single-use tool): bet your E.G.O weapon for the day. Costs a share of the energy
// collected so far; success raises its damage (×1.2 → 1.4 → 1.7 → 2.0, at most 4 times a day), failure destroys it —
// and a retry does not bring it back (original table below).
export const FAITH = [{ chance: 0.85, cost: 0.02 }, { chance: 0.7, cost: 0.02 }, { chance: 0.55, cost: 0.03 }, { chance: 0.4, cost: 0.05 }, { chance: 0.25, cost: 0.12 }];
export const faithLevel = (m) => (m.weaponBoost?.weapon === m.weapon ? m.weaponBoost.lv : 0);
export const faithCost = (s, lv) => Math.max(1, Math.ceil(s.dayEnergy * FAITH[lv].cost));
export default {};
