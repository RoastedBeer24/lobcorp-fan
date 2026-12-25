// Witnessing (original): panic/death fear by level difference, same department ×1.5, corpses, carrying, PALE.
import { S, expect, near, openGame, newGame, until } from "../harness.mjs";
export default async function ({ browser, url }) {
  const g = await openGame(browser, { url }); await newGame(g);
  await g.ev(`(() => { const s=${S}; s.G.lob=30; s.hire({dept:0}); s.hire({dept:0}); s.endDeployment(); s.npcs.forEach(a=>a.m.auto=false);
    const [a,b]=s.npcs; s.player.body.reset(8*16, 10.5*16); a.x=11*16; a.y=10.5*16; const u=s.units[1]; b.x=u.slot.workSpot.x+30; b.y=u.slot.workSpot.y+40; })()`);
  await g.page.waitForTimeout(300);
  await g.ev(`(() => { const a=${S}.npcs[0]; a.m.stats={fortitude:20,prudence:21,temperance:19,justice:19}; a.sp=0; a.startPanic('prudence'); })()`);
  await g.page.waitForTimeout(500);
  near(await g.ev(`${S}.G.employee.sp`), 17, 0.01, "panic in sight: −10% ×1.5 (same dept)");
  const bsp = await g.ev(`${S}.npcs[1].sp`);
  // suppression: RED hurts HP, WHITE restores SP
  const hp0 = await g.ev(`${S}.npcs[0].hp`);
  await g.ev(`(() => { const s=${S}; const a=s.npcs[0]; s.player.body.reset(a.x-10, a.y); s.facing=1; s.lastSwing=0; s.startSwing(a.x); })()`);
  await until(g, `${S}.npcs[0].hp < ${hp0}`, 3000);
  expect(await g.ev(`${S}.npcs[0].hp`) < hp0 && await g.ev(`${S}.npcs[0].sp`) === 0, "RED baton only hurts a panicker");
  await g.ev(`(() => { const s=${S}; s.G.stock.weapons.penitence=1; s.equip('weapon','penitence'); })()`);
  for (let i = 0; i < 12; i++) { await g.ev(`(() => { const s=${S}; const a=s.npcs[0]; s.player.body.reset(a.x-10, a.y); s.facing=1; s.lastSwing=0; s.startSwing(a.x); })()`); await g.page.waitForTimeout(250); if (!(await g.ev(`!!${S}.npcs[0].panic`))) break; }
  expect(!(await g.ev(`!!${S}.npcs[0].panic`)), "WHITE (참회) suppresses");
  // death → corpse seen later by B
  await g.ev(`${S}.npcs[0].takeDamage('hp', 999, 'RED')`); await g.page.waitForTimeout(300);
  expect(await g.ev(`${S}.corpses.length`) === 1, "corpse left");
  await g.ev(`(() => { const b=${S}.npcs[1]; b.x=13*16; b.y=10.5*16; b.path=[]; })()`); await g.page.waitForTimeout(500);
  expect(await g.ev(`${S}.npcs[1].sp`) < bsp, "seeing the corpse later still frightens");
  // carry and dispose
  await g.ev(`(() => { const s=${S}; const c=s.corpses[0]; s.player.body.reset(c.x+4, c.y); })()`); await g.page.waitForTimeout(200);
  await g.page.keyboard.press("e"); await g.page.waitForTimeout(200);
  expect(await g.ev(`${S}.isCarrying()`), "picked up the body");
  await g.ev(`(() => { const s=${S}; const el=s.interactables.find(o=>o.id==='elevator'); s.player.body.reset(el.x+4, el.y); })()`); await g.page.waitForTimeout(300);
  await g.page.keyboard.press("e"); await g.page.waitForTimeout(200);
  expect(await g.ev(`${S}.corpses.length`) === 0, "disposed at the elevator");
  const pale = await g.ev(`(() => { const s=${S}; const e=s.G.employee; e.hp=20; s.hitEmployee(s.playerTarget(),'PALE',10,'ZAYIN'); return e.hp; })()`);
  near(pale, 16, 0.01, "PALE: 10% of max HP × 2.0 resist");
  await g.ctx.close(); return g.errors;
}
