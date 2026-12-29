// Multiplayer sync: clerks reach the guest, 1.76 MHz noise zones show on the guest, and the guest votes in the selection.
import { S, expect, openGame, newGame } from "../harness.mjs";
export const multiplayer = true;
export default async function ({ browser, mpUrl }) {
  const H = await openGame(browser, { url: mpUrl }), C = await openGame(browser, { url: mpUrl });
  await newGame(H);
  await H.ev(`(() => { const s=${S}; s.G.units=['one_sin','mhz176'].concat(new Array(14).fill(null)); s.daySnapshot=JSON.stringify(s.G); s.retryDay(); })()`); await H.page.waitForTimeout(300);
  await H.page.keyboard.press("Escape"); await H.page.waitForTimeout(200); await H.page.click('[data-act="multi"]'); await H.page.click('[data-act="roomOpen"]');
  await H.page.waitForSelector('[data-act="copyCode"]', { timeout: 10000 }); const code = await H.ev(`${S}.net.code`);
  await H.page.click('[data-act="pause"]'); await H.page.click('[data-act="close"]');
  await C.page.click("#tJoin"); await C.page.waitForTimeout(200); await C.page.click("#jMake"); await C.page.waitForTimeout(200);
  await C.page.fill("#cName", "게스트"); await C.page.click("#cGo"); await C.page.waitForTimeout(200);
  await C.page.fill("#jCode", code); await C.page.click("#jGo");
  await C.page.waitForFunction(() => window.__game.scene.keys.facility.started === true, null, { timeout: 15000 }); await C.page.waitForTimeout(1200);
  expect(await C.ev(`[...${S}.puppets.values()].filter(p => p.isClerk).length`) === 5, "guest sees the 5 지휘팀 clerks");
  expect(await C.ev(`${S}.clerkTier(0)`) === 3, "guest sees the clerk benefit level");
  // 1.76 MHz noise zone reaches the guest
  await H.ev(`(() => { const s=${S}; const u=s.units[1]; u.qli=1; s.lowerQliphoth(u,1,'t'); })()`);
  await C.page.waitForFunction(() => window.__game.scene.keys.facility.radioZones?.size > 0, null, { timeout: 6000 }).catch(() => {});
  expect(await C.ev(`${S}.radioZones?.size`) > 0, "guest draws the corrupted zone");
  await H.ev(`(() => { const s=${S}; s.raiseQliphoth(s.units[1], 4, 't'); })()`);
  await C.page.waitForFunction(() => (window.__game.scene.keys.facility.radioZones?.size || 0) === 0, null, { timeout: 6000 }).catch(() => {});
  expect((await C.ev(`${S}.radioZones?.size || 0`)) === 0, "zones clear on the guest too");
  // speech reaches the guest only within hearing range
  const say = async (far) => {
    await H.ev(`(() => { const s=${S}; const g=[...s.guestMap.values()][0]; const c=s.clerksOf(0)[0]; c.x=g.x + (${far} ? 400 : 12); c.y=g.y; s.say(c, "들려요?"); })()`);
    await C.page.waitForTimeout(500);
    return C.ev(`[...document.querySelectorAll('#log .flavor')].some(e => e.textContent.includes("들려요?"))`);
  };
  expect(!(await say(true)), "a far line is not heard by the guest");
  expect(await say(false), "a near line is heard by the guest");
  // selection vote from the guest
  await H.ev(`(() => { const s=${S}; s.dayEnergy=s.quota(); s.endDay(); })()`);
  await C.page.waitForSelector('#voteBox .extractCard', { timeout: 6000 });
  const id = await C.ev(`document.querySelector('#voteBox .extractCard').dataset.id`);
  await C.page.click('#voteBox .extractCard'); await H.page.waitForTimeout(800);
  expect(await H.ev(`(${S}.voteTally()[0] || {})['${id}']`) === 1, "the guest's vote counts on the host");
  await H.ctx.close(); await C.ctx.close(); return [...H.errors, ...C.errors];
}
