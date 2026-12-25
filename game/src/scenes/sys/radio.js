// 1.76 MHz (original): no body — its counter moves with work results, and at 0 its noise corrupts hallways and small
// rooms one after another (from the nearest hallway, then across the department, then the next department), hurting
// everyone inside with 4~5 WHITE every 1~2 s, until the counter is back at its maximum. It can be worked on meanwhile.
// Zones are generic (rect + id) so other abnormalities that alter rooms can reuse them.
import { T, FLOORS, FLOOR_RECT, CTRL_F } from "../layout.js";

// original (Korean wiki): WHITE 4~5 every 1~2 s inside corrupted zones; the spread interval is a fan value
const SPREAD_MS = 12000, tickMs = () => 1000 + Math.random() * 1000, dmg = () => 4 + Math.floor(Math.random() * 2);
// corridor in three stretches + the office ("small room") on each floor
export function zoneRect(id) {
  const [k, fs] = id.split("@"), f = +fs, o = FLOOR_RECT(f).y1;
  if (k === "ctrl") return CTRL_F(f);
  const seg = [[1, 10.5], [10.5, 20.5], [20.5, 30]][+k.slice(4)];
  return { x1: seg[0] * T, x2: seg[1] * T, y1: 9 * T + o, y2: 13 * T + o };
}
const inRect = (p, r) => p.x > r.x1 && p.x < r.x2 && p.y > r.y1 && p.y < r.y2;

export class Radio {
  // spread order from a unit: its hallway stretch, the stretches outward (left first), its floor's office, then the
  // other open departments the same way
  radioOrder(u) {
    const f0 = u.slot.floor, s0 = u.slot.x < 10.5 * T ? 0 : u.slot.x < 20.5 * T ? 1 : 2, out = [];
    const floorOrder = (f, s) => { const segs = [s, s - 1, s + 1, s - 2, s + 2].filter((x) => x >= 0 && x <= 2); return [...segs.map((x) => `corr${x}@${f}`), `ctrl@${f}`]; };
    out.push(...floorOrder(f0, s0));
    for (let d = 1; d < FLOORS; d++) { const f = (f0 + d) % FLOORS; if (this.floorUnlocked(f)) out.push(...floorOrder(f, 1)); }
    return out;
  }
  radioActive() { return this.units.some((u) => u.radio); }
  radioStart(u) {
    if (u.radio) return;
    u.radio = { zones: [], order: this.radioOrder(u), next: this.time.now, tick: this.time.now + tickMs() };
    this.ui.log(`<b>${u.data.name_ko}</b> — 시설 곳곳의 감시 카메라에 잡음이 번지기 시작했다. 클리포트 카운터를 최대로 되돌리면 멈춥니다.`, "bad");
    this.sfx("panic", "sfx", 0.5); this.refreshAlarm();
  }
  radioStop(u, quiet) {
    if (!u.radio) return;
    u.radio = null; this.syncRadioZones();
    if (!quiet) this.ui.log(`<b>${u.data.name_ko}</b> — 카운터가 회복되자 잡음이 한순간에 걷혔다.`, "good");
    this.refreshAlarm();
  }
  // counter: raise (good result / full PE); reaching the maximum clears the corruption
  raiseQliphoth(u, n, why) {
    if (u.qli == null) return;
    const before = u.qli; u.qli = Math.min(u.data.qliphoth_max, u.qli + n);
    if (u.qli !== before) this.ui.log(`${u.data.name_ko} 클리포트 카운터 ${u.qli}/${u.data.qliphoth_max}${why ? ` (${why})` : ""}`, "good");
    if (u.radio && u.qli >= u.data.qliphoth_max) this.radioStop(u);
  }
  radioWorkDone(u, result, pe) {
    if (pe >= u.data.pe_box_max) return this.raiseQliphoth(u, 2, "PE-박스를 모두 채움");
    if (result === "good") return this.raiseQliphoth(u, 1, "작업 결과 좋음");
    if (Math.random() < (result === "bad" ? 0.8 : 0.4)) this.lowerQliphoth(u, 1, `작업 결과 ${result === "bad" ? "나쁨" : "보통"}`);
  }
  updateRadio(time) {
    for (const u of this.units) {
      const r = u.radio; if (!r) continue;
      if (time >= r.next && r.zones.length < r.order.length) {
        const id = r.order.find((z) => !r.zones.includes(z)); r.zones.push(id); r.next = time + SPREAD_MS;
        const z = zoneRect(id); this.playFx("radio_burst", (z.x1 + z.x2) / 2, (z.y1 + z.y2) / 2, { depth: 9002 });
        this.syncRadioZones();
      }
      if (time >= r.tick) {
        r.tick = time + tickMs();
        const rects = r.zones.map(zoneRect);
        for (const o of this.everyone()) if (o.alive && rects.some((z) => inRect(o, z))) this.hitEmployee(o, "WHITE", dmg(), u.data.risk, false);
      }
    }
  }
  radioZoneIds() { return [...new Set(this.units.flatMap((u) => u.radio?.zones || []))]; }
  // overlays: the PixelFX interference tile over each corrupted zone (host and guests)
  syncRadioZones(ids = this.radioZoneIds()) {
    this.radioFx ||= new Map();
    for (const [id, ts] of this.radioFx) if (!ids.includes(id)) { ts.destroy(); this.radioFx.delete(id); }
    for (const id of ids) if (!this.radioFx.has(id)) {
      const z = zoneRect(id);
      this.radioFx.set(id, this.add.tileSprite(z.x1, z.y1, z.x2 - z.x1, z.y2 - z.y1, "fx_radio_tile", 0).setOrigin(0).setAlpha(0.45).setDepth(-4));
    }
  }
  animRadioZones(time) {
    if (!this.radioFx?.size) return;
    const fr = Math.floor(time / 83) % 8;
    for (const ts of this.radioFx.values()) ts.setFrame(fr);
  }
  clearRadio() { for (const u of this.units || []) u.radio = null; this.syncRadioZones([]); }
}
