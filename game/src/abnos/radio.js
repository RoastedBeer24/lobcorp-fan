// 1.76 MHz (T-06-27): counter by results, noise zones at 0 (scenes/sys/radio.js does the zones).
export default {
  workDone(s, { u, result, pe }) { s.radioWorkDone(u, result, pe); return false; },
  qliZero(s, u) { s.radioStart(u); return true; },
  workerPanic(s, u) { s.lowerQliphoth(u, 1, "작업 중 패닉"); },
};
