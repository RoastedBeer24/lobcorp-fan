// Feedback layer: PixelFX textures (fear/panic/lift), walk + per-panic-type sprites, day report tallies, first-day hints.
import { S, expect, openGame, newGame } from "../harness.mjs";
export default async function ({ browser, url }) {
  const g = await openGame(browser, { url }); await newGame(g);
  const tex = await g.ev(`(() => { const t=${S}.textures; return ['fx_fear_1','fx_fear_4','fx_lift','fx_panic_justice','emp_normal_w1','emp_panic_prudence','emp_panic_justice_w2'].filter(k=>!t.exists(k)); })()`);
  expect(!tex.length, `textures present (${tex})`);
  expect(await g.ev(`!!${S}.G.hints?.start`), "day-1 start hint shown once");
  await g.ev(`(() => { const s=${S}; s.G.lob=30; s.hire({dept:0}); s.hire({dept:0}); s.endDeployment(); s.npcs.forEach(a=>a.m.auto=false);
    const [a,b]=s.npcs; s.player.body.reset(8*16, 10.5*16); a.x=11*16; a.y=10.5*16; b.x=10*16; b.y=10.5*16; a.m.stats={fortitude:20,prudence:21,temperance:19,justice:19}; a.sp=0; a.startPanic('prudence'); })()`);
  await g.page.waitForTimeout(500);
  expect(await g.ev(`${S}.npcs[0].img.texture.key.includes('panic_prudence')`), "panicker drawn with the 자살 panic face");
  expect(await g.ev(`${S}.npcs[0].panicFx?.visible === true && ${S}.npcs[0].panicFx.anims.currentAnim.key === 'fx_panic_prudence'`), "panic aura loops around the panicker");
  expect(await g.ev(`${S}.dayStats.panics.length === 1 && ${S}.dayStats.fear >= 1`), "panic + witness fear tallied");
  expect(await g.ev(`!!${S}.G.hints.panic`), "panic hint");
  await g.ev(`${S}.npcs[0].takeDamage('hp', 999, 'RED')`); await g.page.waitForTimeout(300);
  const r = await g.ev(`${S}.dayReport()`);
  expect(r.deaths.length === 1 && r.depts[0].deaths === 1 && r.depts[0].panics === 1, "report: death and panic counted for 지휘팀");
  expect(r.depts[0].count === 2, "report headcount after the death (host + 1 NPC)");
  // walking frames while moving
  await g.page.keyboard.down("d"); await g.page.waitForTimeout(450);
  const keys = new Set(); for (let i = 0; i < 6; i++) { keys.add(await g.ev(`${S}.emp.texture.key`)); await g.page.waitForTimeout(90); }
  await g.page.keyboard.up("d");
  expect([...keys].some((k) => k.endsWith("_w1") || k.endsWith("_w2")), `walk frames used (${[...keys]})`);
  // the day-end window shows the report
  await g.ev(`(() => { const s=${S}; s.dayEnergy=s.quota(); s.endDay(); })()`); await g.page.waitForTimeout(400);
  expect(await g.ev(`document.querySelector('#modal')?.textContent.includes('인원 보고') || document.body.textContent.includes('인원 보고')`), "day-end report section");
  await g.ctx.close(); return g.errors;
}
