// Panic behaviours (original): 격리실 개방 lowers counters, 배회 hurts the room, fear on every unit entry.
import { S, expect, openGame, newGame, setUnits } from "../harness.mjs";
export default async function ({ browser, url }) {
  const g = await openGame(browser, { url }); await newGame(g);
  await setUnits(g, ["one_sin", "murderer", "spider_bud"]);
  await g.ev(`(() => { const s=${S}; s.G.lob=30; s.hire({dept:0}); s.hire({dept:0}); s.endDeployment(); s.npcs.forEach(a=>a.m.auto=false); })()`);
  await g.ev(`(() => { const s=${S}; const a=s.npcs[0]; a.m.stats={fortitude:20,prudence:20,temperance:20,justice:90}; a.x=12*16; a.y=10.5*16; a.sp=0; a.startPanic(); s.player.body.reset(28*16, 10.5*16); })()`);
  expect(await g.ev(`${S}.npcs[0].panic.type`) === "justice", "highest stat value → justice panic");
  // only the murderer's counter is a target, and every swing lands its 15%×level roll (random is pinned for the wait)
  await g.ev(`(() => { const s=${S}; s.units[0].qli=0; s.units[2].qli=0; window.__rnd=Math.random; Math.random=()=>0.01; })()`);
  for (let i = 0; i < 60; i++) { await g.page.waitForTimeout(250); if (await g.ev(`${S}.units[1].qli === 0`)) break; }
  await g.ev(`(() => { Math.random=window.__rnd; })()`);
  expect(await g.ev(`${S}.units[1].qli`) === 0 && await g.ev(`${S}.breachers.length`) === 1, "door bashing emptied the counter → breach");
  await g.ev(`(() => { const s=${S}; s.breachers.forEach(b=>s.onBreacherDown(b)); s.npcs[0].endPanic(); })()`);
  await g.ev(`(() => { const s=${S}; const [a,b]=s.npcs; a.m.stats={fortitude:20,prudence:20,temperance:25,justice:20}; a.x=5*16; a.y=10.5*16; b.x=6*16; b.y=10.5*16; b.panicSeen=null; a.sp=0; a.startPanic(); })()`);
  await g.page.waitForTimeout(300); const b1 = await g.ev(`${S}.npcs[1].sp`); await g.page.waitForTimeout(2200);
  expect(await g.ev(`${S}.npcs[1].sp`) < b1, "배회 deals WHITE to the room over time");
  await g.ev(`(() => { const s=${S}; if (s.npcs[0].panic) s.npcs[0].endPanic(); s.G.employee.sp = 20; })()`);
  const f1 = await g.ev(`(() => { const s=${S}; s.onEnterUnit(s.units[2], 'me', 'instinct'); return s.G.employee.sp; })()`);
  const f2 = await g.ev(`(() => { const s=${S}; s.onEnterUnit(s.units[2], 'me', 'instinct'); return s.G.employee.sp; })()`);
  expect(f1 === 18 && f2 === 16, `fear on every entry (TETH vs I: −10%): ${f1}, ${f2}`);
  await g.ctx.close(); return g.errors;
}
