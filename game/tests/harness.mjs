// Test helpers: a page per scenario, game access through window.__game, and assertions that fail the scenario.
export const S = "window.__game.scene.keys.facility";
export class Fail extends Error {}
export function expect(cond, msg) { if (!cond) throw new Fail(msg); }
export function near(a, b, tol, msg) { expect(Math.abs(a - b) <= tol, `${msg}: ${a} ≉ ${b} (±${tol})`); }

export async function openGame(browser, { url, viewport = { width: 1280, height: 720 }, device = null } = {}) {
  const ctx = await browser.newContext(device || { viewport });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(url); await page.waitForTimeout(1200);
  await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForTimeout(1300);
  const ev = (x) => page.evaluate(x);
  return { page, ctx, ev, errors };
}
// start a fresh solo game from the title screen
export async function newGame(g) {
  if (g.device) { await g.page.tap("#tNew"); await g.page.waitForTimeout(300); await g.page.tap("#cGo"); }
  else { await g.page.click("#tNew"); await g.page.waitForTimeout(300); await g.page.click("#cGo"); }
  await g.page.waitForTimeout(600);
}
// put abnormalities into unit slots and restart the day with them
export async function setUnits(g, units) {
  await g.ev(`(() => { const s=${S}; s.G.units=${JSON.stringify(units)}.concat(new Array(16).fill(null)).slice(0,16); s.daySnapshot=JSON.stringify(s.G); s.retryDay(); })()`);
  await g.page.waitForTimeout(300);
}
// play a work with every minigame round auto-cleared
export async function autoWork(g, unit, work) {
  await g.ev(`(() => { const s=${S}; const u=s.units[${unit}]; u.cd=0; s.player.body.reset(u.slot.console.x, u.slot.console.y + (u.slot.top ? 6 : -6)); })()`);
  await g.page.waitForTimeout(250); await g.page.keyboard.press("e"); await g.page.waitForTimeout(250);
  await g.page.click('[data-act="work"]'); await g.page.click(`[data-id="${work}"]`);
  await g.ev(`window.__auto = setInterval(() => ${S}.mini._finish?.(true), 150)`);
  for (let i = 0; i < 150; i++) { await g.page.waitForTimeout(250); if (!(await g.ev(`${S}.state.working`))) break; }
  await g.ev(`clearInterval(window.__auto)`);
}
