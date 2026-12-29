// Settings from the title screen; run is held by default and can be switched to toggle.
import { S, expect, openGame, newGame } from "../harness.mjs";
export default async function ({ browser, url }) {
  const g = await openGame(browser, { url });
  await g.page.click("#tSet"); await g.page.waitForTimeout(200);
  expect(await g.ev(`!document.getElementById('modal').classList.contains('hidden') && document.getElementById('modalBox').textContent.includes('설정')`), "settings open from the title");
  await g.page.click('[data-act="settings"][data-tab="keys"]'); await g.page.waitForTimeout(100);
  expect(await g.ev(`document.getElementById('sRun').value === 'hold'`), "run defaults to hold");
  await g.page.click('#modalBox [data-act="close"]'); await g.page.waitForTimeout(100);
  await newGame(g);
  const runningWith = async (ops) => { await g.page.keyboard.down("d"); await ops(); await g.page.waitForTimeout(250); const r = await g.ev(`${S}._running`); await g.page.keyboard.up("d"); await g.page.keyboard.up("Shift"); await g.page.waitForTimeout(150); return r; };
  expect(await runningWith(async () => { await g.page.keyboard.down("Shift"); }), "hold: running while Shift is held");
  expect(!(await runningWith(async () => { await g.page.keyboard.press("Shift"); })), "hold: a tap does not keep running");
  await g.ev(`(() => { const s=${S}; s.settings.runMode='toggle'; s.applySettings(); })()`); await g.page.waitForTimeout(100);
  const long = async () => { await g.page.keyboard.down("Shift"); await g.page.waitForTimeout(320); await g.page.keyboard.up("Shift"); };   // a short press is the dodge now
  expect(await runningWith(long), "toggle: one long press keeps running");
  expect(!(await runningWith(long)), "toggle: a second long press stops");
  await g.ctx.close(); return g.errors;
}
