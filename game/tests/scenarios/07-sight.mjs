// Per-entity sight, hidden UI outside the player's sight, breacher perception.
import { S, expect, openGame, newGame, setUnits, until } from "../harness.mjs";
export default async function ({ browser, url }) {
  const g = await openGame(browser, { url }); await newGame(g);
  await setUnits(g, ["spider_bud", "murderer", "armor"]);
  await g.ev(`(() => { const s=${S}; s.G.lob=30; s.hire({dept:0}); s.npcs.forEach(a=>a.m.auto=false); })()`);
  expect(await g.ev(`${S}.sightOf(${S}.playerTarget())`) === 128, "employee sight 8 tiles");
  await g.ev(`${S}.G.employee.effects.push({sub:'sight', v:2, src:'t'}, {sightMul:0.5, src:'t'})`);
  await until(g, `${S}.sightOf(${S}.playerTarget()) === 80`, 3000);   // sight is cached per frame: wait for the next one
  expect(await g.ev(`${S}.sightOf(${S}.playerTarget())`) === 80, "(8+2)×0.5 tiles");
  await g.ev(`${S}.G.employee.effects = ${S}.G.employee.effects.filter(x=>x.src!=='t')`);
  await g.ev(`(() => { const s=${S}; s.player.body.reset(5*16, 4*16); s.units[1].cd = s.time.now + 20000; s.npcs[0].x=14*16; s.npcs[0].y=4*16; })()`); await g.page.waitForTimeout(300);
  expect(!(await g.ev(`${S}.visibleToMe(${S}.units[1].slot.door)`)), "a door out of sight is not perceived");
  expect(!(await g.ev(`${S}.visibleToMe(${S}.npcs[0])`)), "NPC in another room is not perceived");
  await g.ev(`void ${S}.player.body.reset(${S}.units[1].slot.door.x, 10.4*16)`); await g.page.waitForTimeout(300);
  expect(await g.ev(`${S}.visibleToMe(${S}.units[1].slot.door)`), "the door is perceived from in front of it");
  await g.ev(`(() => { const s=${S}; s.player.body.reset(5*16, 4*16); s.npcs[0].x=5*16; s.npcs[0].y=5*16; s.npcs[0].update=()=>{}; (s.clerks||[]).forEach(c => { c.x=5*16+8; c.y=5*16; c.path=[]; c.nextThink=1e12; c.update=()=>{}; }); s.lowerQliphoth(s.units[1], 1, 't'); })()`); await g.page.waitForTimeout(1500);
  expect(await g.ev(`${S}.sightOf(${S}.breachers[0])`) === 112, "Forsaken Murderer sight 7 tiles");
  expect(await g.ev(`!${S}.breachers[0].target`), "nobody in its sight → no target");
  await g.ev(`${S}.breachers[0].hit(1, 'RED', ${S}.npcs[0])`);
  expect(await g.ev(`${S}.breachers[0].target === ${S}.npcs[0]`), "turns on whoever hits it");
  await g.ctx.close(); return g.errors;
}
