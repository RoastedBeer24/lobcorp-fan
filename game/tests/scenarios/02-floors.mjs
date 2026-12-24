// Floors: unlock with LOB, ride the elevator, migrate an old 5-slot save.
import { S, expect, openGame, newGame } from "../harness.mjs";
export default async function ({ browser, url }) {
  const g = await openGame(browser, { url }); await newGame(g);
  await g.ev(`${S}.G.lob = 20`);
  expect(await g.ev(`${S}.unlockFloor(1)`), "unlock 정보팀"); expect(await g.ev(`${S}.G.lob`) === 16, "paid 4 LOB");
  expect(!(await g.ev(`${S}.unlockFloor(3)`)), "교육팀 needs 안전팀 first");
  const el = await g.ev(`(() => { const e=${S}.interactables.find(o=>o.id==='elevator'); return [e.x, e.y]; })()`);
  await g.ev(`void ${S}.player.body.reset(${el[0]}+4, ${el[1]})`); await g.page.waitForTimeout(200);
  await g.page.keyboard.press("e"); await g.page.waitForTimeout(250);
  await g.page.click('[data-act="ride"][data-f="1"]'); await g.page.waitForTimeout(900);
  expect(await g.ev(`${S}.myFloor()`) === 1, "rode to floor 2");
  await g.ev(`(() => { const g=JSON.parse(JSON.stringify(${S}.G)); g.units=['one_sin','spider_bud','heart','murderer','armor']; delete g.floors; localStorage.setItem('lcfan.save.v2', JSON.stringify(g)); })()`);
  await g.page.reload(); await g.page.waitForTimeout(1300); await g.page.click("#tCont"); await g.page.waitForTimeout(600);
  const u = await g.ev(`${S}.G.units`);
  expect(u.length === 16 && u[3] === "heart" && u[4] === "armor", `old save re-seated: ${JSON.stringify(u.slice(0, 6))}`);
  expect(await g.ev(`${S}.G.floors[1].unlocked`), "overflow opened floor 2");
  await g.ctx.close(); return g.errors;
}
