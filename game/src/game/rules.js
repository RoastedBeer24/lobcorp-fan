import { GIFT_DEFS } from "../data/abnos.js";
// Rules based on the original game's numbers (Lobotomy Corporation wiki). See docs/original_reference.md.
export const STATS = [
  { id: "fortitude",  ko: "용기", work: "instinct",   color: "#d8443c", sub: "최대 HP" },
  { id: "prudence",   ko: "지혜", work: "insight",    color: "#f4f1e8", sub: "최대 SP" },
  { id: "temperance", ko: "절제", work: "attachment", color: "#a070d8", sub: "성공률·작업속도" },
  { id: "justice",    ko: "정의", work: "repression", color: "#4fc8d0", sub: "공격·이동속도" },
];
export const WORKS = [
  { id: "instinct",   ko: "본능", stat: "fortitude" },
  { id: "insight",    ko: "통찰", stat: "prudence" },
  { id: "attachment", ko: "애착", stat: "temperance" },
  { id: "repression", ko: "억압", stat: "justice" },
];
export const RANKS = ["I", "II", "III", "IV", "V", "EX"];
export const PREF_KO = { veryhigh: "매우 높음", high: "높음", common: "보통", low: "낮음", verylow: "매우 낮음" };
export const RESULT_KO = { good: "좋음", normal: "보통", bad: "나쁨" };
export const RISK_LV = { ZAYIN: 1, TETH: 2, HE: 3, WAW: 4, ALEPH: 5 };

export const WEAPONS = {
  baton:     { name: "제압봉", risk: "ZAYIN", type: "RED", dmg: [4, 5], speed: "보통", range: "짧음", kind: "둔기", baseCd: 900, reach: 16, req: {} },
  penitence: { name: "참회", risk: "ZAYIN", type: "WHITE", dmg: [5, 7], speed: "보통", range: "짧음", kind: "둔기", baseCd: 900, reach: 16, req: {},
               special: "공격 시 5% 확률로 정신력 10 회복 (용기 II 이상)", perk: { req: { fortitude: 2 }, onAttack: { chance: 0.05, sp: 10 } } },
  redeyes:   { name: "적안", risk: "TETH", type: "RED", dmg: [7, 9], speed: "보통", range: "보통", kind: "둔기", baseCd: 1100, reach: 17, req: {},
               special: "용기 II 이상이면 진압 중 이동 속도 +2.5", perk: { req: { fortitude: 2 }, suppressMove: 2.5 } },
  regret:    { name: "후회", risk: "TETH", type: "RED", dmg: [12, 18], speed: "느림", range: "김", kind: "망치", baseCd: 1700, reach: 21, req: {} },
  wingbeat:  { name: "날갯짓", risk: "ZAYIN", type: "RED", dmg: [5, 7], speed: "보통", range: "짧음", kind: "둔기", baseCd: 900, reach: 16, req: {} },
  soda:      { name: "소다", risk: "ZAYIN", type: "RED", dmg: [1, 2], speed: "빠름", range: "김", kind: "권총", baseCd: 600, reach: 80, req: {} },
  pistol:    { name: "권총", risk: "ZAYIN", type: "RED", dmg: [2, 3], speed: "보통", range: "김", kind: "권총", baseCd: 900, reach: 90, req: {}, clerkOnly: true },
  // (the first TETH batch: original numbers, plain movesets — to be remade one by one as the user gives each its own kit)
  solitude:  { name: "외로움", risk: "TETH", type: "WHITE", dmg: [2, 3], speed: "매우 빠름", range: "김", kind: "권총", baseCd: 500, reach: 80, req: {} },
  expression: { name: "오늘의 표정", risk: "TETH", type: "BLACK", dmg: [2, 3], speed: "매우 빠름", range: "김", kind: "권총", baseCd: 500, reach: 80, req: {} },
  wedge:     { name: "비명쐐기", risk: "HE", type: "WHITE", dmg: [7, 14], speed: "보통", range: "매우 김", kind: "석궁", baseCd: 1100, reach: 150, req: { prudence: 2 } },
  horn:      { name: "뿔", risk: "TETH", type: "RED", dmg: [5, 9], speed: "빠름", range: "보통", kind: "창", baseCd: 750, reach: 22, req: {} },
  wrist:     { name: "손목긋개", risk: "TETH", type: "WHITE", dmg: [2, 3], speed: "매우 빠름", range: "매우 짧음", kind: "단검", baseCd: 500, reach: 13, req: {} },
  cherry:    { name: "벚꽃", risk: "TETH", type: "WHITE", dmg: [1, 2], speed: "매우 빠름", range: "김", kind: "부채", baseCd: 500, reach: 80, req: {} },
  match:     { name: "4번째 성냥불", risk: "TETH", type: "RED", dmg: [20, 30], speed: "매우 느림", range: "김", kind: "대포", baseCd: 2000, reach: 110, req: {} },
  fragment:  { name: "어딘가의 조각", risk: "TETH", type: "BLACK", dmg: [5, 9], speed: "빠름", range: "보통", kind: "창", baseCd: 750, reach: 22, req: {} },
  beak:      { name: "부리", risk: "TETH", type: "RED", dmg: [2, 3], speed: "매우 빠름", range: "김", kind: "권총", baseCd: 500, reach: 90, req: {} },
  cute:      { name: "너무 귀여워!!!", risk: "TETH", type: "RED", dmg: [4, 6], speed: "보통", range: "매우 짧음", kind: "권갑", baseCd: 900, reach: 13, req: {} },
  dream:     { name: "황홀한 꿈", risk: "TETH", type: "WHITE", dmg: [1, 2], speed: "매우 빠름", range: "김", kind: "지팡이", baseCd: 500, reach: 85, req: {} },
  lantern:   { name: "초롱", risk: "TETH", type: "BLACK", dmg: [12, 18], speed: "느림", range: "김", kind: "망치", baseCd: 1700, reach: 21, req: {} },
  // (HE: original numbers; what the original gives a weapon beyond its numbers is in its moveset)
  logging:   { name: "벌목", risk: "HE", type: "RED", dmg: [15, 21], speed: "느림", range: "보통", kind: "도끼", baseCd: 1700, reach: 21, req: { temperance: 2 } },
  grinder:   { name: "분쇄기 Mk4", risk: "HE", type: "RED", dmg: [1, 3], speed: "빠름", range: "보통", kind: "분쇄기", baseCd: 750, reach: 20, req: { fortitude: 2 }, special: "한 번 휘두를 때마다 톱날이 세 번 갈아 낸다." },
  christmas: { name: "크리스마스", risk: "HE", type: "WHITE", dmg: [11, 13], speed: "보통", range: "짧음", kind: "둔기", baseCd: 1100, reach: 16, req: {} },
  harvest:   { name: "수확", risk: "HE", type: "BLACK", dmg: [6, 12], speed: "빠름", range: "보통", kind: "갈퀴", baseCd: 750, reach: 21, req: {} },
  lament:    { name: "엄숙한 애도", risk: "WAW", type: "WHITE", dmg: [2, 2], speed: "매우 빠름", range: "김", kind: "쌍권총", baseCd: 300, reach: 90, req: { justice: 3 }, special: "WHITE와 BLACK 피해가 번갈아 들어간다." },
  pleasure:  { name: "쾌락", risk: "HE", type: "BLACK", dmg: [1, 4], speed: "빠름", range: "보통", kind: "가시", baseCd: 750, reach: 21, req: { temperance: 3 }, special: "찔린 대상에게 침잠이 쌓인다." },
  gaze:      { name: "시선", risk: "HE", type: "RED", dmg: [1, 4], speed: "보통", range: "보통", kind: "원형톱", baseCd: 1100, reach: 21, req: { prudence: 2, temperance: 2 }, special: "한 번 휘두를 때마다 네 번 적중한다." },
  desire:    { name: "피의 욕망", risk: "HE", type: "RED", dmg: [5, 7], speed: "매우 빠름", range: "매우 짧음", kind: "도끼", baseCd: 500, reach: 13, req: {}, lowTemperance: { max: 3, mul: 1.2, sp: 0.04 },
               special: "절제 III 이하인 직원이 들면 공격력 +20%, 최대 정신력 −4%." },
  daredevil: { name: "필사즉생", risk: "HE", type: "PALE", dmg: [7, 9], speed: "빠름", range: "보통", kind: "검", baseCd: 750, reach: 18, req: { justice: 2 } },
};
// combat moves (fan design): a combo of basic attacks, a heavy attack (Alt + attack), a skill (Alt + right button).
// Each step has its own rhythm: ms = how long the swing takes (the hit lands at 47% of it), gap = × the attack interval
// before the next attack may start (quick follow-ups < 1, a breath after a finisher > 1; a combo averages about 1),
// fin = the finisher (heavier screen feel). mul: damage ×, reach: reach ×, side: half-width of the hit, around: hits
// everything within reach, wind: wind-up ms, anim: how the 3D view swings it, trail: colour of the swing's arc.
// E.G.O skills cost SP. A combo's average mul / gap stays near the weapon's old output.
// The moves fit the weapon, each one a blow a person would really make with it: a heavy blunt head (참회's cross, 적안,
// 후회, 날갯짓) comes down or across — diagonal, backhand, overhead — never up from below against its own weight and never point-first;
// 참회 follows the reference (a gold arc over the top and down, a level strike, the overhead that ends it);
// a stick may jab with its end (제압봉), and only the blade (필사즉생) thrusts. Guns have no heavy attack: the right
// button aims them (further reach in a tighter line, slower walk). A later gun may still have one: give its row a `heavy`.
export const MOVESETS = {
  baton:     { combo: [{ anim: "diagR", ms: 340, gap: 0.85 }, { anim: "diagL", ms: 340, gap: 0.85 }, { anim: "sweepR", ms: 320, gap: 0.9, mul: 0.9, side: 12 }, { anim: "slam", ms: 480, gap: 1.4, mul: 1.6, fin: true }],
               heavy: { anim: "sweepL", wind: 450, mul: 2.2, side: 14, cd: 2600 }, skill: { id: "shove", name: "밀쳐내기", sp: 0, cd: 6000 }, trail: 0xe8e6e0 },
  penitence: { combo: [{ anim: "diagR", ms: 380, gap: 0.95 }, { anim: "sweepL", ms: 420, gap: 1, side: 12 }, { anim: "slam", ms: 540, gap: 1.3, mul: 1.5, fin: true }],
               heavy: { anim: "slam", wind: 650, mul: 2, cd: 3200, pillar: 1 }, skill: { id: "confess", name: "고해", sp: 6, cd: 20000, res: true }, trail: 0xffd060 },
  redeyes:   { combo: [{ anim: "sweepR", ms: 380, gap: 0.9, side: 14 }, { anim: "sweepL", ms: 380, gap: 0.9, side: 14 }, { anim: "diagR", ms: 380, gap: 0.9 }, { anim: "spin", ms: 520, gap: 1.3, around: true, mul: 1.3, fin: true }],
               heavy: { anim: "cross", wind: 400, mul: 1.3, hits: 2, reach: 1.5, side: 12, cd: 3400 }, skill: { id: "devour", name: "포식", sp: 5, cd: 20000, res: true }, trail: 0xe8302a },
  regret:    { combo: [{ anim: "sweepR", ms: 520, gap: 1.1, side: 12 }, { anim: "sweepL", ms: 480, gap: 1 }, { anim: "slam", ms: 620, gap: 1.3, mul: 1.3, fin: true }],
               // 후회 (remade after its reference clips): blows set the target and the wielder shaking (진동); the heavy blow — the
               // hammer brought over the head onto the floor — lets every shake go at once (진동폭발); the skill turns with
               // the hammer out, three blows around, each one a sure shake on whatever it hits and on the wielder
               heavy: { anim: "quake", wind: 750, mul: 1.8, around: true, reach: 1.4, cd: 4200, shake: 1, tremorBurst: true },
               skill: { id: "whirl", name: "회전 타격", sp: 5, cd: 12000, hits: 3, gap: 260, lead: 140, mul: 0.8, reach: 1.25, slow: 0.5, tremor: { target: 2, self: 1 } },
               trail: 0xb0acc0, onHit: { tremor: { chance: 0.3, n: 2, self: 1 } } },
  daredevil: { combo: [{ anim: "sweepR", ms: 280, gap: 0.75, mul: 0.6, side: 12 }, { anim: "sweepL", ms: 280, gap: 0.75, mul: 0.6, side: 12 }, { anim: "rise", ms: 300, gap: 0.8, mul: 0.65 }, { anim: "thrust", ms: 300, gap: 0.9, mul: 0.7, reach: 1.3, side: 5 }, { anim: "overhead", ms: 420, gap: 1.5, mul: 1.05, fin: true }],
    desperate: { below: 0.3, max: 1.6 },   /* 필사즉생: all damage grows as HP falls — ×1 at full, ×max at `below` of max HP and under */
               // 거합 베기: sheathe, then a hard downward cut. A melee blow landing within `parry` ms of sheathing is turned aside and
               // answered at once (× parryMul). 치부리: the blade flicked clean through oneself and the target — self-damage of
               // `self` × max HP (never the last point), a chance to bleed oneself, + perBleed per stack of the target's bleeding (spent)
               heavy: { anim: "iaiDown", wind: 500, mul: 2, reach: 1.6, side: 8, cd: 3000, parry: 300, parryGuest: 450, parryMul: 1.5, open: 1.3 },
               skill: { id: "chiburi", name: "치부리", sp: 0, cd: 15000, self: 0.1, selfBleed: { chance: 0.5, n: 2 }, perBleed: 2 }, trail: 0xd8e4ff, onHit: { bleed: { chance: 0.3, n: 2 } } },
  wingbeat:  { combo: [{ anim: "flick", ms: 300, gap: 0.8, mul: 0.9 }, { anim: "flickL", ms: 300, gap: 0.8, mul: 0.9 }, { anim: "diagR", ms: 340, gap: 0.9 }, { anim: "sweepL", ms: 460, gap: 1.5, mul: 1.5, reach: 1.2, side: 16, fin: true }],
               heavy: { anim: "sweepR", wind: 350, mul: 1.6, reach: 1.3, side: 16, cd: 2600 }, skill: { id: "bless", name: "요정의 가호", sp: 6, cd: 15000 }, trail: 0x8af8c8 },
  soda:      { combo: [{ anim: "shot" }], skill: { id: "can", name: "뚜껑 따인 음료수", sp: 0, cd: 12000, heal: [6, 6], share: { n: 2, range: 48, sp: 3 } }, ammo: { mag: 8, reload: 1400, casing: false }, trail: 0xe090ff,
               onHit: { sink: { chance: 0.25, n: 2 } } },   // 뚜껑 따인 음료수: a full magazine becomes the drink (HP, SP; half the SP to the two nearest colleagues)
  pistol:    { combo: [{ anim: "shot" }], ammo: { mag: 6, reload: 2500 }, trail: 0xffe08a },
  solitude:  { combo: [{ anim: "shot" }], ammo: { mag: 10, reload: 1500 }, trail: 0xe8e6f0 },
  expression: { combo: [{ anim: "shot" }], ammo: { mag: 10, reload: 1500 }, trail: 0xa070d0 },
  wedge:     { combo: [{ anim: "shot" }], ammo: { mag: 1, reload: 1100, casing: false }, trail: 0xf4f1e8, pierce: true, selfSp: { below: 2, chance: 0.5, sp: 5 } },   // a bolt at a time; it goes through what it hits
  cherry:    { combo: [{ anim: "shot" }], ammo: { mag: 3, reload: 700, casing: false }, trail: 0xff9ac0 },   // three petals to a sweep of the fan, then it is spread again
  match:     { combo: [{ anim: "shot" }], ammo: { mag: 1, reload: 2400, casing: false }, trail: 0xff8a30, pierce: true },   // one gout of flame down the line, then the match is struck again
  fragment:  { combo: [{ anim: "thrust", ms: 360, gap: 0.9, reach: 1.25, side: 5 }, { anim: "thrust", ms: 360, gap: 0.9, reach: 1.25, side: 5 }, { anim: "sweepL", ms: 460, gap: 1.3, mul: 1.3, side: 14, fin: true }],
               heavy: { anim: "thrust", wind: 550, mul: 2, reach: 1.5, side: 6, cd: 3200 }, trail: 0xe84a9a },
  beak:      { combo: [{ anim: "shot" }], ammo: { mag: 10, reload: 1500 }, trail: 0xff5040 },
  cute:      { combo: [{ anim: "diagR", ms: 300, gap: 0.8 }, { anim: "diagL", ms: 300, gap: 1.2, mul: 1.1, fin: true }], heavy: { anim: "slam", wind: 400, mul: 2, reach: 1.1, cd: 2600 }, trail: 0xf4f0ec },   // two paws, one after the other
  dream:     { combo: [{ anim: "shot" }], ammo: { mag: 3, reload: 700, casing: false }, trail: 0xc8a0ff },
  lantern:   { combo: [{ anim: "sweepR", ms: 520, gap: 1.1, side: 12 }, { anim: "sweepL", ms: 480, gap: 1 }, { anim: "slam", ms: 620, gap: 1.3, mul: 1.3, fin: true }],
               heavy: { anim: "quake", wind: 750, mul: 1.8, around: true, reach: 1.4, cd: 4200, shake: 1 }, trail: 0xc8f060 },
  logging:   { combo: [{ anim: "sweepR", ms: 520, gap: 1.1, side: 12 }, { anim: "sweepL", ms: 480, gap: 1 }, { anim: "overhead", ms: 620, gap: 1.3, mul: 1.3, fin: true }],
               heavy: { anim: "overhead", wind: 700, mul: 2, reach: 1.3, cd: 4000, shake: 1 }, trail: 0xc8ccd0 },
  // 분쇄기 Mk4: every swing is the disc held against the target — it lands three times (hits)
  grinder:   { combo: [{ anim: "thrust", ms: 420, gap: 1, reach: 1.1, side: 6, hits: 3, hitGap: 110 }, { anim: "sweepR", ms: 460, gap: 1.2, side: 12, hits: 3, hitGap: 110, fin: true }],
               heavy: { anim: "thrust", wind: 500, mul: 1.5, reach: 1.3, side: 6, cd: 3200, hits: 5, hitGap: 100 }, trail: 0xe8e8ec },
  christmas: { combo: [{ anim: "diagR", ms: 400, gap: 0.9 }, { anim: "diagL", ms: 400, gap: 0.9 }, { anim: "slam", ms: 520, gap: 1.3, mul: 1.3, fin: true }], heavy: { anim: "slam", wind: 550, mul: 2, reach: 1.2, cd: 3200, shake: 0.8 }, trail: 0xe84a4a },
  harvest:   { combo: [{ anim: "thrust", ms: 360, gap: 0.9, reach: 1.25, side: 5 }, { anim: "sweepR", ms: 420, gap: 1, side: 14 }, { anim: "sweepL", ms: 460, gap: 1.3, mul: 1.3, side: 14, fin: true }],
               heavy: { anim: "thrust", wind: 550, mul: 2, reach: 1.5, side: 6, cd: 3200 }, trail: 0xc86a50 },
  lament:    { combo: [{ anim: "shot" }], ammo: { mag: 14, reload: 1600 }, trail: 0xf4f1e8, altType: "BLACK", altTrail: 0x6a5a8a },   // every other shot is the black pistol's
  pleasure:  { combo: [{ anim: "thrust", ms: 360, gap: 0.9, reach: 1.25, side: 5 }, { anim: "thrust", ms: 360, gap: 0.9, reach: 1.25, side: 5 }, { anim: "sweepR", ms: 460, gap: 1.3, mul: 1.3, side: 14, fin: true }],
               heavy: { anim: "thrust", wind: 550, mul: 2, reach: 1.5, side: 6, cd: 3200 }, trail: 0xe83a4a, onHit: { sink: { chance: 0.6, n: 2 } } },
  gaze:      { combo: [{ anim: "thrust", ms: 480, gap: 1, reach: 1.1, side: 7, hits: 4, hitGap: 100 }, { anim: "sweepL", ms: 520, gap: 1.2, side: 14, hits: 4, hitGap: 100, fin: true }],
               heavy: { anim: "thrust", wind: 550, mul: 1.5, reach: 1.3, side: 7, cd: 3400, hits: 6 }, trail: 0x8a2a2a },
  desire:    { combo: [{ anim: "diagR", ms: 240, gap: 0.8 }, { anim: "diagL", ms: 240, gap: 0.8 }, { anim: "overhead", ms: 300, gap: 1.2, mul: 1.3, fin: true }], heavy: { anim: "overhead", wind: 320, mul: 2, reach: 1.1, cd: 2400 }, trail: 0xe82030 },
  horn:      { combo: [{ anim: "thrust", ms: 360, gap: 0.9, reach: 1.25, side: 5 }, { anim: "thrust", ms: 360, gap: 0.9, reach: 1.25, side: 5 }, { anim: "sweepR", ms: 460, gap: 1.3, mul: 1.3, side: 14, fin: true }],
               heavy: { anim: "thrust", wind: 550, mul: 2, reach: 1.5, side: 6, cd: 3200 }, trail: 0xd8c0a0 },
  wrist:     { combo: [{ anim: "diagR", ms: 240, gap: 0.8 }, { anim: "diagL", ms: 240, gap: 0.8 }, { anim: "thrust", ms: 260, gap: 1.2, mul: 1.3, side: 5, fin: true }],
               heavy: { anim: "diagR", wind: 300, mul: 2, reach: 1.1, cd: 2400 }, trail: 0xf0d8d8 },
};
// A weapon's own resource (fan design, after the user's brief): gained on landed hits (+1, finisher / heavy +2), it
// strengthens the weapon in stages and is spent whole by the weapon's skill. Built for long fights: about 8 s of
// unbroken hits to the first stage, 16 s to the second; idle ms without a hit, then one lost every decay ms.
// One row per weapon — the mechanics read only this table:
//   onHit: bleed { chance[stage], n[stage] } = 출혈 put on the target on a hit, by chance · sp[stage] = SP back per hit
//   skill (MOVESETS.skill.res: needs at least one stack, spends them all):
//     devour — damage = heavy damage × (1 + stacks × perStack) + target's bleed × perBleed, heal = heal × damage dealt
//     confess — a shield of perStack per stack (RED and WHITE damage only) for `last` ms
export const RESOURCES = {
  redeyes:   { name: "적안", max: 20, stages: [{ at: 8, name: "경계" }, { at: 16, name: "포식" }], idle: 8000, decay: 2000, color: "#e8302a", bleed: { chance: [0.4, 0.55, 0.7], n: [2, 3, 4] }, hp: [0, 0.5, 1], devour: { perStack: 0.1, perBleed: 1.5, heal: 0.3 } },
  penitence: { name: "참회", max: 20, stages: [{ at: 8, name: "경계" }, { at: 16, name: "고해" }], idle: 8000, decay: 2000, color: "#ffd060", sp: [0, 1, 2], confess: { perStack: 3, last: 15000, types: ["RED", "WHITE"] } },
};
export const resStage = (def, n) => (def ? def.stages.filter((st) => n >= st.at).length : 0);
// 출혈: every tick the target takes RED damage of one per `per` stacks (at least 1) and loses one stack
export const BLEED = { max: 30, tick: 1000, per: 4 };
// 침잠: on an abnormality, every blow it takes (from anyone) adds WHITE damage of one per `per` stacks (at least 1) and
// uses one stack up. On an employee it is bleeding's counterpart for the mind: SP lost every tick.
// 진동: no harm while it lasts. It fades (a stack per `decay`) once nothing has added to it for `idle`. 진동폭발 spends
// it all: the target's and the striker's together × per as damage, a stagger when the target's own was `stagger` or
// more — and the striker's own share comes back on them as SP damage.
export const TREMOR = { max: 20, idle: 8000, decay: 1000, per: 2, stagger: 8, freeze: 1.2 };
export const SINK = { max: 20, tick: 1000, per: 4 };
export const SUITS = {
  standard:  { name: "정장", risk: "ZAYIN", resist: { RED: 1.0, WHITE: 1.0, BLACK: 1.5, PALE: 2.0 }, req: {} },
  solitude:  { name: "외로움", risk: "TETH", resist: { RED: 1.5, WHITE: 0.8, BLACK: 0.8, PALE: 2.0 }, req: {} },
  cherry:    { name: "벚꽃", risk: "TETH", resist: { RED: 1.2, WHITE: 0.6, BLACK: 0.7, PALE: 2.0 }, req: { temperance: 2 } },
  match:     { name: "4번째 성냥불", risk: "TETH", resist: { RED: 0.6, WHITE: 1.0, BLACK: 1.2, PALE: 2.0 }, req: {} },
  fragment:  { name: "어딘가의 조각", risk: "TETH", resist: { RED: 1.0, WHITE: 1.2, BLACK: 0.6, PALE: 2.0 }, req: {} },
  beak:      { name: "부리", risk: "TETH", resist: { RED: 0.7, WHITE: 0.8, BLACK: 1.2, PALE: 2.0 }, req: {} },
  cute:      { name: "너무 귀여워!!!", risk: "TETH", resist: { RED: 0.8, WHITE: 1.5, BLACK: 0.8, PALE: 2.0 }, req: {} },
  dream:     { name: "황홀한 꿈", risk: "TETH", resist: { RED: 1.2, WHITE: 0.8, BLACK: 0.7, PALE: 2.0 }, req: {} },
  lantern:   { name: "초롱", risk: "TETH", resist: { RED: 0.8, WHITE: 0.7, BLACK: 1.2, PALE: 2.0 }, req: {} },
  logging:   { name: "벌목", risk: "HE", resist: { RED: 0.8, WHITE: 1.2, BLACK: 0.8, PALE: 1.5 }, req: {} },
  grinder:   { name: "분쇄기 Mk4", risk: "HE", resist: { RED: 0.6, WHITE: 1.3, BLACK: 0.9, PALE: 1.5 }, req: { prudence: 2 } },
  christmas: { name: "크리스마스", risk: "HE", resist: { RED: 0.8, WHITE: 0.6, BLACK: 1.3, PALE: 1.5 }, req: { fortitude: 2 } },
  harvest:   { name: "수확", risk: "HE", resist: { RED: 0.6, WHITE: 0.8, BLACK: 1.3, PALE: 1.5 }, req: { prudence: 2 } },
  lament:    { name: "엄숙한 애도", risk: "HE", resist: { RED: 1.2, WHITE: 0.8, BLACK: 0.5, PALE: 1.5 }, req: { justice: 3 } },
  pleasure:  { name: "쾌락", risk: "HE", resist: { RED: 1.2, WHITE: 0.8, BLACK: 0.8, PALE: 1.5 }, req: {} },
  gaze:      { name: "시선", risk: "HE", resist: { RED: 1.0, WHITE: 0.8, BLACK: 1.0, PALE: 1.5 }, req: {} },
  desire:    { name: "피의 욕망", risk: "HE", resist: { RED: 0.5, WHITE: 1.2, BLACK: 0.8, PALE: 1.5 }, req: { temperance: 3 } },
  horn:      { name: "뿔", risk: "TETH", resist: { RED: 0.8, WHITE: 0.8, BLACK: 1.5, PALE: 2.0 }, req: {} },
  wedge:     { name: "비명쐐기", risk: "TETH", resist: { RED: 1.2, WHITE: 0.6, BLACK: 1.0, PALE: 2.0 }, req: {} },
  expression: { name: "오늘의 표정", risk: "TETH", resist: { RED: 0.7, WHITE: 0.6, BLACK: 1.5, PALE: 2.0 }, req: { fortitude: 2 } },
  wrist:     { name: "손목긋개", risk: "TETH", resist: { RED: 1.0, WHITE: 0.6, BLACK: 1.2, PALE: 2.0 }, req: {} },
  penitence: { name: "참회", risk: "ZAYIN", resist: { RED: 0.9, WHITE: 0.8, BLACK: 0.9, PALE: 2.0 }, req: {},
               special: "RED·BLACK 피해를 받을 때 5% 확률로 정신력 10 회복", perk: { onHurt: { types: ["RED", "BLACK"], chance: 0.05, sp: 10 } } },
  redeyes:   { name: "적안", risk: "TETH", resist: { RED: 0.8, WHITE: 0.8, BLACK: 0.8, PALE: 2.0 }, req: { fortitude: 2 },
               special: "용기 II 이상이면 진압 중 이동 속도 +2.5", perk: { req: { fortitude: 2 }, suppressMove: 2.5 } },
  regret:    { name: "후회", risk: "TETH", resist: { RED: 0.7, WHITE: 1.2, BLACK: 0.8, PALE: 2.0 }, req: {} },
  daredevil: { name: "필사즉생", risk: "TETH", resist: { RED: 0.6, WHITE: 0.9, BLACK: 0.9, PALE: 2.0 }, req: { temperance: 2 } },
  wingbeat:  { name: "날갯짓", risk: "ZAYIN", resist: { RED: 0.8, WHITE: 0.8, BLACK: 1.0, PALE: 2.0 }, req: {} },
  soda:      { name: "소다", risk: "ZAYIN", resist: { RED: 0.8, WHITE: 1.0, BLACK: 1.0, PALE: 2.0 }, req: {} },
  clerk:     { name: "사무직 정장", risk: "ZAYIN", resist: { RED: 1.0, WHITE: 1.0, BLACK: 1.5, PALE: 2.0 }, req: {}, clerkOnly: true },
  noise:     { name: "노이즈", risk: "TETH", resist: { RED: 1.2, WHITE: 0.7, BLACK: 0.6, PALE: 2.0 }, req: { prudence: 2 } },
};
export const GIFTS = GIFT_DEFS;
// weapon damage with the day's 오래전의 믿음과 약속 boost (×1.2 / 1.4 / 1.7 / 2.0, original)
export const FAITH_BOOST = [1, 1.2, 1.4, 1.7, 2.0];
export function weaponDmg(emp) {
  const w = WEAPONS[emp?.weapon || "baton"], b = emp?.weaponBoost, lt = w.lowTemperance,   // 피의 욕망: stronger in intemperate hands
    k = (b && b.weapon === emp.weapon ? FAITH_BOOST[b.lv] || 1 : 1) * (lt && rankIndex(eff(emp).temperance) + 1 <= lt.max ? lt.mul : 1);
  return k === 1 ? w.dmg : [Math.round(w.dmg[0] * k), Math.round(w.dmg[1] * k)];
}
// the active definition of a worn gift (Crumbling Armor's piece changes with its stage)
export function giftDef(emp, id) {
  const g = GIFT_DEFS[id]; if (!g) return null;
  if (g.stages) { const st = g.stages[Math.min(g.stages.length - 1, emp.armorStage || 0)]; return { ...g, ...st, name: st.name }; }
  // set bonus: worn together with the named suit, the extra stats/sub-stats add on (1.76 MHz 노이즈)
  if (g.set && (g.set.suit ? emp.suit === g.set.suit : emp.weapon === g.set.weapon)) {
    const add = (a = {}, b = {}) => { const o = { ...a }; for (const [k, v] of Object.entries(b)) o[k] = (o[k] || 0) + v; return o; };
    return { ...g, stats: add(g.stats, g.set.stats), sub: add(g.sub, g.set.sub), setOn: true };
  }
  return g;
}
export const wornGifts = (emp) => Object.values(emp.gifts || {}).filter(Boolean).map((id) => [id, giftDef(emp, id)]).filter(([, g]) => g);
// sub-stats that don't change virtue levels: success rate %, work speed, attack speed, movement speed
export function subs(emp) {
  const o = { rate: 0, work: 0, atk: 0, move: 0, sight: 0 };   // sight: tiles (game/sight.js)
  for (const [, g] of wornGifts(emp)) for (const [k, v] of Object.entries(g.sub || {})) o[k] += v;
  for (const fx of emp.effects || []) if (fx.sub) o[fx.sub] += fx.v;
  return o;
}

export function rankIndex(v) {
  if (v >= 100) return 5; if (v >= 85) return 4; if (v >= 65) return 3; if (v >= 45) return 2; if (v >= 30) return 1; return 0;
}
export const rankOf = (v) => RANKS[rankIndex(v)];
export const rankNum = (v) => Math.min(5, rankIndex(v) + 1); // EX counts as 5

// Effective virtues = base (grown by work / LOB) + E.G.O GIFT bonuses + temporary effects (emp.effects: [{stat, v, src}]).
// Ranks, agent level and every derived value use these, so a GIFT or an effect can raise or lower a level on the spot.
export function eff(emp) {
  const o = { ...emp.stats };
  for (const [, g] of wornGifts(emp)) for (const [k, v] of Object.entries(g.stats || {})) o[k] += v;
  for (const fx of emp.effects || []) if (fx.stat) o[fx.stat] = (o[fx.stat] || 0) + fx.v;
  for (const k of Object.keys(o)) o[k] = Math.max(1, Math.min(130, o[k]));
  return o;
}
export function statMods(emp, id) { return eff(emp)[id] - emp.stats[id]; }
export const lvOf = (emp) => employeeLevel(eff(emp));
export const ranksOf = (emp) => { const e = eff(emp); return STATS.map((s) => rankIndex(e[s.id])); };

// Agent level from the sum of virtue levels: 4→I, 6→II, 9→III, 12→IV, 16→V
export function employeeLevel(stats) {
  const sum = STATS.reduce((s, k) => s + rankNum(stats[k.id]), 0);
  return sum >= 16 ? 5 : sum >= 12 ? 4 : sum >= 9 ? 3 : sum >= 6 ? 2 : 1;
}

export function maxHp(emp) { return Math.floor(eff(emp).fortitude); }
export function maxSp(emp) { const lt = WEAPONS[emp?.weapon]?.lowTemperance, e = eff(emp); return Math.floor(e.prudence * (lt && rankIndex(e.temperance) + 1 <= lt.max ? 1 - lt.sp : 1)); }

export function meetsReq(emp, req = {}) {
  const e = eff(emp); return Object.entries(req).every(([stat, lv]) => rankNum(e[stat]) >= lv);
}
export function reqText(req = {}) {
  const e = Object.entries(req);
  if (!e.length) return "없음";
  return e.map(([s, lv]) => `${STATS.find((x) => x.id === s).ko} ${RANKS[lv - 1]} 이상`).join(", ");
}

// observation level = number of info sections fully unlocked (basic, preferences, tips, escape)
export function infoSections(abno, data) {
  const u = abno.info;
  return [
    !!u.basic,
    WORKS.every((w) => u.pref[w.id]),
    data.guidelines.every((_, i) => u.tips[i]),
    !!u.escape,
  ];
}
export function obsLevel(abno, data) { return data.tool ? 4 : infoSections(abno, data).filter(Boolean).length; }
export function obsBonus(abno, data) {
  const lv = obsLevel(abno, data); let rate = 0, speed = 0;
  for (const o of data.observation_bonus) if (o.level <= lv) { rate += o.success_rate || 0; speed += o.work_speed || 0; }
  return { rate, speed };
}

// success chance of one PE-box (preference % by agent level + 0.2% per Success Rate point + bonuses, cap 95%)
export function successRate(emp, abno, data, workId) {
  const ef = eff(emp), lv = employeeLevel(ef);
  const [pref, base] = data.work_preference[workId][lv - 1];
  let r = base + ef.temperance * 0.002 + obsBonus(abno, data).rate + subs(emp).rate / 100;
  for (const [, g] of wornGifts(emp)) if (g.abno === data.id && g.abnoRate) r += g.abnoRate;
  for (const m of data.rate_mod || []) if (rankIndex(ef[m.stat]) === m.rank) r *= m.mul;   // e.g. 1.76 MHz: Fortitude I ×1.2
  return { rate: Math.max(0, Math.min(0.95, r)), pref, base };
}

// ms per box: base box speed × (1 + Work Speed% ) where Work Speed = temperance + observation bonus
export function tickMs(emp, abno, data) {
  const ws = eff(emp).temperance + obsBonus(abno, data).speed + subs(emp).work;
  return Math.round(1000 / (data.box_speed * (1 + ws / 100)));
}

export function resultOf(pe, data) {
  const o = data.outcome;
  return pe >= o.good[0] ? "good" : pe >= o.normal[0] ? "normal" : "bad";
}

// stat experience from one work (exact original growth formula is hidden; this is an approximation).
// Gains are applied at the end of the day, as in the original.
export function statGain(pe, result, riskLv = 1) {
  const mult = result === "good" ? 1.0 : result === "normal" ? 0.7 : 0.4;
  return +(pe * 0.15 * mult * (0.8 + riskLv * 0.2)).toFixed(2);
}

// fan rule: no risk-level correction either way (the original scales damage by the attacker/defender level gap)
export function damageTaken(emp, type, amount) {
  const suit = SUITS[emp.suit] || SUITS.standard;
  let k = suit.resist[type] ?? 1; for (const fx of emp.effects || []) if (fx.vuln === type) k *= fx.v;   // (살갗 예언: WHITE hurts more for the day)
  return Math.round(amount * k * 10) / 10;
}
// ---- combat feel (fan rules) ----
// dodge dash (player: ALT / touch button; NPCs dodge telegraphed attacks on their own)
export const DASH = { ms: 170, speed: 210, iframes: 240, cd: 900 };
// chance an NPC sidesteps a telegraphed attack it is standing in: rises with Justice
export const dodgeChance = (emp, clerk = false) => clerk ? 0.25 : Math.min(0.8, 0.3 + eff(emp).justice * 0.004);
// clerks' pistols: 6 rounds and a reload; 교육팀 '직무 교육 강화' upgrades them
export const CLERK_GUN = {
  base: { dmg: [2, 3], mag: 6, reload: 2500, acc: 0.65 },
  up: { dmg: [3, 4], mag: 8, reload: 1600, acc: 0.8 },
};

// movement: original base 40 + 0.4 per Movement Speed point (scaled to this map's pixels)
// movement: original base 40 + 0.4 per Justice; bonus movement (department buff, GIFT) counts double here so +3~+10 is felt
// suppressing: a breach or a panicked colleague is being dealt with (E.G.O perks such as 적안 add movement speed then)
export function moveSpeed(emp, suppressing = false) {
  const extra = suppressing ? perksOf(emp).reduce((s, p) => s + (p.suppressMove || 0), 0) : 0;
  return (40 + eff(emp).justice * 0.4 + (subs(emp).move + extra) * 0.8) * 1.25;
}
// E.G.O equipment perks (weapon + suit) whose requirement the wearer meets. Perk keys:
//   onAttack {chance, sp}: when an attack lands · onHurt {types, chance, sp}: when taking that damage · suppressMove: +move while suppressing
export function perksOf(emp) {
  const out = [], e = eff(emp);
  for (const it of [WEAPONS[emp.weapon || "baton"], SUITS[emp.suit || "standard"]]) {
    const p = it?.perk; if (!p) continue;
    if (p.req && Object.entries(p.req).some(([k, lv]) => rankNum(e[k]) < lv)) continue;
    out.push(p);
  }
  return out;
}
// observation level an abnormality's E.G.O piece unlocks at (observation_bonus[].unlock: a kind or a list of kinds)
export function egoUnlockLevel(D, kind) { return (D?.observation_bonus || []).find((o) => [].concat(o.unlock || []).includes(kind))?.level ?? 0; }
// attack interval: weapon base / (1 + 0.87% per Attack Speed point)
export function attackCd(emp) { return Math.round(WEAPONS[emp.weapon || "baton"].baseCd / (1 + (eff(emp).justice + subs(emp).atk) * 0.0087)); }

export const PANIC = {
  fortitude:  { ko: "살인", desc: "공격 속도가 빨라지고 주변을 마구 공격한다." },
  prudence:   { ko: "자살", desc: "제자리에서 떨다가 30~60초 뒤 스스로 목숨을 끊는다." },
  temperance: { ko: "배회", desc: "빨라진 걸음으로 시설을 떠돌며 같은 방 직원의 정신을 갉아먹는다." },
  justice:    { ko: "격리실 개방", desc: "격리실로 달려가 문을 부수려 한다." },
};
// original: the highest stat value (with bonuses) decides the panic; ties are broken at random
export function panicType(emp) {
  const e = eff(emp), ids = STATS.map((s) => s.id), top = Math.max(...ids.map((k) => e[k]));
  const best = ids.filter((k) => e[k] === top); return best[Math.floor(Math.random() * best.length)];
}

export function quotaFor(day) { return 20 + (day - 1) * 10; }
export function meltdownMax(day) { return 4 + Math.floor((day - 1) / 2); }

// ---------------- LOB points (original numbers, wiki "LOB Points") ----------------
// base LOB by day: rows are day ranges 1-5, 6-10, ... ; columns are the position inside the range
const LOB_TABLE = [[1, 1, 2, 1, 3], [1, 1, 2, 1, 3], [2, 2, 3, 2, 5], [3, 3, 4, 3, 6], [5, 5, 6, 5, 8],
  [4, 4, 5, 4, 7], [4, 4, 5, 4, 7], [5, 5, 6, 5, 8], [5, 5, 6, 5, 8], [6, 8, 8, 10, 10]];
export function lobBase(day) {
  const row = LOB_TABLE[Math.min(LOB_TABLE.length - 1, Math.floor((day - 1) / 5))];
  return row[(day - 1) % 5];
}
// grade from the share of living employees at day end
export function dayGrade(alivePct) {
  const g = alivePct >= 1 ? "S" : alivePct >= 0.9 ? "A" : alivePct >= 0.7 ? "B" : alivePct >= 0.5 ? "C" : alivePct >= 0.3 ? "D" : "F";
  return { grade: g, mult: { S: 3, A: 3, B: 2, C: 2, D: 2, F: 1 }[g] };
}
export const BREACH_PENALTY = { ZAYIN: 0, TETH: 1, HE: 3, WAW: 5, ALEPH: Infinity };

// ---------------- hiring / stat levels (original numbers, wiki "Hiring") ----------------
export const HIRE_COST = 1, CUSTOM_COST = 0, DEPT_MAX = 5;   // customisation is free (fan rule; original +1)
export const LEVEL_MIN = [0, 30, 45, 65, 85, 100];            // value at which each level (I..EX) starts
const LEVEL_COST = [0, 1, 2, 3, 4, 6];                        // LOB to go up into level II..EX
export function levelUpCost(statId, curRankIdx) {             // cost to raise from rank index curRankIdx to the next
  if (curRankIdx >= 5) return null;
  return LEVEL_COST[curRankIdx + 1] * (statId === "justice" ? 3 : 1);
}

// ---------------- work difficulty ----------------
// One difficulty tier (0 easy .. 1 hard) from the work preference, the abnormality's risk level, the day and a
// meltdown. The tier narrows windows (zone), speeds things up (speed) and adds items/variants; 절제 adds time.
// Work actions (fan rules): the success rate decides how hard each box's task is, the work speed how much a quick
// clear can shorten the box. rate 0.92+ → tier 0, 0.2 → tier 1. A box's time limit is 2 ticks (at least 3.2 s); a clear
// ends it no sooner than 0.55 tick. NPCs roll the success rate and take 1.1 ticks per box.
export function workDifficulty(rate, tick) {
  const tier = Math.max(0, Math.min(1, (0.92 - rate) / 0.72));
  return { tier, limit: Math.max(3200, Math.round(tick * 2)), floor: Math.round(tick * 0.55) };
}
export const NPC_BOX_TICKS = 1.1;
// Qliphoth overload (original): repeated works on a WAW / ALEPH lower its success rate; reset when a meltdown occurs
export function overloadPenalty(risk, n) { return risk === "WAW" ? Math.min(0.32, 0.04 * n) : risk === "ALEPH" ? Math.min(0.3, 0.06 * n) : 0; }
