// 벚꽃의 무덤 (O-04-100): counter 3, never escapes. A Good result or a panic in its unit lowers the counter, and the
// tree blooms as it falls. At 0 it draws up to five employees to itself: each walks to the unit with a blossom over
// the head. A blow from a colleague wakes one (it does no harm — the player can also shake it off by striking out
// again and again). The first to reach the door is taken: the others wake with 15–18 WHITE, the counter is back at 3
// and the tree stays in full bloom — the next work finished on it heals everyone's HP and SP, and the petals fall.
const MAX = 5, REACH = 9, GIVE_UP = 120000;
export const cherrySpot = (u) => ({ x: u.slot.door.x, y: u.slot.door.y + (u.slot.top ? 12 : -12) });
const held = (s, u) => s.everyone().filter((o) => s.captiveOf(o) === u);
const close = (s, u, taken) => {
  for (const o of held(s, u)) s.freeCaptive(o, null, taken ? [15, 18] : null);
  u.vis.cap = false; u.qli = u.data.qliphoth_max; u.st.capAt = 0;
  if (taken) { u.vis.full = true; s.ui.log(`<b>${u.data.name_ko}이(가) ${taken} 직원을 삼키고 만개했다.</b> 다음 작업이 끝나면 꽃잎이 흩날린다.`, "bad"); }
  else s.ui.log(`${u.data.name_ko}에 이끌리던 직원이 모두 깨어났다. 꽃이 진다.`, "good");
};
export default {
  workDone(s, { u, result }) {
    if (u.vis?.full) {
      u.vis.full = false; s.cherryBurst(u);
      s.ui.log(`<b>${u.data.name_ko}의 꽃잎이 시설 전체에 흩날렸다. 모든 직원의 HP와 SP가 회복되었다.</b>`, "good");
    }
    if (result === "good") s.lowerQliphoth(u, 1, "작업 결과 좋음");
    return false;
  },
  workerPanic(s, u) { s.lowerQliphoth(u, 1, "격리실 내 패닉"); },
  qliZero(s, u) {
    u.vis ||= {}; u.st ||= {};
    const pool = s.everyone().filter((o) => s.canBeCaptive(o, u)).sort(() => Math.random() - 0.5).slice(0, MAX);
    if (!pool.length) { u.qli = u.data.qliphoth_max; return true; }
    for (const o of pool) s.setCaptive(o, u);
    u.vis.cap = true; u.st.capAt = s.time.now;
    s.ui.log(`<b>${u.data.name_ko}이(가) 만개했다. 직원 ${pool.length}명이 꽃에 이끌려 걸어간다 — 때려서 깨워라.</b>`, "bad");
    return true;
  },
  tick(s, u, time) {
    if (!u.vis?.cap) return;
    const list = held(s, u), at = cherrySpot(u);
    if (!list.length) return close(s, u, null);
    if (time - (u.st.capAt || 0) > GIVE_UP) return close(s, u, null);   // nobody arrives (lost on the way): it lets go
    for (const o of list) if (Math.hypot(o.x - at.x, o.y - at.y) < REACH) { const name = o.name; s.takenByCherry(o, u); return close(s, u, name); }
  },
  enter(s, { u, abort }) { return u.vis?.cap ? abort(" — 꽃이 만개해 있는 동안에는 작업할 수 없다.") : false; },
  npcRules(s, e, u) { return !u.vis?.cap; },
};
