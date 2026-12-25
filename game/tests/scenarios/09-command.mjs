// 지휘팀: TT2 speed, joint command (NPC rides the elevator to another department), recall.
import { S, expect, near, openGame, newGame } from "../harness.mjs";
export default async function ({ browser, url }) {
  const g = await openGame(browser, { url }); await newGame(g);
  await g.ev(`(() => { const s=${S}; s.G.lob=60; for (let i=0;i<4;i++) s.upgradeFloor(0,'tt2'); s.upgradeFloor(0,'joint'); s.upgradeFloor(0,'recall'); s.setGameSpeed(2); })()`);
  const t0 = await g.ev(`[${S}.time.now, performance.now()]`); await g.page.waitForTimeout(1200); const t1 = await g.ev(`[${S}.time.now, performance.now()]`);
  near((t1[0] - t0[0]) / (t1[1] - t0[1]), 2, 0.35, "TT2 ×2");   // wide: frame pacing wobbles under parallel runs
  await g.ev(`${S}.setGameSpeed(1)`);
  await g.ev(`(() => { const s=${S}; s.deployDone=false; s.hire({dept:0}); s.unlockFloor(1); s.G.units[4]='spider_bud'; s.ensureAbnoState('spider_bud'); s.buildUnits(); s.refreshFloors(); s.npcs[0].m.stats.prudence=40; s.npcs[0].m.auto=false; })()`);
  expect(await g.ev(`${S}.orderNpc(${S}.units[4], ${S}.npcs[0].id, 'instinct')`), "order across departments");
  let floors = new Set();
  for (let i = 0; i < 80; i++) { await g.page.waitForTimeout(200); floors.add(await g.ev(`Math.floor(${S}.npcs[0].y/352)`)); if (await g.ev(`${S}.npcs[0].state === 'work'`)) break; }
  expect(await g.ev(`${S}.npcs[0].state`) === "work" && floors.has(1), "NPC reached floor 2 and works");
  await g.ev(`(() => { const s=${S}; const a=s.npcs[0]; s.finishNpcWork(a, true); a.state='idle'; a.task=null; a.path=[]; a.x=8*16; a.y=10.5*16; s.units[0].cd=0; })()`);
  await g.ev(`${S}.orderNpc(${S}.units[0], ${S}.npcs[0].id, 'instinct')`);
  expect(await g.ev(`${S}.recallAll()`) && !(await g.ev(`${S}.units[0].user`)), "recall cancels the walk to the unit");
  await g.ctx.close(); return g.errors;
}
