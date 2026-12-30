// Fairy Festival (heal over time, eaten in another unit), Opened Can of WellCheers (cans by work, Bad → taken by the
// wave), Old Faith and Promise (weapon boost / loss that survives a retry).
import { S, expect, near, openGame, newGame, setUnits, until } from "../harness.mjs";
export default async function ({ browser, url }) {
  const g = await openGame(browser, { url }); await newGame(g);
  await setUnits(g, ["one_sin", "fairy_festival", "wellcheers", "old_faith"]);
  await g.ev(`(() => { const s=${S}; s.G.lob=30; s.hire({dept:0}); s.hire({dept:0}); s.endDeployment(); s.npcs.forEach(a=>a.m.auto=false); })()`);
  // Fairy Festival: good result → fairies heal 10%/s; then entering another unit kills
  await g.ev(`(() => { const s=${S}; const a=s.npcs[0]; a.hp=1; s.finishWork(s.units[1], 'instinct', 8, false, false, a); })()`);
  await g.page.waitForTimeout(2300);
  expect(await g.ev(`${S}.npcs[0].hp`) > 1 && await g.ev(`!!${S}.fairyOf(${S}.npcs[0])`), "fairies heal the worker over time");
  expect(await g.ev(`${S}.fairyOn(${S}.npcs[0])`), "the worker is under the fairies' care");
  expect(await g.ev(`${S}.npcBannedWorks(${S}.npcs[0].m, ${S}.units[2], ${S}.npcs[0]) === null`), "NPC AI keeps a fairy-tended worker out of other units");
  await g.ev(`(() => { const s=${S}; s.onEnterUnit(s.units[2], s.npcs[0], 'instinct'); })()`); await g.page.waitForTimeout(200);
  expect(await g.ev(`!${S}.npcs[0].alive`), "entering another unit under the fairies' care is fatal");
  // WellCheers: insight → 40% SP; bad → gone
  const sp = await g.ev(`(() => { const s=${S}; const b=s.npcs[1]; b.sp=1; s.finishWork(s.units[2], 'insight', 9, false, false, b); return [b.sp, ${S}.npcs[1].m.stats.prudence]; })()`);
  expect(sp[0] > 1, `insight → the blue can restores SP (${sp})`);
  await g.ev(`(() => { const s=${S}; const b=s.npcs[1]; s.finishWork(s.units[2], 'instinct', 1, false, false, b); })()`);
  await until(g, `!${S}.npcs[1].alive`);
  expect(await g.ev(`!${S}.npcs[1].alive`), "Bad result: asleep, taken by the wave");
  // Old Faith and Promise
  await g.ev(`(() => { const s=${S}; s.G.stock.weapons.penitence=1; s.equip('weapon','penitence'); s.dayEnergy=50; s.useFaith('me'); })()`);
  await g.ev(`(() => { window.__r=Math.random; Math.random=()=>0.01; })()`); await until(g, `!!${S}.G.employee.weaponBoost`, 9000); await g.ev(`Math.random=window.__r`);
  const d = await g.ev(`[window.__rules.weaponDmg(${S}.G.employee), ${S}.dayEnergy]`);
  expect(JSON.stringify(d[0]) === "[6,8]" && d[1] === 49, `boost ×1.2 on 참회 5~7 → 6~8, energy −1 (${JSON.stringify(d)})`);
  await g.ev(`(() => { const s=${S}; s.useFaith('me'); window.__r=Math.random; Math.random=()=>0.99; })()`); await until(g, `${S}.G.employee.weapon === 'baton'`, 9000); await g.ev(`Math.random=window.__r`);
  expect(await g.ev(`${S}.G.employee.weapon === 'baton' && ${S}.G.stock.weapons.penitence === 0`), "failure destroys the weapon");
  await g.ev(`${S}.retryDay()`); await g.page.waitForTimeout(300);
  expect(await g.ev(`${S}.G.stock.weapons.penitence === 0 && ${S}.G.employee.weapon === 'baton'`), "a retry does not bring it back (original)");
  await g.ctx.close(); return g.errors;
}
