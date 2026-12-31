// 징벌 새 (O-02-56): counter 4. One chance in five to lose a point whenever someone starts a work on ANOTHER abnormality
// (not while the bird itself is being worked on); a point whenever anyone loses their mind. At 0 it is out
// (data.breach.kind "bird" — scenes/breach.js); out because of a panic, it goes to that employee and pecks sense into them.
const birds = (s) => s.units.filter((x) => x.data?.special === "bird" && !x.breach);
export default {
  anyEnter(s, { u }) { if (u.data?.special === "bird") return false; for (const o of birds(s)) if (!o.user && Math.random() < 0.2) s.lowerQliphoth(o, 1, "다른 환상체 작업 시작"); return false; },
  anyPanic(s, who) { for (const o of birds(s)) { if (o.qli > 1) s.lowerQliphoth(o, 1, "직원 패닉"); else { o.qli = 0; s.ui.log(`${o.data.name_ko} 클리포트 카운터 0/${o.data.qliphoth_max} (직원 패닉)`, "bad"); s.startBreach(o, { panicker: who === "me" ? s.playerTarget() : who }); } } },
};
