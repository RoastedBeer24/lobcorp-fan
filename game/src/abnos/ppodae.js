// 뽀대 (D-02-107): counter 2. Starting any work but 본능: one chance in two to lose a point; a Bad result: a point.
// At 0 it breaches (data.breach: a slam, and it goes home by itself once it has killed someone).
export default {
  enter(s, { u, workId }) { if (workId !== "instinct" && Math.random() < 0.5) s.lowerQliphoth(u, 1, "본능 외 작업"); return false; },
  workDone(s, { u, result }) { if (result === "bad") s.lowerQliphoth(u, 1, "작업 결과 나쁨"); return false; },
};
