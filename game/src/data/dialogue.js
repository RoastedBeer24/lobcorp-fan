// Built-in dialogue (works without any API key). Fan-written Korean lines — not taken from the original game.
// SCENES: short exchanges two colleagues have when they stop to chat. `when` lists the situations a scene fits
// (see sys/dialogue.js sceneMood); lines alternate between "a" (who started) and "b". Variables:
// {a} {b} names, {abno} an abnormality one of them worked on, {dead} a colleague who died, {dept} their department.
// REPLIES: what an employee answers when the player (or a guest) talks to them, by topic and mood.
// CLERK: the clerks' short answers (clerks never start a conversation and rarely join one).
// Add lines freely: one entry is one more possibility.
export const SCENES = [
  // ---- ordinary days ----
  { id: "coffee", when: ["idle", "morning"], lines: [["a", "커피 마셨어요?"], ["b", "벌써 세 잔째예요. 손이 안 떨리는 게 신기하네요."], ["a", "여기선 떨리는 게 정상이죠."]] },
  { id: "sleep", when: ["idle", "tired"], lines: [["a", "어제 잠은 좀 잤어요?"], ["b", "눈 감으면 격리실 문이 보여서요."], ["a", "…저도요. 그래도 버텨 봐요."]] },
  { id: "lunch", when: ["idle"], lines: [["a", "점심 메뉴 봤어요? 또 그 회색 스튜래요."], ["b", "맛은 없어도 배는 부르잖아요."], ["a", "그게 여기 모토 같네요."]] },
  { id: "manual", when: ["idle", "morning"], lines: [["a", "관리 지침 다 외웠어요?"], ["b", "반쯤요. 나머지 반은 몸으로 배우는 중이에요."], ["a", "몸으로 배우면 곤란한 것도 있으니까 꼭 다 읽어요."]] },
  { id: "window", when: ["idle"], lines: [["a", "여기는 창문이 하나도 없네요."], ["b", "밖을 보면 마음이 약해진대요."], ["a", "누가 그래요?"], ["b", "…위에서요."]] },
  { id: "weekend", when: ["idle"], lines: [["a", "쉬는 날 뭐 할 거예요?"], ["b", "쉬는 날이 있었나요?"], ["a", "…있다고 믿고 싶네요."]] },
  { id: "elevator", when: ["idle"], lines: [["a", "엘리베이터 소리 들릴 때마다 깜짝 놀라요."], ["b", "익숙해지면 오히려 안 들리면 불안해져요."]] },
  { id: "rumor", when: ["idle"], lines: [["a", "아래층에 새 부서가 열린다던데요."], ["b", "사람이 늘어나는 건 좋은데…"], ["a", "줄어드는 속도도 빨라지겠죠."]] },
  { id: "music", when: ["idle"], lines: [["a", "가끔 복도에서 노래가 들리지 않아요?"], ["b", "못 들은 걸로 해요. 그게 오래 사는 법이에요."]] },
  { id: "plant", when: ["idle"], lines: [["a", "관제실에 화분 하나 둘까요?"], ["b", "지난번 화분은 사흘 만에 시들었어요."], ["a", "여기 공기가 문제인가…"]] },
  { id: "badge", when: ["idle", "morning"], lines: [["a", "사원증 사진 너무 이상하게 나왔어요."], ["b", "다들 그래요. 그날따라 다들 눈이 퀭하거든요."]] },
  { id: "count", when: ["idle"], lines: [["a", "오늘 에너지 얼마나 모였을까요?"], ["b", "단말기 보면 알겠지만… 보고 싶지 않네요."]] },
  // ---- morning ----
  { id: "morning1", when: ["morning"], lines: [["a", "좋은 아침이에요, {b} 씨."], ["b", "아침인지 밤인지 여긴 구분이 안 돼요."], ["a", "출근했으면 아침이죠."]] },
  { id: "morning2", when: ["morning"], lines: [["a", "오늘 할당량 들었어요?"], ["b", "어제보다 늘었더라고요."], ["a", "늘 그렇죠. 오늘도 무사히 끝내요."]] },
  { id: "morning3", when: ["morning"], lines: [["a", "{dept} 오늘 분위기 어때요?"], ["b", "조용해요. 조용한 게 제일 무섭지만요."]] },
  // ---- tired / low spirits ----
  { id: "tired1", when: ["tired"], lines: [["a", "{b} 씨, 안색이 안 좋아요."], ["b", "괜찮아요. 잠깐 앉아 있으면 나아져요."], ["a", "재생로 근처에 있어요. 무리하지 말고요."]] },
  { id: "tired2", when: ["tired"], lines: [["a", "머리가 좀 울려요."], ["b", "정신력 떨어진 거예요. 쉬어야 해요."], ["a", "쉴 틈이 있어야 쉬죠…"]] },
  { id: "tired3", when: ["tired"], lines: [["a", "가끔 내가 왜 여기 있나 싶어요."], ["b", "다들 한 번씩은 그래요."], ["b", "그래도 같이 있잖아요."]] },
  // ---- after work ----
  { id: "good1", when: ["work_good"], lines: [["a", "방금 {abno} 작업, 생각보다 잘 끝났어요."], ["b", "운이 좋았네요. 아니면 실력이거나."], ["a", "실력이라고 해 둘게요."]] },
  { id: "good2", when: ["work_good"], lines: [["a", "{abno}가 오늘은 기분이 좋아 보였어요."], ["b", "그런 날도 있어야죠. 기록해 두세요."]] },
  { id: "good3", when: ["work_good"], lines: [["b", "작업 잘 됐다면서요?"], ["a", "PE-박스가 꽤 나왔어요."], ["b", "오늘 할당량 걱정은 덜었네요."]] },
  { id: "bad1", when: ["work_bad"], lines: [["a", "{abno} 작업 망쳤어요…"], ["b", "다친 데는 없어요?"], ["a", "조금요. 다음엔 다른 작업으로 해 볼래요."]] },
  { id: "bad2", when: ["work_bad"], lines: [["a", "{abno}가 저를 싫어하는 것 같아요."], ["b", "선호 작업 확인해 봤어요? 정보가 없으면 다들 그래요."]] },
  { id: "bad3", when: ["work_bad"], lines: [["b", "괜찮아요? 손이 떨리는데요."], ["a", "격리실 안에서 뭔가 속삭였어요."], ["b", "…잊어버려요. 그게 제일 좋아요."]] },
  // ---- after a breach ----
  { id: "breach1", when: ["breach"], lines: [["a", "아까 그거… 진짜 끝난 거죠?"], ["b", "진압됐대요. 다시 격리실로 돌아갔어요."], ["a", "다시 나올 수도 있잖아요."]] },
  { id: "breach2", when: ["breach"], lines: [["a", "{abno} 나왔을 때 심장 멎는 줄 알았어요."], ["b", "저는 그냥 도망쳤어요. 부끄럽지만."], ["a", "살아 있으면 된 거예요."]] },
  { id: "breach3", when: ["breach"], lines: [["b", "다음엔 같이 붙어요. 혼자 덤비면 안 돼요."], ["a", "맞아요. 셋이면 해볼 만했어요."]] },
  // ---- after a death ----
  { id: "death1", when: ["death"], lines: [["a", "{dead} 씨 얘기 들었어요?"], ["b", "…네."], ["a", "어제까지만 해도 같이 밥 먹었는데."]] },
  { id: "death2", when: ["death"], lines: [["a", "{dead} 씨 자리, 아직 그대로예요."], ["b", "치우지 마요. 조금만 더 그대로 둬요."]] },
  { id: "death3", when: ["death"], lines: [["b", "우리도 언젠가는…"], ["a", "그런 말 하지 마요."], ["a", "오늘은 살아서 퇴근해요. 그것만 생각해요."]] },
  { id: "death4", when: ["death"], lines: [["a", "{dead} 씨가 마지막에 뭐라고 했는지 알아요?"], ["b", "몰라요. 알고 싶지도 않아요."]] },
  // ---- after a panic ----
  { id: "panic1", when: ["panic"], lines: [["a", "아까 비명 들었어요?"], ["b", "정신이 무너진 사람이 있었대요."], ["a", "남 일 같지가 않네요."]] },
  { id: "panic2", when: ["panic"], lines: [["b", "WHITE 무기 있으면 붙잡아 줄 수 있대요."], ["a", "그런 거 하나쯤 있었으면 좋겠네요."]] },
  // ---- quota almost met ----
  { id: "quota1", when: ["quota"], lines: [["a", "에너지 거의 다 찼대요."], ["b", "조금만 더요. 오늘은 일찍 끝날지도 몰라요."]] },
  { id: "quota2", when: ["quota"], lines: [["a", "목표 채우면 바로 퇴근이죠?"], ["b", "관리자님이 업무 종료를 누르면요."], ["a", "제발 눌러 주시길."]] },
  // ---- a newcomer (hired today) ----
  { id: "new1", when: ["newbie"], lines: [["a", "오늘 처음이죠? {b} 씨."], ["b", "네, 잘 부탁드려요."], ["a", "규칙 하나만요. 혼자 영웅 되려고 하지 마요."]] },
  { id: "new2", when: ["newbie"], lines: [["b", "여기 원래 이렇게 조용해요?"], ["a", "조용할 때 쉬어 둬요. 시끄러워지면 쉴 틈 없어요."]] },
  // ---- veterans ----
  { id: "vet1", when: ["veteran"], lines: [["a", "우리 입사 동기, 이제 몇 명 남았죠?"], ["b", "세는 거 그만뒀어요."]] },
  { id: "vet2", when: ["veteran"], lines: [["b", "선배는 어떻게 이렇게 오래 버텼어요?"], ["a", "운이 좋았지. 그리고 지침은 꼭 지켰고."]] },
];

// the player talks to an employee: topics and the answers they can get (mood: ok / low / shaken)
export const TOPICS = [
  { id: "greet", ko: "안부 묻기" },
  { id: "abno", ko: "환상체 얘기" },
  { id: "recent", ko: "최근 일" },
  { id: "cheer", ko: "격려하기" },
  { id: "advice", ko: "조언 구하기" },
];
export const REPLIES = {
  greet: {
    ok: ["아, 네. 저는 괜찮아요.", "오늘은 그럭저럭이에요. 고마워요.", "{me} 씨도 무사하네요. 다행이에요.", "바쁘지만 버틸 만해요."],
    low: ["솔직히… 좀 힘들어요.", "괜찮은 척하는 중이에요.", "잠깐만 쉬면 나아질 거예요."],
    shaken: ["손이 아직 떨려요…", "아까 일이 머리에서 안 떠나요.", "말 걸어 줘서 고마워요. 혼자 있기 싫었어요."],
  },
  abno: {
    known: ["{abno} 말이죠? {pref} 작업이 그나마 낫더라고요.", "{abno}는 {pref} 작업이 잘 맞는 것 같아요. 제 경험으로는요.", "{abno} 앞에서는 숨소리도 조심하게 돼요."],
    unknown: ["아직 잘 모르겠어요. 정보가 더 필요해요.", "환상체 얘기는… 하면 할수록 무서워져요.", "관찰 기록을 더 쌓아야 알 것 같아요."],
  },
  recent: {
    death: ["{dead} 씨 일은… 아직 실감이 안 나요.", "{dead} 씨가 없으니까 부서가 너무 조용해요."],
    breach: ["{abno} 탈출했을 때 정말 끝인 줄 알았어요.", "진압돼서 다행이지만, 또 그럴까 봐 무서워요."],
    panic: ["누가 정신을 놓는 걸 봤어요. 남 일 같지 않아요.", "그 비명이 아직 귀에 남아 있어요."],
    work_good: ["{abno} 작업이 잘 끝났어요. 오랜만에 기분이 좋네요.", "오늘은 운이 따르는 날인가 봐요."],
    work_bad: ["{abno} 작업을 망쳐서 좀 다쳤어요.", "다음엔 더 잘할 수 있을 거예요. 아마도요."],
    none: ["별일 없었어요. 그게 제일 좋은 거죠.", "조용했어요. 조용한 날이 계속됐으면 좋겠어요."],
  },
  cheer: {
    ok: ["고마워요. 힘이 나네요.", "{me} 씨도요. 같이 버텨요.", "그 말 들으니까 좀 낫네요."],
    low: ["…고마워요. 조금만 더 해 볼게요.", "그렇게 말해 주는 사람이 있어서 다행이에요."],
    shaken: ["고마워요. 정말로요.", "네… 네. 정신 차릴게요."],
  },
  advice: {
    ok: ["작업 전에 선호도부터 확인해요. 그게 제일 중요해요.", "탈출하면 절대 혼자 덤비지 마요.", "정신력 떨어지면 바로 재생로 쪽으로 가요.", "공격 예고가 보이면 옆으로 피해요. 그거면 살아요."],
    low: ["저도 조언할 처지는 아닌데… 무리하지 마요.", "쉬어요. 쉬는 것도 일이에요."],
    shaken: ["모르겠어요… 그냥 살아남아요.", "오늘은 제가 조언을 듣고 싶어요."],
  },
};

// clerks: short, polite, never start a conversation
export const CLERK = {
  greet: ["네, 별일 없습니다.", "업무 중입니다.", "아, 네. 수고하십니다."],
  abno: ["저희는 격리실 근처엔 안 가요.", "잘 모르겠습니다. 정규 직원분께 여쭤보세요."],
  recent: ["사무실은 조용했어요.", "서류가 좀 밀렸습니다."],
  cheer: ["감사합니다.", "네, 힘낼게요."],
  advice: ["저는 그런 건 잘 몰라서요.", "매뉴얼 3장에 나와 있었던 것 같아요."],
  shaken: ["죄, 죄송해요… 지금은 좀…", "괜찮아요, 괜찮아요…"],
};
