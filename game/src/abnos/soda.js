// Opened Can of WellCheers (F-05-52): after every work the worker drinks a can — Instinct: cherry, 40% HP; Insight:
// regular, 40% SP; Attachment/Repression: grape, 30% of both. After a Bad result they fall asleep and the wave takes them.
import { maxHp, maxSp } from "../game/rules.js";
export default {
  workDone(s, { who, me, e, workId, result, lines }) {
    if (result === "bad") {
      lines.push('<span class="bad">음료를 마신 직원이 그 자리에서 잠들었다… 멀리서 파도 소리가 들린다.</span>');
      const at = me ? s.player : who;
      s.time.delayedCall(600, () => s.playFx("soda_wave", at.x, at.y + 2, { depth: at.y + 20 }));   // PixelFX impacts/lc-soda-wave
      s.time.delayedCall(1400, () => { s.ui.log(`<b>${me ? "" : `${who.name} `}— 잠든 채 밀려든 파도에 휩쓸려 사라졌다.</b>`, "bad"); if (me) s.die("웰치어스의 파도에 휩쓸려"); else who.die(); });
      return true;
    }
    const [hp, sp, can, v] = workId === "instinct" ? [0.4, 0, "체리 맛(빨간 캔)", "cherry"] : workId === "insight" ? [0, 0.4, "오리지널(파란 캔)", "regular"] : [0.3, 0.3, "포도 맛(보라 캔)", "grape"];
    const at = me ? s.player : who; s.playFx("soda_can", at.x, at.y, { v, depth: at.y + 20 });   // PixelFX impacts/lc-soda-can
    const H = Math.round(maxHp(e) * hp), S = Math.round(maxSp(e) * sp);
    if (me) s.heal(H, S); else who.heal(H, S);
    lines.push(`웰치어스 ${can}를 마셨다 — ${H ? `체력 +${H}` : ""}${H && S ? " · " : ""}${S ? `정신력 +${S}` : ""}`);
    return false;
  },
  npcRules() { return true; },
};
