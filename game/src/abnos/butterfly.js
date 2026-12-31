// 죽은 나비들의 장례 (T-01-68): counter 2. A work by someone of 정의 II or less: −1. By someone of 용기 IV or more: −1.
// A Bad result: −1 four times in five. At 0 it breaches (data.breach: a shot, a stream of butterflies, SP emptied kills).
import { lv } from "./_common.js";
export default {
  workDone(s, { u, e, result }) {
    if (lv(e, "justice") <= 2) s.lowerQliphoth(u, 1, "정의가 낮은 직원의 작업");
    if (u.qli > 0 && lv(e, "fortitude") >= 4) s.lowerQliphoth(u, 1, "용기가 높은 직원의 작업");
    if (u.qli > 0 && result === "bad" && Math.random() < 0.8) s.lowerQliphoth(u, 1, "작업 결과 나쁨");
    return false;
  },
};
