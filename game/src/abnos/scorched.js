// 불타버린 소녀 (F-01-02): counter 2 — a Normal result lowers it half the time, a Bad one seven times in ten. At 0 she
// breaches (data.breach.bomb: one marked employee, a fuse, the whole room — scenes/breach.js).
export default {
  workDone(s, { u, result }) { if (result !== "good" && Math.random() < (result === "bad" ? 0.7 : 0.5)) s.lowerQliphoth(u, 1, `작업 결과 ${result === "bad" ? "나쁨" : "보통"}`); return false; },
};
