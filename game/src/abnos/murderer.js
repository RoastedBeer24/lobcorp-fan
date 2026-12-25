// Forsaken Murderer (T-01-54): a Bad result lowers the counter; at 0 he breaches (data.breach).
export default {
  workDone(s, { u, result }) { if (result === "bad") s.lowerQliphoth(u, 1, "작업 결과 나쁨"); return false; },
};
