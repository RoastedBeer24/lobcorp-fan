// The test console (` key): a line to type commands on. Commands live in one table — a new one is one entry.
// Host / single play only: a guest's world is the host's, so a guest changing it would only drift from the host.
import { ABNOS } from "../data/abnos.js";
import { WEAPONS, SUITS, WORKS } from "../game/rules.js";

export const COMMANDS = {
  help: { usage: "/help", desc: "명령 목록", run: () => Object.values(COMMANDS).map((c) => `${c.usage} — ${c.desc}`).join("\n") },
  unlock: { usage: "/unlock all", desc: "모든 환상체 정보 해금 · 모든 E.G.O 무기와 방호복 획득 · LOB 최대", run(s, args) {
    if (args[0] !== "all") return "사용법: /unlock all";
    const G = s.G, st = G.stock; let n = 0;
    for (const [id, D] of Object.entries(ABNOS)) {
      const a = s.ensureAbnoState(id); a.info.basic = true; a.info.escape = true; for (const w of WORKS) a.info.pref[w.id] = true; (D.guidelines || []).forEach((_, i) => { a.info.tips[i] = true; }); n++;
      for (const [k, key] of [["weapon", "weapons"], ["suit", "suits"]]) { const c = D.ego?.[k]; if (c?.id) st[key][c.id] = Math.max(st[key][c.id] || 0, c.stock || 1); }
    }
    for (const [T, key, base] of [[WEAPONS, "weapons", "baton"], [SUITS, "suits", "standard"]]) for (const id of Object.keys(T)) if (id !== base && id !== "clerk" && id !== "pistol") st[key][id] = Math.max(st[key][id] || 0, 1);
    G.lob = LOB_MAX; s.save(); s.ui.renderHud();
    return `환상체 ${n}종 정보 해금 · 무기 ${Object.keys(st.weapons).length}종 · 방호복 ${Object.keys(st.suits).length}종 · LOB ${LOB_MAX}`;
  } },
};
export const LOB_MAX = 999;

export function initConsole(ui) {
  const box = document.createElement("div"); box.id = "devcon"; box.className = "hidden"; box.innerHTML = '<div id="devconLog"></div><input id="devconIn" type="text" autocomplete="off" spellcheck="false" placeholder="/help">'; document.body.appendChild(box);
  const inp = box.querySelector("#devconIn"), log = box.querySelector("#devconLog"), hist = []; let hi = 0;
  const say = (t, cls = "") => { for (const line of String(t).split("\n")) { const d = document.createElement("div"); d.textContent = line; if (cls) d.className = cls; log.appendChild(d); } while (log.children.length > 8) log.firstChild.remove(); };
  const open = (v) => { ui.consoleOpen = v; box.classList.toggle("hidden", !v); if (v) { inp.value = ""; inp.focus(); } else inp.blur(); };
  const run = (text) => {
    const s = ui.s, [name, ...args] = text.replace(/^\//, "").trim().split(/\s+/); say("> " + text, "dim"); const c = COMMANDS[name?.toLowerCase()];
    if (!c) return say(`모르는 명령: ${name} (/help)`, "bad");
    if (!s.G || !s.started) return say("게임을 시작한 뒤에 쓸 수 있습니다.", "bad");
    if (s.isClient) return say("호스트만 쓸 수 있습니다.", "bad");
    try { say(c.run(s, args.map((a) => a.toLowerCase())) || "완료", "good"); } catch (e) { say("오류: " + e.message, "bad"); }
  };
  addEventListener("keydown", (e) => {
    if (e.code === "Backquote" && !ui.capturing && !(document.activeElement !== inp && /INPUT|TEXTAREA/.test(document.activeElement?.tagName || ""))) { e.preventDefault(); e.stopPropagation(); open(!ui.consoleOpen); return; }
    if (!ui.consoleOpen || document.activeElement !== inp) return;
    e.stopPropagation();   // typing is not walking
    if (e.key === "Enter") { const t = inp.value.trim(); if (t) { hist.push(t); hi = hist.length; run(t); } inp.value = ""; }
    else if (e.key === "Escape") { e.preventDefault(); open(false); }
    else if (e.key === "ArrowUp" && hist.length) { hi = Math.max(0, hi - 1); inp.value = hist[hi]; e.preventDefault(); }
    else if (e.key === "ArrowDown") { hi = Math.min(hist.length, hi + 1); inp.value = hist[hi] || ""; e.preventDefault(); }
  }, true);
  addEventListener("keyup", (e) => { if (ui.consoleOpen && document.activeElement === inp) e.stopPropagation(); }, true);
  return { run, open };
}
