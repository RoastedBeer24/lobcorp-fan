// Abnormality selection (original): rolled at day end for the next day from data/extraction.js (doors × risk odds,
// tool days, two-pick days, day exclusions). Every player votes per selection; the host's "next day" applies them in order.
// Cards show only the subject number and a short line unless the abnormality's basic information is known (original).
import Phaser from "phaser";
import { ABNOS, EXTRACT_POOL } from "../../data/abnos.js";
import { selectionOf } from "../../data/extraction.js";
import { isToolSlot } from "../layout.js";

const rollRisk = (door) => {
  const ent = Object.entries(door).filter(([, w]) => w > 0), sum = ent.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * sum;
  for (const [k, w] of ent) { if ((r -= w) < 0) return k; }
  return ent[ent.length - 1]?.[0] || null;
};

export class Extraction {
  freeSlotCount(tool) { return this.G.units.filter((x, i) => x === null && this.floorUnlocked(Math.floor(i / 4)) && isToolSlot(i) === tool).length; }
  // selections for the start of `day`: [{ kind: "normal" | "tool", cands: [id…] }]
  rollSelection(day) {
    const sel = selectionOf(day), taken = new Set(this.G.units.filter(Boolean)), rounds = [], room = { normal: this.freeSlotCount(false), tool: this.freeSlotCount(true) };
    for (const kind of sel.picks) {
      if (room[kind]-- <= 0) continue;
      const tool = kind === "tool";
      const avail = (strict) => EXTRACT_POOL.filter((id) => ABNOS[id] && !taken.has(id) && !!ABNOS[id].tool === tool && !(strict && sel.exclude?.includes(ABNOS[id].name_en)));
      let pool = avail(true); if (!pool.length) pool = avail(false);   // fan rule: the day's exclusions give way while the pool is small
      const cands = [];
      for (const door of sel.doors) {
        const left = pool.filter((id) => !cands.includes(id)); if (!left.length) break;
        const first = rollRisk(door), order = [first, ...Object.keys(door).filter((r) => r !== first).sort((a, b) => door[b] - door[a])];
        let pick = null;
        for (const r of order) { const p = left.filter((id) => ABNOS[id].risk === r); if (p.length) { pick = Phaser.Utils.Array.GetRandom(p); break; } }
        cands.push(pick || Phaser.Utils.Array.GetRandom(left));   // fan rule: nothing of the door's levels left → any level
      }
      if (!cands.length) continue;
      cands.forEach((id) => taken.add(id));
      rounds.push({ kind, cands });
    }
    return rounds;
  }
  // what a selection card may show (sent to guests as-is)
  extractCard(id) {
    const a = ABNOS[id], known = !!this.G.abno?.[id]?.info?.basic;
    return { id, code: a.code, line: a.extract_line || "", known, name: known ? a.name_ko : null, sprite: known ? a.portrait || a.sprite : null, risk: known ? a.risk : null, tool: !!a.tool };
  }
  selectionView() { return (this.voteRounds || []).map((r) => ({ kind: r.kind, cards: r.cands.map((id) => this.extractCard(id)) })); }

  // ---- voting ----
  castVote(voter, round, id) {
    const r = this.voteRounds?.[round]; if (!r?.cands.includes(id)) return;
    (this.votes[voter] ||= {})[round] = id;
    this.voteChanged?.();
  }
  voteTally() {
    return (this.voteRounds || []).map((r, i) => {
      const t = Object.fromEntries(r.cands.map((id) => [id, 0]));
      for (const v of Object.values(this.votes || {})) if (v?.[i] in t) t[v[i]]++;
      return t;
    });
  }
  // the winners in order (ties at random; a later selection never repeats an earlier winner)
  applySelection() {
    const tallies = this.voteTally(), placed = [];
    (this.voteRounds || []).forEach((r, i) => {
      const t = tallies[i], ids = r.cands.filter((id) => !placed.includes(id)); if (!ids.length) return;
      const top = Math.max(...ids.map((id) => t[id] || 0)), pickId = Phaser.Utils.Array.GetRandom(ids.filter((id) => (t[id] || 0) === top));
      const slot = this.freeSlot(!!ABNOS[pickId].tool);
      if (slot >= 0) { this.G.units[slot] = pickId; this.ensureAbnoState(pickId); placed.push(pickId); }
    });
    this.voteRounds = null; this.votes = {};
    return placed;
  }
}
