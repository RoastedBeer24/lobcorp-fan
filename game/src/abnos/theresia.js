// 테레지아 (T-09-09, run while you stand at it): every 5 s everyone of its department — the panicking too — gets 10 SP
// back. At 30 s the one running it loses their mind. Walking away stops it.
export const THERESIA = { every: 5000, sp: 10, limit: 30000, reach: 30 };
export default {
  tool: {
    kind: "channel", on: "작동 (부서 전원 정신력 회복)", off: "중단",
    put(s, u) { u.tool.next = THERESIA.every; (u.vis ||= {}).play = true; },
    take(s, u) { if (u.vis) u.vis.play = false; },
    tick(s, u, h, time) {
      const o = s.toolO(h.who), t = time - h.since, c = u.slot.console;
      if (Math.hypot(o.x - c.x, o.y - c.y) > THERESIA.reach) return s.toolReturn(u, h.who, "away");
      if (t >= h.next) { h.next += THERESIA.every; s.cue?.("chime"); for (const p of s.everyone()) if ((s.personM(p).dept || 0) === u.slot.floor) { s.toolHeal(p.isPlayer ? "me" : p, 0, THERESIA.sp); s.playFx("calm", p.x, p.y); } }
      if (t >= THERESIA.limit) { const who = h.who; s.toolReturn(u, who, "limit"); s.ui.log(`<b>${who === "me" ? "" : `${who.name} `}— 테레지아의 곡을 끝까지 들었다. 이성을 잃는다.</b>`, "bad"); if (who === "me") s.startPanic(); else who.startPanic?.(); }
    },
    status(s, u, h) { return `작동 ${Math.floor((s.time.now - h.since) / 1000)}/30초 — 30초가 되면 이성을 잃는다. 자리를 뜨면 멈춘다`; },
  },
};
