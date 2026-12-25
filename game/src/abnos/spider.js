// Spider Bud (T-02-43): Prudence I or Insight work → the worker is cocooned (original: 100%); each cocoon (at most 5,
// Korean wiki) adds a PE-box to every later work. NPCs never do Insight and stay away with Prudence I.
import { rankIndex, eff } from "../game/rules.js";
export default {
  workDone(s, { u, who, me, e, workId, lines }) {
    if (u.cocoons) { s.dayEnergy = Math.min(s.quota(), s.dayEnergy + u.cocoons); lines.push(`고치 ${u.cocoons}개가 PE-박스 ${u.cocoons}개를 더 만들었다.`); }
    if (workId !== "insight" && rankIndex(eff(e).prudence) !== 0) return false;
    if (u.cocoons < 5) { u.cocoons++; s.addCocoon(u); }
    const why = workId === "insight" ? "통찰 작업 중 거미봉오리의 고치가 되었다." : "지혜가 낮아 새끼 거미를 밟았고, 거미봉오리의 고치가 되었다.";
    s.time.delayedCall(250, () => { s.ui.log(`<b>${me ? "" : `${who.name} `}— ${why}</b>`, "bad"); if (me) s.die("거미봉오리의 고치가 되어"); else who.die(); });
    return true;
  },
  npcRules(s, e, u, banned) { banned.add("insight"); return rankIndex(eff(e).prudence) !== 0; },
};
