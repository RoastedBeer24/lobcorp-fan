// 공허한 꿈 (T-02-99): counter 2, a Bad result lowers it. An employee with 절제 I falls asleep when the work ends and
// does not wake. At 0 it breaches (data.breach.kind "dream" — scenes/breach.js).
import { rankIndex, eff } from "../game/rules.js";
export default {
  workDone(s, { u, who, me, e, result }) {
    if (result === "bad") s.lowerQliphoth(u, 1, "작업 결과 나쁨");
    if (rankIndex(eff(e).temperance) !== 0) return false;
    const day = s.dayToken;
    s.time.delayedCall(250, () => { if (s.dayToken !== day) return; s.ui.log(`<b>${me ? "" : `${who.name} `}— 작업을 마치고 구름 위에서 잠들었다. 다시는 깨어나지 않는다.</b>`, "bad"); if (me) s.die("공허한 꿈속에서 깨어나지 못해"); else who.die(); });
    return true;
  },
};
