// 살갗 예언 (T-09-90, read once per use): every reading that day 지혜 +15 (up to +100 at the seventh), and WHITE hurts
// more: ×1.25 → 1.55 → 1.9 → 2.3. Until the day ends. Anyone who has read it that day and loses their mind is called
// away — dead.
export const PROPHECY = { stat: [0, 15, 30, 45, 60, 75, 90, 100], white: [1, 1.25, 1.55, 1.9, 2.3] };
export const readsOf = (s, e) => (e.prophecy?.day === s.G.day ? e.prophecy.n : 0);
export default {
  tool: {
    kind: "single", on: "읽기 (지혜 +15 · WHITE 취약)",
    use(s, u, who, e) {
      const n = readsOf(s, e) + 1, k = Math.min(n, 7); e.prophecy = { day: s.G.day, n };
      e.effects = [...(e.effects || []).filter((f) => f.src !== "prophecy"), { stat: "prudence", v: PROPHECY.stat[k], src: "prophecy", day: 1 }, { vuln: "WHITE", v: PROPHECY.white[Math.min(n, 4)], src: "prophecy", day: 1 }];
      s.ui.log(`${who === "me" ? "" : `${who.name} `}살갗 예언을 읽었다 (오늘 ${n}회) — 지혜 +${PROPHECY.stat[k]}, 받는 WHITE 피해 ×${PROPHECY.white[Math.min(n, 4)]}. 오늘 이성을 잃으면 죽는다.`, "amber");
    },
    panic(s, u, who, e) { if (!readsOf(s, e)) return false; s.toolKill(who, "살갗 예언의 부름에 끌려가", "— 예언을 읽은 자가 이성을 잃었다. 발밑이 열렸다."); return true; },
    status(s, u, h, e) { const n = readsOf(s, e); return n ? `오늘 ${n}회 읽음 · 지혜 +${PROPHECY.stat[Math.min(n, 7)]} · WHITE ×${PROPHECY.white[Math.min(n, 4)]}` : "오늘 아직 읽지 않음"; },
  },
};
