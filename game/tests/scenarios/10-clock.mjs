// Hidden app: the game pauses and resumes without a time jump (solo); with keep-alive on it keeps running.
import { S, expect, openGame, newGame } from "../harness.mjs";
export default async function ({ browser, url }) {
  const g = await openGame(browser, { url }); await newGame(g);
  await g.ev(`${S}.units[0].cd = ${S}.time.now + 10000`);
  const c0 = await g.ev(`${S}.cooldownLeft(${S}.units[0])`);
  await g.ev(`(() => { const g=window.__game; g.loop.sleep(); g.onHidden(); })()`); await g.page.waitForTimeout(3000);
  await g.ev(`(() => { const g=window.__game; g.onVisible(); g.loop.wake(); })()`); await g.page.waitForTimeout(300);
  expect(c0 - (await g.ev(`${S}.cooldownLeft(${S}.units[0])`)) < 1000, "no time passed while hidden");
  // background keep-alive (setting) also works solo: time keeps running while hidden
  await g.ev(`(() => { const s=${S}; s.settings.bgKeep = true; s.units[0].cd = s.time.now + 10000; })()`); await g.page.waitForTimeout(200);
  const c1 = await g.ev(`${S}.cooldownLeft(${S}.units[0])`);
  await g.ev(`(() => { const g=window.__game; g.loop.sleep(); g.onHidden(); })()`); await g.page.waitForTimeout(3000);
  const c2 = await g.ev(`${S}.cooldownLeft(${S}.units[0])`);
  // a throttled browser wakes us late: one wake replays the whole gap (here 4 s)
  const c3 = await g.ev(`(() => { const g=window.__game; g.__bgTick(performance.now() + 4000); return ${S}.cooldownLeft(${S}.units[0]); })()`);
  await g.ev(`(() => { const g=window.__game; g.onVisible(); g.loop.wake(); })()`); await g.page.waitForTimeout(300);
  expect(c1 - c2 > 2000, `solo keep-alive: the facility ran while hidden (${c1} → ${c2})`);
  expect(c2 - c3 > 3500, `a late wake catches up the whole gap (${c2} → ${c3})`);
  await g.ctx.close(); return g.errors;
}
