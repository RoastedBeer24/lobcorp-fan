// Abnormality data. Numbers follow the original (Lobotomy Corporation wiki.gg); descriptions, tips and work lines
// are short fan-written paraphrases (2차 창작), not translations of the official text.
// extract_line: the selection card line, as given by the user (official Korean wording).
import ONE_SIN from "./one_sin.json" with { type: "json" };

const P = (labels, rates) => labels.map((l, i) => [l, Math.max(0, rates[i] / 100)]);
const H = "high", C = "common", L = "low";
// work preference straight from the original success rates (%): labels follow the original chart (≥55 high, ≥35 common)
const W = (rates) => P(rates.map((r) => (r >= 55 ? H : r >= 35 ? C : L)), rates);

export const ABNOS = {
  one_sin: { ...ONE_SIN, sprite: "one_sin", portrait: "one_sin_portrait", halo: true, gift_unlock: 1 },

  spider_bud: {
    id: "spider_bud", code: "T-02-43", name_ko: "거미봉오리", name_en: "Spider Bud", risk: "TETH", escape: false, qliphoth_max: null,
    sprite: "spider_bud", portrait: "spider_bud_portrait", work_damage: { type: "RED", min: 2, max: 3 }, pe_box_max: 14, box_speed: 0.3, work_cooldown_ms: 10000,
    outcome: { good: [15, 99], normal: [7, 14], bad: [0, 6] },
    work_preference: { instinct: P([H, H, H, H, H], [60, 60, 65, 65, 65]), insight: P([L, L, L, L, L], [-50, -50, -50, -50, -50]),
      attachment: P([C, C, C, C, C], [50, 50, 55, 55, 55]), repression: P([C, C, C, C, C], [40, 40, 45, 45, 45]) },
    extract_line: "차마 고치가 된 직원 시체를 구하러 가겠다는 사람은 없었다.",
    special: "spider", info_cost: { basic: 12, pref_each: 4, tips_each: 4, escape: 20 },
    observation_bonus: [{ level: 1, success_rate: 0.04 }, { level: 2, work_speed: 6, unlock: "gift" }, { level: 3, success_rate: 0.06, unlock: "weapon" }, { level: 4, work_speed: 4, unlock: "suit" }],
    gift_unlock: 2,
    guidelines: ["지혜가 낮은(I) 직원이 바닥의 새끼 거미를 밟았다. 어미 거미가 내려와 그 직원을 고치로 감쌌다.",
      "통찰 작업으로 격리실을 청소하던 직원이 순식간에 고치가 되었다.",
      "고치는 PE-박스를 만든다. 고치가 많을수록 작업마다 에너지가 더 모인다."],
    story: [{ obs: 0, text: "어둠 속 천장에 매달린 거대한 거미. 맨눈으로는 잘 보이지 않고, 바닥에는 새끼 거미들이 기어 다닌다." },
      { obs: 1, text: "손전등을 비추자 작은 거미들이 빛을 피해 흩어졌다." },
      { obs: 2, text: "새끼 하나를 밟은 순간, 천장에서 어미가 내려왔다. 고치는 새끼들의 먹이가 된다." },
      { obs: 3, text: "고치가 된 동료를 회수하겠다고 나선 직원은 아무도 없었다." }],
    ego: {
      weapon: { id: "redeyes", name: "적안", risk: "TETH", type: "RED", damage: [7, 9], speed: "보통", range: "보통", kind: "둔기", cost: 20, stock: 3, req: {}, special: "용기 II 이상이면 진압 중 이동 속도 +2.5" },
      suit: { id: "redeyes", name: "적안", risk: "TETH", resist: { RED: 0.8, WHITE: 0.8, BLACK: 0.8, PALE: 2.0 }, cost: 30, stock: 1, req: { fortitude: 2 }, special: "용기 II 이상이면 진압 중 이동 속도 +2.5" },
      gift: { id: "redeyes", name: "적안", slot: "눈", chance: 0.05, bonus: { rate: 2, work: 2 } },
    },
    flavor: { 0: ["천장 어딘가에서 무수한 붉은 눈이 깜빡인다."], 2: ["발밑에서 작은 것들이 사각거리며 흩어진다."], 4: ["고치 하나가 천천히 흔들린다."], 6: ["어미는 아직 내려오지 않았다."], 8: ["새끼들이 배고파한다."] },
  },

  murderer: {
    id: "murderer", code: "T-01-54", name_ko: "버려진 살인마", name_en: "Forsaken Murderer", risk: "TETH", escape: true, qliphoth_max: 1,
    sprite: "murderer", portrait: "murderer_portrait", breach_sprite: "murderer_breach", breach_anim: "murderer_br", work_damage: { type: "RED", min: 2, max: 3 }, pe_box_max: 14, box_speed: 0.3, work_cooldown_ms: 15000,
    outcome: { good: [11, 14], normal: [7, 10], bad: [0, 6] },
    work_preference: { instinct: P([H, H, C, C, C], [60, 60, 50, 50, 50]), insight: P([C, C, L, L, L], [40, 40, 30, 30, 30]),
      attachment: P([C, C, C, C, C], [50, 50, 40, 40, 40]), repression: P([L, L, L, L, L], [30, 20, 0, -80, -80]) },
    extract_line: "하지만 제일 불쌍한 건 나 같은 것에 죽어나가는 너희들이야.",
    special: "murderer", info_cost: { basic: 12, pref_each: 4, tips_each: 12, escape: 12 },
    observation_bonus: [{ level: 1, work_speed: 5 }, { level: 2, success_rate: 0.05, unlock: "gift" }, { level: 3, work_speed: 5, unlock: "suit" }, { level: 4, success_rate: 0.05, unlock: "weapon" }],
    gift_unlock: 2,
    breach: { sight: 7, hp: 270, speed: 40, resist: { RED: 1.0, WHITE: 1.0, BLACK: 1.5, PALE: 2.0 }, attack: { type: "RED", min: 3, max: 5, windup: 0.6, cd: 1.3, range: 16 },
      // fan combat: a telegraphed lunge at someone keeping their distance, a stagger when hit hard by a group,
      // and slow recovery when nobody is fighting it (a lone agent can't wear it down by retreating and coming back)
      lunge: { min: 34, max: 90, windup: 0.75, speed: 190, dist: 72, cd: 6, dmg: [4, 6], recover: 0.7 },
      stagger: { pct: 0.15, win: 3, ms: 1.4, cd: 7 }, regen: { after: 8, pct: 0.02 } },
    guidelines: ["작업 결과가 '나쁨'이면 클리포트 카운터가 줄어든다."],
    story: [{ obs: 0, text: "분노와 비명이 머릿속을 채운 환상체. 이마의 상처는 아물지 않는다. 구속복을 입었지만 그 무엇도 그를 묶어 두지 못한다." },
      { obs: 1, text: "연구원들은 그를 늘 경계했다. 구속복 따위로는 그를 담을 수 없다고 느꼈다." },
      { obs: 2, text: "온갖 약물이 그의 몸에 들어갔다. 그는 점점 말을 잃었고, 공격성과 함께 자기 자신도 잃어 갔다." },
      { obs: 3, text: "\"머리가 쇠로 변하는 것 같아.\" 그는 머리를 벽에 찧기 시작했다." }],
    ego: {
      weapon: { id: "regret", name: "후회", risk: "TETH", type: "RED", damage: [12, 18], speed: "느림", range: "김", kind: "망치", cost: 25, stock: 2, req: {} },
      suit: { id: "regret", name: "후회", risk: "TETH", resist: { RED: 0.7, WHITE: 1.2, BLACK: 0.8, PALE: 2.0 }, cost: 25, stock: 2, req: {} },
      gift: { id: "regret", name: "후회", slot: "입", chance: 0.05, bonus: { fortitude: 2, prudence: 2 } },
    },
    flavor: { 0: ["거친 숨소리가 격리실을 채운다."], 2: ["그는 바닥만 노려보며 몸을 떤다."], 4: ["구속복의 벨트가 삐걱인다."], 6: ["\"…너 같은 게 나 같은 놈 때문에 죽는 거야.\""], 8: ["이마의 상처에서 피가 배어 나온다."] },
  },

  armor: {
    id: "armor", code: "O-05-61", name_ko: "부서져 가는 갑옷", name_en: "Crumbling Armor", risk: "TETH", escape: false, qliphoth_max: null,
    sprite: "armor", portrait: "armor_portrait", work_damage: { type: "RED", min: 2, max: 4 }, pe_box_max: 12, box_speed: 0.3, work_cooldown_ms: 10000,
    outcome: { good: [11, 12], normal: [6, 10], bad: [0, 5] },
    work_preference: { instinct: P([C, C, C, C, H], [50, 50, 55, 55, 60]), insight: P([C, C, C, C, C], [40, 40, 40, 40, 40]),
      attachment: P([L, L, L, L, L], [0, 0, 0, 0, 0]), repression: P([H, H, H, H, H], [60, 60, 65, 65, 70]) },
    extract_line: "\"죽음을 두려워 하지 않는 자에게만 삶을 허락한다\"",
    special: "armor", info_cost: { basic: 8, pref_each: 4, tips_each: 3, escape: 8 },
    observation_bonus: [{ level: 1, work_speed: 5 }, { level: 2, success_rate: 0.05 }, { level: 3, work_speed: 5 }, { level: 4, success_rate: 0.05, unlock: ["weapon", "suit"] }],   // original: IV unlocks both
    gift_unlock: 99,
    guidelines: ["용기가 낮은(I) 직원이 격리실에 들어갔다가 목이 잘린 채 발견되었다.",
      "억압 작업을 한 직원에게서 갑옷과 같은 성분의 조각(부서져 가는 갑옷-01)이 발견되었다. 직원은 갑옷이 자신을 지켜 주는 것 같다고 말했다.",
      "조각을 지닌 직원이 억압 작업을 거듭할 때마다 조각의 효과가 달라졌다.",
      "<주의> 조각을 지닌 직원에게 애착 작업을 시키지 말 것. 격리실에 들어서는 순간 목이 잘린다.",
      "<주의> 조각을 지닌 채 억압 작업을 지나치게 하면 효과가 점점 해롭게 변한다."],
    story: [{ obs: 0, text: "수백 년 전에 쓰였을 법한 낡은 갑옷. 바닥에는 '죽음을 두려워하지 않는 자에게만 삶이 허락된다'고 새겨져 있다." },
      { obs: 1, text: "투구 안에서 푸른 빛 하나가 깜빡인다." },
      { obs: 2, text: "겁먹은 자는 이 갑옷 앞에 설 자격이 없다." },
      { obs: 3, text: "용기는 넘칠수록 어리석음이 된다." }],
    ego: {
      weapon: { id: "daredevil", name: "필사즉생", risk: "HE", type: "PALE", damage: [7, 9], speed: "빠름", range: "보통", kind: "검", cost: 35, stock: 1, req: { justice: 2 } },
      suit: { id: "daredevil", name: "필사즉생", risk: "TETH", resist: { RED: 0.6, WHITE: 0.9, BLACK: 0.9, PALE: 2.0 }, cost: 30, stock: 1, req: { temperance: 2 } },
      gift: { id: "armor", name: "북돋아진 용기 / 무모해진 용기", slot: "모자", chance: 0, bonus: {}, note: "억압 작업마다 단계가 오른다 (파란색 → 하늘색 → 주황색 → 빨간색 오라)" },
    },
    flavor: { 0: ["갑옷이 조용히 당신을 내려다본다."], 2: ["녹슨 이음매에서 쇳소리가 난다."], 4: ["투구 속 푸른 눈이 가늘어진다."], 6: ["\"두려워하는가?\""], 8: ["벚꽃 그림만은 바래지 않았다."] },
  },

  mhz176: {
    id: "mhz176", code: "T-06-27", name_ko: "1.76 MHz", name_en: "1.76 MHz", risk: "TETH", escape: false, qliphoth_max: 4,
    sprite: "abno_176mhz", portrait: "abno_176mhz_portrait", anim: { frames: 16, fps: 12, w: 32, h: 32 },
    work_damage: { type: "WHITE", min: 2, max: 4 }, pe_box_max: 12, box_speed: 0.3, work_cooldown_ms: 10000,
    outcome: { good: [10, 12], normal: [6, 9], bad: [0, 5] },
    work_preference: { instinct: P([C, C, C, C, C], [40, 40, 40, 40, 40]), insight: P([C, L, L, L, L], [40, 30, 20, 20, 20]),
      attachment: P([L, L, L, L, L], [20, 10, 0, 0, 0]), repression: P([C, C, H, H, H], [55, 55, 60, 60, 60]) },
    rate_mod: [{ stat: "fortitude", rank: 0, mul: 1.2 }],   // original: Fortitude I works ×1.2
    extract_line: "잊어서는 안 될 그날의 기록.",
    special: "radio", info_cost: { basic: 12, pref_each: 4, tips_each: 2, escape: 12 },
    observation_bonus: [{ level: 1, work_speed: 5 }, { level: 2, success_rate: 0.05, unlock: "gift" }, { level: 3, work_speed: 5, unlock: "suit" }, { level: 4, success_rate: 0.05 }],
    gift_unlock: 2,
    guidelines: ["용기가 높은 직원일수록 작업 성공률이 낮았다. 이 환상체 곁에서는 폭력적인 충동이 빠르게 타오르는 듯하다.",
      "작업 결과가 '보통'이면 클리포트 카운터가 보통 확률로 줄었다.",
      "작업 결과가 '나쁨'이면 클리포트 카운터가 높은 확률로 줄었다.",
      "작업 중 직원이 패닉에 빠지자 클리포트 카운터가 줄었다.",
      "작업 결과가 '좋음'이면 클리포트 카운터가 올랐다. PE-박스를 모두 채우면 2 올랐다.",
      "카운터가 0이 된 뒤, 시설 곳곳의 감시 카메라에 정체 모를 잡음이 잡혔다. 잡음은 이 격리실에서 시작된 것으로 보인다.",
      "잡음에 잠식된 구역은 클리포트 카운터가 완전히 회복될 때까지 계속 늘어났다."],
    story: [{ obs: 0, text: "눈에 보이는 형체가 없는 현상. 특정 구역에 들어간 직원들이 같은 환각을 겪고 정신이 오염되면서 처음 발견되었다." },
      { obs: 1, text: "라디오를 1.76 MHz에 맞추고 기다리자, 잡음 너머로 누군가 도움을 청하는 듯한 목소리가 들려왔다." },
      { obs: 2, text: "목소리가 끊긴 뒤 커다란 폭발음이 이어졌고, 여러 사람의 비명이 섞여 들렸다. 그리고 모든 것이 조용해졌다." },
      { obs: 3, text: "그 자리에 있던 직원들은 이유 없이 서로를 향한 분노에 사로잡혔다. 그날의 일을 상담받겠다는 사람은 아무도 없었다." }],
    ego: {
      suit: { id: "noise", name: "노이즈", risk: "TETH", resist: { RED: 1.2, WHITE: 0.7, BLACK: 0.6, PALE: 2.0 }, cost: 30, stock: 1, req: { prudence: 2 } },
      gift: { id: "noise", name: "노이즈", slot: "브로치", chance: 0.05, bonus: { move: 2, atk: 2 }, note: "같은 환상체의 방어구와 함께 착용하면 정신력 −10, 공격 속도 +10" },
    },
    flavor: { 0: ["격리실 전체에 불길한 압박감이 감돈다."], 2: ["슬픔과 분노가 뒤섞인 기운이 방 안을 짓누른다."], 4: ["어디선가 비릿한 냄새가 난다."], 6: ["멀리서 누군가 울부짖는 소리가 들린 것 같다."], 8: ["잡음 사이로 폭발음이 섞여 든다."] },
  },

  fairy_festival: {
    id: "fairy_festival", code: "F-04-83", name_ko: "요정의 축제", name_en: "Fairy Festival", risk: "ZAYIN", escape: false, qliphoth_max: null,
    sprite: "fairy_festival_idle", portrait: "fairy_festival_portrait", anim: { frames: 12, fps: 12, w: 32, h: 32 },   // Gemini queen + PixelFX status/lc-fairy-idle
    work_damage: { type: "RED", min: 1, max: 2 }, pe_box_max: 10, box_speed: 0.3, work_cooldown_ms: 10000,
    outcome: { good: [6, 10], normal: [3, 5], bad: [0, 2] },
    work_preference: { instinct: W([70, 70, 70, 70, 70]), insight: W([50, 40, 30, 30, 30]), attachment: W([70, 60, 50, 50, 50]), repression: W([50, 40, 30, 30, 30]) },
    extract_line: "요정들이 돌봐 주는 동안에는 모든 것이 평온할 거예요.",
    special: "fairy", info_cost: { basic: 8, pref_each: 2, tips_each: 3, escape: 8 },
    observation_bonus: [{ level: 1, success_rate: 0.05, unlock: "gift" }, { level: 2, work_speed: 5, unlock: "suit" }, { level: 3, success_rate: 0.05, unlock: "weapon" }, { level: 4, work_speed: 5 }],
    gift_unlock: 1,
    guidelines: ["작업 결과가 '보통' 이상이면 작은 요정들이 직원 주위에 나타났다.",
      "작은 요정들은 잠시 동안 직원의 체력을 치료해 주었다.",
      "요정의 보살핌을 받는 직원을 다른 격리실로 보내면, 그 직원은 그 자리에서 요정들에게 잡아먹힌다."],
    story: [{ obs: 0, text: "날개 두 쌍에 작은 몸집을 한 요정 무리. 늘 한데 모여 다닌다." },
      { obs: 1, text: "알아들을 수 없는 말로 서로 속삭이며, 격리실에 들어온 직원을 따라다니며 상처를 낫게 한다. 직원들은 이것을 '요정의 보살핌'이라 부른다." },
      { obs: 2, text: "보살핌의 이유는 친절이 아니었다. 요정들은 고기가 상하지 않게 지키고 있었을 뿐이다. 사고율이 크게 줄었기에, 그 사실은 직원들에게 알리지 않기로 했다." }],
    art: "a swarm of glowing tiny fairies around one larger fairy queen: aquamarine skin, round belly, four thin arms, two pairs of insect wings, a tail; soft cyan glow",
    ego: {
      weapon: { id: "wingbeat", name: "날갯짓", risk: "ZAYIN", type: "RED", damage: [5, 7], speed: "보통", range: "짧음", kind: "둔기", cost: 15, stock: 5, req: {} },
      suit: { id: "wingbeat", name: "날갯짓", risk: "ZAYIN", resist: { RED: 0.8, WHITE: 0.8, BLACK: 1.0, PALE: 2.0 }, cost: 20, stock: 5, req: {} },
      gift: { id: "wingbeat", name: "날갯짓", slot: "손", chance: 0.05, bonus: { rate: 2, work: 2 } },
    },
    flavor: { 0: ["작은 날갯짓 소리가 귓가를 간질인다."], 2: ["요정들이 알 수 없는 말로 킥킥거린다."], 4: ["요정 하나가 직원의 어깨에 내려앉았다."], 6: ["요정들이 당신을 유심히 바라본다."], 8: ["요정 여왕이 미소 짓는다."] },
  },

  wellcheers: {
    id: "wellcheers", code: "F-05-52", name_ko: "뚜껑 따인 웰치어스", name_en: "Opened Can of WellCheers", risk: "ZAYIN", escape: false, qliphoth_max: null,
    sprite: "wellcheers", portrait: "wellcheers_portrait",
    work_damage: { type: "RED", min: 1, max: 2 }, pe_box_max: 10, box_speed: 0.3, work_cooldown_ms: 10000,
    outcome: { good: [8, 10], normal: [5, 7], bad: [0, 4] },
    work_preference: { instinct: W([70, 70, 60, 60, 60]), insight: W([70, 70, 60, 60, 60]), attachment: W([50, 50, 40, 40, 40]), repression: W([50, 50, 40, 40, 40]) },
    extract_line: "어디선가 갈매기 우는 소리가 들려온다.",
    special: "soda", info_cost: { basic: 8, pref_each: 2, tips_each: 2, escape: 8 },
    observation_bonus: [{ level: 1, success_rate: 0.05, unlock: "gift" }, { level: 2, work_speed: 5, unlock: "suit" }, { level: 3, success_rate: 0.05, unlock: "weapon" }, { level: 4, work_speed: 5 }],
    gift_unlock: 1,
    guidelines: ["작업이 끝나면 자판기에서 음료 캔이 나온다. 작업 종류에 따라 나오는 음료가 다르다.",
      "본능 작업 뒤에는 빨간 캔이 나왔다. 마신 직원의 체력이 회복되었다.",
      "통찰 작업 뒤에는 파란 캔이 나왔다. 정신력 회복에 효과가 있었다.",
      "애착·억압 작업 뒤에는 보라색 캔이 나왔다. 체력과 정신력이 함께 회복되었다.",
      "<주의> 작업 결과가 '나쁨'이면 자판기가 주는 음료를 절대 마시지 말 것."],
    story: [{ obs: 0, text: "반짝이는 회색 음료 자판기와, 작업복에 노란 장화를 신은 새우 두 마리." },
      { obs: 1, text: "자판기는 비면 저절로 채워진다. 새우들은 늘 그 곁에서 무언가를 기다린다." },
      { obs: 2, text: "나쁜 날에 음료를 마신 직원은 그 자리에서 잠들었고, 밀려든 파도와 함께 사라졌다. 어디선가 고깃배 소리가 들렸다고 한다." }],
    art: "a flashy grey soda vending machine with a can slot, and two humanoid shrimp fishermen in grey overalls and yellow rubber boots standing beside it",
    ego: {
      weapon: { id: "soda", name: "소다", risk: "ZAYIN", type: "RED", damage: [1, 2], speed: "빠름", range: "김", kind: "권총", cost: 15, stock: 2, req: {} },
      suit: { id: "soda", name: "소다", risk: "ZAYIN", resist: { RED: 0.8, WHITE: 1.0, BLACK: 1.0, PALE: 2.0 }, cost: 10, stock: 5, req: {} },
      gift: { id: "soda", name: "소다", slot: "입2", chance: 0.05, bonus: { fortitude: 2 } },
    },
    flavor: { 0: ["어디선가 갈매기 소리가 들린다."], 2: ["자판기가 낮게 웅웅거린다."], 4: ["새우들이 팔을 천천히 흔든다."], 6: ["희미한 바다 냄새가 난다."], 8: ["캔 하나가 덜컥 떨어지는 소리가 났다."] },
  },

  old_faith: {
    id: "old_faith", code: "T-09-97", name_ko: "오래전의 믿음과 약속", name_en: "Old Faith and Promise", risk: "ZAYIN", escape: false, qliphoth_max: null, tool: true, toolType: "single",
    sprite: "old_faith", portrait: "old_faith_portrait", special: "faith", pe_box_max: 0, work_cooldown_ms: 0,
    extract_line: "배신당한 마음들은 길어지는 시간의 복도 속으로 가라앉아 잊혀 갔다.",
    info_cost: { basic: 0, pref_each: 0, tips_each: 0, escape: 0 }, observation_bonus: [],
    guidelines: ["E.G.O 무기를 맡기면 시설이 모은 에너지를 조금 써서 무기를 강화한다.",
      "강화된 무기는 공격력이 오른다. 하루가 지나면 효과가 사라진다.",
      "강화에 실패하면 맡긴 E.G.O 무기를 잃는다. 하루를 다시 시작해도 돌아오지 않는다."],
    story: [{ obs: 0, text: "격리실에 매달린 수수께끼의 구슬. 퍼즐 조각처럼 이어 붙은 대리석 도마뱀 두 마리가 그것을 지킨다." },
      { obs: 0, text: "욕심도 기대도 없이 맡기면, 뜻밖의 보답을 받을지도 모른다." }],
    art: "a hanging bubble-like glass orb held between two marble chameleons made of jigsaw-puzzle pieces, each with one rhombus eye; one clings to the ceiling ropes above, one below",
    ego: null,
  },

  heart: {
    id: "heart", code: "T-09-77", name_ko: "열망하는 심장", name_en: "The Heart of Aspiration", risk: "TETH", escape: false, qliphoth_max: null, tool: true,
    extract_line: "과한 열망은 그릇된 흥분을 초래했다.",
    sprite: "heart", portrait: "heart_portrait", pe_box_max: 0, work_cooldown_ms: 0, special: "heart",
    info_cost: { basic: 0, pref_each: 0, tips_each: 0, escape: 0 }, observation_bonus: [],
    guidelines: ["열망하는 심장을 장착한 직원은 체력과 공격 속도가 오른다.",
      "아무것도 공격하지 않은 채 반납하면 이성을 잃고 주변의 모든 것을 공격한다.",
      "빌린 지 30초가 지나기 전에 반납해도 같은 일이 일어난다."],
    story: [{ obs: 0, text: "주인 없는 심장. 몸에서 떼어 낸 뒤에도 여전히 뛰고 있다." }, { obs: 0, text: "빌려 가면 박동이 두 배로 빨라지며, 빌린 이의 활력과 힘을 끌어올린다." }],
    ego: null,
  },
};

export const EXTRACT_POOL = ["spider_bud", "murderer", "armor", "mhz176", "fairy_festival", "wellcheers", "heart", "old_faith"];

// GIFT definitions by slot. `stats` add to virtues (so they can move ranks), `sub` adds sub-stats (rate %, work speed, attack/move speed).
export const GIFT_DEFS = {
  penitence: { name: "참회", slot: "hat", abno: "one_sin", stats: { prudence: 2 }, sub: {}, abnoRate: 0.10 },
  redeyes: { name: "적안", slot: "eye", abno: "spider_bud", stats: {}, sub: { rate: 2, work: 2 } },   // Korean wiki: +2 / +2
  regret: { name: "후회", slot: "mouth", abno: "murderer", stats: { fortitude: 2, prudence: 2 }, sub: {} },
  wingbeat: { name: "날갯짓", slot: "hand", abno: "fairy_festival", stats: {}, sub: { rate: 2, work: 2 } },
  soda: { name: "소다", slot: "mouth2", abno: "wellcheers", stats: { fortitude: 2 }, sub: {} },
  // 1.76 MHz: with the same abnormality's suit worn as well, SP −10 and attack speed +10 more (original)
  noise: { name: "노이즈", slot: "brooch", abno: "mhz176", stats: {}, sub: { move: 2, atk: 2 }, set: { suit: "noise", stats: { prudence: -10 }, sub: { atk: 10 } } },
  // Crumbling Armor: stage grows with each Repression work while worn (original values)
  armor: { name: "북돋아진 용기", slot: "hat", abno: "armor", stages: [
    { name: "북돋아진 용기 (파란색 오라)", stats: {}, sub: { atk: 10, move: 10 }, color: "#3a6ae8", aura: "blue" },
    { name: "무모해진 용기 (하늘색 오라)", stats: { fortitude: -5 }, sub: { atk: 10, move: 10 }, color: "#7ac8f0", aura: "sky" },
    { name: "무모해진 용기 (주황색 오라)", stats: { fortitude: -10 }, sub: { atk: 15, move: 15 }, color: "#f09a29", aura: "orange" },
    { name: "무모해진 용기 (빨간색 오라)", stats: { fortitude: -20 }, sub: { atk: 20, move: 20 }, color: "#e8574a", aura: "red" },
  ] },
};
export const SLOT_KO = { hat: "모자", eye: "눈", mouth: "입", brooch: "브로치", hand: "손", mouth2: "입 2" };
