// 피의 욕조 (T-05-51): no counter, never escapes. An employee with 용기 I or 절제 I who works on it — or anyone who panics
// in its unit — is pulled into the tub when the work ends. Each one adds a pale hand (up to 3) and every hand makes a
// PE-box more per work; with three hands the next worker is taken whatever they are, and the hands are gone.
import { rankIndex, eff } from "../game/rules.js";
const weak = (e) => rankIndex(eff(e).fortitude) === 0 || rankIndex(eff(e).temperance) === 0;
const take = (s, u, who, me, why) => { const a = u.st; a.hands = (a.hands || 0) >= 3 ? 0 : (a.hands || 0) + 1; (u.vis ||= {}).hands = a.hands;
  s.time.delayedCall(250, () => { s.ui.log(`<b>${me ? "" : `${who.name} `}— ${why}</b>`, "bad"); if (me) s.die("피의 욕조에 끌려 들어가"); else who.die(); }); return true; };
export default {
  workDone(s, { u, who, me, e, lines }) {
    const a = u.st, n = a.hands || 0;
    if (n) { s.dayEnergy = Math.min(s.quota(), s.dayEnergy + n); lines.push(`욕조의 손 ${n}개가 PE-박스 ${n}개를 더 만들었다.`); }
    if (n >= 3) return take(s, u, who, me, "욕조에 손이 셋 — 손들이 직원을 끌고 들어갔다.");
    if (weak(e)) return take(s, u, who, me, "용기나 절제가 부족했다. 욕조에서 뻗어 나온 손에 끌려 들어갔다.");
    return false;
  },
  workerPanic(s, u) { const who = u.user; if (!who) return; take(s, u, who, who === "me", "격리실에서 이성을 잃었고, 욕조의 손에 끌려 들어갔다."); },
  tick(s, u) { (u.vis ||= {}).hands = u.st.hands || 0; },
  npcRules(s, e, u) { return (u.st.hands || 0) < 3 && !weak(e); },
};
