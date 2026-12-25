// Crumbling Armor (O-05-61): Fortitude I is beheaded on entry; Repression grants its piece (a hat gift) whose stage grows
// with every Repression work anywhere; Attachment work while holding the piece is fatal.
import { rankIndex, eff, giftDef } from "../game/rules.js";
export default {
  enter(s, { e, kill }) { if (rankIndex(eff(e).fortitude) === 0) return kill("— 용기가 부족해 부서져 가는 갑옷에게 목이 잘렸다.", "용기가 부족해 부서져 가는 갑옷에게 목이 잘려"); return false; },
  anyEnter(s, { e, workId, kill }) { if (e.gifts?.hat === "armor" && workId === "attachment") return kill("— 부서져 가는 갑옷-01을 지닌 채 애착 작업을 하려다 목이 잘렸다.", "갑옷 조각을 지닌 채 애착 작업을 하려다 목이 잘려"); return false; },
  anyWorkDone(s, { u, who, e, workId, lines }) {
    if (workId !== "repression") return false;
    if (e.gifts?.hat === "armor") { const prev = e.armorStage || 0; e.armorStage = Math.min(3, prev + 1); if (e.armorStage !== prev) lines.push(`<span class="bad">오라가 거세졌다 — ${giftDef(e, "armor").name}</span>`); s.giftChanged(who); }
    else if (u.data.special === "armor") { e.gifts = { ...(e.gifts || {}), hat: "armor" }; e.armorStage = 0; lines.push('<span class="amber">E.G.O GIFT \'북돋아진 용기\' — 파란 오라가 피어오른다. 갑옷이 지켜 주는 느낌이 든다.</span>'); s.giftChanged(who); }
    return false;
  },
  npcRules(s, e) { return rankIndex(eff(e).fortitude) !== 0; },
  anyNpcRules(s, e, u, banned) { if (e.gifts?.hat === "armor") banned.add("attachment"); return true; },
};
