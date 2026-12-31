// 샤덴프로이데 (O-05-76): counter 2. It wants to be looked at. While someone works on it and the player is looking at it
// (scene.watched: in view, not behind a wall), every box fails and the counter drops every 5 s. At 0 it breaches
// (data.breach.gaze: loose, it only moves while looked at).
export default {
  tick(s, u, time, delta) {
    const w = u.user, working = !!w && (w === "me" ? s.state.working === true && s.state.unit === u : w.state === "work"), seen = s.watched(u.slot.abno);
    (u.vis ||= {}).seen = seen;
    if (!working || !seen) { u.st.gazeMs = 0; return; }
    u.st.gazeMs = (u.st.gazeMs || 0) + delta;
    if (u.st.gazeMs >= 5000) { u.st.gazeMs = 0; s.lowerQliphoth(u, 1, "지켜보는 시선"); }
  },
  boxFail(s, u) { return s.watched(u.slot.abno); },
};
