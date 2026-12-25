// First-days guidance, shown once per save in the log (scene.hint(id)). Add a hint here and call hint("<id>") where it happens.
//   maxDay: stop offering it after this day · host: only the host/solo player sees it (management actions)
export const HINTS = {
  start: { maxDay: 1, text: "격리실 앞 단말기(상호작용 키)에서 작업을 지시하세요. 에너지를 목표치만큼 모으면 하루가 끝납니다." },
  regen: { maxDay: 2, text: "휴게실(메인룸)의 재생로 게이지가 찰 때마다 안에 있는 직원의 체력·정신력이 회복됩니다." },
  elevator: { maxDay: 3, text: "복도 양 끝의 엘리베이터로 다른 부서 층에 갈 수 있습니다." },
  console: { maxDay: 2, text: "환상체마다 선호하는 작업이 다릅니다. 처음 보는 환상체는 결과를 보며 알아내야 하고, 관찰 정보가 쌓이면 단말기에 표시됩니다." },
  fear: { maxDay: 3, text: "자신의 레벨보다 위험한 환상체를 마주하면 들어갈 때마다 정신력이 깎입니다(공포). 능력치를 올리거나 정보팀 '환상체 대응 매뉴얼'로 줄일 수 있습니다." },
  panic: { maxDay: 3, text: "정신력이 0이 되면 패닉합니다. WHITE·BLACK 무기로 때리면 정신력이 차올라 진정됩니다. RED·PALE은 체력만 깎으니 주의하세요." },
  corpse: { maxDay: 4, text: "시체를 본 직원은 정신력을 잃습니다. 시체 위에서 상호작용으로 들어 엘리베이터까지 옮기면 처리됩니다." },
  qli: { maxDay: 4, text: "클리포트 카운터가 0이 되면 환상체가 탈출합니다. 작업 결과·특수 조건에 따라 내려가니 관찰 정보를 확인하세요." },
  breach: { maxDay: 5, text: "탈출한 환상체는 시야 안의 사람을 노립니다. 여럿이 함께 제압하고, 위험하면 시야 밖으로 피하세요." },
  clerk: { maxDay: 4, text: "사무직은 부서마다 매일 5명씩 보충되는 비전투 직원입니다. 살아 있고 제정신인 사무직 수에 따라 부서의 사무직 효과(I·II·III)가 전 직원에게 적용됩니다. 부서의 정규 직원이 모두 죽으면 그 부서 사무직도 모두 목숨을 끊습니다." },
  deploy: { maxDay: 3, host: true, text: "배치 단계입니다. 관제실 단말기에서 직원 고용, 부서 개방·연구에 LOB를 쓸 수 있습니다. 작업을 시작하거나 '업무 개시'를 누르면 끝납니다." },
};
