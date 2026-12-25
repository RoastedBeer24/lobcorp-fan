// Abnormality behaviours: one module per special ability, keyed by data.special. Every hook is optional.
//   enter(s, ctx)            a worker reaches this unit — return ctx.kill(why, reason) to kill them on entry
//   anyEnter(s, ctx)         same, for every unit (abilities carried by a gift, e.g. Crumbling Armor's piece)
//   workDone(s, ctx)         a work on this unit ended (not interrupted) — return true if the worker died
//   anyWorkDone(s, ctx)      same, for every unit
//   qliZero(s, u)            the counter reached 0 — return true if handled (otherwise the abnormality breaches)
//   workerPanic(s, u)        the worker panicked mid-work
//   npcRules(s, e, u, banned) add works an NPC must never pick to `banned`; return false to keep NPCs out entirely
//   anyNpcRules(s, e, u, banned, ag) same, for every unit (ag: the NPC, when known)
// ctx: { u, who, e (employee data), me, workId, result, pe, lines, kill }
import spider from "./spider.js";
import murderer from "./murderer.js";
import armor from "./armor.js";
import radio from "./radio.js";
import fairy from "./fairy.js";
import soda from "./soda.js";
import faith from "./faith.js";

export const BEHAVIORS = { spider, murderer, armor, radio, fairy, soda, faith };
export const behaviorOf = (D) => (D?.special ? BEHAVIORS[D.special] : null);
export const allBehaviors = () => Object.values(BEHAVIORS);
