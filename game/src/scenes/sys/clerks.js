// Clerks (사무직): spawning, the department clerk benefits, the department-wipe penalty (all original rules; numbers from
// the Korean wiki). The clerk itself is scenes/clerk.js.
import { randomLook } from "../../game/sprites.js";
import { RISK_LV } from "../../game/rules.js";
import { FLOORS, DEPTS, IDLE_F, CLERK_BENEFIT, CLERKS_PER_DEPT } from "../layout.js";
import { ClerkAgent, clerkData } from "../clerk.js";

export class Clerks {
  spawnClerks(only = null) {
    if (this.isClient) return;
    if (only == null) { (this.clerks || []).forEach((c) => c.destroy()); this.clerks = []; }
    const edu = this.deptLevel?.(3, "clerkEdu") > 0;
    for (let f = 0; f < FLOORS; f++) {
      if ((only != null && f !== only) || !this.floorUnlocked(f)) continue;
      const spots = IDLE_F(f);
      for (let n = 0; n < CLERKS_PER_DEPT; n++) {
        const spot = { x: spots[n % spots.length].x + (n - 2) * 6, y: spots[n % spots.length].y + 4 };
        const m = clerkData(f, n, null, edu); m.look = this.clerkLook(m.lookIdx);
        this.clerks.push(new ClerkAgent(this, m, spot));
      }
    }
    this.refreshClerkBuffs();
  }
  clerkLook(i) { (this._clerkLooks ||= []); return (this._clerkLooks[i] ||= randomLook()); }
  clerksOf(f) { return (this.clerks || []).filter((c) => c.m.dept === f); }
  clerkSpot(c) {
    const f = c.m.dept, r = Math.random();
    return this.randomPointIn(r < 0.55 ? `main@${f}` : r < 0.8 ? `corridor@${f}` : `ctrl@${f}`);
  }
  // benefit level from the clerks alive and sane: 5 → III, 3~4 → II, 1~2 → I, none → X (original tiers)
  clerkTier(f) {
    if (this.isClient) return this.G?.floors?.[f]?.clerkTier ?? 0;
    const n = this.clerksOf(f).filter((c) => c.alive && !c.panic).length;
    return n >= 5 ? 3 : n >= 3 ? 2 : n >= 1 ? 1 : 0;
  }
  clerkCount(f) { return this.isClient ? this.G?.floors?.[f]?.clerks ?? 0 : this.clerksOf(f).filter((c) => c.alive).length; }
  clerkBenefit(f) { const B = CLERK_BENEFIT[f], t = this.clerkTier(f); return B && t ? { ...B, v: B.vals[t - 1], tier: t } : null; }
  // the benefits apply to every agent (effects with src "clerk"); 안전팀 (recovery) is read by regenHeal
  refreshClerkBuffs() {
    if (!this.G || this.isClient) return;
    const fx = [];
    for (let f = 0; f < FLOORS; f++) { const b = this.floorUnlocked(f) && this.clerkBenefit(f); if (b?.fx) fx.push(...b.fx(b.v)); }
    const sig = JSON.stringify(fx); if (sig === this._clerkSig) return; this._clerkSig = sig;
    for (const m of [this.G.employee, ...this.G.staff, ...Object.values(this.G.guests || {})]) m.effects = [...(m.effects || []).filter((x) => x.src !== "clerk"), ...fx.map((x) => ({ ...x, src: "clerk" }))];
    this._rosterSig = null; this.ui?.renderHud?.();
  }
  recoveryMul() { const b = this.floorUnlocked(2) && this.clerkBenefit(2); return 1 + (b?.recovery ? b.v / 100 : 0); }
  // clerk fear (original): they panic almost at once when meeting a TETH or higher abnormality; 환상체 대응 매뉴얼 lets
  // them stand up to WAW (then the normal fear table applies)
  clerkFearPanics(D) { const lv = RISK_LV[D.risk] || 1; return this.infoLevel("manual") > 0 ? lv >= 5 : lv >= 2; }
  // one pistol shot (fan rule: may miss): muzzle flash, a tracer, a hit spark
  clerkShoot(c, br, G) {
    this.sfx("swing", "sfx", 0.25);
    const f = br.x >= c.x ? 1 : -1, mx = c.x + f * 6, my = c.y - 8, hit = Math.random() < G.acc;
    this.playFx("shot", mx, my, { flip: f < 0, depth: c.y + 1 });
    const tx = br.x - f * 3 + (hit ? 0 : (Math.random() - 0.5) * 10), ty = br.y - (hit ? 10 : 14 + Math.random() * 6);
    if (this.visibleToMe(c) || this.visibleToMe(br)) {
      const g = this.add.graphics().setDepth(Math.max(c.y, br.y) + 3);
      g.lineStyle(1, 0xffe08a, 0.9).lineBetween(mx + f * 3, my, tx, ty);
      this.tweens.add({ targets: g, alpha: 0, duration: 90, onComplete: () => g.destroy() });
    }
    if (!hit) return;
    this.playFx("hit", tx, ty, { v: "RED", flip: f < 0 });
    br.hit(G.dmg[0] + Math.floor(Math.random() * (G.dmg[1] - G.dmg[0] + 1)), "RED", c);
  }
  onClerkPanic(c) {
    this.tally("panic", c.m, "clerk"); this.hint("clerk");
    if (this.visibleToMe(c)) this.ui.log(`사무직 ${c.name}이(가) 공포에 질려 헤매기 시작했다.`, "dim");
    this.refreshClerkBuffs();
  }
  onClerkRecover(c) { this.refreshClerkBuffs(); }
  // all agents of a department dead → its clerks kill themselves and its abnormalities' success rate halves (original)
  checkDeptWipe(f) {
    if (f == null || this.isClient || this.wiped?.has(f) || !this.floorUnlocked(f)) return;
    const members = this.deptMembers(f); if (!members.length) return;
    const alive = members.some(({ key, m }) => key === "me" ? !this.state.dead : key.startsWith("g:") ? this.guestByChar?.(key.slice(2))?.alive : this.agentOf(key)?.alive);
    if (alive) return;
    (this.wiped ||= new Set()).add(f);
    for (const u of this.units) if (u.slot.floor === f) u.wiped = true;
    this.ui.log(`<b>${DEPTS[f].name} 전멸</b> — 사무직 전원이 스스로 목숨을 끊었다. 오늘 이 부서 환상체의 작업 성공률이 절반이 됩니다.`, "bad");
    for (const c of this.clerksOf(f)) if (c.alive) this.time.delayedCall(300 + Math.random() * 900, () => { if (c.alive) { c.hp = 0; c.die(); } });
  }
  clerkDied(c) { this.refreshClerkBuffs(); }
}
