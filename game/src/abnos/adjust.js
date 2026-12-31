// 행동교정 (O-09-96, worn): 정의 +15, 지혜 −10 while worn. Taken off within 30 s: death (the original: a panic, then death — one step here). A panic while
// it is worn: death at once.
import { maxSp } from "../game/rules.js";
const clean = (e) => (e.effects || []).filter((f) => f.src !== "adjust");
export const ADJUST_MIN = 30000;
export default {
  tool: {
    kind: "equip", on: "장착 (정의 +15 · 지혜 −10)", off: "반납",
    put(s, u, who, e) { e.effects = [...clean(e), { stat: "justice", v: 15, src: "adjust", day: 1 }, { stat: "prudence", v: -10, src: "adjust", day: 1 }]; s.toolClampSp(who); },
    take(s, u, who, e, h, why) {
      e.effects = clean(e);
      if (why === "return" && s.time.now - h.since < ADJUST_MIN) return s.toolKill(who, "행동교정을 너무 일찍 떼어 내", "— 교정이 끝나기 전에 장치를 떼었다. 웃음을 멈추지 못했다.");
    },
    // the wearer lost their mind: it ends there
    panic(s, u, who) { if (u.tool?.who !== who) return false; s.toolReturn(u, who, "death"); s.toolKill(who, "행동교정을 쓴 채 이성을 잃어", "— 장치를 쓴 채 정신이 무너졌다."); return true; },
    status(s, u, h) { const left = Math.ceil((ADJUST_MIN - (s.time.now - h.since)) / 1000); return left > 0 ? `${left}초 뒤 안전하게 반납 가능 · 정신력이 0이 되면 죽는다` : "반납 가능 · 정신력이 0이 되면 죽는다"; },
  },
};
