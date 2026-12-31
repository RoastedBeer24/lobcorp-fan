// 따뜻한 마음의 나무꾼 (F-05-32): counter 1. A Bad result lowers it, and so does a work finished by someone of 절제 III or
// more. At 0 it does not leave: it waits. The next one to come in is cut down, their heart goes into its chest, and
// then it is out (data.breach: blows, a flurry, bodies underfoot feed it).
import { lv } from "./_common.js";
export default {
  workDone(s, { u, e, result }) { if (result === "bad") s.lowerQliphoth(u, 1, "작업 결과 나쁨"); if (u.qli > 0 && lv(e, "temperance") >= 3) s.lowerQliphoth(u, 1, "절제가 높은 직원의 작업"); return false; },
  qliZero(s, u) { (u.vis ||= {}).ready = true; s.ui.log(`<b>${u.data.name_ko}의 도끼가 들렸다. 다음에 들어가는 직원은 죽는다.</b>`, "bad"); return true; },
  enter(s, { u, kill }) {
    if (!u.vis?.ready) return false;
    u.vis.ready = false; const dead = kill("— 격리실에 들어서자마자 도끼에 베였다. 나무꾼은 심장을 가슴에 넣고 걸어 나왔다.", `${u.data.name_ko}에게 심장을 빼앗겨`);
    s.time.delayedCall(0, () => { u.user = null; s.startBreach(u); });
    return dead;
  },
  npcRules(s, e, u) { return !u.vis?.ready; },
};
