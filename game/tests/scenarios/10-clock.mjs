// Hidden app: the game pauses and resumes without a time jump (solo).
import { S, expect, openGame, newGame } from "../harness.mjs";
export default async function ({ browser, url }) {
  const g = await openGame(browser, { url }); await newGame(g);
  await g.ev(`${S}.units[0].cd = ${S}.time.now + 10000`);
  const c0 = await g.ev(`${S}.cooldownLeft(${S}.units[0])`);
  await g.ev(`(() => { const g=window.__game; g.loop.sleep(); g.onHidden(); })()`); await g.page.waitForTimeout(3000);
  await g.ev(`(() => { const g=window.__game; g.onVisible(); g.loop.wake(); })()`); await g.page.waitForTimeout(300);
  expect(c0 - (await g.ev(`${S}.cooldownLeft(${S}.units[0])`)) < 1000, "no time passed while hidden");
  await g.ctx.close(); return g.errors;
}
