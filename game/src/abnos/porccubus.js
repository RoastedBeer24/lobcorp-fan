// 포큐버스 (O-02-98): counter 2. A Good result raises it, a Bad one lowers it. A Good result by someone of 절제 III or
// less kills them — too much of a good thing. At 0 it breaches (data.breach.kind "plant").
import { lv } from "./_common.js";
export default {
  workDone(s, { u, who, me, e, result }) {
    if (result === "bad") s.lowerQliphoth(u, 1, "작업 결과 나쁨");
    if (result !== "good") return false;
    if (u.qli < u.data.qliphoth_max) { u.qli++; s.ui.log(`${u.data.name_ko} 클리포트 카운터 ${u.qli}/${u.data.qliphoth_max} (작업 결과 좋음)`, "dim"); }
    if (lv(e, "temperance") > 3) return false;
    const day = s.dayToken;
    s.time.delayedCall(250, () => { if (s.dayToken !== day) return; s.ui.log(`<b>${me ? "" : `${who.name} `}— 쾌락을 견디지 못했다. 웃다가 머리가 터졌다.</b>`, "bad"); if (me) s.die("포큐버스의 쾌락에 취해"); else who.die(); });
    return true;
  },
};
