// 벽을 보는 여인 (F-01-18): counter 2, never escapes. 애착 work lowers the counter; so does a Normal result (50%) and a
// Bad one (70%). At 0 she screams: 18–24 WHITE to every employee of her department, wherever they are, and the
// counter is back. An employee with 절제 I turns to look at her when the work ends — and panics.
import { rankIndex, eff } from "../game/rules.js";
import { floorOf } from "../scenes/layout.js";
export default {
  workDone(s, { u, who, me, e, workId, result, lines }) {
    if (workId === "attachment") s.lowerQliphoth(u, 1, "애착 작업");
    else if (result === "normal" && Math.random() < 0.5) s.lowerQliphoth(u, 1, "작업 결과 보통");
    else if (result === "bad" && Math.random() < 0.7) s.lowerQliphoth(u, 1, "작업 결과 나쁨");
    if (rankIndex(eff(e).temperance) === 0) { lines.push('<span class="bad">돌아보고 말았다. 그녀의 목이 이쪽으로 늘어난다.</span>'); s.time.delayedCall(300, () => { if (me) s.startPanic(); else if (who.alive) who.startPanic?.(); }); }
    return false;
  },
  qliZero(s, u) {
    const f = floorOf(u.slot.abno); s.ui.log(`<b>${u.data.name_ko}이 비명을 질렀다 — 소속 부서의 모든 직원이 WHITE 피해를 입는다.</b>`, "bad"); s.shake?.(1); s.view3d?.flash("#f4f1e8", 0.5);
    for (const o of s.everyone()) { const dept = o.isPlayer ? s.G.employee.dept : o.m?.dept; if (dept !== f || o.alive === false) continue; s.hitEmployee(o, "WHITE", 18 + Math.floor(Math.random() * 7), u.data.risk, false); }
    u.qli = u.data.qliphoth_max; (u.vis ||= {}).scream = s.time.now; return true;
  },
  npcRules(s, e, u, banned) { banned.add("attachment"); return rankIndex(eff(e).temperance) !== 0; },
};
