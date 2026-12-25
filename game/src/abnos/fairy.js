// Fairy Festival (F-04-83): a Normal or Good result sets fairies on the worker — 10% of max HP healed every second for
// 8 s. Sent into ANOTHER containment unit while they are on, the worker is eaten on entry (original).
export default {
  workDone(s, { u, who, result }) { if (result !== "bad") s.giveFairies(who, u); return false; },
  anyEnter(s, { u, who, kill }) {
    const f = s.fairyOf(who); if (!f || f.unit === u) return false;
    s.fairies.delete(f.key);
    return kill("— 요정의 보살핌을 받던 중 다른 격리실에 들어갔다가, 요정들에게 잡아먹혔다.", "요정들에게 잡아먹혀");
  },
  npcRules(s, e, u, banned) { return true; },
  // an NPC under the fairies' care must not be sent to another unit
  anyNpcRules(s, e, u, banned, ag) { const f = ag && s.fairyOf(ag); return !(f && f.unit !== u); },
};
