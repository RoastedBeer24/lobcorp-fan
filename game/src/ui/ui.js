// DOM UI layer: HUD, console menus, abnormality info, E.G.O, equipment, pause/settings, day end.
import ONE_SIN from "../data/one_sin.json";
import {
  STATS, WORKS, PREF_KO, RESULT_KO, WEAPONS, SUITS, GIFTS, rankOf, employeeLevel, maxHp, maxSp,
  successRate, tickMs, obsLevel, PANIC,
} from "../game/rules.js";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const dmgIcon = (t) => `<span class="dmg"><img src="assets/ui/dmg_${t}.png" alt="">${t}</span>`;
const WORK_ICON = { instinct: "w_instinct", insight: "w_insight", attachment: "w_attachment", repression: "w_repression" };

export default class UI {
  constructor(scene) {
    this.s = scene;
    this.modalOpen = false;
    $("pauseBtn").onclick = () => { scene.sfx("ui_click"); this.openPause(); };
    $("modal").addEventListener("pointerdown", (e) => { if (e.target.id === "modal" && this.dismissable) this.close(); });
  }

  // ---------- HUD ----------
  renderHud() {
    const G = this.s.G, e = G.employee, lv = employeeLevel(e.stats);
    const hpM = maxHp(e), spM = maxSp(e);
    $("card").innerHTML = `
      <div class="row"><span class="nm">${esc(e.name)}</span><span class="sp"></span><span class="lv">직원 등급 ${lv}</span></div>
      <div class="stats">${STATS.map((s) => `<div><span class="small9 dim">${s.ko}</span><b style="color:${s.color}">${rankOf(e.stats[s.id])}</b><span class="small9 dim">${Math.floor(e.stats[s.id])}</span></div>`).join("")}</div>
      <div class="barRow"><span class="dim">HP</span><div class="bar hp"><i style="width:${(e.hp / hpM) * 100}%"></i></div><span class="small9">${Math.ceil(e.hp)}/${hpM}</span></div>
      <div class="barRow"><span class="dim">SP</span><div class="bar sp"><i style="width:${(e.sp / spM) * 100}%"></i></div><span class="small9">${Math.ceil(e.sp)}/${spM}</span></div>
      <div class="equip"><span>무기 <b class="amber">${WEAPONS[e.weapon].name}</b></span><span>방어구 <b class="amber">${SUITS[e.suit].name}</b></span>${e.gift ? `<span>기프트 <b class="amber">${GIFTS[e.gift].name}</b></span>` : ""}</div>`;
    const q = this.s.quota(), en = this.s.dayEnergy, met = en >= q;
    $("topbar").innerHTML = `
      <div class="row"><span class="day">${G.day}일차</span><span class="sp"></span><span class="small9 dim">${met ? "에너지 목표 달성 — 관제실에서 업무 종료 가능" : "에너지를 모으세요"}</span></div>
      <div class="barRow" style="grid-template-columns:44px 1fr 60px"><span class="small9 dim">에너지</span><div class="bar en"><i style="width:${Math.min(100, (en / q) * 100)}%"></i></div><span class="small9">${en} / ${q}</span></div>
      <div class="barRow" style="grid-template-columns:44px 1fr 60px"><span class="small9 dim">클리포트</span><div class="bar qli"><i style="width:${(this.s.qliphoth.gauge / this.s.qliphoth.max) * 100}%"></i></div><span class="small9">폭주 Lv${this.s.qliphoth.level}</span></div>`;
  }

  log(msg, cls = "") {
    const el = document.createElement("div");
    el.innerHTML = cls ? `<span class="${cls}">${msg}</span>` : msg;
    const box = $("log"); box.appendChild(el);
    while (box.children.length > 6) box.firstChild.remove();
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

  // ---------- modal helpers ----------
  open(html, { dismissable = true } = {}) {
    $("modalBox").innerHTML = html;
    $("modal").classList.remove("hidden");
    this.modalOpen = true; this.dismissable = dismissable;
    const box = $("modalBox");
    box.querySelectorAll("[data-act]").forEach((b) => b.addEventListener("click", () => { this.s.sfx("ui_click"); this.onAct(b.dataset.act, b.dataset); }));
    const first = box.querySelector("button:not(:disabled), input"); first?.focus();
  }
  close() {
    $("modal").classList.add("hidden"); this.modalOpen = false;
    this.s.onModalClosed?.();
  }

  onAct(act, d) {
    const s = this.s;
    switch (act) {
      case "close": return this.close();
      case "work": return this.openWork();
      case "doWork": this.close(); return s.startWork(d.id);
      case "info": return this.openInfo(d.tab || "basic");
      case "ego": return this.openEgo();
      case "extract": s.extract(d.kind); return this.openEgo();
      case "equipOpen": return this.openEquip();
      case "equip": s.equip(d.slot, d.id); return this.openEquip();
      case "console": return this.openConsole();
      case "resume": return this.close();
      case "settings": return this.openSettings();
      case "help": return this.openHelp();
      case "pause": return this.openPause();
      case "title": this.close(); return s.toTitle();
      case "endDay": this.close(); return s.endDay();
      case "nextDay": this.close(); return s.nextDay();
      case "retry": this.close(); return s.retryDay();
    }
  }

  abnoHead() {
    const a = this.s.abno, lv = obsLevel(a, ONE_SIN);
    return `<div class="abnoHead"><img src="assets/one_sin.png" alt="">
      <div><div class="dim">${ONE_SIN.code} · <span class="zayin">${ONE_SIN.risk}</span> · 관찰 레벨 ${lv}</div>
      <div style="font-size:15px">${ONE_SIN.name_ko}</div>
      <div class="small9 dim">작업 피해 ${dmgIcon(ONE_SIN.work_damage.type)} ${ONE_SIN.work_damage.min}~${ONE_SIN.work_damage.max} · 최대 PE-박스 ${ONE_SIN.pe_box_max} · 고유 PE-박스 ${this.s.abno.uniquePE}</div></div></div>`;
  }

  // ---------- containment console ----------
  openConsole() {
    const cd = this.s.cooldownLeft();
    this.open(`<h2>격리실 단말기</h2>${this.abnoHead()}
      <div class="col" style="margin-top:10px">
        <button class="btn wide" data-act="work" ${cd > 0 ? "disabled" : ""}>작업 지시${cd > 0 ? ` (정비 중 ${Math.ceil(cd / 1000)}초)` : ""}</button>
        <button class="btn wide" data-act="info">환상체 정보</button>
        <button class="btn wide" data-act="ego">E.G.O 추출</button>
        <button class="btn wide" data-act="close">닫기</button>
      </div>`);
  }

  openWork() {
    const e = this.s.G.employee, a = this.s.abno;
    const t = tickMs(e, a, ONE_SIN);
    const items = WORKS.map((w) => {
      const { rate, pref } = successRate(e, a, ONE_SIN, w.id);
      const known = a.discovered[w.id] || obsLevel(a, ONE_SIN) >= 2;
      return `<button class="btn work" data-act="doWork" data-id="${w.id}"><img src="assets/ui/${WORK_ICON[w.id]}.png" alt="">
        <span><span>${w.ko} 작업</span><br><span class="pct">${known ? Math.round(rate * 100) + "%" : "??%"}</span>
        <span class="small9 pref ${known ? pref : ""}"> 선호도 ${known ? PREF_KO[pref] : "미확인"}</span></span></button>`;
    }).join("");
    this.open(`<h2>작업 지시</h2>${this.abnoHead()}
      <div class="small9 dim" style="margin:8px 0">성공률은 PE-박스 1개당 확률입니다. 실패한 박스마다 ${dmgIcon(ONE_SIN.work_damage.type)} 피해를 받습니다. 예상 작업 시간 약 ${((t * ONE_SIN.pe_box_max) / 1000).toFixed(1)}초.</div>
      <div class="works">${items}</div>
      <div class="row" style="margin-top:8px"><span class="sp"></span><button class="btn small" data-act="console">뒤로</button></div>`);
  }

  // ---------- abnormality info (unlocks with observation level) ----------
  openInfo(tab) {
    const a = this.s.abno, lv = obsLevel(a, ONE_SIN), th = ONE_SIN.observation_thresholds;
    const lock = (need) => `<i class="locked">관찰 레벨 ${need} 필요 (작업 ${th[need - 1]}회)</i>`;
    const tabs = [["basic", "기본 정보"], ["pref", "작업 선호도"], ["guide", "관리 지침"], ["egoInfo", "E.G.O"], ["story", "기록"]];
    let body = "";
    if (tab === "basic") {
      body = `<table class="t"><tr><th>분류</th><td>${ONE_SIN.code}</td><th>위험도</th><td class="zayin">${ONE_SIN.risk}</td></tr>
        <tr><th>작업 피해</th><td>${dmgIcon(ONE_SIN.work_damage.type)} ${ONE_SIN.work_damage.min}~${ONE_SIN.work_damage.max}</td><th>최대 PE</th><td>${ONE_SIN.pe_box_max}</td></tr>
        <tr><th>결과 구간</th><td colspan="3"><span class="good">좋음 ${ONE_SIN.outcome.good.join("~")}</span> · <span class="normal">보통 ${ONE_SIN.outcome.normal.join("~")}</span> · <span class="bad">나쁨 ${ONE_SIN.outcome.bad.join("~")}</span></td></tr>
        <tr><th>탈출</th><td colspan="3">탈출하지 않는 환상체</td></tr></table>
        <h3>관찰 보너스</h3><table class="t">${ONE_SIN.observation_bonus.map((o) => `<tr><td>Lv${o.level}</td><td>${o.bonus.success_rate ? `작업 성공률 +${o.bonus.success_rate * 100}%` : `작업 속도 +${o.bonus.work_speed}`}</td><td>${lv >= o.level ? '<span class="good">적용 중</span>' : `<span class="dim">작업 ${th[o.level - 1]}회</span>`}</td></tr>`).join("")}</table>`;
    } else if (tab === "pref") {
      const rows = WORKS.map((w) => `<tr><th>${w.ko}</th>${ONE_SIN.work_preference[w.id].map((p) => (a.discovered[w.id] || lv >= 2) ? `<td class="pref ${p}">${PREF_KO[p]}</td>` : `<td class="dim">?</td>`).join("")}</tr>`).join("");
      body = `<table class="t"><tr><th>작업</th><th>I</th><th>II</th><th>III</th><th>IV</th><th>V</th></tr>${rows}</table>
        <div class="small9 dim" style="margin-top:6px">직원 등급(I~V)별 선호도입니다. 해당 작업을 한 번 하거나 관찰 레벨 2가 되면 공개됩니다.</div>`;
    } else if (tab === "guide") {
      body = ONE_SIN.guidelines.map((g, i) => `<h3>관리 지침 ${i + 1}</h3><div>${lv >= i + 1 ? g : lock(i + 1)}</div>`).join("");
    } else if (tab === "egoInfo") {
      if (lv < 3) body = lock(3);
      else {
        const w = ONE_SIN.ego.weapon, su = ONE_SIN.ego.suit, gi = ONE_SIN.ego.gift;
        body = `<div class="egoGrid">
          <div class="egoCard"><img src="assets/penitence_weapon.png" alt=""><b>무기 · ${w.name}</b><span class="small9">${dmgIcon(w.type)} ${w.damage.join("~")} · 속도 보통 · 사거리 짧음</span><span class="small9 dim">추출 비용 PE ${w.cost}</span></div>
          <div class="egoCard"><img src="assets/chars/penitence_short.png" alt=""><b>방어구 · ${su.name}</b><span class="small9">${Object.entries(su.resist).map(([k, v]) => `${dmgIcon(k)} ${v}`).join(" ")}</span><span class="small9 dim">추출 비용 PE ${su.cost}</span></div>
          <div class="egoCard"><img src="assets/gift_penitence.png" alt=""><b>기프트 · ${gi.name}</b><span class="small9">모자 · 정신력 +${gi.bonus.sp} · 이 환상체 작업 성공률 +${gi.bonus.success_rate_self_abno * 100}%</span><span class="small9 dim">작업 시 ${gi.chance * 100}% 확률로 획득</span></div></div>`;
      }
    } else if (tab === "story") {
      body = lv >= 4 ? `<div>${ONE_SIN.story}</div>` : lock(4);
    }
    this.open(`<h2>환상체 정보</h2>${this.abnoHead()}
      <div class="tabs" style="margin-top:8px">${tabs.map(([k, n]) => `<button class="btn small ${k === tab ? "on" : ""}" data-act="info" data-tab="${k}">${n}</button>`).join("")}</div>
      ${body}
      <div class="row" style="margin-top:8px"><span class="sp"></span><button class="btn small" data-act="console">뒤로</button></div>`);
  }

  // ---------- E.G.O extraction ----------
  openEgo() {
    const a = this.s.abno, lv = obsLevel(a, ONE_SIN), e = ONE_SIN.ego;
    const card = (kind, img, title, desc, cost) => {
      const done = a.extracted[kind];
      const can = lv >= 3 && !done && a.uniquePE >= cost;
      return `<div class="egoCard"><img src="${img}" alt=""><b>${title}</b><span class="small9">${desc}</span>
        <button class="btn small" data-act="extract" data-kind="${kind}" ${can ? "" : "disabled"}>${done ? "추출 완료" : `추출 (PE ${cost})`}</button></div>`;
    };
    this.open(`<h2>E.G.O 추출</h2>${this.abnoHead()}
      ${lv < 3 ? `<div class="small9 bad" style="margin:8px 0">관찰 레벨 3부터 추출할 수 있습니다. (작업 ${ONE_SIN.observation_thresholds[2]}회)</div>` : `<div class="small9 dim" style="margin:8px 0">고유 PE-박스는 이 환상체 작업으로 모입니다. 추출한 장비는 '장비' 메뉴에서 장착하세요.</div>`}
      <div class="egoGrid">
        ${card("weapon", "assets/penitence_weapon.png", `무기 · ${e.weapon.name}`, `${dmgIcon(e.weapon.type)} ${e.weapon.damage.join("~")}`, e.weapon.cost)}
        ${card("suit", "assets/chars/penitence_short.png", `방어구 · ${e.suit.name}`, `${dmgIcon("WHITE")} ${e.suit.resist.WHITE} · ${dmgIcon("RED")} ${e.suit.resist.RED}`, e.suit.cost)}
      </div>
      <div class="row" style="margin-top:8px"><button class="btn small" data-act="equipOpen">장비 관리</button><span class="sp"></span><button class="btn small" data-act="console">뒤로</button></div>`);
  }

  openEquip() {
    const e = this.s.G.employee;
    const wRows = e.owned.weapons.map((id) => { const w = WEAPONS[id]; return `<tr><td>${w.name}</td><td>${dmgIcon(w.type)} ${w.dmg.join("~")}</td><td>${e.weapon === id ? '<span class="good">장착 중</span>' : `<button class="btn small" data-act="equip" data-slot="weapon" data-id="${id}">장착</button>`}</td></tr>`; }).join("");
    const sRows = e.owned.suits.map((id) => { const su = SUITS[id]; return `<tr><td>${su.name}</td><td>${Object.entries(su.resist).map(([k, v]) => `${k[0]} ${v}`).join(" · ")}</td><td>${e.suit === id ? '<span class="good">장착 중</span>' : `<button class="btn small" data-act="equip" data-slot="suit" data-id="${id}">장착</button>`}</td></tr>`; }).join("");
    this.open(`<h2>장비</h2>
      <h3>무기</h3><table class="t"><tr><th>이름</th><th>피해</th><th></th></tr>${wRows}</table>
      <h3>방어구</h3><table class="t"><tr><th>이름</th><th>저항 (R·W·B·P, 낮을수록 강함)</th><th></th></tr>${sRows}</table>
      <h3>기프트</h3><div class="small9">${e.gift ? `${GIFTS[e.gift].name} — 정신력 +${GIFTS[e.gift].sp}, 관련 환상체 작업 성공률 +${GIFTS[e.gift].abnoRate * 100}%` : '<span class="dim">없음 — 환상체 작업 중 낮은 확률로 얻습니다.</span>'}</div>
      <div class="row" style="margin-top:8px"><span class="sp"></span><button class="btn small" data-act="close">닫기</button></div>`);
  }

  // ---------- pause / settings / help ----------
  openPause() {
    this.open(`<h2>일시정지</h2><div class="col">
      <button class="btn wide" data-act="resume">계속하기</button>
      <button class="btn wide" data-act="equipOpen">장비</button>
      <button class="btn wide" data-act="settings">설정</button>
      <button class="btn wide" data-act="help">조작법</button>
      <button class="btn wide" data-act="title">타이틀로 (진행은 자동 저장)</button></div>
      <div class="small9 dim" style="margin-top:8px">멀티플레이 중에는 일시정지해도 게임이 멈추지 않을 예정입니다.</div>`);
  }

  openSettings() {
    const st = this.s.settings;
    this.open(`<h2>설정</h2><div class="col">
      <div class="slider"><span>전체 음량</span><input id="setMaster" type="range" min="0" max="100" value="${Math.round(st.master * 100)}"><span id="vMaster">${Math.round(st.master * 100)}</span></div>
      <div class="slider"><span>효과음</span><input id="setSfx" type="range" min="0" max="100" value="${Math.round(st.sfx * 100)}"><span id="vSfx">${Math.round(st.sfx * 100)}</span></div>
      <div class="slider"><span>화면 배율</span><select id="setZoom">${["auto", "2", "3", "4", "5"].map((z) => `<option value="${z}" ${st.zoom === z ? "selected" : ""}>${z === "auto" ? "자동" : z + "배"}</option>`).join("")}</select><span></span></div>
      </div><div class="row" style="margin-top:8px"><span class="sp"></span><button class="btn small" data-act="pause">뒤로</button></div>`);
    const upd = () => {
      st.master = $("setMaster").value / 100; st.sfx = $("setSfx").value / 100; st.zoom = $("setZoom").value;
      $("vMaster").textContent = $("setMaster").value; $("vSfx").textContent = $("setSfx").value;
      this.s.applySettings();
    };
    ["setMaster", "setSfx", "setZoom"].forEach((id) => $(id).addEventListener("input", upd));
    $("setSfx").addEventListener("change", () => this.s.sfx("pe_success"));
  }

  openHelp() {
    this.open(`<h2>조작법</h2><div class="keys">
      <kbd>WASD / 방향키</kbd><span>이동</span><kbd>E / 클릭</kbd><span>상호작용 (단말기, 업무 종료)</span>
      <kbd>Space</kbd><span>무기 휘두르기</span><kbd>I</kbd><span>장비</span><kbd>Esc</kbd><span>메뉴 / 창 닫기</span></div>
      <h3>업무 흐름</h3><div class="small9">격리실 앞 단말기에서 작업을 지시하면 PE-박스를 모아 에너지가 쌓입니다. 하루 목표 에너지를 채우면 관제실 단말기에서 업무를 종료할 수 있습니다. 작업 종류마다 대응하는 스탯이 성장합니다: 본능→용기, 통찰→신중, 애착→자제, 억압→정의.</div>
      <div class="row" style="margin-top:8px"><span class="sp"></span><button class="btn small" data-act="pause">뒤로</button></div>`);
  }

  // ---------- day end / death ----------
  openDayEnd(sum) {
    const gains = STATS.map((s) => sum.gains[s.id] ? `<tr><td>${s.ko}</td><td>+${sum.gains[s.id].toFixed(1)}</td><td>${rankOf(this.s.G.employee.stats[s.id])}</td></tr>` : "").join("");
    this.open(`<h2>${sum.day}일차 업무 종료</h2>
      <table class="t"><tr><th>모은 에너지</th><td>${sum.energy} / ${sum.quota}</td></tr><tr><th>작업 횟수</th><td>${sum.works}</td></tr>
      <tr><th>결과</th><td><span class="good">좋음 ${sum.results.good}</span> · <span class="normal">보통 ${sum.results.normal}</span> · <span class="bad">나쁨 ${sum.results.bad}</span></td></tr></table>
      <h3>스탯 성장</h3>${gains ? `<table class="t"><tr><th>스탯</th><th>증가</th><th>등급</th></tr>${gains}</table>` : '<div class="small9 dim">없음</div>'}
      <h3>환상체 추출 투표</h3><div class="small9 dim">다음 환상체 후보는 아직 준비 중입니다. 후보가 추가되면 참가자 전원이 투표해 다음 날 들어올 환상체를 정합니다.</div>
      <div class="row" style="margin-top:10px"><span class="sp"></span><button class="btn" data-act="nextDay">${sum.day + 1}일차 출근</button></div>`, { dismissable: false });
  }

  openDeath() {
    this.open(`<h2 class="bad">직원 사망</h2><div>${esc(this.s.G.employee.name)} 직원이 근무 중 사망했습니다.</div>
      <div class="small9 dim" style="margin-top:6px">오늘 하루를 처음부터 다시 시작합니다. (그날 얻은 것은 사라집니다)</div>
      <div class="row" style="margin-top:10px"><span class="sp"></span><button class="btn" data-act="retry">하루 다시 시작</button></div>`, { dismissable: false });
  }

  // ---------- title / create ----------
  showTitle(hasSave, onContinue, onNew) {
    $("title").classList.remove("hidden"); $("hud").classList.add("hidden");
    const b = $("titleBtns");
    b.innerHTML = `${hasSave ? '<button class="btn wide" id="tCont">이어하기</button>' : ""}<button class="btn wide" id="tNew">${hasSave ? "새 직원으로 시작" : "출근하기"}</button>`;
    if (hasSave) $("tCont").onclick = () => { this.s.sfx("ui_click"); onContinue(); };
    $("tNew").onclick = () => { this.s.sfx("ui_click"); onNew(); };
  }
  hideTitle() { $("title").classList.add("hidden"); $("hud").classList.remove("hidden"); }

  openCreate(onDone) {
    let hair = "short";
    this.open(`<h2>신입 직원 등록</h2>
      <div class="col"><label>이름<input id="cName" type="text" maxlength="12" placeholder="직원 이름" value="신입 직원"></label>
      <div>머리 모양</div><div class="hairs">${["short", "side", "long"].map((h) => `<button class="btn ${h === hair ? "on" : ""}" data-hair="${h}"><img src="assets/chars/standard_${h}.png" alt=""></button>`).join("")}</div>
      <div class="small9 dim">기본 스탯: 용기 20 · 신중 20 · 자제 18 · 정의 17 (모두 I등급)</div>
      <button class="btn wide" id="cGo">입사</button></div>`, { dismissable: false });
    document.querySelectorAll("[data-hair]").forEach((b) => b.addEventListener("click", () => {
      hair = b.dataset.hair; this.s.sfx("ui_click");
      document.querySelectorAll("[data-hair]").forEach((x) => x.classList.toggle("on", x === b));
    }));
    $("cGo").onclick = () => { const n = $("cName").value.trim() || "신입 직원"; this.close(); onDone(n, hair); };
  }

  panicText(type) { return `${PANIC[type].ko}: ${PANIC[type].desc}`; }
  resultKo(r) { return RESULT_KO[r]; }
}
