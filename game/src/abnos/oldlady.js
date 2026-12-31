// 늙은 여인 (O-01-12): counter 4, never escapes. Every work finished on ANOTHER abnormality lowers her counter (not
// while she is being worked on or resting after a work); a Good or Normal result on her raises it. At 0 the unit fills
// with solitude: the next one to enter is seized by it and put out — the room clears, the counter is back, she rests
// 10 s — and for 30 s that employee cannot act and takes 4–6 WHITE every 6 s.
const mine = (s) => s.units.filter((x) => x.data?.special === "oldlady" && !x.breach);
export default {
  anyWorkDone(s, { u }) { if (u.data?.special === "oldlady") return false; for (const o of mine(s)) if (!o.user && s.time.now >= (o.cd || 0) && !o.vis?.sol) s.lowerQliphoth(o, 1, "다른 환상체 작업 완료"); return false; },
  workDone(s, { u, result }) { if (result !== "bad" && u.qli < u.data.qliphoth_max) { u.qli++; s.ui.log(`${u.data.name_ko} 클리포트 카운터 ${u.qli}/${u.data.qliphoth_max} (이야기를 들어 줌)`, "dim"); } return false; },
  qliZero(s, u) { (u.vis ||= {}).sol = true; s.ui.log(`<b>${u.data.name_ko}의 격리실이 고독으로 가득 찼다. 다음에 들어가는 직원이 그것을 뒤집어쓴다.</b>`, "bad"); return true; },
  enter(s, { u, who, me, abort }) {
    if (!u.vis?.sol) return false;
    u.vis.sol = false; u.qli = u.data.qliphoth_max; s.seizeWithSolitude(who, me);
    return abort("— 고독이 달라붙었다. 격리실에서 밀려났고, 한동안 아무것도 할 수 없다.");
  },
  npcRules(s, e, u) { return !u.vis?.sol; },   // nobody is sent into the solitude (the player may choose to)
};
