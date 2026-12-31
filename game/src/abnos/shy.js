// 수줍은 오늘의 표정 (O-01-92): no counter, never escapes. It hides behind one of five faces and changes it about every
// 4 s; the face is held for the length of a work. The face decides the work: success rate, the hurt of a failed box,
// and (the two glad faces) healing with every PE-box.
import { maxHp, maxSp } from "../game/rules.js";
export const FACES = [   // glad … furious
  { ko: "활짝 웃는 얼굴", rate: 0.3, hurt: 0.5, hp: 0.2, sp: 0.2 }, { ko: "기쁜 얼굴", rate: 0.1, hurt: 1, hp: 0, sp: 0.2 }, { ko: "무표정", rate: 0, hurt: 1, hp: 0, sp: 0 },
  { ko: "슬픈 얼굴", rate: -0.3, hurt: 1.5, hp: 0, sp: 0 }, { ko: "화난 얼굴", rate: -0.5, hurt: 2, hp: 0, sp: 0 }];
const face = (u) => FACES[u.vis?.face ?? 2];
export default {
  tick(s, u, time) { const v = (u.vis ||= { face: 2 }); if (u.user || u.workInfo) return; if (time < (u._faceAt || 0)) return; u._faceAt = time + 4000; v.face = (v.face + 1 + Math.floor(Math.random() * 4)) % 5; },
  rateMod(s, u) { return face(u).rate; },
  hurtMul(s, u) { return face(u).hurt; },
  peBox(s, u, who) { const f = face(u); if (!f.hp && !f.sp) return; const m = who === "me" ? s.G.employee : who.m, hp = Math.round(maxHp(m) * f.hp * 10) / 10, sp = Math.round(maxSp(m) * f.sp * 10) / 10; who === "me" ? s.heal(hp, sp) : who.heal(hp, sp); },
  enter(s, { u, me }) { if (me) s.ui.log(`오늘의 표정 — ${face(u).ko}`, "dim"); return false; },
  // an NPC waits for a face that is not against them
  npcRules(s, e, u) { return (u.vis?.face ?? 2) <= 2; },
};
