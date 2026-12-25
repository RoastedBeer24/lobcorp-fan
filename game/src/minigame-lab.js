// Minigame lab (minigames.html): every work minigame playable on its own with the game's own rules.
// Success rate → difficulty, Temperance → work speed (box time limit and the fastest a clear can end a box).
// Results and memos stay in localStorage; 「피드백 복사」 gathers them as plain text.
import { Minigame, GROUPS, HELP, WORK_GAMES, GAME_KO } from "./ui/minigame.js";
import { workDifficulty } from "./game/rules.js";

const WORK = [
  { id: "instinct", ko: "본능", c: "#e8574a" }, { id: "insight", ko: "통찰", c: "#f0e0a0" },
  { id: "attachment", ko: "애착", c: "#d870b0" }, { id: "repression", ko: "억압", c: "#5ab0e8" },
].map((w) => ({ ...w, a: WORK_GAMES[w.id] }));
const ORDER = WORK.flatMap((w) => w.a.map((a) => ({ a, w })));
const $ = (i) => document.getElementById(i);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const KEY = "lcfan.lab2";
let st = { cur: 0, res: {}, memo: {} };
try { st = { ...st, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { /* storage off */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* storage off */ } };

const mini = new Minigame($("stage"), null);
const SUBJ = ["assets/one_sin.png", "assets/fairy_festival_portrait.png", "assets/wellcheers_portrait.png", "assets/spider_bud.png", "assets/abno_176mhz_portrait.png", "assets/armor.png"];   // sample abnormalities
let playing = false, run = 0;   // run: bumps when a session is cancelled by switching games

const tick = () => Math.round(1000 / (0.3 * (1 + (+$("temp").value || 0) / 100)));   // box_speed 0.3 (current abnormalities)
const diff = () => workDifficulty((+$("rate").value || 60) / 100, tick());
const setup = () => `성공률${$("rate").value}%/절제${$("temp").value}`;
const resText = (r) => `<span class="${r.pe >= r.n * 0.7 ? "good" : r.pe >= r.n * 0.4 ? "normal" : "bad"}">PE ${r.pe}/${r.n}</span> · 박스당 평균 ${r.avg}초 (제한 ${r.lim}초 · 최단 ${r.floor}초) · ${esc(r.set)} · ${r.tries}번째`;

function renderList() {
  $("list").innerHTML = WORK.map((w) => `<div class="labGrp"><h2 style="color:${w.c}">${w.ko} 작업</h2><div class="items">${w.a.map((a) => {
    const i = ORDER.findIndex((o) => o.a === a), r = st.res[a];
    const mk = r ? `<span class="mk ${r.pe >= r.n * 0.7 ? "good" : "bad"}">●</span>` : st.memo[a] ? '<span class="mk amber">✎</span>' : "";
    return `<button class="labItem${i === st.cur ? " on" : ""}" data-i="${i}"><span>${GAME_KO[a]}</span>${mk}</button>`;
  }).join("")}</div></div>`).join("");
}
function renderCard() {
  const { a, w } = ORDER[st.cur];
  $("cardHead").innerHTML = `<b>${GAME_KO[a]}</b> <span class="small9" style="color:${w.c}">${w.ko}</span> <span class="small9 dim">${st.cur + 1}/24</span>
    <div class="small9 dim">${esc(HELP[a])}</div><div class="small9 dim">문구: ${GROUPS[a].map(esc).join(" · ")}</div>`;
  $("memo").value = st.memo[a] || "";
  const r = st.res[a];
  $("res").innerHTML = r ? `마지막: ${resText(r)}` : '<span class="dim">아직 안 해 봄</span>';
  mini.hide();
}
function renderTier() {
  const d = diff();
  $("rateV").textContent = `${$("rate").value}%`;
  $("tier").textContent = `난이도 ${Math.round(d.tier * 100)}% · 박스당 제한 ${(d.limit / 1000).toFixed(1)}초 · 빨리 끝내면 최단 ${(d.floor / 1000).toFixed(1)}초 (AI 직원은 약 ${(tick() * 1.1 / 1000).toFixed(1)}초)`;
}

async function go() {
  if (playing) return;
  playing = true; $("go").disabled = true; document.activeElement?.blur();
  const { a, w } = ORDER[st.cur], d = diff(), n = +$("runs").value || 5, my = ++run;
  let pe = 0, time = 0;
  await mini.intro(600);
  for (let i = 0; i < n; i++) {
    if (my !== run) return;
    const phrase = GROUPS[a][Math.floor(Math.random() * GROUPS[a].length)];
    const ok = await mini.play(w.id, d, `PE-박스 ${i + 1}/${n}`, phrase, false, a, SUBJ[st.cur % SUBJ.length]);
    if (my !== run) return;   // cancelled: no result
    if (ok) pe++;
    time += mini.lastTime || 0;
  }
  mini.hide();
  const prev = st.res[a];
  st.res[a] = { pe, n, avg: (time / n / 1000).toFixed(1), lim: (d.limit / 1000).toFixed(1), floor: (d.floor / 1000).toFixed(1), set: setup(), tries: (prev?.tries || 0) + 1 };
  save(); playing = false; $("go").disabled = false;
  renderList();
  $("res").innerHTML = resText(st.res[a]);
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
      lines.push(`- ${GAME_KO[a]}${r ? ` (PE ${r.pe}/${r.n}, 박스당 ${r.avg}초, ${r.set})` : " (안 해 봄)"}${m ? `: ${m}` : ""}`);
    }
  }
  return lines.join("\n");
}

$("list").addEventListener("click", (e) => { const b = e.target.closest(".labItem"); if (b) select(+b.dataset.i); });
$("go").addEventListener("click", go);
$("prev").addEventListener("click", () => select(st.cur - 1));
$("next").addEventListener("click", () => select(st.cur + 1));
$("memo").addEventListener("input", () => { st.memo[ORDER[st.cur].a] = $("memo").value; save(); renderList(); });
for (const id of ["rate", "temp", "runs"]) $(id).addEventListener("input", renderTier);
addEventListener("keydown", (e) => { if (e.key === "Enter" && document.activeElement?.tagName !== "TEXTAREA") { e.preventDefault(); go(); } });
$("copy").addEventListener("click", async () => {
  const txt = feedback();
  $("out").textContent = txt; $("out").classList.remove("hidden");
  try { await navigator.clipboard.writeText(txt); $("copied").textContent = "복사했습니다. 대화창에 붙여 넣어 주세요."; }
  catch { $("copied").textContent = "복사가 막혀 있어요. 아래 글을 직접 선택해 복사해 주세요."; }
});

renderList(); renderCard(); renderTier();
