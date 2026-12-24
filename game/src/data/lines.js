// Employee remarks shown in the log (paraphrased in Korean after the original's line categories; not translations).
// Keys: fear level 1 긴장 · 2 공포 · 3 절망 · 4 압도. Add lines freely — one is picked at random.
export const LINES = {
  abno: {
    1: ["숨 고르고… 하던 대로만 하자.", "괜찮아, 매뉴얼대로만 하면 돼.", "조금 떨리네. 천천히 가자."],
    2: ["다리가 말을 안 듣네…", "실수하면 끝이야. 집중해.", "이건… 진짜 무섭다."],
    3: ["저건 사람이 상대할 게 아니야…", "여기서 살아 나갈 수 있을까.", "도망치고 싶어…"],
    4: ["아, 아아…", "보면 안 됐어. 보면 안 됐는데…", "머릿속이 하얘져…"],
  },
  death: {
    1: ["한 명 쓰러졌다! 다들 조심해!", "젠장, 또 누가 죽었어.", "정신 차려. 여기서 죽을 순 없어."],
    2: ["{name}…? 거짓말이지?", "방금까지 같이 있었는데…", "다음은 내 차례인 건가."],
    3: ["{name}가… 저렇게…", "이런 데서 어떻게 버티라는 거야.", "싫어, 싫어, 싫어…"],
    4: ["더는… 못 하겠어.", "다 죽을 거야. 우리 전부.", "……"],
  },
  panic: {
    1: ["누가 정신을 놓았어!", "저 비명, 더는 듣기 싫은데…", "나까지 저렇게 되면 안 돼."],
    2: ["선배도 저렇게 무너지는구나…", "저 눈… 보지 말자.", "나도 곧 저렇게 되는 걸까."],
    3: ["머리가 깨질 것 같아…", "그만해, 제발 그만해!", "누가 좀 말려 줘…"],
    4: ["하, 하하…", "다 미쳐 가고 있어.", "……"],
  },
  // when an employee breaks, by panic type
  break: {
    fortitude: ["다 죽여 버리겠어!", "가까이 오지 마!", "이제 상관없어. 전부 부숴 버릴 거야."],
    prudence: ["이제 지쳤어…", "그냥… 끝내고 싶어.", "미안해요, 관리자님."],
    temperance: ["여기서 나가야 해! 나가야 한다고!", "집에 갈래, 집에 보내 줘!", "으아아아아!"],
    justice: ["문을 열어야 해. 다 열어 줘야 해.", "저 안의 것들도 나오고 싶어 해.", "갇혀 있는 건 이제 그만."],
  },
};
export function pickLine(kind, key, vars = {}) {
  const list = LINES[kind]?.[key]; if (!list?.length) return null;
  return list[Math.floor(Math.random() * list.length)].replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
}
