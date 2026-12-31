// Abnormality behaviours: one module per special ability, keyed by data.special. Every hook is optional.
//   enter(s, ctx)            a worker reaches this unit — return ctx.kill(why, reason) to kill them on entry
//   anyEnter(s, ctx)         same, for every unit (abilities carried by a gift, e.g. Crumbling Armor's piece)
//   workDone(s, ctx)         a work on this unit ended (not interrupted) — return true if the worker died
//   anyWorkDone(s, ctx)      same, for every unit
//   qliZero(s, u)            the counter reached 0 — return true if handled (otherwise the abnormality breaches)
//   workerPanic(s, u)        the worker panicked mid-work · anyPanic(s, who) anyone lost their mind (who: "me" or an agent)
//   npcRules(s, e, u, banned) add works an NPC must never pick to `banned`; return false to keep NPCs out entirely
//   anyNpcRules(s, e, u, banned, ag) same, for every unit (ag: the NPC, when known)
//   rateMod(s, u, e, workId) added to this unit's success rate (a fraction) · hurtMul(s, u) × the hurt of a failed box
//   boxFail(s, u, who)       true: this box fails whatever was done (샤덴프로이데 watched)
//   peBox(s, u, who)         a PE-box was made on this unit · tick(s, u, time, delta) every frame (host / single)
// Tools described by their module (tool: { kind: "equip" | "single" | "channel", on, off (button labels),
//   put / take(s, u, who, e, held, why) · use (single) · tick(s, u, held, time, delta) · panic(s, u, who, e) → true if it
//   killed them · status(s, u, held, e) }) — run by the scene's toolUse / toolReturn (sys/abnormalities.js)
// ctx: { u, who, e (employee data), me, workId, result, pe, lines, kill, abort, ms (how long the work took) }  (abort(why): put out without dying)
// What the view needs of a unit's state lives in u.vis (sent to guests as it is).
import spider from "./spider.js";
import murderer from "./murderer.js";
import armor from "./armor.js";
import radio from "./radio.js";
import fairy from "./fairy.js";
import soda from "./soda.js";
import faith from "./faith.js";
import shy from "./shy.js";
import beast from "./beast.js";
import bath from "./bath.js";
import wall from "./wall.js";
import oldlady from "./oldlady.js";
import cherry from "./cherry.js";
import scorched from "./scorched.js";
import fragment from "./fragment.js";
import bird from "./bird.js";
import ppodae from "./ppodae.js";
import dream from "./dream.js";
import lantern from "./lantern.js";
import woodsman from "./woodsman.js";
import helper from "./helper.js";
import rudolta from "./rudolta.js";
import scarecrow from "./scarecrow.js";
import butterfly from "./butterfly.js";
import porccubus from "./porccubus.js";
import schaden from "./schaden.js";
import shoes from "./shoes.js";
import bracelet from "./bracelet.js";
import adjust from "./adjust.js";
import prophecy from "./prophecy.js";
import theresia from "./theresia.js";

export const BEHAVIORS = { spider, murderer, armor, radio, fairy, soda, faith, shy, beast, bath, wall, oldlady, cherry, scorched, fragment, bird, ppodae, dream, lantern, woodsman, helper, rudolta, scarecrow, butterfly, porccubus, schaden, shoes, bracelet, adjust, prophecy, theresia };
export const behaviorOf = (D) => (D?.special ? BEHAVIORS[D.special] : null);
export const allBehaviors = () => Object.values(BEHAVIORS);
