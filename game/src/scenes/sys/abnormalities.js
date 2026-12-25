// Abnormality rules: entering/finishing works, breaches and suppression, the tool abnormality.
// Mixed into FacilityScene (see scenes/mixin.js); `this` is the scene.
import Phaser from "phaser";
import { Minigame, pickPhrase, START_PHRASE } from "../../ui/minigame.js";
import { newGame, loadGame, saveGame, clearGame, loadSettings, saveSettings, randomName } from "../../game/save.js";
import { drawEmployee, previewURL, randomLook } from "../../game/sprites.js";
import { Agent } from "../staff.js";
import { Breacher } from "../breach.js";
import { T, MAP, UNIT_SLOTS, SPAWN, END_TERM, areaOf, randomPointIn, pathTo, FLOORS, FLOOR_H, DEPTS, ELEVATORS, FLOOR_RECT, MAIN_F, CTRL_F, IDLE_F, REGEN_POS,
  floorOf, isToolSlot, randomSpotOnFloor, FLOOR_UP, CMD_UP, INFO_UP, upTable, unitOfArea, DEPT_BUFF, LEADER_MULT, deptCapBase, canSee, sightPolygon } from "../layout.js";
import { setSpeed, getSpeed, setBackgroundKeep } from "../../game/clock.js";
import { employeeSight, abnoSight } from "../../game/sight.js";
import { ABNOS, EXTRACT_POOL, GIFT_DEFS } from "../../data/abnos.js";
import {
  WORKS, WEAPONS, SUITS, RESULT_KO, RISK_LV, maxHp, maxSp, successRate, tickMs, obsLevel, resultOf, statGain,
  damageTaken, moveSpeed, attackCd, panicType, PANIC, quotaFor, meltdownMax, rankOf, rankNum, meetsReq,
  STATS, rankIndex, workDifficulty, SKILL_BONUS, MELTDOWN_RATE, MELTDOWN_DMG, MELTDOWN_BONUS_PE, lobBase, dayGrade,
  HIRE_COST, CUSTOM_COST, DEPT_MAX, LEVEL_MIN, levelUpCost, eff, lvOf, ranksOf, RANKS, BREACH_PENALTY, giftDef, perksOf, egoUnlockLevel,
} from "../../game/rules.js";
import { REGEN_MS, REGEN_AMOUNT, MELTDOWN_MS, LOCKDOWN_MS, AUTO_DELAY, HEART_MIN_MS, SFX, inRect, ROMAN, FXDEF, HIT_TYPES, AURAS } from "../consts.js";

export class Abnormalities {
  // ================= abnormality abilities =================
  // called when a worker reaches the unit; returns true if the worker died on entry (the work still counts)
  onEnterUnit(u, who, workId) {
    const e = who === "me" ? this.G.employee : who.m, name = who === "me" ? "" : `${who.name} `;
    this.applyFear(who, u.data, `u${u.i}:${Math.round(this.time.now)}`);   // every time one walks in and faces it (original)
    const killed = (why, reason) => {
      u.cd = this.time.now + (u.data.work_cooldown_ms || 10000);
      this.dayStats.works++;
      this.ui.log(`<b>${name}${why}</b>`, "bad");
      if (who === "me") { this.state.working = false; this.state.unit = null; this.player.body.enable = true; this.die(reason); }
      else who.die();
      if (u.user === who) u.user = null;
      return true;
    };
    if (e.gifts?.hat === "armor" && workId === "attachment") return killed("— 부서져 가는 갑옷-01을 지닌 채 애착 작업을 하려다 목이 잘렸다.", "갑옷 조각을 지닌 채 애착 작업을 하려다 목이 잘려");
    if (u.data.special === "armor" && rankIndex(eff(e).fortitude) === 0) return killed("— 용기가 부족해 부서져 가는 갑옷에게 목이 잘렸다.", "용기가 부족해 부서져 가는 갑옷에게 목이 잘려");
    return false;
  }
  // called when a work ends (not interrupted)
  onWorkDone(u, who, workId, result, lines, pe = 0) {
    if (u.data.special === "radio") this.radioWorkDone(u, result, pe);
    const me = who === "me", e = me ? this.G.employee : who.m;
    // Crumbling Armor: any Repression work by a holder intensifies its piece; Repression on the armor grants it
    if (workId === "repression") {
      if (e.gifts?.hat === "armor") { const prev = e.armorStage || 0; e.armorStage = Math.min(3, prev + 1); if (e.armorStage !== prev) lines.push(`<span class="bad">오라가 거세졌다 — ${giftDef(e, "armor").name}</span>`); this.giftChanged(who); }
      else if (u.data.special === "armor") { e.gifts = { ...(e.gifts || {}), hat: "armor" }; e.armorStage = 0; lines.push('<span class="amber">E.G.O GIFT \'북돋아진 용기\' — 파란 오라가 피어오른다. 갑옷이 지켜 주는 느낌이 든다.</span>'); this.giftChanged(who); }
    }
    // Spider Bud: Prudence I or Insight work → cocooned
    if (u.data.special === "spider") {
      if (u.cocoons) { this.dayEnergy = Math.min(this.quota(), this.dayEnergy + u.cocoons); lines.push(`고치 ${u.cocoons}개가 PE-박스 ${u.cocoons}개를 더 만들었다.`); }
      if (workId === "insight" || rankIndex(eff(e).prudence) === 0) {
        if (u.cocoons < 5) { u.cocoons++; this.addCocoon(u); }   // at most 5 cocoons (Korean wiki)
        const why = workId === "insight" ? "통찰 작업 중 거미봉오리의 고치가 되었다." : "지혜가 낮아 새끼 거미를 밟았고, 거미봉오리의 고치가 되었다.";
        this.time.delayedCall(250, () => { this.ui.log(`<b>${me ? "" : `${who.name} `}— ${why}</b>`, "bad"); if (me) this.die("거미봉오리의 고치가 되어"); else who.die(); });
        return true;
      }
    }
    // Forsaken Murderer: Bad result lowers the Qliphoth counter; at 0 he escapes
    if (u.data.special === "murderer" && result === "bad") this.lowerQliphoth(u, 1, "작업 결과 나쁨");
    return false;
  }
  addCocoon(u) {
    const n = u.v.extras.filter((o) => o.texture?.key === "cocoon").length, sl = u.slot;
    const img = this.add.image(sl.rect.x1 + 18 + n * 11, sl.top ? sl.rect.y1 + 4 : sl.rect.y1 + 20, "cocoon").setOrigin(0.5, 0).setDepth(sl.abno.y - 3);
    u.v.extras.push(img);
  }
  lowerQliphoth(u, n, why) {
    if (u.qli == null || u.breach) return;
    u.qli = Math.max(0, u.qli - n);
    this.ui.log(`${u.data.name_ko} 클리포트 카운터 ${u.qli}/${u.data.qliphoth_max}${why ? ` (${why})` : ""}`, u.qli ? "dim" : "bad");
    this.hint("qli");
    if (u.qli <= 0) { if (u.data.special === "radio") this.radioStart(u); else this.startBreach(u); }
  }
  // a worker panicked mid-work (1.76 MHz: the counter drops — per its tip; the original has a bug that skips it)
  onWorkerPanic(u) { if (u?.data?.special === "radio") this.lowerQliphoth(u, 1, "작업 중 패닉"); }
  giftChanged(who) { if (who === "me") this.refreshLook(); else who.relook?.(); this.statsChanged(who); this._rosterSig = null; }

  // ================= breach / suppression =================
  startBreach(u) {
    if (u.breach || !u.data.breach) return;
    if (u.user && u.user !== "me") { if (u.user.state === "work") this.npcWorkInterrupted?.(u.user); }
    const br = new Breacher(this, u, u.data);
    u.breach = br; this.breachers.push(br); this.tally("breaches"); this.hint("breach");
    u.v.sprite.setVisible(false);
    if (u.melt) this.clearMeltdown(u, false);
    this.sfx("panic", "sfx", 0.9);
    if (this.settings.shake) { this.cameras.main.flash(300, 160, 20, 20); this.cameras.main.shake(300, 0.005); }
    this.ui.log(`<b>${u.data.name_ko} 탈출!</b> 무기로 공격해 진압하세요. NPC 직원도 진압에 나섭니다.`, "bad");
    this.ui.result(`<div class="big bad">환상체 탈출</div>${u.data.name_ko} (${u.data.risk})<br><span class="small9 dim">진압하지 못한 채 퇴근하면 LOB 포인트가 줄어듭니다.</span>`, 4500);
    this.refreshAlarm(); this.ui.renderHud();
  }
  // an NPC notices a breaching abnormality it can see (once engaged it keeps chasing it)
  breacherFor(ag) { return this.breachers.find((b) => b.alive && (!ag || (floorOf(b) === floorOf(ag) && this.sees(ag, b)))) || null; }
  breacherStrike(br, box) {
    const a = br.b.attack;
    this.playFx("slam", box.x, box.y + 2);
    for (const o of this.everyone()) {
      if (!o.alive || Math.abs(o.x - box.x) > box.w / 2 + 4 || Math.abs(o.y - box.y) > box.h / 2 + 6) continue;
      const amt = Phaser.Math.Between(a.min, a.max);
      if (o.isPlayer && this.state.working === "entering") continue;
      this.hitEmployee(o, a.type, amt, br.data.risk, false);
    }
  }
  npcHitBreacher(ag, br) { const w = WEAPONS[ag.m.weapon || "baton"]; this.sfx("swing", "sfx", 0.35); this.playFx("hit", br.x - Math.sign(br.x - ag.x) * 4, br.y - 10, { v: w.type, flip: br.x < ag.x }); br.hit(Phaser.Math.Between(...w.dmg), w.type, ag); this.attackPerks(ag); }
  // a suppressed abnormality collapses (sheet) and fades before it is back in its unit; guests play it locally
  breachCorpse(key, x, y, flip) {
    if (!key || !this.anims.exists(`${key}_defeat`)) return;
    const c = this.add.sprite(Math.round(x), Math.round(y + 3), key, 16).setOrigin(0.5, 1).setFlipX(flip).setDepth(y + 2);
    c.play(`${key}_defeat`);
    c.once("animationcomplete", () => this.tweens.add({ targets: c, alpha: 0, delay: 500, duration: 500, onComplete: () => c.destroy() }));
  }
  onBreacherDown(br, by) {
    const u = br.unit;
    this.playFx("suppress", br.x, br.y);
    this.breachCorpse(br.anim, br.x, br.y, br.facing < 0);
    br.destroy(); this.breachers = this.breachers.filter((b) => b !== br);
    u.breach = null; u.qli = u.data.qliphoth_max; u.v.sprite.setVisible(true);
    u.cd = this.time.now + 5000;
    this.sfx("extract");
    this.ui.log(`${u.data.name_ko} 진압 완료${by?.name ? ` — ${by.name}` : ""}. 격리실로 돌아갔다.`, "good");
    this.ui.result(`<div class="big good">진압 완료</div>${u.data.name_ko}`, 2500);
    for (const ag of this.npcs || []) if (ag.task?.kind === "fight" && ag.task.target === br) { ag.task = null; ag.goHome(); }
    this.refreshAlarm(); this.ui.renderHud();
  }
  refreshAlarm() { document.getElementById("stage").classList.toggle("alarm", this.units.some((u) => u.melt || u.radio) || this.breachers.some((b) => b.alive)); }

  // ================= tool: The Heart of Aspiration =================
  useHeart(who = "me") {
    if (this.isClient) return this.cmd("tool", { op: "use" });
    const u = this.units.find((x) => x.data?.special === "heart"); if (!u || this.heartHeld || !this.started) return;
    const e = who === "me" ? this.G.employee : who.m, name = who === "me" ? "" : `${who.name} `;
    if (e.gifts?.hat === "armor") {
      this.ui.log(`<b>${name}— 갑옷 조각을 지닌 채 도구를 쓰려다 목이 잘렸다.</b>`, "bad");
      if (who === "me") this.die("부서져 가는 갑옷에게 목이 잘려"); else who.die(); return;
    }
    e.effects = [...(e.effects || []).filter((f) => f.src !== "heart"), { stat: "fortitude", v: 10, src: "heart", day: 1 }, { sub: "atk", v: 10, src: "heart", day: 1 }];
    this.heartHeld = { who, since: this.time.now, attacked: false };
    this.caseCycle(u, false);
    this.statsChanged(who); if (who === "me") { e.hp = Math.min(maxHp(e), e.hp + 10); } else who.hp = Math.min(maxHp(e), who.hp + 10);
    this.sfx("extract");
    this.ui.log(`${name}열망하는 심장을 장착했다 — 체력·공격 속도 +10. 30초 안에 반납하거나 아무것도 공격하지 않으면 위험하다.`, "amber");
    this.ui.renderHud();
  }
  returnHeart(who = "me", quiet = false) {
    if (this.isClient && !quiet) return this.cmd("tool", { op: "return" });
    const h = this.heartHeld; if (!h || (who !== h.who && !quiet)) return;
    const e = h.who === "me" ? this.G.employee : h.who.m;
    e.effects = (e.effects || []).filter((f) => f.src !== "heart");
    this.heartHeld = null;
    const u = this.units.find((x) => x.data?.special === "heart"); if (u) this.caseCycle(u, true);
    this.statsChanged(h.who);
    if (quiet) return;
    const early = this.time.now - h.since < HEART_MIN_MS;
    if (early || !h.attacked) {
      this.ui.log(`<b>${h.who === "me" ? "" : `${h.who.name} `}— 심장을 너무 일찍, 혹은 아무것도 공격하지 않고 반납했다. 광란에 빠진다!</b>`, "bad");
      if (h.who === "me") this.startPanic("fortitude"); else h.who.startPanic?.("fortitude");
    } else this.ui.log("열망하는 심장을 반납했다.", "dim");
    this.ui.renderHud();
  }
  // the case opens, the tool is taken out (show=false) or put back (show=true), and it closes again
  caseCycle(u, show) {
    const v = u?.v; if (!v?.glass?.visible) { v?.sprite.setVisible(show); return; }
    v.glass.off("animationcomplete"); v.caseT?.remove();
    v.glass.play("case_open");
    v.glass.once("animationcomplete", () => {
      v.sprite.setVisible(show);
      v.caseT = this.time.delayedCall(450, () => v.glass.play("case_close"));
    });
    this.sfx("work_start", "sfx", 0.35);
  }
  markAttack(src) { const h = this.heartHeld; if (h && (h.who === src || (h.who === "me" && src?.isPlayer))) h.attacked = true; }

}
