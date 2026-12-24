// New game, a full work on One Sin with minigames auto-cleared, day end with LOB.
import { S, expect, openGame, newGame, autoWork } from "../harness.mjs";
export default async function ({ browser, url }) {
  const g = await openGame(browser, { url }); await newGame(g);
  expect(await g.ev(`${S}.G.lob`) === 1, "starts with 1 LOB");
  expect(await g.ev(`${S}.G.units[0]`) === "one_sin", "One Sin in unit 0");
  await autoWork(g, 0, "attachment");
  expect(await g.ev(`${S}.dayEnergy`) > 0, "the work produced energy");
  await g.ev(`(() => { const s=${S}; s.dayEnergy = s.quota(); s.endDay(); })()`); await g.page.waitForTimeout(300);
  expect(await g.ev(`${S}.G.lob`) > 1, "LOB paid at day end");
  await g.page.click('[data-act="nextDay"]'); await g.page.waitForTimeout(400);
  expect(await g.ev(`${S}.G.day`) === 2, "day 2");
  await g.ctx.close(); return g.errors;
}
