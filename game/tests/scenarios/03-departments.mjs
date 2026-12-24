// 소속 버프 per department, 팀장 ×1.5, membership moves, prices.
import { S, expect, openGame, newGame } from "../harness.mjs";
export default async function ({ browser, url }) {
  const g = await openGame(browser, { url }); await newGame(g);
  const fx = (k) => g.ev(`JSON.stringify((${S}.memberOf('${k}').effects||[]).filter(x=>x.src==='dept').map(x=>(x.stat||x.sub||'growth')+':'+(x.v ?? x.growth)))`);
  expect(await g.ev(`${S}.G.floors[0].leader`) === "me", "host starts as 지휘팀 팀장");
  expect(await fx("me") === '["move:4"]', "팀장 move 3×1.5=4");
  await g.ev(`(() => { const s=${S}; s.G.lob=200; s.unlockFloor(1); s.unlockFloor(2); s.unlockFloor(3); s.hire({dept:1}); s.hire({dept:2}); s.hire({dept:3}); s.hire({dept:3}); })()`);
  const id = (i) => g.ev(`String(${S}.G.staff[${i}].id)`);
  expect(await fx(await id(0)) === '["temperance:3"]', "정보팀 절제 +3");
  expect(await fx(await id(1)) === '["fortitude:3","prudence:3"]', "안전팀 용기·지혜 +3");
  const spend = async (f, k) => { const a = await g.ev(`${S}.G.lob`); await g.ev(`${S}.upgradeFloor(${f},'${k}')`); return a - (await g.ev(`${S}.G.lob`)); };
  expect(await spend(0, "tt2") === 3 && await spend(1, "govis") === 4 && await spend(2, "regenHp") === 5, "prices 3/4/5");
  const t1 = await id(2), t2 = await id(3);
  await g.ev(`${S}.setLeader(3,'${t1}')`);
  for (let i = 0; i < 3; i++) await g.ev(`${S}.upgradeFloor(3,'buff')`);
  expect(await fx(t2) === '["fortitude:4","prudence:4","temperance:4","justice:4"]', "교육팀 final: all stats +4");
  expect(await fx(t1) === '["fortitude:6","prudence:6","temperance:6","justice:6"]', "교육팀 팀장 final +6");
  expect(await g.ev(`${S}.setDept('me', 1)`), "host moves self to 정보팀 any time");
  expect(await g.ev(`${S}.G.floors[0].leader`) === null, "moving steps down as 팀장");
  expect(!(await g.ev(`${S}.setLeader(0, 'me')`)), "팀장 must be a member");
  expect(await g.ev(`${S}.deptCap(0)`) === 5, "department cap 5");
  await g.ctx.close(); return g.errors;
}
