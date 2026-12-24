// Core rules modelled on the original game's employee/work systems (values tuned for this fan game).
export const STATS = [
  { id: "fortitude",  ko: "용기", work: "instinct",   color: "#d0443e" },
  { id: "prudence",   ko: "신중", work: "insight",    color: "#e8e6e0" },
  { id: "temperance", ko: "자제", work: "attachment", color: "#a070d8" },
  { id: "justice",    ko: "정의", work: "repression", color: "#4fc8d0" },
];
export const WORKS = [
  { id: "instinct",   ko: "본능", stat: "fortitude" },
  { id: "insight",    ko: "통찰", stat: "prudence" },
  { id: "attachment", ko: "애착", stat: "temperance" },
  { id: "repression", ko: "억압", stat: "justice" },
];
export const RANKS = ["I", "II", "III", "IV", "V", "EX"];
export const PREF_KO = { high: "높음", common: "보통", low: "낮음" };
export const PREF_RATE = { high: 0.65, common: 0.5, low: 0.35 };
export const RESULT_KO = { good: "좋음", normal: "보통", bad: "나쁨" };

export const WEAPONS = {
  baton:      { name: "진압봉", sprite: "w_baton",     type: "RED",   dmg: [3, 4], speed: "보통", range: "짧음", cooldown: 380 },
  penitence:  { name: "참회",   sprite: "w_penitence", type: "WHITE", dmg: [5, 7], speed: "보통", range: "짧음", cooldown: 420, risk: "ZAYIN" },
};
export const SUITS = {
  standard:   { name: "기본 정장", resist: { RED: 1.0, WHITE: 1.0, BLACK: 1.5, PALE: 2.0 } },
  penitence:  { name: "참회",     resist: { RED: 0.9, WHITE: 0.8, BLACK: 0.9, PALE: 2.0 }, risk: "ZAYIN" },
};
export const GIFTS = {
  penitence:  { name: "참회 (가시관)", slot: "모자", sp: 2, abnoRate: 0.10, abno: "one_sin" },
};

// stat value -> rank index (0 = I)
export function rankIndex(v) {
  if (v >= 100) return 5; if (v >= 85) return 4; if (v >= 65) return 3; if (v >= 45) return 2; if (v >= 30) return 1; return 0;
}
export const rankOf = (v) => RANKS[rankIndex(v)];

// employee level from the sum of the four stat ranks (I=1 ... V=5)
export function employeeLevel(stats) {
  const sum = STATS.reduce((s, k) => s + rankIndex(stats[k.id]) + 1, 0);
  return sum <= 6 ? 1 : sum <= 9 ? 2 : sum <= 12 ? 3 : sum <= 15 ? 4 : 5;
}

export function maxHp(emp) { return Math.floor(emp.stats.fortitude); }
export function maxSp(emp) { return Math.floor(emp.stats.prudence) + (emp.gift ? GIFTS[emp.gift].sp : 0); }

// success chance of one PE-box
export function successRate(emp, abno, abnoData, workId) {
  const lv = employeeLevel(emp.stats);
  const pref = abnoData.work_preference[workId][lv - 1];
  let r = PREF_RATE[pref] + emp.stats.temperance * 0.002 + obsBonus(abno, abnoData).rate;
  if (emp.gift && GIFTS[emp.gift].abno === abnoData.id) r += GIFTS[emp.gift].abnoRate;
  return { rate: Math.max(0.05, Math.min(0.95, r)), pref };
}

// ms per PE-box
export function tickMs(emp, abno, abnoData) {
  const speed = obsBonus(abno, abnoData).speed;
  return Math.max(260, Math.round(700 * (1 - emp.stats.temperance * 0.004) - speed * 8));
}

export function obsLevel(abno, abnoData) {
  return abnoData.observation_thresholds.filter((t) => abno.works >= t).length;
}
export function obsBonus(abno, abnoData) {
  const lv = obsLevel(abno, abnoData); let rate = 0, speed = 0;
  for (const o of abnoData.observation_bonus) if (o.level <= lv) { rate += o.bonus.success_rate || 0; speed += o.bonus.work_speed || 0; }
  return { rate, speed };
}

export function resultOf(pe, abnoData) {
  const o = abnoData.outcome;
  return pe >= o.good[0] ? "good" : pe >= o.normal[0] ? "normal" : "bad";
}

// stat growth from one work (original: the work type trains its matching stat)
export function statGain(workId, pe, result) {
  const mult = result === "good" ? 1.2 : result === "normal" ? 1 : 0.6;
  return +(pe * 0.25 * mult).toFixed(2);
}

export function damageTaken(emp, type, amount) {
  const r = SUITS[emp.suit].resist[type] ?? 1;
  return Math.round(amount * r * 10) / 10;
}

export function moveSpeed(emp) { return 54 + emp.stats.justice * 0.5; }

// panic type is decided by the highest stat (as in the original)
export const PANIC = {
  fortitude:  { ko: "살해 충동", desc: "통제를 잃고 무기를 마구 휘두른다." },
  prudence:   { ko: "자해",     desc: "주저앉아 스스로를 해친다. 체력이 줄어든다." },
  temperance: { ko: "배회",     desc: "넋이 나간 채 시설을 떠돈다." },
  justice:    { ko: "파괴 충동", desc: "격리실로 달려가 문을 두드린다." },
};
export function panicType(emp) {
  return STATS.map((s) => s.id).reduce((a, b) => (emp.stats[b] > emp.stats[a] ? b : a), "fortitude");
}

export function quotaFor(day) { return 20 + (day - 1) * 10; }
