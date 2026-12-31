// 고기 초롱 (O-04-84): counter 1. A Bad result lowers it, and so does any work on it that is over in under 40 seconds.
// At 0 it is gone from its unit (data.breach.kind "trap": buried in a corridor of its floor, unannounced).
export const LANTERN_MIN_MS = 40000;
export default {
  workDone(s, { u, result, ms }) {
    if (result === "bad") s.lowerQliphoth(u, 1, "작업 결과 나쁨");
    else if (ms < LANTERN_MIN_MS) s.lowerQliphoth(u, 1, "작업이 너무 빨리 끝남");
    return false;
  },
  workerPanic(s, u) { s.lowerQliphoth(u, 1, "작업 중단"); },
};
