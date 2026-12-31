// Test helpers: a page per scenario, game access through window.__game, and assertions that fail the scenario.
export const S = "window.__game.scene.keys.facility";
export class Fail extends Error {}
export function expect(cond, msg) { if (!cond) throw new Fail(msg); }
export function near(a, b, tol, msg) { expect(Math.abs(a - b) <= tol, `${msg}: ${a} ≉ ${b} (±${tol})`); }

export async function openGame(browser, { url, viewport = { width: 1280, height: 720 }, device = null } = {}) {
  const ctx = await browser.newContext(device || { viewport });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message + " @ " + String(e.stack || "").split("\n").slice(1, 4).join(" | ").slice(0, 400)));
  // wait for the title screen instead of fixed sleeps
  const ready = () => page.waitForFunction(() => document.querySelector("#tNew") && window.__game?.scene?.keys?.facility?.ui, null, { timeout: 20000 });
  await page.goto(url); await ready();
  await page.evaluate(() => localStorage.clear()); await page.reload(); await ready(); await page.waitForTimeout(150);
  const ev = (x) => page.evaluate(x);
  return { page, ctx, ev, errors };
}
// start a fresh solo game from the title screen
export async function newGame(g) {
  if (g.device) { await g.page.tap("#tNew"); await g.page.waitForSelector("#cGo"); await g.page.tap("#cGo"); }
  else { await g.page.click("#tNew"); await g.page.waitForSelector("#cGo"); await g.page.click("#cGo"); }
  await g.page.waitForFunction(() => window.__game.scene.keys.facility.started === true, null, { timeout: 15000 }); await g.page.waitForTimeout(200);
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
  // the scene clock runs 8× while the work plays out (round gaps are scene timers); rounds are cleared every 40 ms
  await g.ev(`(() => { ${S}.time.timeScale = 8; window.__auto = setInterval(() => ${S}.workAct._finish?.(true, true), 40); })()`);
  for (let i = 0; i < 600; i++) { await g.page.waitForTimeout(100); if (!(await g.ev(`${S}.state.working`))) break; }
  await g.ev(`(() => { clearInterval(window.__auto); ${S}.time.timeScale = 1; })()`);
}
// wait until a page expression is truthy (or the timeout passes): use instead of fixed sleeps where timing depends on frame rate
export async function until(g, expr, ms = 8000) {
  await g.page.waitForFunction(expr, null, { timeout: ms, polling: 100 }).catch(() => {});
}
