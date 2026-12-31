// 우주 속의 조각 (O-03-60): counter 2 — Normal 50% / Bad 70% lowers it, and so does a panic in its unit. At 0 it
// breaches (data.breach: a tentacle and a song — scenes/breach.js).
export default {
  workDone(s, { u, result }) { if (result !== "good" && Math.random() < (result === "bad" ? 0.7 : 0.5)) s.lowerQliphoth(u, 1, `작업 결과 ${result === "bad" ? "나쁨" : "보통"}`); return false; },
  workerPanic(s, u) { s.lowerQliphoth(u, 1, "격리실 내 패닉"); },
};
