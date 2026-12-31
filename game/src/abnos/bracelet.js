// 발광 팔찌 (O-09-95, worn): 용기 +15 while worn. It mends 2.4 HP once, three seconds after it is put on (the original's
// actual behaviour). From 15 s on, every moment the wearer's HP is full counts: 60 s of it in a row and the flesh
// overgrows — dead. Taking it off before HP is full kills (greed), and so does still wearing it when the day ends.
import { maxHp } from "../game/rules.js";
const clean = (e) => (e.effects || []).filter((f) => f.src !== "bracelet");
export const BRACELET = { heal: 2.4, healAt: 3000, from: 15000, full: 60000 };
export default {
  tool: {
    kind: "equip", on: "장착 (용기 +15)", off: "반납",
    put(s, u, who, e) { e.effects = [...clean(e), { stat: "fortitude", v: 15, src: "bracelet", day: 1 }]; u.tool.full = 0; },
    take(s, u, who, e, h, why) {
      const whole = s.hpOf(who) >= maxHp(e) - 0.05; e.effects = clean(e);
      if (why === "day") return s.toolKill(who, "발광 팔찌를 찬 채 하루를 마쳐", "— 팔찌를 찬 채 일과가 끝났다. 살이 부풀어 올랐다.");
      if (why === "return" && !whole) return s.toolKill(who, "다 낫기 전에 발광 팔찌를 풀어", "— 상처가 다 낫기도 전에 팔찌를 풀었다. 팔찌는 탐욕을 용서하지 않는다.");
    },
    tick(s, u, h, time, delta) {
      const e = s.toolE(h.who), t = time - h.since;
      if (!h.healed && t >= BRACELET.healAt) { h.healed = true; s.toolHeal(h.who, BRACELET.heal, 0); }
      if (t < BRACELET.from) return;
      h.full = s.hpOf(h.who) >= maxHp(e) - 0.05 ? (h.full || 0) + delta : 0;
      if (h.full >= BRACELET.full) { const who = h.who; s.toolReturn(u, who, "death"); s.toolKill(who, "발광 팔찌의 과잉 재생으로", "— 다치지 않은 몸에서 살이 계속 자라났다."); }
    },
    status(s, u, h) { const t = s.time.now - h.since; return t < BRACELET.from ? `${Math.ceil((BRACELET.from - t) / 1000)}초 뒤부터 과잉 재생 시계가 돈다` : `체력이 가득 찬 채 ${Math.floor((h.full || 0) / 1000)}/60초 — 가득 찬 상태로 60초가 지나면 죽는다`; },
  },
};
