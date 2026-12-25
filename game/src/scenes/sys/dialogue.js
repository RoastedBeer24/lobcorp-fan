// Dialogue (fan): employees talk — built-in lines (data/dialogue.js) always, Claude-written lines when a key is set
// (sys/ai-dialogue.js). Speech is heard only within hearing range: a line shows as a bubble (and in the log) only for
// a player who can hear the speaker, and colleagues in range remember what they heard. The host decides every line
// and sends it to guests ("say"), who show it only if their own character hears it.
// Mixed into FacilityScene (see scenes/mixin.js); `this` is the scene.
import { SCENES, REPLIES, CLERK } from "../../data/dialogue.js";
import { WORKS } from "../../game/rules.js";
import { floorOf, areaOf, DEPTS } from "../layout.js";

export const HEAR = 90;          // px: hearing range in the same room (a third less through a doorway)
const MEM_MAX = 12, RECENT = 180000, SCENE_CD = 300000;
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? "");

export class Dialogue {
  // ---- who hears whom ----
  hearsAt(lx, ly, sx, sy) {
    if (floorOf({ x: lx, y: ly }) !== floorOf({ x: sx, y: sy })) return false;
    const d = Math.hypot(lx - sx, ly - sy);
    return areaOf({ x: lx, y: ly }) === areaOf({ x: sx, y: sy }) ? d <= HEAR : d <= HEAR * 0.66;
  }
  iHear(o) { const me = this.player; return !!me && (o === this.playerTarget?.() || this.hearsAt(me.x, me.y, o.x, o.y)); }
  // the key a guest uses for this person (its roster id)
  rosterKey(o) { return o.isPlayer ? "h" : o.isGuest || o.peer ? `g${o.m.id}` : `n${o.id}`; }

  // ---- memory (host): what each person saw, did and heard lately ----
  remember(o, kind, data = {}) {
    if (this.isClient || !o) return;
    const k = this.personKey(o); (this._mem ||= new Map());
    const list = this._mem.get(k) || []; list.push({ kind, at: this.time.now, ...data }); while (list.length > MEM_MAX) list.shift();
    this._mem.set(k, list);
  }
  memOf(o) { return (this._mem?.get(this.personKey(o)) || []).filter((e) => this.time.now - e.at < RECENT * 3); }
  recentEvent(o) {
    const order = ["death", "breach", "panic", "work_bad", "work_good"], m = this.memOf(o).filter((e) => this.time.now - e.at < RECENT);
    for (const k of order) { const e = [...m].reverse().find((x) => x.kind === k); if (e) return e; }
    return null;
  }

  // ---- speech ----
  // one line from o: a bubble over o for the players who hear it, the same line in their log; listeners remember it
  say(o, text, opts = {}) {
    if (!o || !text) return;
    if (!this.isClient) {
      for (const l of this.everyone()) if (l !== o && l.alive && this.hearsAt(l.x, l.y, o.x, o.y)) this.remember(l, "heard", { from: o.name, text });
      if (this.guestMap?.size) this.net?.broadcast({ t: "say", k: this.rosterKey(o), text: String(text).slice(0, 140), c: !!opts.clerk });
    }
    this.showSay(o, text, opts);
  }
  showSay(o, text, opts = {}) {
    if (!this.iHear(o)) return;
    this.bubble(o, text);
    const nm = o.isPlayer ? this.G?.employee?.name : o.name;
    this.ui.log(`<span class="flavor">${opts.clerk ? "사무직 " : ""}${nm}: “${String(text).replace(/[<>&]/g, "")}”</span>`);
  }
  // guests: a line from the host
  onSayMsg(d) {
    const o = d.k === `g${this.myChar?.id}` ? this.playerTarget() : this.puppets?.get(d.k);
    if (o) this.showSay(o, d.text, { clerk: d.c });
  }
  bubble(o, text) {
    (this._bubbles ||= new Map());
    const key = o.isPlayer ? "me" : this.personKey(o), old = this._bubbles.get(key); if (old) old.t.destroy();
    const t = this.add.text(0, 0, String(text), { fontFamily: "Galmuri9", fontSize: "8px", color: "#1a1420", backgroundColor: "#f4f1e8", padding: { x: 3, y: 2 }, wordWrap: { width: 96, useAdvancedWrap: true }, align: "center" })
      .setOrigin(0.5, 1).setDepth(10004).setResolution(2);
    this._bubbles.set(key, { t, o, until: this.time.now + 1800 + String(text).length * 70 });
    this.placeBubbles();
  }
  placeBubbles() {
    if (!this._bubbles) return;
    const now = this.time.now, placed = [];
    for (const [k, b] of this._bubbles) {
      const gone = now > b.until || b.o.alive === false;
      if (gone) { b.t.destroy(); this._bubbles.delete(k); continue; }
      // stack above any bubble already placed that it would overlap (speakers standing side by side)
      const w = b.t.width, h = b.t.height, x = Math.round(b.o.x); let y = Math.round(b.o.y - 22);
      for (let moved = true; moved;) { moved = false; for (const r of placed) if (Math.abs(r.x - x) < (r.w + w) / 2 && y > r.y - r.h - 1 && y - h < r.y) { y = r.y - r.h - 2; moved = true; } }
      placed.push({ x, y, w, h });
      b.t.setPosition(x, y).setAlpha(Math.min(1, (b.until - now) / 300));
    }
  }
  // ---- colleagues chatting on their own (a hook from the idle life in staff.js) ----
  sceneMood(a, b) {
    const ev = this.recentEvent(a) || this.recentEvent(b);
    if (ev) return { tag: ev.kind, ev };
    if (this.dayEnergy >= this.quota?.() * 0.8 && this.dayEnergy < this.quota?.()) return { tag: "quota" };
    if (this.time.now - (this.dayBegunAt || 0) < 60000) return { tag: "morning" };
    if ([a, b].some((x) => x.sp < (x.m.stats?.prudence || 20) * 0.5)) return { tag: "tired" };
    if (b.m.hiredDay === this.G.day || a.m.hiredDay === this.G.day) return { tag: "newbie" };
    if ([a, b].every((x) => this.G.day - (x.m.hiredDay ?? this.G.day) >= 7)) return { tag: "veteran" };
    return { tag: "idle" };
  }
  onIdleChat(a, b) {
    if (this.isClient || a.isClerk || b.isClerk) return;   // clerks keep to themselves
    if (this.aiChat?.(a, b)) return;                       // Claude writes the scene when a key is set
    this.builtinScene(a, b);
  }
  builtinScene(a, b) {
    if (![a, b].every((x) => x.alive && !x.panic)) return;
    const { tag, ev } = this.sceneMood(a, b), now = this.time.now;
    (this._sceneUsed ||= new Map());
    let pool = SCENES.filter((s) => s.when.includes(tag) && now - (this._sceneUsed.get(s.id) || -1e12) > SCENE_CD);
    if (!pool.length) pool = SCENES.filter((s) => s.when.includes("idle") && now - (this._sceneUsed.get(s.id) || -1e12) > SCENE_CD);
    if (!pool.length) return;
    const sc = pick(pool); this._sceneUsed.set(sc.id, now);
    const vars = { a: a.name, b: b.name, abno: ev?.abno || "환상체", dead: ev?.name || "그 사람", dept: DEPTS[a.m.dept ?? 0]?.name || "부서" };
    this.playScene(a, b, sc.lines.map(([who, line]) => [who === "a" ? a : b, fill(line, vars)]));
  }
  // lines one after another, as long as both are still standing there
  playScene(a, b, lines) {
    let i = 0, total = 1200;
    for (const [, l] of lines) total += 1600 + l.length * 60;
    for (const x of [a, b]) { if (x.chat) x.chat.until = Math.max(x.chat.until, this.time.now + total); x.idleUntil = Math.max(x.idleUntil || 0, this.time.now + total); }
    const next = () => {
      if (i >= lines.length) return;
      if (![a, b].every((x) => x.alive && !x.panic && !x.task && x.state !== "work")) return;
      const [who, line] = lines[i++];
      this.say(who, line);
      this.time.delayedCall(1600 + line.length * 60, next);
    };
    this.time.delayedCall(700, next);
  }

  // ---- talking to an employee (player or guest) ----
  // targets near me: NPCs and clerks (host) or their puppets (guest)
  talkTargets() {
    if (this.isClient) return [...(this.puppets?.values() || [])].filter((p) => (p.kind === "npc" || p.kind === "clerk") && p.alive !== false);
    return this.agents.filter((a) => !a.peer && a.alive);
  }
  // the reply to a topic, from built-in lines (or Claude, when a key is set — sys/ai-dialogue.js)
  builtinReply(ag, topic, askerName) {
    const ev = this.recentEvent(ag), shaken = ev && ["death", "breach", "panic"].includes(ev.kind) || !!ag.panic;
    const low = ag.sp < (ag.m.stats?.prudence || 20) * 0.5, mood = shaken ? "shaken" : low ? "low" : "ok";
    if (ag.isClerk) return pick(shaken ? CLERK.shaken : CLERK[topic] || CLERK.greet);
    const vars = { me: askerName, abno: ev?.abno || "", dead: ev?.name || "", pref: "" };
    if (topic === "abno") {
      const u = this.units.find((x) => x.data && !x.data.tool && x.slot.floor === (ag.m.dept ?? 0) && x.st?.info) || this.units.find((x) => x.data && !x.data.tool);
      if (u) {
        const known = WORKS.filter((w) => u.st.info.pref[w.id]).map((w) => ({ w, r: this.workRate(ag.m, u, w.id).rate })).sort((p, q) => q.r - p.r)[0];
        vars.abno = u.data.name_ko;
        if (known) { vars.pref = known.w.ko; return fill(pick(REPLIES.abno.known), vars); }
      }
      return fill(pick(REPLIES.abno.unknown), vars);
    }
    if (topic === "recent") return fill(pick(REPLIES.recent[ev?.kind] || REPLIES.recent.none), vars);
    const t = REPLIES[topic] || REPLIES.greet;
    return fill(pick(t[mood] || t.ok), vars);
  }
  // host: someone (the player "me", or a GuestAgent) talks to an employee; returns the reply line
  async talkTo(ag, topic, asker = "me", freeText = null) {
    if (this.isClient || !ag?.alive) return null;
    const askerO = asker === "me" ? this.playerTarget() : asker, askerName = asker === "me" ? this.G.employee.name : asker.name;
    // they stop and face whoever talks to them for a little while
    if (!ag.task && ag.state !== "work" && !ag.panic) { if (ag.wandering) { ag.path = []; ag.onArrive = null; ag.wandering = false; ag.state = "idle"; } ag.idleUntil = this.time.now + 9000; ag.facing = askerO.x >= ag.x ? 1 : -1; ag.lookT = this.time.now + 9000; }
    const asked = freeText || { greet: "요즘 어때요?", abno: "환상체 얘기 좀 해 줄래요?", recent: "최근에 무슨 일 있었어요?", cheer: "힘내요. 같이 버텨요.", advice: "조언 하나만 해 줄래요?" }[topic] || "…";
    this.say(askerO, asked);
    this.remember(ag, "talked", { from: askerName, text: asked });
    let reply = null;
    if (this.aiReply) reply = await this.aiReply(ag, askerName, asked, asker);
    if (!reply) reply = this.builtinReply(ag, freeText ? "greet" : topic, askerName);
    if (ag.alive) this.time.delayedCall(500, () => this.say(ag, reply, { clerk: !!ag.isClerk }));
    return reply;
  }
}
