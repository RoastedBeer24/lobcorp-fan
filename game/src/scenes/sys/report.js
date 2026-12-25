// Day report and first-day hints.
//  - tally(kind, m): the one place that counts the day's events (deaths, panics, fear, breaches, corpses disposed)
//  - dayReport(): what the day-end window shows beyond energy/LOB (per-department headcount, today's losses)
//  - hint(id): one-off guidance from data/hints.js, shown once per save (G.hints) on day 1–2
import { DEPTS, FLOORS } from "../layout.js";
import { HINTS } from "../../data/hints.js";

export class Report {
  newDayStats() {
    return { works: 0, results: { good: 0, normal: 0, bad: 0 }, deaths: [], panics: [], fear: 0, breaches: 0, disposed: 0, clerkDeaths: 0, clerkPanics: 0 };
  }
  // m: the person's data (dept, name) where it matters
  tally(kind, m, extra) {
    const d = this.dayStats; if (!d || this.isClient) return;
    if (m?.clerk) { if (kind === "death") d.clerkDeaths++; else if (kind === "panic") d.clerkPanics++; return; }   // clerks are counted apart
    if (kind === "death") d.deaths.push({ name: m?.name || "?", dept: m?.dept ?? null });
    else if (kind === "panic") d.panics.push({ name: m?.name || "?", dept: m?.dept ?? null, type: extra || null });
    else if (kind in d && typeof d[kind] === "number") d[kind]++;
  }
  dayReport() {
    const d = this.dayStats || this.newDayStats(), depts = [];
    for (let f = 0; f < FLOORS; f++) {
      if (!this.floorUnlocked(f)) continue;
      depts.push({ name: DEPTS[f].name, count: this.deptMembers(f).filter((x) => !x.m.dead).length, cap: this.deptCap(f), leader: this.leaderName(f),
        deaths: d.deaths.filter((x) => x.dept === f).length, panics: d.panics.filter((x) => x.dept === f).length, clerks: this.clerkCount(f), tier: this.clerkTier(f) });
    }
    return { deaths: d.deaths.map((x) => x.name), panics: d.panics.length, fear: d.fear, breaches: d.breaches, disposed: d.disposed, clerkDeaths: d.clerkDeaths, clerkPanics: d.clerkPanics, depts };
  }

  // ---- spectating (co-op): a dead player watches a living one; the interact key / button switches ----
  spectatable() {
    if (this.isClient) return [...(this.puppets?.values() || [])].filter((p) => p.kind !== "npc" && p.state !== "dead");
    return [...(this.guestMap?.values() || [])].filter((g) => g.alive);
  }
  spectateTarget() {
    if (!this.state.dead || !this.started || !(this.isClient || this.guestMap?.size)) return null;
    const list = this.spectatable(); if (!list.length) return null;
    if (!list.includes(this._watch)) this._watch = list[0];
    return this._watch;
  }
  cycleSpectate() {
    const list = this.spectatable(); if (!list.length) return;
    const i = list.indexOf(this._watch); this._watch = list[(i + 1) % list.length];
    this.sfx("ui_click", "ui");
    this.ui.result(`<span class="small9">관전 중: <b>${this._watch.name}</b> <span class="dim">(상호작용으로 전환)</span></span>`, 1500);
  }

  // ---- hints (data-driven; a hint shows once per save) ----
  hint(id) {
    const h = HINTS[id]; if (!h || !this.G || (h.host && this.isClient)) return;
    this.G.hints ||= {};
    if (this.G.hints[id] || (h.maxDay && this.G.day > h.maxDay) || this.settings?.hints === false) return;
    this.G.hints[id] = 1;
    this.ui.log(`<span class="hint">도움말 — ${h.text}</span>`);
  }
}
