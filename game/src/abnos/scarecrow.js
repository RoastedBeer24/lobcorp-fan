// 지혜를 구하는 허수아비 (F-01-87): counter 1. A Bad result lowers it, and so does a work finished by someone of 지혜 III
// or more. At 0 it breaches (data.breach.feed: it heals on the brain of whoever it kills).
import { lv } from "./_common.js";
export default {
  workDone(s, { u, e, result }) { if (result === "bad") s.lowerQliphoth(u, 1, "작업 결과 나쁨"); else if (lv(e, "prudence") >= 3) s.lowerQliphoth(u, 1, "지혜가 높은 직원의 작업"); return false; },
};
