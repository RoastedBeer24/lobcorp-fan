// Numbers and names. Nothing here knows about rendering.
export const CELL = 1.5;            // metres per grid cell
export const PARTY = 5;             // a crew is always five; empty places are filled by AI agents
export const BODY_R = 0.3;

export const ITEMS = {   // w: kg, v: what the company pays, tier: how deep it lies
  coil: { name: "구리 코일", w: 4, v: 55, tier: 0 },
  meds: { name: "의약품 상자", w: 2, v: 90, tier: 0 },
  cells: { name: "축전지 묶음", w: 7, v: 140, tier: 1 },
  drum: { name: "기록 드럼", w: 5, v: 165, tier: 1 },
  gauge: { name: "정밀 계측기", w: 4, v: 230, tier: 2 },
  sample: { name: "밀봉 표본통", w: 6, v: 320, tier: 2 },
  tape: { name: "멎은 테이프", w: 1, v: 260, tier: 9 },   // left behind by 되감는 것
  // supplies: used up on the spot, not carried
  battery: { name: "전지", supply: true }, ammo: { name: "권총 탄약", supply: true }, medkit: { name: "구급 키트", supply: true },
};
export const SLOTS = 4;

export const MOVE = { walk: 2.7, run: 4.7, crouch: 1.35, accel: 13 };
export const LIGHT = { drain: 100 / 330, range: 15, cone: 0.42 };        // % per second; half angle in radians
export const GUN = { mag: 8, spare: 8, dmg: 4, gap: 0.32, reload: 1.7, noise: 45, range: 30 };
export const BAR = { dmg: 1.5, gap: 0.72, hit: 0.24, noise: 5, range: 1.95, arc: 0.7 };
export const DOWN_T = 45, REVIVE_T = 3;

export const LIFT = { travel: 40, open: 45, noise: 60 };
export const FLOOD = { from: 540, full: 720, drown: 750, depth: 1.25 };   // seconds
export const PAY = { quota: 1800, rent: 60, loss: 140, gear: 90 };

// Agents come from everywhere; the company files them by call sign.
export const CALLSIGNS = ["마로", "이든", "코발", "세이블", "린덴", "오르카", "바스켓", "퀼", "하퍼", "토렌", "니켈", "베일", "시더", "라스크", "펜넬", "그레인", "모스", "딜런", "아셀", "핀치"];
export const COLORS = ["#e8b23a", "#4fb3d9", "#d9654f", "#7fc46a", "#b58be0"];

export const ROOM_KO = { hall: "승강기 홀", shops: "상점 통로", machine: "기계실", drain: "배수로", storage: "보관고", platform: "승강장", office: "관리실" };
