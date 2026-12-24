// Installable app: manifest without errors, no installability errors, service worker controls the page.
import { expect, openGame } from "../harness.mjs";
export default async function ({ browser, url }) {
  const g = await openGame(browser, { url }); await g.page.waitForTimeout(1500);
  const c = await g.ctx.newCDPSession(g.page);
  expect((await c.send("Page.getAppManifest")).errors.length === 0, "manifest parses");
  expect((await c.send("Page.getInstallabilityErrors")).installabilityErrors.length === 0, "installable");
  await g.page.reload(); await g.page.waitForTimeout(1200);
  expect(await g.ev(`!!navigator.serviceWorker.controller`), "service worker active");
  await g.ctx.close(); return g.errors;
}
