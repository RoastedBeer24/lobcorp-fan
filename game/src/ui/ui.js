// DOM UI layer: HUD, creation, console menus, abnormality info, E.G.O, equipment, settings, day end.
import { ABNOS, GIFT_DEFS, SLOT_KO } from "../data/abnos.js";
import {
  STATS, WORKS, PREF_KO, RESULT_KO, WEAPONS, SUITS, GIFTS, RANKS, FAITH_BOOST, rankOf, rankNum, employeeLevel, maxHp, maxSp,
  successRate, tickMs, obsLevel, infoSections, PANIC, reqText, meetsReq, moveSpeed, attackCd,
  rankIndex, levelUpCost, eff, lvOf, statMods, subs, wornGifts, DEPT_MAX, moveSpeed as moveSpd, egoUnlockLevel, HIRE_COST, CUSTOM_COST, overloadPenalty, lobBase,
} from "../game/rules.js";
import { FAITH as FAITH_TABLE } from "../abnos/faith.js";
import { TOPICS } from "../data/dialogue.js";
import { AI_MODELS, AI_DEFAULT_MODEL, getAiKey, setAiKey, askJson } from "../game/ai.js";
import { HAIR_STYLES, HAIR_COLORS, SKIN_TONES, EYE_COLORS, EYE_TYPES, MOUTHS, BROWS, BEARDS, FACE_ACC, HEAD_ACC, ACC_COLORS, TIE_COLORS, defaultLook, randomLook, previewURL, sanitizeLook } from "../game/sprites.js";

// ---- appearance editor shared by 신입 등록, 고용 (직접 정하기) and 외형 변경 ----
// sections of buttons and colour rows (preset swatches + a free colour picker); bindLook wires them to a look object
function lookEditor(look) {
  const L = { ...defaultLook(), ...look };
  const choices = (key, list) => `<div class="choices">${list.map((o) => `<button class="btn small ${L[key] === o.id ? "on" : ""}" data-lk="${key}" data-v="${o.id}">${o.ko}</button>`).join("")}</div>`;
  const colors = (key, list, label) => `<div class="sw">${list.map((c) => `<button class="swatch ${L[key] === c ? "on" : ""}" data-lk="${key}" data-v="${c}" style="background:${c}" aria-label="${c}"></button>`).join("")}<label class="pick" title="${label} 직접 고르기"><input type="color" data-lc="${key}" value="${/^#[0-9a-f]{6}$/i.test(L[key] || "") ? L[key] : "#888888"}" aria-label="${label} 직접 고르기">직접</label></div>`;
  return `<div class="lookEd">
    <details open><summary>머리</summary>${choices("hair", HAIR_STYLES)}<div class="small9 dim">머리 색</div>${colors("hairColor", HAIR_COLORS, "머리 색")}
      <div class="small9 dim">하이라이트 <button class="btn small ${L.hairHi ? "" : "on"}" data-lk="hairHi" data-v="">자동</button></div>${colors("hairHi", [], "하이라이트 색")}</details>
    <details open><summary>얼굴</summary><div class="small9 dim">피부</div>${colors("skin", SKIN_TONES, "피부 색")}
      <div class="small9 dim">눈</div>${choices("eyes", EYE_TYPES)}${colors("eyeColor", EYE_COLORS, "눈 색")}
      <div class="small9 dim">눈썹</div>${choices("brows", BROWS)}<div class="small9 dim">입</div>${choices("mouth", MOUTHS)}
      <div class="small9 dim">수염</div>${choices("beard", BEARDS)}
      <label class="check"><input type="checkbox" data-lb="blush" ${L.blush ? "checked" : ""}><span>볼터치</span></label></details>
    <details><summary>장신구 · 넥타이</summary><div class="small9 dim">얼굴</div>${choices("face", FACE_ACC)}<div class="small9 dim">머리</div>${choices("head", HEAD_ACC)}
      <div class="small9 dim">장신구 색</div>${colors("accColor", ACC_COLORS, "장신구 색")}<div class="small9 dim">넥타이 (정장)</div>${colors("tie", TIE_COLORS, "넥타이 색")}</details>
  </div>`;
}
function bindLook(box, look, rerender) {
  box.querySelectorAll("[data-lk]").forEach((b) => b.onclick = () => { look[b.dataset.lk] = b.dataset.v || null; rerender(); });
  box.querySelectorAll("[data-lc]").forEach((i) => i.onchange = () => { look[i.dataset.lc] = i.value; rerender(); });
  box.querySelectorAll("[data-lb]").forEach((i) => i.onchange = () => { look[i.dataset.lb] = i.checked; rerender(); });
  // keep which sections are open across re-renders
  box.querySelectorAll(".lookEd details").forEach((d, i) => { const k = `lk${i}`; if (bindLook.open?.[k] != null) d.open = bindLook.open[k]; d.ontoggle = () => { (bindLook.open ||= {})[k] = d.open; }; });
}
import { KEY_LABELS, DEFAULT_KEYS, loadGuestChar, saveGuestChar, newGuestChar, SLOTS, getSlot, setSlot, slotInfo, loadGame, clearGame, exportSlot, importText } from "../game/save.js";
import { DEPTS, FLOORS, FLOOR_UP, CMD_UP, TT2_SPEEDS, upTable, CLERK_BENEFIT } from "../scenes/layout.js";
import { getSpeed, primeKeepAlive, primeOnGesture } from "../game/clock.js";
import { screenInfo, isInstalled } from "./touch.js";
import { initConsole } from "./console.js";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// sprites as icons: weapons (their own sprite), suits/gifts (the wearer drawn with it), employees (their look)
export const weaponImg = (id) => globalThis.__icon?.("weapon", { id, tilt: 1 }, 64, 64) || `assets/wi_${id}.png`;   // from the model; the PNG only before the 3D view is loaded
const giftImg = (id) => globalThis.__icon?.("gift", id, 72, 56) || `assets/gift_${id}.png`, abnoImg = (D) => globalThis.__icon?.("abno", D.id, 96, 96) || `assets/${D.portrait}.png`;   // UI pictures (tools/render-sprites.mjs); the small in-hand sprites are w_*.png
const GIFT_ICON = { penitence: "gift_penitence", redeyes: "gift_redeyes", regret: "gift_regret", noise: "gift_noise", wingbeat: "gift_wingbeat", soda: "gift_soda" };   // pictures of the gifts (tools/render-sprites.mjs)
const wIcon = (id) => `<img class="ico" src="${weaponImg(id)}" alt="">`;
const dmg = (t) => `<span class="dmg"><img src="assets/ui/dmg_${t}.png" alt="">${t}</span>`;
const WORK_ICON = { instinct: "w_instinct", insight: "w_insight", attachment: "w_attachment", repression: "w_repression" };
const netError = (e) => {
  const t = e?.type || "", m = e?.message || "";
  if (t === "peer-unavailable") return "그 코드의 방을 찾을 수 없습니다. 코드를 확인하세요.";
  if (t === "network" || t === "server-error" || t === "socket-error" || t === "socket-closed") return "연결 중개 서버에 닿지 못했습니다. 인터넷 연결을 확인하세요.";
  if (t === "browser-incompatible") return "이 브라우저(또는 이 페이지 환경)에서는 WebRTC를 쓸 수 없습니다.";
  return m === "timeout" ? "연결 시간이 초과되었습니다." : m || "연결하지 못했습니다.";
};
const keyName = (k) => ({ ESC: "Esc", SPACE: "Space", SHIFT: "Shift", CTRL: "Ctrl", ALT: "Alt", TAB: "Tab", ENTER: "Enter" }[k] || k);

export default class UI {
  constructor(scene) {
    this.s = scene; this.console = initConsole(this); this.bindFullscreen();
    this.modalOpen = false;
    this.capturing = null;
    primeOnGesture(() => !!scene.settings?.bgKeep);   // background keep-alive needs one tap per session to allow its sound
    $("pauseBtn").onclick = () => { scene.sfx("ui_click", "ui"); this.openPause(); };
    $("qEmp").onclick = () => { if (scene.G) { scene.sfx("ui_click", "ui"); this.openEmployee(); } };
    $("qEquip").onclick = () => { if (scene.G) { scene.sfx("ui_click", "ui"); this.openEquip(); } };
    $("modal").addEventListener("pointerdown", (e) => { if (e.target.id === "modal" && this.dismissable) this.close(); });
    window.addEventListener("keydown", (e) => this.onKeyCapture(e), true);
  }

  click() { this.s.sfx("ui_click", "ui"); }
  // Full screen by default (settings.autoFull). A browser only grants it on a key or a click, so the first one asks;
  // leaving full screen by hand is respected until the page is loaded again. In full screen Esc is asked for the game
  // (Keyboard Lock, Chrome / Edge): it opens the menu instead of dropping out — holding Esc still leaves.
  bindFullscreen() {
    if (navigator.webdriver || isInstalled() || matchMedia?.("(pointer: coarse)").matches) return;
    const lockEsc = () => { try { navigator.keyboard?.lock?.(["Escape"])?.catch?.(() => {}); } catch { /* not offered */ } };
    const go = (e) => { if (!this.s.settings?.autoFull || this._leftFull || document.fullscreenElement || e?.key === "Escape") return; try { document.documentElement.requestFullscreen?.({ navigationUI: "hide" })?.then(lockEsc).catch(() => {}); } catch { /* refused */ } };
    addEventListener("pointerdown", go, true); addEventListener("keydown", go, true);
    document.addEventListener("fullscreenchange", () => { if (document.fullscreenElement) { this._wasFull = true; lockEsc(); } else if (this._wasFull) this._leftFull = true; });
  }

  // ---------- HUD ----------
  renderHud() {
    const G = this.s.G; if (!G) return;
    const e = G.employee, lv = lvOf(e), hpM = maxHp(e), spM = maxSp(e), ef = eff(e);
    $("card").innerHTML = `
      <div class="row"><span class="nm">${esc(e.name)}</span>${e.dept != null ? `<span class="small9" style="color:${DEPTS[e.dept].color}">&nbsp;${DEPTS[e.dept].name}${this.s.leaderOf?.(this.s.selfKey()) >= 0 ? " 팀장" : ""}</span>` : ""}<span class="sp"></span><span class="lv">직원 등급 ${RANKS[lv - 1]}</span></div>
      <div class="stats">${STATS.map((s) => `<div title="${s.sub}"><span class="small9 dim">${s.ko}</span><b style="color:${s.color}">${rankOf(ef[s.id])}</b></div>`).join("")}</div>
      <div class="barRow"><span class="dim">HP</span><div class="bar hp"><i style="width:${(e.hp / hpM) * 100}%"></i></div><span class="small9">${Math.ceil(e.hp)}/${hpM}</span></div>
      <div class="barRow"><span class="dim">SP</span><div class="bar sp"><i style="width:${(e.sp / spM) * 100}%"></i></div><span class="small9">${Math.ceil(e.sp)}/${spM}</span></div>
      <div class="equip small9"><div><span class="dim">Weapon</span><b>${WEAPONS[e.weapon].name} ${dmg(WEAPONS[e.weapon].type)} ${WEAPONS[e.weapon].dmg.join("~")}</b></div>
        <div><span class="dim">Suit</span><b>${SUITS[e.suit].name}</b></div><div><span class="dim">GIFT</span><b>${wornGifts(e).map(([, g]) => g.name).join(", ") || "-"}</b></div>
        <div><span class="dim">오늘 성장</span><b class="good">${STATS.filter((st) => G.pendingGains[st.id]).map((st) => `${st.ko}+${G.pendingGains[st.id].toFixed(1)}`).join(" ") || "-"}</b></div></div>`;
    const q = this.s.quota(), en = this.s.dayEnergy, m = this.s.meltdown;
    $("topbar").innerHTML = `
      <div class="row"><span class="day">${G.day}일차</span><span class="small9 lobTag">&nbsp;LOB ${G.lob}</span><span class="small9" style="color:${DEPTS[this.s.myFloor?.() || 0].color}">&nbsp;${(this.s.myFloor?.() || 0) + 1}층 ${DEPTS[this.s.myFloor?.() || 0].name}</span>${getSpeed() > 1 ? `<span class="small9 amber">&nbsp;×${getSpeed()}</span>` : ""}<span class="sp"></span><span class="small9 ${en >= q ? "good" : this.s.isDeployment?.() ? "amber" : "dim"}">${en >= q ? "목표 달성 — 관제실에서 퇴근" : this.s.isDeployment?.() ? "배치 단계 — 인사 관리 가능" : "에너지를 모으세요"}</span></div>
      <div class="statusRow"><span class="small9 dim">에너지</span><div class="bar en"><i style="width:${Math.min(100, (en / q) * 100)}%"></i></div><span class="small9">${en}/${q}</span></div>
      <div class="statusRow"><span class="small9 dim">폭주 Lv${m.level}</span><div class="bar qli"><i style="width:${(m.gauge / m.max) * 100}%"></i></div><span class="small9">${m.gauge}/${m.max}</span></div>
      ${(this.s.units || []).filter((u) => u.data && (u.melt || (u.breach && !u.breach.hidden) || u.penalty)).map((u) => `<div class="small9 bad">${u.data.name_ko}: ${(u.breach && !u.breach.hidden) ? "탈출! 진압하세요" : u.melt ? "클리포트 폭주 — 작업을 끝까지 마쳐 진압" : `진압 실패 누적 성공률 −${Math.round(u.penalty * 100)}%`}</div>`).join("")}
      ${(this.s.units || []).filter((u) => u.tool).map((u) => `<div class="small9" style="color:#4fc8d0">${u.data.name_ko} 사용 중 — ${u.tool.who === "me" ? `나${this.s.toolOf(u)?.status ? ` · ${this.s.toolOf(u).status(this.s, u, u.tool, G.employee)}` : ""}` : esc(u.tool.who.name || "")}</div>`).join("")}
      ${this.s.heartHeld ? `<div class="small9" style="color:#4fc8d0">열망하는 심장 사용 중 — ${this.s.heartHeld.who === "me" ? "나" : esc(this.s.heartHeld.who.name || "")}</div>` : ""}`;
    const mh = $("mHud");
    if (mh && this.s.isMobile) {
      const fl = this.s.myFloor?.() || 0, alerts = (this.s.units || []).filter((u) => u.melt || (u.breach && !u.breach.hidden)).length;
      mh.innerHTML = `<span class="amber">${G.day}일차</span><span class="lobTag">LOB ${G.lob}</span><span style="color:${DEPTS[fl].color}">${fl + 1}층</span>${getSpeed() > 1 ? `<span class="amber">×${getSpeed()}</span>` : ""}
        <span class="mb">에너지<div class="bar en"><i style="width:${Math.min(100, (en / q) * 100)}%"></i></div>${en}/${q}</span>
        <span class="mb">HP<div class="bar hp"><i style="width:${(e.hp / hpM) * 100}%"></i></div>${Math.ceil(e.hp)}</span>
        <span class="mb">SP<div class="bar sp"><i style="width:${(e.sp / spM) * 100}%"></i></div>${Math.ceil(e.sp)}</span>
        <span class="dim">폭주${m.level}</span>${alerts ? `<span class="bad">경보 ${alerts}</span>` : ""}${this.s.isDeployment?.() ? '<span class="amber">배치</span>' : ""}`;
    }
    const k = this.s.settings.keys;
    $("keysHelp").innerHTML = `<div class="panelTitle">조작</div><b>${k.up}${k.left}${k.down}${k.right}</b> 이동 · <b>${keyName(k.run)}</b> 달리기(짧게 누르면 회피) · <b>${k.interact}</b> 상호작용 · <b>${keyName(k.reload)}</b> 장전<br><b>마우스 왼쪽</b> 공격(연속 입력: 연계) · <b>Alt+왼쪽</b> 강공격 · <b>Alt+오른쪽</b> 장비 스킬<br><b>${k.equip}</b> 장비 · <b>${k.info}</b> 직원 정보 · <b>${keyName(k.menu)}</b> 메뉴<br>작업: 격리실 안에서 안내에 따라 움직이기`;
    this.renderWork(this.s.workInfo);
  }

  renderTeam() {
    const box = $("teamBox"), s = this.s; if (!box || !s.G) return;
    const team = (s.agents || []).filter((ag) => !ag.isClerk);   // clerks are not colleagues you manage
    if (!team.length) { box.innerHTML = `<div class="panelTitle">동료 직원</div><div class="small9 dim">동료 없음 — 관제실 단말기에서 고용</div>`; return; }
    box.innerHTML = `<div class="panelTitle">동료 직원</div>` + team.map((ag) => {
      const st = !ag.alive ? '<span class="bad">사망</span>' : ag.panic ? `<span class="bad">패닉·${PANIC[ag.panic.type].ko}</span>` : ag.state === "work" ? '<span class="good">작업 중</span>'
        : ag.task?.kind === "work" ? "작업하러 이동" : ag.task?.kind === "suppress" ? '<span class="amber">제압 중</span>' : ag.task?.kind === "fight" ? '<span class="bad">진압 중</span>' : ag.state === "move" ? "이동" : "대기";
      const hpM = maxHp(ag.m), spM = maxSp(ag.m);
      const pl = ag.isGuest || ag.isHost || ag.isRemote ? ' <span class="small9" style="color:#4fc8d0">플레이어</span>' : ` <span class="small9" style="color:${DEPTS[ag.m.dept || 0].color}">${DEPTS[ag.m.dept || 0].name}${s.leaderOf?.(String(ag.id)) >= 0 ? " 팀장" : ""}</span>`;
      return `<div class="tm"><div class="row"><span>${esc(ag.name)}${pl}</span><span class="sp"></span><span class="small9">${st}</span></div>
        <div class="tmBars"><i class="hp" style="width:${ag.alive ? (ag.hp / hpM) * 100 : 0}%"></i></div><div class="tmBars"><i class="spb ${ag.panic ? "pn" : ""}" style="width:${ag.alive ? (ag.sp / spM) * 100 : 0}%"></i></div></div>`;
    }).join("");
  }

  renderWork(w) {
    this.renderTeam();
    const box = $("workBox"); if (!box) return;
    if (!w) {
      const list = (this.s.units || []).filter((u) => u.data && !u.data.tool);
      box.innerHTML = `<div class="panelTitle">격리실</div>${list.map((u) => { const cd = this.s.cooldownLeft(u), b = this.s.roomBusyBy(u);
        return `<div class="small9"><span class="dim">${u.slot.floor + 1}F</span> <span>${esc(u.data.name_ko)}</span> <span class="${(u.breach && !u.breach.hidden) || u.melt ? "bad" : b ? "good" : "dim"}">${u.breach ? (u.breach.hidden ? "비어 있음" : "탈출") : u.melt ? "폭주" : b ? `${esc(b)} 작업 중` : cd > 0 ? `작업 불가 ${Math.ceil(cd / 1000)}초` : "작업 가능"}</span> <span class="dim">· PE ${u.st?.uniquePE ?? 0}</span></div>`; }).join("")}`;
      return;
    }
    box.innerHTML = `<div class="panelTitle">작업 중${w.who ? ` — ${esc(w.who)}` : ""}</div><div class="small9 dim">${esc(w.abno || "")}</div><div class="big">${w.name} 작업${w.melt ? ' <span class="bad small9">폭주 진압</span>' : ""}</div>${w.phrase ? `<div class="amber">▶ ${w.phrase}</div>` : ""}
      <div>PE ${w.pe} · NE ${w.ne} / ${w.max}</div><div>성공률 ${Math.round(w.rate * 100)}% · 남은 시간 약 ${Math.max(0, Math.ceil(w.left / 1000))}초</div>
      ${w.flavor ? `<div class="flavor" style="margin-top:4px">${w.flavor}</div>` : ""}`;
  }

  log(msg, cls = "") {
    const el = document.createElement("div");
    el.innerHTML = cls ? `<span class="${cls}">${msg}</span>` : msg;
    const box = $("log"); box.appendChild(el);
    while (box.children.length > 40) box.firstChild.remove();
    box.scrollTop = box.scrollHeight;
  }

  prompt(html, onClick) {
    const p = $("prompt");
    if (!html) { p.classList.add("hidden"); p.onclick = null; return; }
    if (p.innerHTML !== html) p.innerHTML = html;
    p.onclick = onClick || null;
    p.classList.remove("hidden");
  }

  result(html, ms = 3600) {
    const r = $("result"); r.innerHTML = html; r.classList.remove("hidden");
    clearTimeout(this._rt); this._rt = setTimeout(() => r.classList.add("hidden"), ms);
  }
  hideResult() { $("result").classList.add("hidden"); }

  // ---------- modal helpers ----------
  open(html, { dismissable = true, wide = false } = {}) {
    const box = $("modalBox");
    box.classList.toggle("wide", wide);
    box.innerHTML = html;
    const title = (html.match(/<h2>(.*?)<\/h2>/) || [])[1] || html.slice(0, 40);
    const fresh = title !== this._lastTitle || $("modal").classList.contains("hidden");
    this._lastTitle = title;
    $("modal").classList.remove("hidden");
    if (fresh) box.scrollTop = 0;   // a new window starts at its top (after it is shown); re-renders keep the scroll
    this.modalOpen = true; this.dismissable = dismissable;
    box.querySelectorAll("[data-act]").forEach((b) => b.addEventListener("click", () => { this.click(); this.onAct(b.dataset.act, b.dataset); }));
  }
  close() {
    if (!this.dismissable && this.modalOpen) return;
    this.forceClose();
  }
  forceClose() { $("modal").classList.add("hidden"); this.modalOpen = false; this.capturing = null; }

  onAct(act, d) {
    const s = this.s;
    switch (act) {
      case "close": return this.forceClose();
      case "work": return this.openWork();
      case "doWork": {
        const who = this.workWho || "me", u = this.u;
        if (who !== "me") { if (s.orderNpc(u, who, d.id)) this.forceClose(); else this.openWork(); return; }
        this.forceClose(); return s.startWork(u, d.id);
      }
      case "who": this.workWho = d.who; return this.openWork();
      case "takeover": if (s.takeOver(this.u)) { this.workWho = "me"; return this.openWork(); } return this.openConsole(this.u);
      case "depts": return this.openDepts();
      case "leader": return this.openLeader(+d.f);
      case "setLeader": s.setLeader(+d.f, d.key); return this.openDepts();
      case "speed": s.setGameSpeed(+d.v); return d.from === "pause" ? this.openPause() : this.openControl();
      case "recall": if (s.recallAll()) this.forceClose(); else this.openControl(); return;
      case "unlockF": s.unlockFloor(+d.f); return d.el ? this.openElevator(this._el) : this.openDepts();
      case "upF": s.upgradeFloor(+d.f, d.key); return this.openDepts();
      case "ride": this.forceClose(); s.rideElevator(+d.f, +d.side); return;
      case "moveDept": s.moveStaff(+d.who, +d.f); return this.openStaff();
      case "toolUse": { const u = this.u; this.forceClose(); return s.toolUse(u, "me"); }
      case "toolReturn": { const u = this.u; this.forceClose(); return s.toolReturn(u, "me"); }
      case "heartUse": this.forceClose(); return s.useHeart("me");
      case "faithUse": this.forceClose(); return s.useFaith("me");
      case "heartReturn": this.forceClose(); return s.returnHeart("me");
      case "vote": { const r = +d.r || 0; s.isClient ? s.cmd("vote", { r, id: d.id }) : s.castVote("me", r, d.id); (this._myVote ||= {})[r] = d.id; return this.renderVote(); }
      case "autoT": if (s.isClient) return s.hostOnly(); { const m = s.memberOf(d.who); if (m) { m.auto = m.auto === false; s.save(); } return this.openStaff(); }
      case "deploy": s.endDeployment(); return this.openControl();
      case "info": return this.openInfo();
      case "unlock": s.unlockInfo(this.u, d.kind, d.key); return this.openInfo();
      case "ego": return this.openEgo();
      case "extract": s.extract(this.u, d.kind); return this.openEgo();
      case "equipOpen": if (d.who !== undefined) this._eqWho = d.who; return this.openEquip();
      case "equip": s.equip(d.slot, d.id, this._eqWho || "me"); return this.openEquip();
      case "console": return this.openConsole(this.u);
      case "autoM": if (s.isClient) { s.cmd("autoM", { unit: this.u.i }); if (this.u.st) this.u.st.autoManage = !this.u.st.autoManage; } else s.toggleAutoManage(this.u); return this.openConsole(this.u);
      case "settings": return this.openSettings(d.tab || "sound");
      case "saves": return this.openSaves();
      case "slotLoad": { const g = loadGame(+d.n); if (!g) return; setSlot(+d.n); this.forceClose(); return s.startSession(g); }
      case "slotNew": return s.newInSlot(+d.n);
      case "slotExport": if (!s.isClient && s.G && +d.n === getSlot()) s.save(); exportSlot(+d.n); return;
      case "slotImport": return this.importSlot(+d.n);
      case "slotDel": this._delAsk = +d.n; return this.openSaves();
      case "slotDelOk": clearGame(+d.n); this._delAsk = null; return this.openSaves();
      case "pause": return this.openPause();
      case "emp": return this.openEmployee();
      case "title": this.forceClose(); return s.toTitle();
      case "endDay": this.forceClose(); return s.endDay();
      case "nextDay": this.forceClose(); return s.nextDay();
      case "retry": this.forceClose(); return s.retryDay();
      case "rebind": this.capturing = d.key; return this.openSettings("keys");
      case "control": return this.openControl();
      case "tryEnd": this.forceClose(); if (!s.tryEndDay()) this.openControl(); return; // endDay opens its own report window
      case "staff": return this.openStaff();
      case "upg": if (d.stat) s.upgradeStat(d.who, d.stat); return this.openUpgrade(d.who);
      case "fire": s.fire(+d.who); return this.openStaff();
      case "hire": this._hire = null; if (d.f !== undefined) this._hireDept = +d.f; return this.openHire();
      case "hireDo": { const h = this._hire; if (s.hire(h)) { this._hire = null; return this.openStaff(); } return this.openHire(); }
      case "multi": return this.openMulti();
      case "roomOpen":
        this.open(`<h2>멀티플레이</h2><div class="dim">방을 여는 중…</div>`);
        s.openRoom().then(() => this.openMulti(), (e) => this.openMulti(netError(e)));
        return;
      case "roomClose": s.closeRoom(); return this.openMulti();
      case "copyCode": try { navigator.clipboard.writeText(s.net?.code || ""); d.done = 1; } catch { /* refused */ } return;
      case "look": return this.openLook(d.who);
      case "resetKeys": s.settings.keys = { ...DEFAULT_KEYS }; s.applySettings(); return this.openSettings("keys");
    }
  }

  abnoHead(u = this.u) {
    const D = u.data, a = u.st, lv = obsLevel(a, D), known = a.info.basic || D.tool;
    return `<div class="abnoHead"><img src="${abnoImg(D)}" alt="" style="image-rendering:pixelated">
      <div><div class="dim">${D.code} · <span class="risk ${D.risk.toLowerCase()}">${D.risk}</span>${D.tool ? " · 도구형" : ` · 관찰 레벨 ${["0", "I", "II", "III", "IV"][lv]}`}</div>
      <div style="font-size:15px">${D.name_ko}</div>
      <div class="small9 dim">${known && !D.tool ? `작업 피해 ${dmg(D.work_damage.type)} ${D.work_damage.min}~${D.work_damage.max} · 최대 PE-박스 ${D.pe_box_max} · ` : ""}${D.tool ? "" : `고유 PE-박스 <b class="amber">${a.uniquePE}</b>`}
      ${u.qli != null && a.info.escape ? ` · 클리포트 카운터 <b class="${u.qli ? "" : "bad"}">${u.qli}/${D.qliphoth_max}</b>` : ""}</div></div></div>`;
  }

  // ---------- containment console ----------
  openConsole(u) {
    this.u = u; const s = this.s, D = u.data;
    if (D.tool) return this.openTool(u);
    const cd = s.cooldownLeft(u), busy = s.roomBusyBy(u);
    this.open(`<h2>격리실 단말기</h2>${this.abnoHead(u)}
      ${u.breach ? `<div class="small9 bad" style="margin-top:6px">${u.breach.hidden ? "격리실이 비어 있습니다. 어디로 갔는지는 기록에 없습니다." : "환상체가 탈출했습니다. 진압하면 다시 작업할 수 있습니다."}</div>` : ""}
      <div class="col" style="margin-top:10px">
        ${s.canTakeOver(u) ? `<button class="btn wide" data-act="takeover">${esc(busy || "NPC")} 직원 작업 취소 · 대신 작업</button>` : ""}
        <button class="btn wide" data-act="work" ${cd > 0 || busy ? "disabled" : ""}>작업 지시${busy ? ` (${esc(busy)}${u.breach ? "" : s.canTakeOver(u) ? " 직원 이동 중" : " 직원 작업 중"})` : cd > 0 ? ` (작업 불가 ${Math.ceil(cd / 1000)}초)` : ""}</button>
        <button class="btn wide ${u.st?.autoManage ? "on" : ""}" data-act="autoM">자율 관리 ${u.st?.autoManage ? "켬 — 직원들이 알아서 작업" : "끔 — 지시할 때만 작업"}</button>
        <button class="btn wide" data-act="info">환상체 정보 (PE-박스로 해금)</button>
        ${D.ego ? '<button class="btn wide" data-act="ego">E.G.O 추출</button>' : ""}
        <button class="btn wide" data-act="close">닫기</button>
      </div>`);
  }

  // tool abnormalities: the rules are always visible; each tool has its own controls
  openTool(u) {
    if (u.data.special === "faith") return this.openFaith(u);
    if (this.s.toolOf(u)) return this.openToolPanel(u);
    return this.openHeart(u);
  }
  // a tool described by its module (abnos/<tool>.js → tool): rules, what it is doing now, one button
  openToolPanel(u) {
    const s = this.s, D = u.data, T = s.toolOf(u), h = u.tool, mine = h && h.who === "me", e = s.G.employee;
    const st = T.kind === "single" ? T.status?.(s, u, null, e) : h ? `사용 중: ${mine ? "나" : esc(h.who?.name || "다른 직원")}${mine && T.status ? ` · ${T.status(s, u, h, e)}` : ""}` : "보관 중";
    this.open(`<h2>격리실 단말기 — 도구</h2>${this.abnoHead(u)}
      <h3>관리 방법</h3>${D.guidelines.map((g, i) => `<div class="tip"><b>${i + 1}</b> ${g}</div>`).join("")}
      <div class="small9 ${h || T.kind === "single" ? "amber" : "dim"}" style="margin-top:6px">${st || ""}</div>
      <div class="col" style="margin-top:8px">
        ${T.kind === "single" ? `<button class="btn wide" data-act="toolUse">${T.on}</button>` : !h ? `<button class="btn wide" data-act="toolUse">${T.on}</button>` : mine ? `<button class="btn wide" data-act="toolReturn">${T.off}</button>` : ""}
        <button class="btn wide" data-act="close">닫기</button></div>`);
  }
  openFaith(u) {
    const s = this.s, D = u.data, e = s.G.employee, w = WEAPONS[e.weapon || "baton"], st = s.faithState(e), base = e.weapon === "baton";
    this.open(`<h2>격리실 단말기 — 도구</h2>${this.abnoHead(u)}
      <h3>관리 방법</h3>${D.guidelines.map((g, i) => `<div class="tip"><b>${i + 1}</b> ${g}</div>`).join("")}
      <table class="t" style="margin-top:6px"><tr><th>강화</th><th>공격력</th><th>성공 확률</th><th>에너지</th></tr>${[0, 1, 2, 3, 4].map((lv) => `<tr class="${lv === st.lv ? "amber" : "dim"}"><td>${lv}</td><td>×${FAITH_BOOST[lv]}</td><td>${Math.round(FAITH_TABLE[lv].chance * 100)}%</td><td>${Math.round(FAITH_TABLE[lv].cost * 100)}%</td></tr>`).join("")}</table>
      <div class="small9" style="margin-top:6px">내 무기: ${wIcon(e.weapon || "baton")}<b>${w.name}</b> ${base ? '<span class="dim">— 제압봉은 맡길 수 없습니다</span>' : `· 오늘 강화 ${st.lv}/4 (×${st.mul})`}</div>
      <div class="col" style="margin-top:8px">
        <button class="btn wide" data-act="faithUse" ${base || st.max || s.faithBusy ? "disabled" : ""}>맡기기 (에너지 −${st.cost}, 성공 ${Math.round(st.row.chance * 100)}%)</button>
        <button class="btn wide" data-act="close">닫기</button></div>`);
  }
  openHeart(u) {
    const s = this.s, D = u.data, h = s.heartHeld, mine = h && (h.who === "me" || (s.isClient && h.mine));
    const held = h ? (h.who === "me" ? "나" : esc(h.who?.name || h.name || "다른 직원")) : null;
    const left = h ? Math.max(0, Math.ceil((30000 - (s.time.now - h.since)) / 1000)) : 0;
    this.open(`<h2>격리실 단말기 — 도구</h2>${this.abnoHead(u)}
      <h3>관리 방법</h3>${D.guidelines.map((g, i) => `<div class="tip"><b>${i + 1}</b> ${g}</div>`).join("")}
      <div class="small9 ${h ? "amber" : "dim"}" style="margin-top:6px">${h ? `사용 중: ${held}${mine ? ` · ${left > 0 ? `${left}초 뒤 안전하게 반납 가능` : "반납 가능"} · ${h.attacked ? "공격함" : '<span class="bad">아직 아무것도 공격하지 않음</span>'}` : ""}` : "보관 중"}</div>
      <div class="col" style="margin-top:8px">
        ${!h ? '<button class="btn wide" data-act="heartUse">장착 (체력·공격 속도 +10)</button>' : mine ? '<button class="btn wide" data-act="heartReturn">반납</button>' : ""}
        <button class="btn wide" data-act="close">닫기</button></div>`);
  }

  openWork() {
    const s = this.s, u = this.u, D = u.data, a = u.st;
    s.hint?.("console");
    const cands = [{ id: "me", name: "나", m: s.G.employee, ok: true }, ...s.agents.filter((ag) => ag.alive && !ag.isClerk && !ag.isGuest && !ag.isHost && !ag.isRemote && ((ag.m.dept || 0) === u.slot.floor || s.cmdLevel?.("joint") > 0)).map((ag) => ({ id: String(ag.id), name: ag.name, m: ag.m, ok: !ag.panic && ag.state !== "work", note: ag.panic ? "패닉" : ag.state === "work" ? "작업 중" : "" }))];
    if (!cands.find((c) => c.id === this.workWho && c.ok)) this.workWho = "me";
    const cur = cands.find((c) => c.id === this.workWho);
    const e = cur.m, t = tickMs(e, a, D);
    const whoRow = cands.length > 1 ? `<div class="tabs" style="margin-top:8px">${cands.map((c) => `<button class="btn small ${c.id === this.workWho ? "on" : ""}" data-act="who" data-who="${c.id}" ${c.ok ? "" : "disabled"}><img class="ico" src="${c.id === "me" ? s.lookURL() : s.staffURL(c.m, 2)}" alt="">${esc(c.name)}${c.note ? ` (${c.note})` : ""}</button>`).join("")}</div>
      <div class="small9 dim">${this.workWho === "me" ? "직접 작업합니다 (미니게임)." : `${esc(cur.name)} 직원이 걸어가서 작업합니다. NPC는 미니게임 없이 성공률로만 판정합니다.`}</div>` : "";
    const items = WORKS.map((w) => {
      const { rate, pref } = s.workRate(e, u, w.id);
      const known = a.info.pref[w.id];
      return `<button class="btn work" data-act="doWork" data-id="${w.id}"><img src="assets/ui/${WORK_ICON[w.id]}.png" alt="">
        <span><span>${w.ko} 작업</span><br><span class="pct">${known ? Math.round(rate * 100) + "%" : "??%"}</span>
        <span class="small9 pref ${known ? pref : ""}"> ${known ? PREF_KO[pref] : "선호도 미확인"}</span></span></button>`;
    }).join("");
    this.open(`<h2>작업 지시 — ${D.name_ko}</h2>${this.abnoHead(u)}${whoRow}
      ${u.melt ? '<div class="small9 bad" style="margin-top:8px">클리포트 폭주 중 — 작업을 끝까지 마치면 진압됩니다.</div>' : ""}
      ${overloadPenalty(D.risk, u.overload || 0) > 0 ? `<div class="small9 bad" style="margin-top:4px">클리포트 과부하 ${u.overload}회 — 성공률 −${Math.round(overloadPenalty(D.risk, u.overload) * 100)}% (폭주가 일어나면 초기화)</div>` : ""}
      <div class="small9 dim" style="margin:8px 0">PE-박스마다 미니게임 과제 하나: 성공하면 PE-박스, 실패하거나 시간이 다 되면 NE-박스(${a.info.basic ? dmg(D.work_damage.type) : "환상체의"} 피해). 성공률이 낮을수록 과제가 어려워지고, 작업 속도가 높을수록 빨리 끝낸 만큼 시간이 더 줄어듭니다 (박스당 ${(Math.max(3200, t * 2) / 1000).toFixed(1)}초 제한 · 최단 ${(t * 0.55 / 1000).toFixed(1)}초).</div>
      <div class="works">${items}</div>
      <div class="row" style="margin-top:8px"><span class="sp"></span><button class="btn small" data-act="console">뒤로</button></div>`);
  }

  // ---------- abnormality info: sections are bought with unique PE-boxes (original mechanic) ----------
  openInfo() {
    const u = this.u, D = u.data, a = u.st, inf = a.info, c = D.info_cost, lv = obsLevel(a, D);
    const btn = (kind, key, cost) => `<button class="btn small" data-act="unlock" data-kind="${kind}" data-key="${key ?? ""}" ${a.uniquePE < cost ? "disabled" : ""}>해금 (PE ${cost})</button>`;
    const oc = D.outcome;
    const basic = inf.basic
      ? `<table class="t"><tr><th>분류</th><td>${D.code}</td><th>위험도</th><td>${D.risk}</td></tr>
         <tr><th>작업 피해</th><td>${dmg(D.work_damage.type)} ${D.work_damage.min}~${D.work_damage.max}</td><th>최대 PE</th><td>${D.pe_box_max}</td></tr>
         <tr><th>결과 구간</th><td colspan="3">${oc.good[0] <= D.pe_box_max ? `<span class="good">좋음 ${oc.good[0]}~${Math.min(oc.good[1], D.pe_box_max)}</span> · ` : ""}<span class="normal">보통 ${oc.normal.join("~")}</span> · <span class="bad">나쁨 ${oc.bad.join("~")}</span></td></tr></table>`
      : `<div class="row"><span class="locked">기본 정보</span><span class="sp"></span>${btn("basic", "", c.basic)}</div>`;
    const prefRows = WORKS.map((w) => inf.pref[w.id]
      ? `<tr><th>${w.ko}</th>${D.work_preference[w.id].map(([p, r]) => `<td class="pref ${p}">${PREF_KO[p]}<br>${Math.round(r * 100)}%</td>`).join("")}</tr>`
      : `<tr><th>${w.ko}</th><td colspan="5">${btn("pref", w.id, c.pref_each)}</td></tr>`).join("");
    const tips = D.guidelines.map((g, i) => `<div class="tip"><b>${i + 1}</b> ${inf.tips[i] ? g : btn("tips", i, c.tips_each)}</div>`).join("");
    const escape = inf.escape
      ? (D.qliphoth_max != null ? `<div>클리포트 카운터: <b>${D.qliphoth_max}</b> · <span class="bad">탈출하는 환상체</span> · 내성 ${Object.entries(D.breach.resist).map(([k, v]) => `${dmg(k)} ${v}`).join(" ")}</div>` : `<div>클리포트 카운터: <b>없음</b> · <span class="good">탈출하지 않는 환상체</span></div>`)
      : `<div class="row"><span class="locked">탈출 정보</span><span class="sp"></span>${btn("escape", "", c.escape)}</div>`;
    const obs = D.observation_bonus.map((o) => `<tr><td>${["", "I", "II", "III", "IV"][o.level]}</td><td>${o.success_rate ? `성공률 +${Math.round(o.success_rate * 100)}%` : `작업 속도 +${o.work_speed}`}</td><td>${o.unlock ? [].concat(o.unlock).map((k) => ({ gift: "E.G.O GIFT 해금", suit: "E.G.O Suit 해금", weapon: "E.G.O Weapon 해금" })[k]).join("<br>") : "-"}</td><td>${lv >= o.level ? '<span class="good">달성</span>' : ""}</td></tr>`).join("");
    const story = D.story.map((st) => lv >= st.obs ? `<p>${st.text}</p>` : `<p class="locked">관찰 레벨 ${["", "I", "II", "III", "IV"][st.obs]}에서 열람 가능</p>`).join("");
    this.open(`<h2>환상체 정보</h2>${this.abnoHead(u)}
      <div class="small9 dim" style="margin:6px 0">원작처럼 고유 PE-박스를 써서 정보를 해금합니다. 해금한 항목 수에 따라 관찰 레벨이 오릅니다.</div>
      <h3>기본 정보</h3>${basic}
      <h3>작업 선호도 <span class="small9 dim">(직원 등급별)</span></h3><table class="t"><tr><th></th><th>I</th><th>II</th><th>III</th><th>IV</th><th>V</th></tr>${prefRows}</table>
      <h3>관리 방법</h3>${tips}
      <h3>탈출 정보</h3>${escape}
      <h3>관찰 레벨 보너스</h3><table class="t">${obs}</table>
      <h3>기록</h3><div class="small9 story">${story}</div>
      <div class="row" style="margin-top:8px"><span class="sp"></span><button class="btn small" data-act="console">뒤로</button></div>`, { wide: true });
  }

  // ---------- E.G.O extraction: needs only unique PE-boxes ----------
  openEgo() {
    const u = this.u, D = u.data, a = u.st, e = D.ego, st = this.s.G.stock, emp = this.s.G.employee, lv = obsLevel(a, D);
    const unlockLv = (k) => egoUnlockLevel(D, k);
    const card = (kind, img, title, desc, cfg) => {
      const have = st[kind === "weapon" ? "weapons" : "suits"][cfg.id] || 0, need = unlockLv(kind), locked = lv < need;
      const full = have >= cfg.stock, can = !full && !locked && a.uniquePE >= cfg.cost;
      return `<div class="egoCard"><img src="${img}" alt="" style="image-rendering:pixelated"><b>${title}</b><span class="small9">${desc}</span>
        <span class="small9 dim">장착 조건: ${reqText(cfg.req)}${meetsReq(emp, cfg.req) ? "" : ' <span class="bad">(미충족)</span>'}</span>
        <span class="small9 dim">보유 ${have}/${cfg.stock}</span>
        <button class="btn small" data-act="extract" data-kind="${kind}" ${can ? "" : "disabled"}>${locked ? `관찰 레벨 ${["", "I", "II", "III", "IV"][need]} 필요` : full ? "최대 보유" : `추출 (PE ${cfg.cost})`}</button></div>`;
    };
    const g = e.gift || null, gd = g ? GIFT_DEFS[g.id] : null;   /* (some have no gift: 벽을 보는 여인) */
    const giftDesc = gd ? (gd.stages ? gd.stages.map((x) => x.name).join(" → ") : [...Object.entries(gd.stats || {}).map(([k, v]) => `${STATS.find((x) => x.id === k).ko} ${v > 0 ? "+" : ""}${v}`), ...Object.entries(gd.sub || {}).map(([k, v]) => `${{ rate: "성공률", work: "작업 속도", atk: "공격 속도", move: "이동 속도" }[k]} +${v}`), ...(gd.set ? [`같은 환상체 방어구와 함께: ${[...Object.entries(gd.set.stats || {}).map(([k, v]) => `${STATS.find((x) => x.id === k).ko} ${v > 0 ? "+" : ""}${v}`), ...Object.entries(gd.set.sub || {}).map(([k, v]) => `${{ rate: "성공률", work: "작업 속도", atk: "공격 속도", move: "이동 속도" }[k]} +${v}`)].join(", ")}`] : [])].join(", ")) : "";
    const wImg = e.weapon ? weaponImg(e.weapon.id) : "";
    this.open(`<h2>E.G.O 추출</h2>${this.abnoHead(u)}
      <div class="small9 dim" style="margin:8px 0">고유 PE-박스로 추출합니다(관찰 레벨 조건이 있는 장비도 있습니다). 추출한 장비는 '장비' 창에서 장착하세요.</div>
      <div class="egoGrid">
        ${e.weapon ? card("weapon", wImg, `E.G.O Weapon · ${e.weapon.name}`, `${dmg(e.weapon.type)} ${e.weapon.damage.join("~")} · ${e.weapon.speed} · ${e.weapon.range}${e.weapon.special ? `<br>${e.weapon.special}` : ""}`, e.weapon) : '<div class="egoCard"><b>E.G.O Weapon</b><span class="small9 dim">이 환상체에게서는 무기를 추출할 수 없습니다.</span></div>'}
        ${card("suit", this.s.lookURL(e.suit.id), `E.G.O Suit · ${e.suit.name}`, `${Object.entries(e.suit.resist).map(([k, v]) => `${dmg(k)} ${v}`).join(" ")}${e.suit.special ? `<br>${e.suit.special}` : ""}`, e.suit)}
        ${!g ? "" : `<div class="egoCard">${GIFT_ICON[g.id] || globalThis.__icon ? `<img src="${giftImg(g.id)}" alt="" style="image-rendering:pixelated">` : ""}<b>E.G.O GIFT · ${g.name}</b><span class="small9">${SLOT_KO[gd?.slot] || g.slot} · ${giftDesc}</span><span class="small9 dim">${g.chance ? `추출 불가 — 관찰 레벨 ${["", "I", "II", "III", "IV"][D.gift_unlock ?? 1]} 이상에서 작업을 마칠 때 ${g.chance * 100}% 확률로 획득` : g.note || ""}</span></div>`}
      </div>
      <div class="row" style="margin-top:8px"><button class="btn small" data-act="equipOpen">장비 관리</button><span class="sp"></span><button class="btn small" data-act="console">뒤로</button></div>`, { wide: true });
  }

  giftLines(e) {
    const list = wornGifts(e);
    if (!list.length) return '<span class="dim">없음 — 관찰 레벨 조건을 채운 환상체 작업을 마칠 때 확률로 얻습니다.</span>';
    return list.map(([id, g]) => `<div><img class="ico" src="${previewURL(e.look, e.suit || "standard", { [g.slot]: id }, 2, e.armorStage || 0)}" alt=""><b>${g.name}</b> <span class="dim">(${SLOT_KO[g.slot]})</span> — ${[...Object.entries(g.stats || {}).map(([k, v]) => `<span class="${v < 0 ? "bad" : "good"}">${STATS.find((x) => x.id === k).ko} ${v > 0 ? "+" : ""}${v}</span>`), ...Object.entries(g.sub || {}).map(([k, v]) => `${{ rate: "성공률", work: "작업 속도", atk: "공격 속도", move: "이동 속도" }[k]} +${v}`), g.abnoRate ? `관련 환상체 성공률 +${g.abnoRate * 100}%` : ""].filter(Boolean).join(", ")}</div>`).join("");
  }

  openEquip() {
    const s = this.s, G = s.G;
    // host / solo: equip NPC colleagues too (shared E.G.O stock, one piece per wearer)
    const people = [{ key: "me", m: G.employee, url: s.lookURL() }, ...(s.isClient ? [] : G.staff.filter((m) => !m.dead).map((m) => ({ key: String(m.id), m, url: s.staffURL(m, 2) })))];
    if (!people.some((p) => p.key === this._eqWho)) this._eqWho = "me";
    const tgt = people.find((p) => p.key === this._eqWho), e = tgt.m;
    const whoTabs = people.length > 1 ? `<div class="tabs whoTabs">${people.map((p) => `<button class="btn small ${p.key === this._eqWho ? "on" : ""}" data-act="equipOpen" data-who="${p.key}"><img class="ico" src="${p.url}" alt="">${p.key === "me" ? "나" : esc(p.m.name)}</button>`).join("")}</div>` : "";
    const wList = ["baton", ...Object.keys(WEAPONS).filter((id) => id !== "baton" && G.stock.weapons[id])];
    const sList = ["standard", ...Object.keys(SUITS).filter((id) => id !== "standard" && G.stock.suits[id])];
    const row = (slot, id, it, stats) => {
      const icon = slot === "weapon" ? wIcon(id) : `<img class="ico" src="${previewURL(e.look, id, null, 2)}" alt="">`;
      const ok = meetsReq(e, it.req), on = e[slot] === id, stock = id === "baton" || id === "standard" ? "" : ` <span class="dim small9">${this.s.inUse(slot, id)}/${G.stock[slot === "weapon" ? "weapons" : "suits"][id]}</span>`;
      return `<tr><td>${icon}${it.name}${stock}</td><td>${stats}</td><td class="small9">${reqText(it.req)}</td><td>${on ? '<span class="good">장착 중</span>' : `<button class="btn small" data-act="equip" data-slot="${slot}" data-id="${id}" ${ok ? "" : "disabled"}>장착</button>`}</td></tr>`;
    };
    this.open(`<h2>장비 <span class="small9 dim">${tgt.key === "me" ? "" : esc(e.name)}</span></h2>${whoTabs}
      <h3>E.G.O Weapon</h3><table class="t"><tr><th>이름</th><th>피해</th><th>조건</th><th></th></tr>${wList.map((id) => row("weapon", id, WEAPONS[id], `${dmg(WEAPONS[id].type)} ${WEAPONS[id].dmg.join("~")} · ${WEAPONS[id].speed}`)).join("")}</table>
      <h3>E.G.O Suit</h3><table class="t"><tr><th>이름</th><th>R · W · B · P</th><th>조건</th><th></th></tr>${sList.map((id) => row("suit", id, SUITS[id], Object.values(SUITS[id].resist).join(" · "))).join("")}</table>
      <h3>E.G.O GIFT</h3><div class="small9">${this.giftLines(e)}</div>
      <div class="row" style="margin-top:8px"><span class="sp"></span><button class="btn small" data-act="close">닫기</button></div>`);
  }

  // ---------- employee info ----------
  openEmployee() {
    const G = this.s.G, e = G.employee, lv = lvOf(e), ef = eff(e);
    const rows = STATS.map((s) => {
      const pend = G.pendingGains[s.id] || 0, mod = statMods(e, s.id);
      return `<tr><th style="color:${s.color}">${s.ko}</th><td>${rankOf(ef[s.id])}</td><td>${Math.floor(ef[s.id])}${mod ? ` <span class="small9 ${mod > 0 ? "good" : "bad"}">(${mod > 0 ? "+" : ""}${mod})</span>` : ""}</td><td class="small9 dim">${s.sub}</td><td class="good">${pend ? `+${pend.toFixed(1)}` : ""}</td></tr>`;
    }).join("");
    const suit = SUITS[e.suit];
    this.open(`<h2>직원 정보</h2>
      <div class="abnoHead"><img src="${this.s.lookURL()}" alt=""><div><div style="font-size:15px">${esc(e.name)}</div><div class="amber">직원 등급 ${RANKS[lv - 1]}</div></div></div>
      <h3>덕목</h3><table class="t"><tr><th></th><th>등급</th><th>수치 (보정)</th><th>영향</th><th>오늘 성장</th></tr>${rows}</table>
      <div class="small9 dim">작업으로 오른 능력치는 바로 반영됩니다. E.G.O GIFT나 효과의 보정이 붙으면 그만큼 등급이 오르거나 내려갑니다.</div>
      <h3>세부 능력치</h3><table class="t">
        <tr><th>최대 HP</th><td>${maxHp(e)}</td><th>최대 SP</th><td>${maxSp(e)}</td></tr>
        <tr><th>작업 성공률</th><td>+${(ef.temperance * 0.2 + subs(e).rate).toFixed(1)}%</td><th>작업 속도</th><td>+${Math.floor(ef.temperance + subs(e).work)}%</td></tr>
        <tr><th>공격 간격</th><td>${(attackCd(e) / 1000).toFixed(2)}초</td><th>이동 속도</th><td>${(moveSpd(e) / 1.25).toFixed(1)}</td></tr></table>
      <h3>장비</h3><table class="t"><tr><th>Weapon</th><td>${WEAPONS[e.weapon].name} ${dmg(WEAPONS[e.weapon].type)} ${WEAPONS[e.weapon].dmg.join("~")}</td></tr>
        <tr><th>Suit</th><td>${suit.name} · ${Object.entries(suit.resist).map(([k, v]) => `${k[0]} ${v}`).join(" · ")}</td></tr>
        <tr><th>GIFT</th><td class="small9">${this.giftLines(e)}</td></tr></table>
      <div class="row" style="margin-top:8px"><span class="sp"></span><button class="btn small" data-act="close">닫기</button></div>`);
  }

  // ---------- control room terminal: personnel + day end ----------
  openControl() {
    const s = this.s, G = s.G, dep = s.isDeployment(), en = s.dayEnergy, q = s.quota();
    if (s.isClient) {
      return this.open(`<h2>관제실 단말기</h2>
        <div class="small9 dim">${esc(s.hostName || "호스트")}의 시설 · 보유 <b class="lobTag">${G.lob} LOB</b> · 관리 업무는 호스트가 맡습니다. 내 능력치 조정은 배치 단계에 가능합니다.</div>
        <div class="col" style="margin-top:8px">
          <button class="btn wide" data-act="staff">인사 관리 (보기)</button>
          <button class="btn wide" data-act="depts">부서 현황 (보기)</button>
          ${getSpeed() > 1 ? `<div class="small9 amber">TT2 프로토콜 — 시설 시간 ×${getSpeed()} (호스트 설정)</div>` : ""}
          <button class="btn wide" data-act="upg" data-who="me" ${dep ? "" : "disabled"}>내 능력치 조정 (LOB)</button>
          <button class="btn wide" data-act="tryEnd" ${en >= q ? "" : "disabled"}>업무 종료 ${en >= q ? "" : `(${en}/${q})`}</button>
          <button class="btn wide" data-act="close">닫기</button></div>`);
    }
    this.open(`<h2>관제실 단말기</h2>
      <div class="small9 dim">보유 <b class="lobTag">${G.lob} LOB</b> · NPC 직원 ${G.staff.length}명 · 개방 부서 ${G.floors.filter((f) => f.unlocked).length}/${FLOORS} · 내일 기본 지급 ${lobBase(G.day + 1)} LOB (생존 등급 배율 적용)</div>
      <div class="small9 ${dep ? "amber" : "dim"}" style="margin:4px 0 8px">${dep ? "배치 단계 — 업무 개시(첫 작업 또는 아래 버튼) 전까지 고용·능력치 조정·해고를 할 수 있습니다. 자동 작업 직원은 업무 개시 후 움직입니다." : "업무가 시작되어 인사 변경은 다음 날 배치 단계에서만 가능합니다."}</div>
      <div class="col">
        ${dep ? '<button class="btn wide" data-act="deploy">배치 종료 · 업무 개시</button>' : ""}
        <button class="btn wide" data-act="staff">인사 관리 (직원 구조)</button>
        <button class="btn wide" data-act="hire" ${dep && this.hireRoom() >= 0 ? "" : "disabled"}>직원 고용 (${HIRE_COST} LOB~)</button>
        <button class="btn wide" data-act="depts">부서 관리 (개방 · 업그레이드)</button>
        ${this.speedRow("control")}
        ${s.cmdLevel("recall") ? `<button class="btn wide" data-act="recall" ${s.canRecall() ? "" : "disabled"}>소집 호출 — 전 직원 소속 부서로 복귀${s.canRecall() ? "" : " (대기 중)"}</button>` : ""}
        <button class="btn wide" data-act="tryEnd" ${en >= q ? "" : "disabled"}>업무 종료 ${en >= q ? "" : `(${en}/${q})`}</button>
        <button class="btn wide" data-act="close">닫기</button>
      </div>`);
  }

  ranksHtml(st) { return STATS.map((x) => `<span class="small9"><span class="dim">${x.ko}</span><b style="color:${x.color}">${rankOf(st[x.id])}</b></span>`).join(""); }

  openStaff() {
    const s = this.s, G = s.G, e = G.employee, dep = s.isDeployment();
    const me = `<div class="staffRow"><img src="${s.lookURL()}" alt=""><div><div>${esc(e.name)} <span class="small9 amber">나 · 직원 등급 ${RANKS[lvOf(e) - 1]}${s.leaderOf(s.selfKey()) >= 0 ? ` · ${DEPTS[s.leaderOf(s.selfKey())].name} 팀장` : ""}</span></div>
        <div class="ranks">${this.ranksHtml(eff(e))}</div><div class="small9 dim">HP ${Math.ceil(e.hp)}/${maxHp(e)} · SP ${Math.ceil(e.sp)}/${maxSp(e)} · ${s.state.panic ? '<span class="bad">패닉</span>' : s.state.working ? "작업 중" : "근무 중"}</div>
        <div class="small9 eqLine">${wIcon(e.weapon || "baton")}${WEAPONS[e.weapon || "baton"].name} · ${SUITS[e.suit || "standard"].name}${wornGifts(e).length ? ` · GIFT ${wornGifts(e).map(([, g]) => g.name).join(", ")}` : ""}</div></div>
        <div class="col">${this.deptSelect(s.selfKey(), e.dept)}<button class="btn small" data-act="upg" data-who="me">능력치 조정</button><button class="btn small" data-act="look" data-who="me">외형</button></div></div>`;
    const guestRow = (g) => `<div class="staffRow"><img src="${s.staffURL(g.m)}" alt=""><div><div>${esc(g.m.name)} <span class="small9" style="color:#4fc8d0">플레이어</span>${s.leaderOf(`g:${g.m.id}`) >= 0 ? ' <span class="small9 amber">팀장</span>' : ""} <span class="small9 dim">직원 등급 ${RANKS[lvOf(g.m) - 1]}</span></div>
        <div class="ranks">${this.ranksHtml(eff(g.m))}</div><div class="small9 dim">HP ${Math.ceil(g.hp)}/${maxHp(g.m)} · SP ${Math.ceil(g.sp)}/${maxSp(g.m)}</div></div><div class="col">${this.deptSelect(`g:${g.m.id}`, g.m.dept)}</div></div>`;
    const row = (m) => `<div class="staffRow"><img src="${s.staffURL(m)}" alt=""><div><div>${esc(m.name)}${s.leaderOf(String(m.id)) >= 0 ? ' <span class="small9 amber">팀장</span>' : ""} <span class="small9 dim">직원 등급 ${RANKS[lvOf(m) - 1]} · ${m.hiredDay}일차 입사</span></div>
        <div class="ranks">${this.ranksHtml(eff(m))}</div><div class="small9 dim">${(() => { const ag = s.agentOf(m.id); return ag ? `HP ${Math.ceil(ag.hp)}/${maxHp(m)} · SP ${Math.ceil(ag.sp)}/${maxSp(m)} · ${!ag.alive ? "사망" : ag.panic ? "패닉" : ag.state === "work" ? "작업 중" : "대기"}` : `HP ${maxHp(m)} · SP ${maxSp(m)}`; })()}</div>
        <div class="small9 eqLine">${wIcon(m.weapon || "baton")}${WEAPONS[m.weapon || "baton"].name} · ${SUITS[m.suit || "standard"].name}${wornGifts(m).length ? ` · GIFT ${wornGifts(m).map(([, g]) => g.name).join(", ")}` : ""}</div></div>
        <div class="col"><button class="btn small" data-act="equipOpen" data-who="${m.id}">장비</button><button class="btn small ${m.auto === false ? "" : "on"}" data-act="autoT" data-who="${m.id}">자율 관리 참여 ${m.auto === false ? "끔" : "켬"}</button><button class="btn small" data-act="upg" data-who="${m.id}">능력치 조정</button><button class="btn small" data-act="look" data-who="${m.id}">외형</button>${this.deptSelect(String(m.id), m.dept ?? 0)}<button class="btn small" data-act="fire" data-who="${m.id}" ${dep ? "" : "disabled"}>해고</button></div></div>`;
    const guests = [...(s.guestMap?.values() || [])];
    const depts = DEPTS.map((d, f) => {
      if (!G.floors[f].unlocked) return "";
      const list = G.staff.filter((m) => (m.dept ?? 0) === f), cap = s.deptCap(f), count = s.deptCount(f), empty = Math.max(0, cap - count);
      return `<h3 style="color:${d.color}">${f + 1}층 ${d.name} <span class="small9 dim">인원 ${count}/${cap}${s.leaderName(f) ? ` · 팀장 ${esc(s.leaderName(f))}` : ""}</span></h3>
        <div class="staffList">${(e.dept ?? 0) === f ? me : ""}${guests.filter((g) => g.m.dept === f).map(guestRow).join("")}${list.map(row).join("")}${empty ? `<div class="slotEmpty small9">빈 자리 ${empty} — ${dep ? `<button class="btn small" data-act="hire" data-f="${f}">직원 고용</button>` : "배치 단계에 고용 가능"}</div>` : ""}</div>`;
    }).join("") + ((e.dept == null || guests.some((g) => g.m.dept == null)) ? `<h3>부서 없음 <span class="small9 dim">빈 자리가 생기면 배치하세요</span></h3><div class="staffList">${e.dept == null ? me : ""}${guests.filter((g) => g.m.dept == null).map(guestRow).join("")}</div>` : "");
    this.open(`<h2>인사 관리</h2>
      <div class="small9 dim">보유 <b class="lobTag">${G.lob} LOB</b> · ${dep ? '<span class="amber">배치 단계</span>' : "업무 중 (고용·해고·능력치는 다음 배치 단계)"} · 부서 이동은 호스트가 언제든 · 부서마다 최대 5명 · 소속 버프는 부서 관리에서</div>
      ${depts}
      <div class="small9 dim" style="margin-top:6px">자동 작업을 켠 직원은 격리실이 비면(당신에게 먼저 7초 양보) 가장 성공률 높은 작업을 하러 갑니다. 격리실 단말기에서 직접 지시할 수도 있습니다. 패닉에 빠진 동료는 WHITE·BLACK 무기(예: 참회)로 공격해 정신력을 채우면 돌아옵니다. RED·PALE 무기는 체력만 깎으니 주의하세요.</div>
      <div class="row" style="margin-top:8px"><span class="sp"></span><button class="btn small" data-act="control">뒤로</button></div>`, { wide: true });
    $("modalBox").querySelectorAll("[data-dsel]").forEach((sel) => sel.onchange = () => { this.click(); s.setDept(sel.dataset.dsel, +sel.value); this.openStaff(); });
  }

  // raise stat levels with LOB (original: II 1, III 2, IV 3, V 4, EX 6; 정의 ×3). The value jumps to the level's minimum.
  openUpgrade(who) {
    const s = this.s, G = s.G, m = s.memberOf(who), dep = s.isDeployment();
    if (!m) return this.openStaff();
    const rows = STATS.map((x) => {
      const idx = rankIndex(m.stats[x.id]), cost = levelUpCost(x.id, idx);
      return `<span style="color:${x.color}">${x.ko}</span><b>${rankOf(m.stats[x.id])}</b><span class="small9 dim">${Math.floor(m.stats[x.id])}</span>
        ${cost == null ? '<span class="small9 dim">최대</span>' : `<button class="btn small" data-act="upg" data-who="${who}" data-stat="${x.id}" ${dep && G.lob >= cost ? "" : "disabled"}>${RANKS[idx + 1]}로 올리기 (${cost} LOB)</button>`}`;
    }).join("");
    this.open(`<h2>능력치 조정 — ${esc(m.name)}</h2>
      <div class="small9 dim">보유 <b class="lobTag">${G.lob} LOB</b> · 직원 등급 ${RANKS[lvOf(m) - 1]} · 기본 능력치 레벨을 올리면 수치가 그 등급의 최소값이 됩니다. 정의는 비용 3배.</div>
      ${dep ? "" : '<div class="small9 bad">업무 중에는 조정할 수 없습니다 (다음 날 배치 단계).</div>'}
      <div class="lvGrid" style="margin-top:8px">${rows}</div>
      <div class="row" style="margin-top:8px"><span class="sp"></span><button class="btn small" data-act="staff">뒤로</button></div>`);
  }

  openHire() {
    const s = this.s, G = s.G;
    const h = this._hire || (this._hire = { levels: {}, custom: false, look: randomLook(), name: "", dept: this._hireDept ?? Math.max(0, this.hireRoom()) });
    this._hireDept = undefined;
    const deptRow = `<div class="choices">${DEPTS.map((d, f) => G.floors[f].unlocked ? `<button class="btn small ${h.dept === f ? "on" : ""}" data-hd="${f}" ${s.deptCount(f) >= s.deptCap(f) ? "disabled" : ""}>${d.name} ${s.deptCount(f)}/${s.deptCap(f)}</button>` : "").join("")}</div>`;
    const full = s.deptCount(h.dept) >= s.deptCap(h.dept);
    const cost = s.hireCost(h.levels, h.custom);
    const lvRows = STATS.map((x) => {
      const r = h.levels[x.id] || 0;
      return `<span style="color:${x.color}">${x.ko}</span><b>${RANKS[r]}</b><span class="small9 dim">${r ? "" : "15~25"}</span>
        <span><button class="btn small" data-hl="${x.id}" data-d="-1" ${r ? "" : "disabled"}>-</button> <button class="btn small" data-hl="${x.id}" data-d="1" ${r >= 5 ? "disabled" : ""}>+</button>
        <span class="small9 dim">${r < 5 ? `다음 +${levelUpCost(x.id, r)}` : ""}</span></span>`;
    }).join("");
    const lv = employeeLevel(Object.fromEntries(STATS.map((x) => [x.id, [20, 30, 45, 65, 85, 100][h.levels[x.id] || 0]])));
    this.open(`<h2>직원 고용</h2>
      <div class="small9 dim">보유 <b class="lobTag">${G.lob} LOB</b> · 기본 ${HIRE_COST} LOB, 시작 능력치 레벨을 올리면 레벨마다 추가 비용 (원작 규칙)</div>
      <div class="create" style="margin-top:8px">
        <div class="col">
          <div class="row"><img class="bigPrev" src="${previewURL(h.look, "standard", null, 8)}" alt=""><div class="col sp">
            <button class="btn small" id="hNew">다른 지원자</button>
            <label class="check"><input id="hCustom" type="checkbox" ${h.custom ? "checked" : ""}><span>외형·이름 직접 정하기 (무료)</span></label>
            ${h.custom ? `<label>이름<input id="hName" type="text" maxlength="12" value="${esc(h.name)}" placeholder="무작위"></label>` : '<span class="small9 dim">이름은 무작위로 정해집니다</span>'}</div></div>
          ${h.custom ? lookEditor(h.look) : ""}
        </div>
        <div class="col">
          <div>배치 부서</div>${deptRow}
          <div>시작 능력치 레벨</div><div class="lvGrid">${lvRows}</div>
          <table class="t"><tr><th>예상 직원 등급</th><td>${RANKS[lv - 1]}</td><th>비용</th><td class="lobTag">${cost} LOB</td></tr></table>
          <button class="btn wide" data-act="hireDo" ${G.lob >= cost && !full ? "" : "disabled"}>${full ? "부서 정원 초과" : `고용 (${cost} LOB)`}</button>
          <button class="btn wide" data-act="staff">취소</button>
        </div>
      </div>`, { wide: true });
    const box = $("modalBox");
    const keepName = () => { const n = $("hName"); if (n) h.name = n.value.trim(); };
    box.querySelectorAll("[data-hl]").forEach((b) => b.onclick = () => { this.click(); keepName(); const id = b.dataset.hl; h.levels[id] = Math.max(0, Math.min(5, (h.levels[id] || 0) + +b.dataset.d)); this.openHire(); });
    bindLook(box, h.look, () => { this.click(); keepName(); this.openHire(); });
    box.querySelectorAll("[data-hd]").forEach((b) => b.onclick = () => { this.click(); keepName(); h.dept = +b.dataset.hd; this.openHire(); });
    $("hNew").onclick = () => { this.click(); keepName(); h.look = randomLook(); this.openHire(); };
    $("hCustom").onchange = (ev) => { keepName(); h.custom = ev.target.checked; this.openHire(); };
    const hn = $("hName"); if (hn) hn.oninput = () => keepName();
  }

  // TT2 protocol: speed buttons for the host once 지휘팀 has bought it
  speedRow(from) {
    const s = this.s; if (s.isClient || !s.G || s.cmdLevel("tt2") < 1) return "";
    const opts = TT2_SPEEDS.filter((v) => v <= s.maxSpeed()), cur = getSpeed();
    return `<div class="row" style="flex-wrap:wrap;gap:4px"><span class="small9 amber">TT2 배속</span>${opts.map((v) => `<button class="btn small ${v === cur ? "on" : ""}" data-act="speed" data-v="${v}" data-from="${from}">×${v}</button>`).join("")}</div>`;
  }
  // first unlocked department with room for another NPC (−1 if none)
  hireRoom() { const s = this.s; return DEPTS.findIndex((d, f) => s.G.floors[f].unlocked && s.deptCount(f) < s.deptCap(f)); }
  // department picker (host, any time): open departments with room
  deptSelect(key, cur) {
    const s = this.s;
    if (s.isClient) return `<span class="small9 dim">${cur != null ? DEPTS[cur].name : "부서 없음"}</span>`;
    const opts = DEPTS.map((d, f) => (s.G.floors[f].unlocked ? `<option value="${f}" ${f === cur ? "selected" : ""} ${f !== cur && s.deptCount(f) >= s.deptCap(f) ? "disabled" : ""}>${d.name} ${s.deptCount(f)}/${s.deptCap(f)}</option>` : "")).join("");
    return `<select class="deptSel" data-dsel="${key}">${cur == null ? '<option value="" selected disabled>부서 없음</option>' : ""}${opts}</select>`;
  }

  // ---------- departments (floors): unlock + upgrades with LOB ----------
  // 사무직 effect line: count alive, level (I/II/III or X) and what it gives
  clerkLine(f) {
    const s = this.s, B = CLERK_BENEFIT[f], t = s.clerkTier(f), n = s.clerkCount(f);
    return `사무직 ${n}/5 · 효과 ${t ? `<b class="good">${["", "I", "II", "III"][t]}</b>` : '<b class="bad">X</b>'} — ${B.ko} ${B.vals.map((v, i) => `<span class="${t === i + 1 ? "good" : "dim"}">+${v}${B.unit}</span>`).join(" / ")}`;
  }
  openDepts() {
    const s = this.s, G = s.G;
    const rows = DEPTS.map((d, f) => {
      const fl = G.floors[f], prevOk = f === 0 || G.floors[f - 1].unlocked;
      const units = s.units.filter((u) => u.slot.floor === f && u.data).map((u) => esc(u.data.name_ko)).join(", ") || "수용된 환상체 없음";
      if (!fl.unlocked) return `<div class="staffRow"><div style="grid-column:1/3"><div style="color:${d.color}">${f + 1}층 ${d.name} <span class="small9 bad">잠김</span></div>
        <div class="small9 dim">격리실 4개 (도구형 1) · ${prevOk ? "" : "이전 부서를 먼저 개방해야 합니다"}</div></div>
        <div class="col"><button class="btn small" data-act="unlockF" data-f="${f}" ${prevOk && G.lob >= d.unlock ? "" : "disabled"}>개방 (${d.unlock} LOB)</button></div></div>`;
      const ups = Object.entries(upTable(f)).map(([k, U]) => {
        const lv = fl.up[k] || 0, cost = U.cost[lv];
        if (U.soon) return `<span class="small9 dim">${U.ko}</span><span class="small9 dim">${U.show(0)}</span><span class="small9 dim">준비 중</span>`;
        return `<span class="small9">${U.ko} ${lv}/${U.cost.length}</span><span class="small9 dim">${U.show(U.val[lv], lv)}${cost != null ? ` → ${U.show(U.val[lv + 1], lv + 1)}` : ""}</span>
          ${cost == null ? '<span class="small9 dim">최대</span>' : `<button class="btn small" data-act="upF" data-f="${f}" data-key="${k}" ${G.lob >= cost ? "" : "disabled"}>강화 (${cost} LOB)</button>`}`;
      }).join("");
      return `<div style="margin-top:8px"><div style="color:${d.color}">${f + 1}층 ${d.name} <span class="small9 dim">인원 ${s.deptCount(f)}/${s.deptCap(f)} · ${units}</span></div>
        <div class="small9" style="margin:2px 0">${this.clerkLine(f)}</div>
        <div class="row small9" style="gap:6px;margin:2px 0"><span>팀장: <b class="amber">${esc(s.leaderName(f) || "없음")}</b></span><span class="dim">(부서 버프 ×1.5, 내림)</span><span class="sp"></span>${s.isClient ? "" : `<button class="btn small" data-act="leader" data-f="${f}">지명</button>`}</div>
        <div class="lvGrid" style="grid-template-columns:auto 1fr auto">${ups}</div></div>`;
    }).join("");
    this.open(`<h2>부서 관리</h2>
      <div class="small9 dim">보유 <b class="lobTag">${G.lob} LOB</b> · 부서마다 한 층, 격리실 4개(하나는 도구형). 층은 복도 양 끝 엘리베이터로 오갑니다.${s.isClient ? " 개방·강화는 호스트만 할 수 있습니다." : ""}</div>
      ${rows}
      <div class="row" style="margin-top:8px"><span class="sp"></span><button class="btn small" data-act="control">뒤로</button></div>`, { wide: true });
  }

  // pick a 팀장: the department's NPCs, the host and connected players (one department each)
  openLeader(f) {
    const s = this.s, G = s.G, fl = G.floors[f], cur = fl.leader != null ? String(fl.leader) : null;
    const cands = s.deptMembers(f).map((x) => ({ key: x.key, name: x.key === "me" ? `${x.m.name} (나)` : x.player ? `${x.m.name} (플레이어)` : x.m.name, player: x.player }));
    const full = false;
    const rows = cands.map((c) => {
      const other = s.leaderOf(c.key), busy = other >= 0 && other !== f, noRoom = c.player && cur !== c.key && full;
      return `<div class="row" style="margin:3px 0"><span>${esc(c.name)}</span><span class="small9 dim">${busy ? `${DEPTS[other].name} 팀장` : noRoom ? "부서 정원 초과" : cur === c.key ? "현재 팀장" : ""}</span><span class="sp"></span>
        <button class="btn small" data-act="setLeader" data-f="${f}" data-key="${c.key}" ${busy || noRoom || cur === c.key ? "disabled" : ""}>지명</button></div>`;
    }).join("");
    this.open(`<h2>${DEPTS[f].name} 팀장 지명</h2>
      <div class="small9 dim">팀장은 부서 소속 버프를 1.5배(내림)로 받습니다. 그 부서 소속 직원(플레이어 포함) 중에서 고르며, 한 사람은 한 부서의 팀장만 맡습니다.</div>
      ${rows}
      <div class="row" style="margin-top:8px">${cur ? `<button class="btn small" data-act="setLeader" data-f="${f}" data-key="">팀장 해제</button>` : ""}<span class="sp"></span><button class="btn small" data-act="depts">뒤로</button></div>`);
  }

  openElevator(el) {
    const s = this.s, G = s.G, cur = s.myFloor(); this._el = el;
    const rows = DEPTS.map((d, f) => {
      const fl = G.floors[f], prevOk = f === 0 || G.floors[f - 1].unlocked;
      const btn = f === cur ? '<span class="small9 amber">현재 층</span>'
        : fl.unlocked ? `<button class="btn small" data-act="ride" data-f="${f}" data-side="${el.side}">이동</button>`
        : `<button class="btn small" data-act="unlockF" data-el="1" data-f="${f}" ${!s.isClient && prevOk && G.lob >= d.unlock ? "" : "disabled"}>개방 (${d.unlock} LOB)</button>`;
      const melt = s.units.filter((u) => u.slot.floor === f && (u.melt || (u.breach && !u.breach.hidden))).length;
      return `<div class="row" style="margin:3px 0"><span style="color:${d.color};min-width:90px">${f + 1}층 ${d.name}</span><span class="small9 ${fl.unlocked ? (melt ? "bad" : "dim") : "bad"}">${fl.unlocked ? (melt ? `경보 ${melt}` : "정상") : "잠김"}</span><span class="sp"></span>${btn}</div>`;
    }).reverse().join("");
    this.open(`<h2>엘리베이터</h2><div class="small9 dim">이동할 부서 층을 고르세요.</div>${rows}
      <div class="row" style="margin-top:8px"><span class="sp"></span><button class="btn small" data-act="close">닫기</button></div>`);
  }

  // free appearance / name change for me or a colleague
  openLook(who) {
    const s = this.s, m = s.memberOf(who); if (!m) return this.openStaff();
    const st = this._look && this._look.who === who ? this._look : (this._look = { who, look: sanitizeLook(m.look), name: m.name });
    this.open(`<h2>외형 변경 — ${esc(m.name)}</h2><div class="small9 dim">외형과 이름은 언제든 무료로 바꿀 수 있습니다.</div>
      <div class="create" style="margin-top:8px"><div class="col">
        <div class="row"><img class="bigPrev" src="${previewURL(st.look, m.suit || "standard", m.gifts, 10, m.armorStage || 0)}" alt=""><div class="col sp">
          <label>이름<input id="lName" type="text" maxlength="12" value="${esc(st.name)}"></label><button class="btn small" id="lRand">무작위</button>
          <button class="btn wide" id="lSave">저장</button><button class="btn wide" id="lCancel">취소</button></div></div></div>
        <div class="col">${lookEditor(st.look)}</div></div>`, { wide: true });
    const box = $("modalBox"), keep = () => { st.name = $("lName").value; };
    bindLook(box, st.look, () => { this.click(); keep(); this.openLook(who); });
    $("lRand").onclick = () => { this.click(); keep(); st.look = randomLook(); this.openLook(who); };
    $("lCancel").onclick = () => { this.click(); this._look = null; this.openStaff(); };
    $("lSave").onclick = () => {
      this.click(); keep(); const name = st.name.trim(), look = sanitizeLook(st.look);
      s.setLook(who, look, name);
      if (s.isClient && who === "me") { Object.assign(m, { look: { ...look }, name: name || m.name }); if (s.myChar) { s.myChar.look = { ...look }; if (name) s.myChar.name = name; saveGuestChar(s.myChar); } }
      this._look = null; this.openStaff();
    };
  }

  // ---------- talking to a colleague (sys/dialogue.js) ----------
  openTalk(ag) {
    const s = this.s; if (!ag) return;
    const key = s.isClient ? ag.m.id : null, name = `${ag.isClerk || ag.kind === "clerk" ? "사무직 " : ""}${esc(ag.name)}`;
    this._talk = { ag, key, lines: this._talk?.ag === ag ? this._talk.lines : [] };
    const free = s.aiTalkEnabled?.();
    const render = () => {
      this.open(`<h2>대화 — ${name}</h2>
        <div class="talkLog" id="talkLog">${this._talk.lines.map((l) => `<div class="${l.me ? "me" : ""}"><b>${esc(l.who)}</b> ${esc(l.text)}</div>`).join("") || '<div class="small9 dim">무엇에 대해 이야기할까요?</div>'}</div>
        <div class="choices" style="margin-top:6px">${TOPICS.map((t) => `<button class="btn small" data-tp="${t.id}">${t.ko}</button>`).join("")}</div>
        ${free ? '<form id="talkForm" class="row" style="margin-top:6px"><input id="talkText" type="text" maxlength="120" placeholder="직접 말하기 (Claude)" autocomplete="off" style="flex:1"><button class="btn small">말하기</button></form>' : ""}
        <div class="row" style="margin-top:8px"><span class="sp"></span><button class="btn small" data-act="close">닫기</button></div>`);
      const lg = $("talkLog"); if (lg) lg.scrollTop = lg.scrollHeight;
      $("modalBox").querySelectorAll("[data-tp]").forEach((b) => b.onclick = () => { this.click(); ask(b.dataset.tp, null, b.textContent); });
      const f = $("talkForm"); if (f) f.onsubmit = (e) => { e.preventDefault(); const t = $("talkText").value.trim(); if (t) ask("free", t, t); };
    };
    const ask = async (topic, text, shown) => {
      const meName = s.G.employee.name;
      this._talk.lines.push({ who: meName, text: text || ({ greet: "요즘 어때요?", abno: "환상체 얘기 좀 해 줄래요?", recent: "최근에 무슨 일 있었어요?", cheer: "힘내요. 같이 버텨요.", advice: "조언 하나만 해 줄래요?" }[topic] || shown), me: true });
      this._talk.lines.push({ who: ag.name, text: "…", wait: true }); render();
      if (s.isClient) { s.cmd("talk", { k: key, topic, text }); return; }
      const reply = await s.talkTo(ag, topic, "me", text);
      this.onTalkReply(null, reply || "……");
    };
    this.onTalkReply = (k, text) => {
      if (!this._talk || (k && k !== this._talk.key)) return;
      const w = this._talk.lines.findIndex((l) => l.wait); if (w >= 0) this._talk.lines.splice(w, 1);
      this._talk.lines.push({ who: ag.name, text }); while (this._talk.lines.length > 16) this._talk.lines.shift();
      if (this.modalOpen && $("talkLog")) render();
    };
    render();
  }

  // ---------- pause / settings ----------
  openPause() {
    this.open(`<h2>메뉴</h2><div class="col">
      <button class="btn wide" data-act="close">계속하기</button>
      <button class="btn wide" data-act="emp">직원 정보</button>
      <button class="btn wide" data-act="equipOpen">장비</button>
      <button class="btn wide" data-act="settings">설정</button>
      ${this.s.isClient ? "" : '<button class="btn wide" data-act="saves">저장 관리</button>'}
      ${this.speedRow("pause")}
      ${this.s.isClient ? "" : `<button class="btn wide" data-act="multi">멀티플레이${this.s.net ? ` (방 ${this.s.net.code} · ${this.s.players()}명)` : ""}</button>`}
      <button class="btn wide" data-act="title">${this.s.isClient ? "방 나가기" : this.s.net ? "타이틀로 (방이 닫힙니다)" : "타이틀로 (진행은 자동 저장)"}</button></div>
      <div class="small9 dim" style="margin-top:6px">버전 ${__BUILD__}${this.s.isMobile ? ` · 화면 정보: ${screenInfo()}` : ""}</div>`);
  }

  // save slots (title: load / start new / export / import / delete; in game: export, import into another slot)
  openSaves(full = false) {
    const s = this.s, inGame = !!(s.started && s.G), cur = getSlot(), when = (t) => (t ? new Date(t).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "");
    const rows = [...Array(SLOTS)].map((_, i) => {
      const n = i + 1, inf = slotInfo(n), playing = inGame && n === cur;
      const head = inf ? `<b>${esc(inf.name || "?")}</b> · ${inf.day}일차 · <span class="lobTag">${inf.lob} LOB</span> · 환상체 ${inf.units} · 직원 ${inf.staff}<br><span class="small9 dim">${when(inf.savedAt)}</span>` : '<span class="dim">비어 있음</span>';
      const ask = this._delAsk === n;
      const btns = [
        !inGame && inf ? `<button class="btn small" data-act="slotLoad" data-n="${n}">불러오기</button>` : "",
        !inGame ? `<button class="btn small" data-act="slotNew" data-n="${n}">${inf ? "새로 시작(덮어쓰기)" : "새로 시작"}</button>` : "",
        inf ? `<button class="btn small" data-act="slotExport" data-n="${n}">내보내기</button>` : "",
        !playing ? `<button class="btn small" data-act="slotImport" data-n="${n}">가져오기</button>` : "",
        inf && !playing ? (ask ? `<button class="btn small bad" data-act="slotDelOk" data-n="${n}">정말 삭제</button>` : `<button class="btn small" data-act="slotDel" data-n="${n}">삭제</button>`) : "",
      ].join("");
      return `<div class="staffRow" style="grid-template-columns:auto 1fr auto"><b class="amber">${n}</b><div class="small9">${head}${playing ? ' <span class="small9 good">· 진행 중</span>' : n === cur ? ' <span class="small9 dim">· 최근</span>' : ""}</div><div class="col">${btns}</div></div>`;
    }).join("");
    this.open(`<h2>저장 관리</h2>
      ${full ? '<div class="small9 amber">저장 칸이 모두 찼습니다. 덮어쓸 칸을 고르세요.</div>' : ""}
      <div class="small9 dim">저장은 이 브라우저에만 남습니다. 다른 기기로 옮기거나 백업하려면 '내보내기'로 파일을 받아 두세요.</div>
      <div class="staffList" style="margin-top:6px">${rows}</div><div id="saveMsg" class="small9"></div>
      <div class="row" style="margin-top:8px"><span class="sp"></span><button class="btn small" data-act="${inGame ? "pause" : "close"}">${inGame ? "뒤로" : "닫기"}</button></div>`);
  }
  importSlot(n) {
    const inp = document.createElement("input"); inp.type = "file"; inp.accept = ".json,application/json";
    inp.onchange = async () => {
      const f = inp.files?.[0]; if (!f) return;
      const ok = importText(await f.text(), n);
      this.openSaves();
      const m = $("saveMsg"); if (m) { m.className = `small9 ${ok ? "good" : "bad"}`; m.textContent = ok ? `${n}번 칸에 가져왔습니다 — ${ok.employee?.name} · ${ok.day}일차` : "이 게임의 저장 파일이 아닙니다."; }
    };
    inp.click();
  }

  openSettings(tab) {
    const st = this.s.settings;
    const tabs = [["sound", "소리"], ["screen", "화면"], ["keys", "조작"], ["game", "게임"], ["ai", "AI 대화"]];
    const slider = (id, label, v) => `<div class="slider"><span>${label}</span><input id="${id}" type="range" min="0" max="100" value="${Math.round(v * 100)}"><span id="${id}V">${Math.round(v * 100)}</span></div>`;
    const check = (id, label, v, hint = "") => `<label class="check"><input id="${id}" type="checkbox" ${v ? "checked" : ""}><span>${label}${hint ? `<br><span class="small9 dim">${hint}</span>` : ""}</span></label>`;
    let body = "";
    if (tab === "sound") body = slider("sMaster", "전체 음량", st.master) + slider("sSfx", "효과음", st.sfx) + slider("sUi", "UI 소리", st.ui);
    if (tab === "screen") body = `<div class="slider"><span>화면 배율</span><select id="sZoom">${["auto", "2", "3", "4", "5"].map((z) => `<option value="${z}" ${st.zoom === z ? "selected" : ""}>${z === "auto" ? "자동" : z + "배"}</option>`).join("")}</select><span></span></div>`
      + check("sAutoFull", "전체 화면으로 시작", st.autoFull, "첫 클릭이나 키 입력 때 전체 화면이 됩니다. Esc를 길게 누르면 나갑니다.") + check("sSoftCur", "창에서 게임 커서 사용", st.softCursor, "시점 고정을 풀지 않아 브라우저 알림이 반복되지 않습니다.") + check("sShake", "화면 흔들림", st.shake) + check("sDmg", "피해 숫자 표시", st.damageNumbers)
      + `<button class="btn small" id="sFull">전체 화면 전환</button>`;
    if (tab === "keys") body = `<table class="t keys">${Object.keys(KEY_LABELS).map((k) => `<tr><th>${KEY_LABELS[k]}</th><td><kbd>${this.capturing === k ? "키를 누르세요…" : keyName(st.keys[k])}</kbd></td><td><button class="btn small" data-act="rebind" data-key="${k}">변경</button></td></tr>`).join("")}
        <tr><th>기본 공격</th><td colspan="2"><select id="sAtk"><option value="left" ${st.attackButton === "left" ? "selected" : ""}>마우스 왼쪽</option><option value="right" ${st.attackButton === "right" ? "selected" : ""}>마우스 오른쪽</option></select></td></tr></table>`
      + `<div class="slider"><span>달리기 방식</span><select id="sRun"><option value="hold" ${st.runMode !== "toggle" ? "selected" : ""}>누르고 있는 동안 (기본)</option><option value="toggle" ${st.runMode === "toggle" ? "selected" : ""}>한 번 누르면 켜고 끄기</option></select><span></span></div>`
      + check("sArrows", "방향키로도 이동", st.arrows) + `<button class="btn small" data-act="resetKeys">기본값으로</button>`;
    if (tab === "game") body = check("sSolo", "혼자 할 때 패닉 자동 회복", st.soloPanicRecover, "원작에서는 다른 직원이 WHITE/BLACK 공격으로 정신력을 채워줘야 회복됩니다. 혼자 플레이할 때는 20초 뒤 스스로 회복합니다.")
      + check("sHints", "초반 도움말 표시", st.hints !== false, "처음 며칠 동안 상황에 맞는 도움말을 기록창에 한 번씩 띄웁니다.")
      + check("sBg", "백그라운드 유지", st.bgKeep, "혼자 할 때와 방을 연 호스트일 때, 앱을 내리거나 화면을 꺼도 시설이 계속 돌아갑니다. 그동안 폭주·탈출·패닉도 그대로 일어나고, 진행 중인 내 작업 미니게임은 돌아올 때까지 멈춰 기다립니다. 안드로이드는 '시설 가동 중' 재생 알림이 뜨며, 배터리 설정에서 이 앱(크롬)의 백그라운드 사용을 '제한 없음'으로 두면 오래 유지됩니다. iPhone은 지원되지 않습니다. 끄면 앱을 내렸을 때 자동으로 일시정지합니다. (참가자로 들어간 방은 호스트 시설을 따라갑니다)");
    if (tab === "ai") {
      const has = !!getAiKey();
      body = `<div class="small9 dim">자기 Anthropic API 키를 넣으면 직원들이 Claude로 대화합니다. 키가 없으면 기본 대사로 대화합니다.<br>
          키는 <b>이 브라우저에만</b> 저장되고(저장 파일·내보내기에 들어가지 않음), 요청은 이 브라우저에서 Anthropic으로 바로 갑니다. 사용 요금은 키 주인의 계정에 청구됩니다.<br>
          멀티플레이에서는 <b>호스트의 키</b>로만 대화를 만들고, 게스트는 결과만 받습니다.</div>
        <label>API 키 <input id="aiKey" type="password" autocomplete="off" placeholder="${has ? "저장됨 — 바꾸려면 새로 입력" : "sk-ant-…"}" style="width:100%"></label>
        <div class="row"><button class="btn small" id="aiSave">키 저장</button><button class="btn small" id="aiDel" ${has ? "" : "disabled"}>키 지우기</button><button class="btn small" id="aiTest" ${has ? "" : "disabled"}>연결 확인</button><span id="aiMsg" class="small9 dim"></span></div>
        <div class="slider"><span>모델</span><select id="aiModel">${AI_MODELS.map((m) => `<option value="${m.id}" ${(st.aiModel || AI_DEFAULT_MODEL) === m.id ? "selected" : ""}>${m.ko}</option>`).join("")}</select><span></span></div>`
        + check("aiOn", "Claude 대화 사용", st.aiOn !== false, "끄면 키가 있어도 기본 대사만 씁니다.")
        + check("aiGuests", "게스트의 자유 입력 대화 허용 (호스트)", st.aiGuests !== false, "게스트가 직접 입력한 말도 호스트의 키로 답합니다. 게스트당 1분에 8번까지.");
    }
    this.open(`<h2>설정</h2><div class="tabs">${tabs.map(([k, n]) => `<button class="btn small ${k === tab ? "on" : ""}" data-act="settings" data-tab="${k}">${n}</button>`).join("")}</div>
      <div class="col">${body}</div>
      <div class="row" style="margin-top:8px"><span class="sp"></span><button class="btn small" data-act="${this.s.started || this.s.isClient ? "pause" : "close"}">${this.s.started || this.s.isClient ? "뒤로" : "닫기"}</button></div>`);
    const bind = (id, fn, ev = "input") => { const el = $(id); if (el) el.addEventListener(ev, () => { fn(el); this.s.applySettings(); }); };
    bind("sMaster", (el) => { st.master = el.value / 100; $("sMasterV").textContent = el.value; });
    bind("sSfx", (el) => { st.sfx = el.value / 100; $("sSfxV").textContent = el.value; });
    bind("sUi", (el) => { st.ui = el.value / 100; $("sUiV").textContent = el.value; });
    bind("sZoom", (el) => { st.zoom = el.value; });
    bind("sShake", (el) => { st.shake = el.checked; }, "change");
    bind("sAutoFull", (el) => { st.autoFull = el.checked; if (el.checked) this._leftFull = false; }, "change"); bind("sSoftCur", (el) => { st.softCursor = el.checked; }, "change");
    bind("sDmg", (el) => { st.damageNumbers = el.checked; }, "change");
    bind("sArrows", (el) => { st.arrows = el.checked; }, "change");
    bind("sAtk", (el) => { st.attackButton = el.value; }, "change");
    bind("sSolo", (el) => { st.soloPanicRecover = el.checked; }, "change");
    bind("sRun", (el) => { st.runMode = el.value; this.s.runOn = false; this.s.touch && (this.s.touch.run = false); document.getElementById("tRun")?.classList.remove("on"); }, "change");
    bind("sHints", (el) => { st.hints = el.checked; }, "change");
    bind("sBg", (el) => { st.bgKeep = el.checked; if (el.checked) primeKeepAlive(); }, "change");
    bind("aiModel", (el) => { st.aiModel = el.value; }, "change");
    bind("aiOn", (el) => { st.aiOn = el.checked; }, "change");
    bind("aiGuests", (el) => { st.aiGuests = el.checked; }, "change");
    const aiS = $("aiSave"); if (aiS) aiS.onclick = () => { const v = $("aiKey").value.trim(); if (!v) return; setAiKey(v); this.s._aiPauseUntil = 0; this.openSettings("ai"); $("aiMsg").textContent = "저장했습니다."; };
    const aiD = $("aiDel"); if (aiD) aiD.onclick = () => { setAiKey(""); this.openSettings("ai"); };
    const aiT = $("aiTest"); if (aiT) aiT.onclick = async () => {
      $("aiMsg").textContent = "확인 중…";
      const r = await askJson({ model: st.aiModel || AI_DEFAULT_MODEL, system: "짧게 답하라.", user: "한국어로 '연결 확인'이라고만 답하라.", schema: { type: "object", properties: { text: { type: "string" } }, required: ["text"], additionalProperties: false }, maxTokens: 50 });
      const m = $("aiMsg"); if (!m) return;
      m.textContent = r?.text ? `연결됨 — "${String(r.text).slice(0, 20)}"` : { auth: "키가 올바르지 않습니다.", rate: "요청 한도에 걸렸습니다. 잠시 뒤 다시 시도하세요.", model: "이 모델을 쓸 수 없습니다.", nokey: "키가 없습니다." }[r?.error] || "연결하지 못했습니다.";
    };
    const f = $("sFull"); if (f) f.onclick = () => { try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); } catch { /* refused */ } };
  }

  onKeyCapture(e) {
    if (!this.capturing) return;
    e.preventDefault(); e.stopPropagation();
    let k = e.key.length === 1 ? e.key.toUpperCase() : { Escape: "ESC", " ": "SPACE", Shift: "SHIFT", Control: "CTRL", Alt: "ALT", Tab: "TAB", Enter: "ENTER" }[e.key];
    if (e.code && /^Key[A-Z]$/.test(e.code)) k = e.code.slice(3);
    if (e.code && /^Digit\d$/.test(e.code)) k = e.code.slice(5);
    if (!k || !/^([A-Z0-9]|ESC|SPACE|SHIFT|CTRL|ALT|TAB|ENTER)$/.test(k)) return;
    const st = this.s.settings, key = this.capturing;
    for (const other of Object.keys(st.keys)) if (other !== key && st.keys[other] === k) st.keys[other] = st.keys[key]; // swap on conflict
    st.keys[key] = k; this.capturing = null;
    this.s.applySettings(); this.openSettings("keys");
  }

  // ---------- day end / death ----------
  openDayEnd(sum, opts = {}) {
    const gains = STATS.map((s) => sum.gains[s.id] ? `<tr><td>${s.ko}</td><td>${Math.floor(sum.before[s.id])} → ${Math.floor(sum.after[s.id])}</td><td>${rankOf(sum.before[s.id])} → ${rankOf(sum.after[s.id])}</td></tr>` : "").join("");
    this.open(`<h2>${sum.day}일차 업무 종료</h2>
      <table class="t"><tr><th>모은 에너지</th><td>${sum.energy} / ${sum.quota}</td></tr><tr><th>작업 횟수</th><td>${sum.works}</td></tr>
      <tr><th>결과</th><td><span class="good">좋음 ${sum.results.good}</span> · <span class="normal">보통 ${sum.results.normal}</span> · <span class="bad">나쁨 ${sum.results.bad}</span></td></tr></table>
      <h3>업무 보고서 — LOB 포인트</h3><table class="t">
        <tr><th>생존 직원</th><td>${sum.lob.alive}/${sum.lob.staff}</td><th>등급</th><td class="amber">${sum.lob.grade} (×${sum.lob.mult})</td></tr>
        <tr><th>기본 지급</th><td>${sum.lob.base}</td><th>탈출 감점</th><td>${sum.lob.penalty ? "−" + sum.lob.penalty : "없음"}</td></tr>
        <tr><th>획득</th><td class="lobTag">+${sum.lob.gained} LOB</td><th>보유</th><td class="lobTag">${sum.lob.total} LOB</td></tr></table>
      ${sum.dead?.length ? `<div class="small9 bad">사망: ${sum.dead.map(esc).join(", ")} — 다시 돌아오지 않습니다.</div>` : ""}
      ${this.dayReportHtml(sum.report)}
      <div class="small9 dim">다음 날 업무 시작 전(배치 단계)에 관제실 단말기에서 직원 고용·능력치 조정에 쓸 수 있습니다.</div>
      <h3>오늘의 성장</h3>${gains ? `<table class="t"><tr><th>덕목</th><th>수치</th><th>등급</th></tr>${gains}</table>` : '<div class="small9 dim">없음</div>'}
      <h3>환상체 추출 투표</h3><div id="voteBox"></div>
      <div class="row" style="margin-top:10px"><span class="sp"></span>${opts.wait ? `<span class="small9 dim">호스트가 ${sum.day + 1}일차를 시작하면 이어집니다…</span>` : `<button class="btn" data-act="nextDay">${sum.day + 1}일차 출근</button>`}</div>`, { dismissable: false });
    this._sel = sum.sel || []; this._myVote = {}; this._tally = null;
    this.renderVote();
  }

  // day report: today's losses and per-department headcount (sys/report.js)
  dayReportHtml(r) {
    if (!r) return "";
    const rows = r.depts.map((d) => `<tr><td>${esc(d.name)}</td><td>${d.count}/${d.cap}</td><td>${d.leader ? esc(d.leader) : '<span class="dim">없음</span>'}</td><td class="${d.deaths ? "bad" : "dim"}">${d.deaths}</td><td class="${d.panics ? "amber" : "dim"}">${d.panics}</td><td>${d.clerks ?? "-"}/5 ${d.tier ? `<span class="good">${["", "I", "II", "III"][d.tier]}</span>` : '<span class="bad">X</span>'}</td></tr>`).join("");
    return `<h3>인원 보고</h3><table class="t"><tr><th>사망</th><td class="${r.deaths.length ? "bad" : ""}">${r.deaths.length}명</td><th>패닉</th><td>${r.panics}회</td></tr>
      <tr><th>공포·목격</th><td>${r.fear}회</td><th>환상체 탈출</th><td>${r.breaches}회</td></tr><tr><th>시체 처리</th><td>${r.disposed}구</td><th>사무직 사망·패닉</th><td>${r.clerkDeaths ?? 0}명 · ${r.clerkPanics ?? 0}회</td></tr></table>
      <table class="t" style="margin-top:4px"><tr><th>부서</th><th>인원</th><th>팀장</th><th>사망</th><th>패닉</th><th>사무직</th></tr>${rows}</table>`;
  }

  // extraction vote (original selection): unknown abnormalities show only their subject number and a short line;
  // the host's "next day" applies the majority of each selection
  renderVote(tally) {
    const box = $("voteBox"); if (!box) return;
    if (tally) this._tally = tally;
    const sel = this._sel || [];
    if (!sel.length) { box.innerHTML = '<div class="small9 dim">내일은 새로 수용할 환상체가 없습니다. (원작 일정이거나 빈 격리실이 없습니다)</div>'; return; }
    const T = this._tally || (this.s.isClient ? [] : this.s.voteTally());
    const card = (c, r) => `<button class="egoCard btn extractCard ${this._myVote?.[r] === c.id ? "on" : ""}" data-act="vote" data-r="${r}" data-id="${c.id}" style="text-align:left">
        ${c.known ? `<img src="assets/${c.sprite}.png" alt="" style="image-rendering:pixelated;height:40px"><b>${esc(c.name)}</b><span class="small9 dim">${c.code} · ${c.risk}</span>`
          : `<div class="extractBox">?</div><b>${c.code}</b>`}
        <span class="small9 flavor">${esc(c.line)}</span>
        <span class="small9 amber">${T[r]?.[c.id] ? `${T[r][c.id]}표` : ""}</span></button>`;
    box.innerHTML = `<div class="small9 dim">다음 날 수용할 환상체를 고르세요. 정보가 없는 환상체는 추출 문구만 보입니다. ${this.s.net ? "참가자 전원이 투표하고, 동점이면 무작위로 정합니다." : "고르지 않으면 무작위로 정합니다."}</div>
      ${sel.map((s, r) => `${sel.length > 1 || s.kind === "tool" ? `<div class="small9 amber" style="margin-top:6px">${sel.length > 1 ? `선택 ${r + 1} · ` : ""}${s.kind === "tool" ? "도구형 환상체" : "환상체"}</div>` : ""}
        <div class="egoGrid" style="margin-top:6px">${s.cards.map((c) => card(c, r)).join("")}</div>`).join("")}`;
    box.querySelectorAll("[data-act]").forEach((b) => b.addEventListener("click", () => { this.click(); this.onAct(b.dataset.act, b.dataset); }));
  }

  openDeath(reason) {
    this.open(`<h2 class="bad">직원 사망</h2><div>${esc(this.s.G.employee.name)} 직원이 ${reason || "근무 중"} 사망했습니다.</div>
      <div class="small9 dim" style="margin-top:6px">원작처럼 하루를 처음부터 다시 시작합니다. (그날 얻은 PE-박스·GIFT·성장은 사라집니다)</div>
      <div class="row" style="margin-top:10px"><span class="sp"></span><button class="btn" data-act="retry">하루 다시 시작</button></div>`, { dismissable: false });
  }

  // ---------- title / creation ----------
  showTitle(hasSave, onContinue, onNew, onJoin) {
    $("title").classList.remove("hidden"); document.body.classList.remove("ingame");
    const b = $("titleBtns");
    b.innerHTML = `${hasSave ? '<button class="btn wide" id="tCont">이어하기</button>' : ""}<button class="btn wide" id="tNew">${hasSave ? "새 직원으로 시작" : "출근하기"}</button><button class="btn wide" id="tJoin">친구 시설에 참가</button><button class="btn wide" id="tSaves">저장 관리</button><button class="btn wide" id="tSet">설정</button><button class="btn wide installBtn" id="tInstall">앱으로 설치 (홈 화면에 추가)</button>`;
    $("tInstall").onclick = async () => {
      this.click(); const p = window.__installPrompt; if (!p) return;
      p.prompt(); try { await p.userChoice; } catch { /* dismissed */ }
      window.__installPrompt = null; document.body.classList.remove("canInstall");
    };
    if (hasSave) $("tCont").onclick = () => { this.click(); onContinue(); };
    $("tNew").onclick = () => { this.click(); onNew(); };
    $("tJoin").onclick = () => { this.click(); onJoin?.(); };
    $("tSet").onclick = () => { this.click(); this.openSettings("sound"); };
    $("tSaves").onclick = () => { this.click(); this.openSaves(); };
  }

  // ---------- multiplayer ----------
  openJoin(msg) {
    const ch = loadGuestChar();
    this.open(`<h2>친구 시설에 참가</h2>
      <div class="small9 dim">친구가 연 방의 참가 코드(5자리)를 입력하세요. 내 시설과는 별개로, 참가용 캐릭터로 친구 시설에 출근합니다. 성장·장비는 그 시설에 기록되고 이 브라우저에도 저장됩니다.</div>
      ${ch ? `<div class="abnoHead" style="margin:8px 0"><img src="${previewURL(ch.look, ch.suit || "standard", ch.gifts, 4)}" alt=""><div><div>${esc(ch.name)}</div><div class="ranks">${this.ranksHtml(ch.stats)}</div></div></div>`
        : '<div class="small9 amber" style="margin:8px 0">참가용 캐릭터가 없습니다. 먼저 만들어 주세요.</div>'}
      <label>참가 코드 <input id="jCode" type="text" maxlength="5" autocomplete="off" style="text-transform:uppercase;width:90px"></label>
      <div id="jMsg" class="small9 ${msg ? "bad" : "dim"}" style="margin-top:4px">${msg ? esc(msg) : ""}</div>
      <div class="row" style="margin-top:8px"><button class="btn" id="jGo" ${ch ? "" : "disabled"}>참가</button><button class="btn small" id="jMake">${ch ? "캐릭터 다시 만들기" : "캐릭터 만들기"}</button><span class="sp"></span><button class="btn small" id="jBack">뒤로</button></div>`, { dismissable: false });
    $("jMake").onclick = () => { this.click(); this.openCreate((n, l, st) => { saveGuestChar(newGuestChar(n, l, st)); this.openJoin(); }, "참가용 캐릭터 만들기"); };
    $("jBack").onclick = () => { this.click(); this.forceClose(); };
    const go = () => {
      const code = ($("jCode").value || "").trim().toUpperCase();
      if (code.length !== 5) { $("jMsg").textContent = "코드 5자리를 입력하세요."; return; }
      $("jGo").disabled = true; $("jMsg").className = "small9 dim"; $("jMsg").textContent = "연결 중…";
      this.s.joinRoom(code, ch).catch((e) => this.openJoin(netError(e)));
    };
    $("jGo").onclick = () => { this.click(); go(); };
    $("jCode").onkeydown = (e) => { if (e.key === "Enter") go(); };
    $("jCode").focus();
  }

  openMulti(err) {
    const s = this.s, net = s.net;
    const list = net ? [`${esc(s.G.employee.name)} <span class="small9 amber">호스트</span>`, ...[...s.guestMap.values()].map((g) => esc(g.name))] : [];
    this.open(`<h2>멀티플레이</h2>
      ${net ? `<div class="small9 dim">친구에게 이 코드를 알려 주세요. 친구는 타이틀의 '친구 시설에 참가'에서 입력합니다.</div>
        <div class="row" style="margin:10px 0"><span style="font-size:28px;letter-spacing:6px" class="amber">${net.code}</span><span class="sp"></span><button class="btn small" data-act="copyCode">복사</button></div>
        <h3>참가자 ${list.length}/8</h3><div class="col small9">${list.map((x) => `<div>${x}</div>`).join("")}</div>
        <div class="small9 dim" style="margin-top:6px">빈 자리는 NPC 직원이 채웁니다. 관리 업무(고용·배치·다음 날 시작)는 호스트가 맡고, 퇴근은 누구나 할 수 있습니다.</div>`
      : `<div class="small9 dim">이 브라우저가 호스트가 되어 게임을 돌리고, 친구들(최대 7명)은 코드로 접속합니다. 서버 비용은 없고 브라우저끼리 직접 연결합니다(WebRTC). 호스트가 창을 닫으면 방도 닫힙니다.</div>
        ${err ? `<div class="small9 bad" style="margin-top:6px">${esc(err)}</div>` : ""}`}
      <div class="row" style="margin-top:10px">${net ? '<button class="btn small" data-act="roomClose">방 닫기</button>' : '<button class="btn" data-act="roomOpen">방 열기</button>'}<span class="sp"></span><button class="btn small" data-act="pause">뒤로</button></div>`);
  }

  openDeathMP() {
    this.open(`<h2 class="bad">사망</h2><div>${esc(this.s.G?.employee.name || "")} 직원이 사망했습니다.</div>
      <div class="small9 dim" style="margin-top:6px">날이 끝날 때까지 관전합니다(상호작용 키·버튼으로 관전 대상 전환). 다음 날 다시 출근합니다. 모두 사망하면 하루를 다시 시작합니다.</div>
      <div class="row" style="margin-top:10px"><span class="sp"></span><button class="btn" data-act="close">확인</button></div>`);
  }
  notice(msg) { this.open(`<h2>알림</h2><div>${esc(msg)}</div><div class="row" style="margin-top:10px"><span class="sp"></span><button class="btn" data-act="close">확인</button></div>`); }
  hideTitle() { $("title").classList.add("hidden"); document.body.classList.add("ingame"); }

  openCreate(onDone, title = "신입 직원 등록") {
    const look = defaultLook();
    const POOL = 80, MIN = 15, MAX = 45;
    let mode = "alloc", rolls = 0;
    let stats = { fortitude: 20, prudence: 20, temperance: 20, justice: 20 };
    const roll = () => { const d = () => 1 + Math.floor(Math.random() * 10); STATS.forEach((s) => { stats[s.id] = 12 + d() + d(); }); rolls++; };
    const used = () => STATS.reduce((a, s) => a + stats[s.id], 0);


    const render = () => {
      const lv = employeeLevel(stats);
      const statRows = STATS.map((s) => `<div class="statRow"><span style="color:${s.color}">${s.ko}</span>
        ${mode === "alloc" ? `<button class="btn small" data-st="${s.id}" data-d="-5">-5</button><button class="btn small" data-st="${s.id}" data-d="-1">-</button>` : ""}
        <b>${stats[s.id]}</b><span class="rk">${rankOf(stats[s.id])}</span>
        ${mode === "alloc" ? `<button class="btn small" data-st="${s.id}" data-d="1">+</button><button class="btn small" data-st="${s.id}" data-d="5">+5</button>` : ""}
        <span class="small9 dim">${s.sub}</span></div>`).join("");
      this.open(`<h2>${title}</h2>
        <div class="create">
          <div class="col">
            <div class="row"><img class="bigPrev" src="${previewURL(look, "standard", null, 10)}" alt="미리보기"><div class="col sp">
              <label>이름<input id="cName" type="text" maxlength="12" value="${esc(this._name || "신입 직원")}"></label>
              <button class="btn small" id="cRand">외형 무작위</button></div></div>
            ${lookEditor(look)}
          </div>
          <div class="col">
            <div class="tabs"><button class="btn small ${mode === "alloc" ? "on" : ""}" id="mAlloc">포인트 배분</button><button class="btn small ${mode === "dice" ? "on" : ""}" id="mDice">주사위</button></div>
            <div class="small9 dim">${mode === "alloc" ? `총 ${POOL} 포인트를 나눕니다 (각 ${MIN}~${MAX}). 남은 포인트 <b class="${POOL - used() === 0 ? "good" : "amber"}">${POOL - used()}</b>` : `각 덕목 = 12 + 10면체 주사위 2개. 굴린 횟수 ${rolls}`}</div>
            ${statRows}
            ${mode === "dice" ? '<button class="btn wide" id="cRoll">주사위 굴리기</button>' : ""}
            <table class="t"><tr><th>직원 등급</th><td>${RANKS[lv - 1]}</td><th>HP / SP</th><td>${stats.fortitude} / ${stats.prudence}</td></tr></table>
            <div class="small9 dim">등급 기준(원작): 30 II · 45 III · 65 IV · 85 V</div>
            <button class="btn wide" id="cGo" ${mode === "alloc" && used() !== POOL ? "disabled" : ""}>입사</button>
          </div>
        </div>`, { dismissable: false, wide: true });
      const box = $("modalBox");
      bindLook(box, look, () => { this.click(); keepName(); render(); });
      box.querySelectorAll("[data-st]").forEach((b) => b.onclick = () => {
        this.click(); const id = b.dataset.st, dlt = +b.dataset.d;
        const nv = Math.max(MIN, Math.min(MAX, stats[id] + dlt));
        const room = POOL - used() + stats[id];
        stats[id] = Math.min(nv, room); keepName(); render();
      });
      const keepName = () => { this._name = $("cName")?.value ?? this._name; };
      $("cRand").onclick = () => { this.click(); Object.assign(look, randomLook()); keepName(); render(); };
      $("mAlloc").onclick = () => { this.click(); mode = "alloc"; stats = { fortitude: 20, prudence: 20, temperance: 20, justice: 20 }; keepName(); render(); };
      $("mDice").onclick = () => { this.click(); mode = "dice"; if (!rolls) roll(); keepName(); render(); };
      const r = $("cRoll"); if (r) r.onclick = () => { this.s.sfx("pe_success", "ui"); roll(); keepName(); render(); };
      $("cGo").onclick = () => { const n = ($("cName").value || "").trim() || "신입 직원"; this.forceClose(); onDone(n, sanitizeLook(look), { ...stats }); };
    };
    render();
  }

  panicText(type) { return `${PANIC[type].ko}: ${PANIC[type].desc}`; }
  resultKo(r) { return RESULT_KO[r]; }
}
