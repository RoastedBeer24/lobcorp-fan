// NPC decisions: estimates from known preferences, fear-aware work picks, corpse disposal, retreat when worn out.
import { S, expect, near, openGame, newGame, setUnits } from "../harness.mjs";
export default async function ({ browser, url }) {
  const g = await openGame(browser, { url }); await newGame(g);
  await setUnits(g, ["one_sin", "spider_bud"]);
  await g.ev(`(() => { const s=${S}; s.G.lob=30; s.hire({dept:0}); s.hire({dept:0}); s.npcs.forEach(a=>a.m.auto=false); })()`);
  // known vs unknown preference
  const r = await g.ev(`(() => { const s=${S}, a=s.npcs[0], u=s.units[0]; const unk=s.npcEstimate(a.m,u,'instinct'); u.st.info.pref.instinct=true; const kn=s.npcEstimate(a.m,u,'instinct'); return [unk, kn]; })()`);
  expect(typeof r[0] === "number" && typeof r[1] === "number", "estimates are numbers");
  near(await g.ev(`${S}.expectedFear(${S}.npcs[0].m, ${S}.units[1].data)`), 0.1, 1e-9, "TETH vs level I → 10%");
  const ok = await g.ev(`(() => { const s=${S}, a=s.npcs[0]; a.m.stats.prudence = 35; a.sp = 30; return s.npcPlanWork(a, s.units[1]) !== null; })()`);
  const no = await g.ev(`(() => { const s=${S}, a=s.npcs[0]; a.sp = 35 * 0.4; return s.npcPlanWork(a, s.units[1]); })()`);
  expect(ok && no === null, "skips a frightening unit when SP is low");
  // a colleague dies in the corridor; the other (auto on) carries the body to an elevator
  await g.ev(`(() => { const s=${S}; s.endDeployment(); const [a,b]=s.npcs; b.m.auto=true; s.units.forEach(u=>u.cd=s.time.now+999999); s.player.body.reset(28*16, 4*16);
    a.x=10*16; a.y=10.5*16; b.x=13*16; b.y=10.5*16; b.path=[]; b.state='idle'; b.task=null; b.sp=999; b.m.stats.prudence=99; a.takeDamage('hp', 999, 'RED'); })()`);
  for (let i = 0; i < 80; i++) { await g.page.waitForTimeout(250); if ((await g.ev(`${S}.corpses.length`)) === 0) break; }
  expect(await g.ev(`${S}.corpses.length`) === 0, "NPC disposed of the body");
  await g.ctx.close(); return g.errors;
}
