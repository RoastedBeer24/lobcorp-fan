// Abnormality effects that sit on a person (Fairy Festival's care) and the Old Faith and Promise tool.
import { maxHp, WEAPONS, FAITH_BOOST } from "../../game/rules.js";
import { FAITH, faithLevel, faithCost } from "../../abnos/faith.js";

const FAIRY_MS = 8000, FAIRY_TICK = 1000;
export class ToolsFx {
  // ---- Fairy Festival: fairies heal 10% max HP per second for 8 s ----
  fairyKey(who) { return who === "me" ? "me" : this.personKey(who); }
  giveFairies(who, u) {
    (this.fairies ||= new Map()).set(this.fairyKey(who), { key: this.fairyKey(who), who, unit: u, until: this.time.now + FAIRY_MS, next: this.time.now + FAIRY_TICK });
    this.ui.log(`${who === "me" ? "" : `${who.name} `}— 작은 요정들이 곁을 맴돌기 시작했다. (8초 동안 다른 격리실에 들어가지 말 것)`, "amber");
  }
  fairyOf(who) { const f = this.fairies?.get(this.fairyKey(who)); return f && f.until > this.time.now ? f : null; }
  updateFairies(time) {
    if (!this.fairies?.size) return;
    for (const [k, f] of this.fairies) {
      if (time > f.until) { this.fairies.delete(k); continue; }
      if (time >= f.next) {
        f.next += FAIRY_TICK;
        if (f.who === "me") { if (!this.state.dead) { const e = this.G.employee; this.heal(Math.round(maxHp(e) * 0.1), 0); } }
        else if (f.who.alive) f.who.heal(Math.round(maxHp(f.who.m) * 0.1), 0);
      }
    }
  }
  fairyOn(holder) { return holder === this ? !!this.fairyOf("me") : !!(holder?.m && this.fairyOf(holder)); }
  // looping PixelFX status/lc-fairies over whoever is under the fairies' care
  syncFairyFx(holder, on, x, y, depth) {
    if (!on) { holder.fairyFx?.setVisible(false); return; }
    if (!holder.fairyFx) holder.fairyFx = this.add.sprite(x, y, "fx_fairies").setOrigin(13 / 26, 20 / 22).play("fx_fairies");
    holder.fairyFx.setVisible(true).setPosition(x, y).setDepth(depth);
  }
  // ---- Old Faith and Promise: bet the weapon you hold ----
  faithState(m) { const lv = faithLevel(m); return { lv, max: lv >= 4, row: FAITH[Math.min(4, lv)], cost: faithCost(this, Math.min(4, lv)), mul: FAITH_BOOST[lv] }; }
  useFaith(who = "me") {
    if (this.isClient) return this.cmd("tool", { op: "faith" });
    const me = who === "me", m = me ? this.G.employee : who.m;
    if (this.faithBusy) return;
    if (!m.weapon || m.weapon === "baton") return this.ui.log("제압봉은 맡길 수 없습니다. E.G.O 무기를 들고 오세요.", "dim");
    const st = this.faithState(m); if (st.max) return this.ui.log("이 무기는 오늘 이미 네 번 강화되었습니다.", "dim");
    if (this.dayEnergy < st.cost) return this.ui.log(`에너지가 부족합니다 (필요 ${st.cost}).`, "bad");
    this.dayEnergy -= st.cost; this.faithBusy = true; this.ui.renderHud();
    const wid = m.weapon, wname = WEAPONS[wid].name;
    this.ui.log(`${me ? "" : `${m.name} `}— '${wname}'을(를) 구슬 속에 맡겼다. (에너지 −${st.cost}, 성공 확률 ${Math.round(st.row.chance * 100)}%)`, "dim");
    this.sfx("work_start", "sfx", 0.5);
    this.time.delayedCall(2000, () => {
      this.faithBusy = false;
      if (m.weapon !== wid) return;
      const ok = Math.random() < st.row.chance, orb = this.units.find((x) => x.data?.special === "faith")?.slot.abno;
      if (orb) this.playFx("faith", orb.x, orb.y - 2, { v: ok ? "gold" : "black", depth: orb.y + 10 });   // PixelFX impacts/lc-faith
      if (ok) {
        m.weaponBoost = { weapon: wid, lv: st.lv + 1 };
        this.sfx("result_good"); this.ui.log(`<b class="good">구슬이 황금빛으로 빛난다!</b> '${wname}' 공격력 ×${FAITH_BOOST[st.lv + 1]} (오늘 하루)`, "good");
      } else {
        this.G.stock.weapons[wid] = Math.max(0, (this.G.stock.weapons[wid] || 0) - 1); m.weapon = "baton"; delete m.weaponBoost;
        this.keepFaithLoss(me ? "me" : m.id, wid);
        this.sfx("result_bad"); this.ui.log(`<b class="bad">구슬이 새까맣게 물들었다…</b> '${wname}'을(를) 잃었다. 하루를 다시 시작해도 돌아오지 않습니다.`, "bad");
      }
      if (me) this.refreshLook(); else this.agentOf(m.id)?.relook();
      this._rosterSig = null; this.save(); this.ui.renderHud();
    });
  }
  // original: a weapon destroyed here stays destroyed even after a retry — write the loss into the day's snapshot too
  keepFaithLoss(who, wid) {
    try {
      const snap = JSON.parse(this.daySnapshot), m = who === "me" ? snap.employee : snap.staff.find((x) => x.id === who);
      snap.stock.weapons[wid] = Math.max(0, (snap.stock.weapons[wid] || 0) - 1); if (m && m.weapon === wid) m.weapon = "baton";
      this.daySnapshot = JSON.stringify(snap);
    } catch { /* no snapshot */ }
  }
  clearDayBoosts() { for (const m of [this.G.employee, ...this.G.staff, ...Object.values(this.G.guests || {})]) delete m.weaponBoost; this.fairies?.clear(); }
}
