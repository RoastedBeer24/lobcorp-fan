// 미녀와 야수 (F-02-44): no counter, never escapes. One 억압 work leaves it visibly weakened; any other work restores it.
// A second 억압 in a row — whoever does it — kills it, and the one who did that work becomes the new beast (dead).
export default {
  workDone(s, { u, who, me, workId, lines }) {
    const a = u.st; (u.vis ||= {}).weak = a.weak;
    if (workId !== "repression") { if (a.weak) { a.weak = false; u.vis.weak = false; lines.push("야수가 기운을 되찾았다."); } return false; }
    if (!a.weak) { a.weak = true; u.vis.weak = true; lines.push('<span class="bad">야수의 몸이 눈에 띄게 상했다. 다시 억압하면 죽는다.</span>'); return false; }
    a.weak = false; u.vis.weak = false;
    s.time.delayedCall(250, () => { s.ui.log(`<b>${me ? "" : `${who.name} `}— 야수가 죽었다. 저주가 옮겨 붙어, 억압한 직원이 새로운 야수가 되었다.</b>`, "bad"); if (me) s.die("미녀와 야수의 저주를 이어받아"); else who.die(); });
    return true;
  },
  tick(s, u) { (u.vis ||= {}).weak = !!u.st.weak; },
  npcRules(s, e, u, banned) { if (u.st.weak) banned.add("repression"); return true; },
};
