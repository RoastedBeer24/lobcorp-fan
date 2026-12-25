// Phone in landscape: mobile layout, joystick, attack button, interact button, drawers.
import { createRequire } from "node:module";
import { S, expect, openGame } from "../harness.mjs";
const require = createRequire(import.meta.url);
export default async function ({ browser, url }) {
  const { devices } = require("playwright");
  const device = devices?.["Pixel 7 landscape"] || { viewport: { width: 863, height: 360 }, isMobile: true, hasTouch: true };
  const g = await openGame(browser, { url, device }); g.device = true;
  expect(await g.ev(`document.body.classList.contains('mobile')`), "mobile mode");
  await g.page.tap("#tNew"); await g.page.waitForTimeout(300); await g.page.tap("#cGo"); await g.page.waitForFunction(() => window.__game.scene.keys.facility.started === true, null, { timeout: 15000 }); await g.page.waitForTimeout(500);
  const x0 = await g.ev(`${S}.player.x`);
  await g.ev(`(() => { const z=document.getElementById('joyZone'), r=z.getBoundingClientRect(); const o={pointerId:7,bubbles:true,clientX:r.left+90,clientY:r.bottom-90,pointerType:'touch'}; z.dispatchEvent(new PointerEvent('pointerdown',o)); z.dispatchEvent(new PointerEvent('pointermove',{...o,clientX:o.clientX+40})); })()`);
  await g.page.waitForFunction((x0) => window.__game.scene.keys.facility.player.x - x0 > 20, x0, { timeout: 4000 }).catch(() => {});
  await g.ev(`document.getElementById('joyZone').dispatchEvent(new PointerEvent('pointerup',{pointerId:7,bubbles:true,pointerType:'touch'}))`);
  expect((await g.ev(`${S}.player.x`)) - x0 > 20, "joystick moves the player");
  const sw = await g.ev(`${S}.swingN || 0`);
  await g.ev(`document.getElementById('tAtk').dispatchEvent(new PointerEvent('pointerdown',{pointerId:8,bubbles:true,pointerType:'touch'}))`); await g.page.waitForTimeout(800);
  await g.ev(`document.getElementById('tAtk').dispatchEvent(new PointerEvent('pointerup',{pointerId:8,bubbles:true,pointerType:'touch'}))`);
  expect((await g.ev(`${S}.swingN || 0`)) > sw, "attack button swings");
  await g.ev(`void ${S}.player.body.reset(${S}.interactables.find(o=>o.id==='endday').x, ${S}.interactables.find(o=>o.id==='endday').y)`); await g.page.waitForTimeout(200);
  await g.ev(`(() => { const b=document.getElementById('tAct'); b.dispatchEvent(new PointerEvent('pointerdown',{pointerId:9,bubbles:true,pointerType:'touch'})); b.dispatchEvent(new PointerEvent('pointerup',{pointerId:9,bubbles:true,pointerType:'touch'})); })()`);
  await g.page.waitForTimeout(300);
  expect(await g.ev(`${S}.ui.modalOpen`), "interact button opens the terminal");
  await g.ev(`${S}.ui.forceClose()`); await g.page.tap("#mLog"); await g.page.waitForTimeout(300);
  expect(await g.ev(`document.getElementById('left').classList.contains('open')`), "log drawer opens");
  // run button: held by default
  await g.ev(`document.getElementById('tRun').dispatchEvent(new PointerEvent('pointerdown',{pointerId:9,bubbles:true,pointerType:'touch'}))`);
  const held = await g.ev(`${S}.touch.run === true`);
  await g.ev(`document.getElementById('tRun').dispatchEvent(new PointerEvent('pointerup',{pointerId:9,bubbles:true,pointerType:'touch'}))`);
  expect(held && (await g.ev(`${S}.touch.run === false`)), "touch run button: held, released on lift");
  await g.ctx.close(); return g.errors;
}
