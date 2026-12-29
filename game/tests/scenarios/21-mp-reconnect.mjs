// Multiplayer: a dropped guest reconnects by itself and is restored (place, HP); the dead spectate living players.
import { S, expect, openGame, newGame } from "../harness.mjs";
export const multiplayer = true;
const G0 = `[...${S}.guestMap.values()][0]`;
export default async function ({ browser, mpUrl }) {
  const H = await openGame(browser, { url: mpUrl }), C = await openGame(browser, { url: mpUrl });
  await newGame(H);
  await H.page.keyboard.press("Escape"); await H.page.waitForTimeout(200); await H.page.click('[data-act="multi"]'); await H.page.click('[data-act="roomOpen"]');
  await H.page.waitForSelector('[data-act="copyCode"]', { timeout: 10000 }); const code = await H.ev(`${S}.net.code`);
  await H.page.click('[data-act="pause"]'); await H.page.click('[data-act="close"]');
  await C.page.click("#tJoin"); await C.page.waitForTimeout(200); await C.page.click("#jMake"); await C.page.waitForTimeout(200);
  await C.page.fill("#cName", "게스트"); await C.page.click("#cGo"); await C.page.waitForTimeout(200);
  await C.page.fill("#jCode", code); await C.page.click("#jGo");
  await C.page.waitForFunction(() => window.__game.scene.keys.facility.started === true, null, { timeout: 15000 }); await C.page.waitForTimeout(800);
  // move the guest and hurt them, then drop the connection
  await C.page.keyboard.down("d"); await C.page.waitForTimeout(600); await C.page.keyboard.up("d"); await C.page.waitForTimeout(500);
  await H.ev(`(() => { const g=${G0}; g.hp = Math.round(g.hp/2); })()`);
  const before = await H.ev(`(() => { const g=${G0}; return { x: g.x, hp: g.hp }; })()`);
  await C.ev(`${S}.net.conns.get('host').close()`);
  await H.page.waitForFunction(() => window.__game.scene.keys.facility.guestMap.size === 0, null, { timeout: 8000 });
  await H.page.waitForFunction(() => window.__game.scene.keys.facility.guestMap.size === 1, null, { timeout: 20000 }).catch(() => {});
  expect(await H.ev(`${S}.guestMap.size`) === 1, "guest reconnected by itself");
  await H.page.waitForTimeout(500);
  const after = await H.ev(`(() => { const g=${G0}; return { x: g.x, hp: g.hp }; })()`);
  expect(Math.abs(after.x - before.x) < 12 && after.hp === before.hp, `restored place and HP (${JSON.stringify(before)} → ${JSON.stringify(after)})`);
  expect(await C.ev(`${S}.started && ${S}.isClient`), "guest back in the facility");
  // host dies → spectates the guest; interact cycles (only one living player here)
  await H.ev(`(() => { const s=${S}; s.G.employee.hp=0; s.die('테스트'); })()`); await H.page.waitForTimeout(600);
  expect(await H.ev(`${S}.spectateTarget() === ${G0}`), "dead host watches the living guest");
  await H.page.keyboard.press("Escape"); await H.page.waitForTimeout(100); await H.ev(`${S}.ui.forceClose()`); await H.page.waitForTimeout(300);
  const cam = await H.ev(`[${S}.view3d.cam.position.x, ${G0}.x]`);
  expect(Math.abs(cam[0] - cam[1]) < 3, "camera follows the watched player");
  await H.ctx.close(); await C.ctx.close(); return [...H.errors, ...C.errors];
}
