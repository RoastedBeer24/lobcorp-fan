// Minigame lab (minigames.html): every work minigame playable on its own, with the difficulty inputs of the real game.
// Results and memos stay in localStorage; 「피드백 복사」 gathers them as plain text.
import { Minigame, GROUPS, HELP } from "./ui/minigame.js";
import { workDifficulty, RISK_LV } from "./game/rules.js";

const WORK = [
  { id: "instinct", ko: "본능", c: "#e8574a", a: ["vital", "reflex", "supply", "dose", "tissue", "condition"] },
  { id: "insight", ko: "통찰", c: "#f0e0a0", a: ["dust", "light", "pattern", "trace", "panel", "oddone"] },
  { id: "attachment", ko: "애착", c: "#d870b0", a: ["emotion", "prefer", "heartbeat", "breath", "approach", "dialogue"] },
  { id: "repression", ko: "억압", c: "#5ab0e8", a: ["reinforce", "seal", "barrier", "expel", "suppress", "sever"] },
];
const ORDER = WORK.flatMap((w) => w.a.map((a) => ({ a, w })));
const $ = (i) => document.getElementById(i);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const KEY = "lcfan.lab";
let st = { cur: 0, res: {}, memo: {} };
try { st = { ...st, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { /* storage off */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* storage off */ } };

const mini = new Minigame($("stage"), null);
let playing = false, run = 0;   // run: bumps when a round is cancelled by switching games

const diff = () => workDifficulty($("pref").value, +$("temp").value || 0, $("melt").checked, RISK_LV[$("risk").value], +$("day").value || 1);
const setup = () => `${$("pref").selectedOptions[0].text}/${$("risk").value}/${$("day").value}일/절제${$("temp").value}${$("melt").checked ? "/폭주" : ""}`;

function renderList() {
  $("list").innerHTML = WORK.map((w) => `<div class="labGrp"><h2 style="color:${w.c}">${w.ko} 작업</h2><div class="items">${w.a.map((a) => {
    const i = ORDER.findIndex((o) => o.a === a), r = st.res[a];
    const mk = r ? (r.ok ? '<span class="mk good">●</span>' : '<span class="mk bad">●</span>') : st.memo[a] ? '<span class="mk amber">✎</span>' : "";
    return `<button class="labItem${i === st.cur ? " on" : ""}" data-i="${i}"><span>${a}</span>${mk}</button>`;
  }).join("")}</div></div>`).join("");
}

function renderCard() {
  const { a, w } = ORDER[st.cur];
  $("cardHead").innerHTML = `<b>${a}</b> <span class="small9" style="color:${w.c}">${w.ko}</span> <span class="small9 dim">${st.cur + 1}/24</span>
    <div class="small9 dim">${esc(HELP[a])}</div><div class="small9 dim">문구: ${GROUPS[a].map(esc).join(" · ")}</div>`;
  $("memo").value = st.memo[a] || "";
  const r = st.res[a];
  $("res").innerHTML = r ? `마지막: <span class="${r.ok ? "good" : "bad"}">${r.ok ? "성공(PE)" : "실패(NE)"}</span> · 정확도 ${Math.round(r.acc * 100)}% · ${r.sec}초 · ${esc(r.set)} · 시도 ${r.n}회` : '<span class="dim">아직 안 해 봄</span>';
  mini.hide();
}

function renderTier() {
  const d = diff();
  $("tier").textContent = `난이도 tier ${d.tier.toFixed(2)} · 판정 구간 ×${d.zone.toFixed(2)} · 속도 ×${d.speed.toFixed(2)} · 시간 ×${d.time.toFixed(2)}`;
}

async function go() {
  if (playing) return;
  playing = true; $("go").disabled = true; document.activeElement?.blur();
  const { a, w } = ORDER[st.cur];
  const phrase = GROUPS[a][Math.floor(Math.random() * GROUPS[a].length)];
  const d = diff(), t0 = performance.now(), my = ++run;
  const ok = await mini.play(w.id, d, `${w.ko} 작업`, phrase, d.melt, a);
  if (my !== run) return;   // cancelled: no result
  const prev = st.res[a];
  st.res[a] = { ok, acc: mini.lastAcc || 0, sec: ((performance.now() - t0) / 1000).toFixed(1), set: setup(), n: (prev?.n || 0) + 1 };
  save(); playing = false; $("go").disabled = false;
  renderList();
  const r = st.res[a];
  $("res").innerHTML = `<span class="${ok ? "good" : "bad"}">${ok ? "성공(PE)" : "실패(NE)"}</span> · 정확도 ${Math.round(r.acc * 100)}% · ${r.sec}초 · ${esc(r.set)} · 시도 ${r.n}회`;
}

function select(i) {
  if (playing) { run++; mini.abort(); playing = false; $("go").disabled = false; }
  st.cur = (i + ORDER.length) % ORDER.length; save(); renderList(); renderCard();
}

function feedback() {
  const lines = ["[미니게임 피드백]"];
  for (const w of WORK) {
    lines.push(`\n## ${w.ko}`);
    for (const a of w.a) {
      const r = st.res[a], m = (st.memo[a] || "").trim();
      if (!r && !m) continue;
      lines.push(`- ${a}${r ? ` (${r.ok ? "성공" : "실패"}, 정확도 ${Math.round(r.acc * 100)}%, ${r.n}회, ${r.set})` : " (안 해 봄)"}${m ? `: ${m}` : ""}`);
    }
  }
  return lines.join("\n");
}

$("list").addEventListener("click", (e) => { const b = e.target.closest(".labItem"); if (b) select(+b.dataset.i); });
$("go").addEventListener("click", go);
$("prev").addEventListener("click", () => select(st.cur - 1));
$("next").addEventListener("click", () => select(st.cur + 1));
$("memo").addEventListener("input", () => { st.memo[ORDER[st.cur].a] = $("memo").value; save(); renderList(); });
for (const id of ["pref", "risk", "day", "temp", "melt"]) $(id).addEventListener("input", renderTier);
addEventListener("keydown", (e) => { if (e.key === "Enter" && document.activeElement?.tagName !== "TEXTAREA") { e.preventDefault(); go(); } });
$("copy").addEventListener("click", async () => {
  const txt = feedback();
  $("out").textContent = txt; $("out").classList.remove("hidden");
  try { await navigator.clipboard.writeText(txt); $("copied").textContent = "복사했습니다. 대화창에 붙여 넣어 주세요."; }
  catch { $("copied").textContent = "복사가 막혀 있어요. 아래 글을 직접 선택해 복사해 주세요."; }
});

renderList(); renderCard(); renderTier();
