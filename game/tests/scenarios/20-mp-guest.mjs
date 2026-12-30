// Multiplayer (local signalling): guest joins into 지휘팀, moves, follows the host's TT2 speed and sees the heart case.
import { S, expect, near, openGame, newGame } from "../harness.mjs";
export const multiplayer = true;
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
  expect(await H.ev(`[...${S}.guestMap.values()][0].m.dept`) === 0, "guest seated in 지휘팀");
  const gx = await H.ev(`[...${S}.guestMap.values()][0].x`);
  await C.page.keyboard.down("d");
  await H.page.waitForFunction((gx) => [...window.__game.scene.keys.facility.guestMap.values()][0].x - gx > 15, gx, { timeout: 5000 }).catch(() => {});
  await C.page.keyboard.up("d"); await C.page.waitForTimeout(300);
  expect((await H.ev(`[...${S}.guestMap.values()][0].x`)) - gx > 15, "host sees the guest move");
  await H.ev(`(() => { const s=${S}; s.G.lob=20; s.upgradeFloor(0,'tt2'); s.setGameSpeed(2); })()`); await C.page.waitForTimeout(1200);
  const c0 = await C.ev(`[${S}.time.now, performance.now()]`); await C.page.waitForTimeout(3000); const c1 = await C.ev(`[${S}.time.now, performance.now()]`);   // three seconds: one stalled frame catching up no longer tips the ratio
  near((c1[0] - c0[0]) / (c1[1] - c0[1]), 2, 0.3, "guest runs at the host's TT2 speed");   // a clock ratio measured over one second: frames dropped while other scenarios run shift it
  await H.ev(`(() => { const s=${S}; s.setGameSpeed(1); s.G.units[3]='heart'; s.ensureAbnoState('heart'); s.buildUnits(); })()`); await C.page.waitForTimeout(1200);
  await H.ev(`${S}.useHeart('me')`); await C.page.waitForTimeout(1600);
  expect(await C.ev(`!!${S}.heartHeld`), "guest sees the heart leave its case");
  await H.ctx.close(); await C.ctx.close(); return [...H.errors, ...C.errors];
}
