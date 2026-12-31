// 빨간 구두 (O-04-08): counter 1 — Normal 50% / Bad 70%. Anyone of 절제 II or less who finishes a work on it puts the
// shoes on. At 0 it calls one such employee from anywhere (its own department first, a clerk if there is no agent):
// they walk to the unit under its spell — a blow from a colleague wakes them, as with the cherry tree — and put the
// shoes on if they arrive. Whoever wears them is lost: see scene.wearShoes.
import { byResult, lv } from "./_common.js";
import { cherrySpot } from "./cherry.js";
const lower = byResult(0.5, 0.7);
const weak = (s, o) => lv(s.personM(o), "temperance") <= 2;
export default {
  workDone(s, ctx) {
    const { u, who, me, e } = ctx;
    if (lv(e, "temperance") <= 2) { const day = s.dayToken, o = me ? s.playerTarget() : who; s.time.delayedCall(250, () => { if (s.dayToken === day && o.alive) s.wearShoes(u, o); }); return false; }
    return lower(s, ctx);
  },
  qliZero(s, u) {
    const pool = s.everyone().filter((o) => weak(s, o) && s.canBeCaptive(o, u)), own = pool.filter((o) => !o.isClerk && (s.personM(o).dept || 0) === u.slot.floor), agents = pool.filter((o) => !o.isClerk);
    const from = own.length ? own : agents.length ? agents : pool, o = from[Math.floor(Math.random() * from.length)];
    if (!o) { u.qli = u.data.qliphoth_max; return true; }
    s.setCaptive(o, u); u.st.callAt = s.time.now;
    s.ui.log(`<b>${u.data.name_ko}가 ${o.isPlayer ? "당신" : `${o.name} 직원`}을 부른다. 격리실에 닿기 전에 때려서 깨워라.</b>`, "bad");
    return true;
  },
  tick(s, u, time) {
    if (u.qli > 0 || u.breach) return;
    const o = s.everyone().find((x) => s.captiveOf(x) === u), at = cherrySpot(u);
    if (!o || time - (u.st.callAt || 0) > 120000) { if (o) s.freeCaptive(o); u.qli = u.data.qliphoth_max; return; }   // woken (or lost on the way): it waits again
    if (Math.hypot(o.x - at.x, o.y - at.y) < 9) s.wearShoes(u, o);
  },
  enter(s, { u, abort }) { return u.qli <= 0 ? abort(" — 구두가 누군가를 부르고 있다. 지금은 작업할 수 없다.") : false; },
  npcRules(s, e, u) { return u.qli > 0 && lv(e, "temperance") > 2; },   // the intemperate are not sent to it (the player may go)
};
