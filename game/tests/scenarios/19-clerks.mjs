// Clerks (original): 5 per open department every morning, benefit level by alive & sane count, instant panic on a TETH+
// breach (환상체 대응 매뉴얼 holds up to WAW), wandering panic is harmless, department wipe → clerks die and ×0.5 success.
import { S, expect, openGame, newGame, setUnits, until } from "../harness.mjs";
export default async function ({ browser, url }) {
  const g = await openGame(browser, { url }); await newGame(g);
  await setUnits(g, ["one_sin", "murderer"]);
  expect(await g.ev(`${S}.clerksOf(0).length === 5 && ${S}.clerkTier(0) === 3`), "5 clerks in 지휘팀, benefit III");
  expect(await g.ev(`${S}.clerks.every(c => c.m.pistol && !c.m.gunUp)`), "clerks carry the basic pistol from day 1 (fan rule)");
  const mv = () => g.ev(`(${S}.G.employee.effects || []).filter(x => x.src === 'clerk' && x.sub === 'move').reduce((s, x) => s + x.v, 0)`);
  expect(await mv() === 5, "지휘팀 clerks III: every agent moves +5");
  await g.ev(`(() => { const s=${S}; const [a,b]=s.clerksOf(0); a.sp=0; a.startPanic(); b.hp=0; b.die(); })()`); await g.page.waitForTimeout(150);
  expect(await g.ev(`${S}.clerkTier(0)`) === 2 && await mv() === 3, "one panicked, one dead → II, move +3");
  expect(await g.ev(`${S}.hostilePanic(${S}.clerksOf(0)[0])`) === false, "a wandering clerk is not attacked as hostile");
  // breach in sight → a clerk panics at once
  await g.ev(`(() => { const s=${S}; const c=s.clerksOf(0)[2]; const u=s.units[1]; u.qli=1; s.lowerQliphoth(u,1,'t'); const br=s.breachers[0]; c.x=br.x+20; c.y=br.y; c.path=[]; })()`);
  await g.page.waitForTimeout(400);
  expect(await g.ev(`!!${S}.clerksOf(0)[2].panic || !${S}.clerksOf(0)[2].alive`), "a clerk who sees a TETH breach panics");
  await g.ev(`(() => { const s=${S}; s.breachers.forEach(b => b.destroy()); s.breachers=[]; s.units[1].breach=null; })()`);
  // department wipe: the only agent (the player) dies in a room with a guest absent → solo dies restarts, so test with an NPC dept
  await g.ev(`(() => { const s=${S}; s.G.lob=30; s.G.floors[1].unlocked=true; s.refreshFloors(); s.spawnClerks(1); s.hire({dept:1}); })()`); await g.page.waitForTimeout(100);
  await g.ev(`(() => { const s=${S}; s.refreshStaff(); const ag=s.npcs.find(a=>a.m.dept===1); ag.takeDamage('hp',999,'RED'); })()`);
  await until(g, `${S}.clerksOf(1).every(c => !c.alive) && ${S}.units.filter(u => u.slot.floor===1).every(u => u.wiped)`);
  expect(await g.ev(`${S}.clerksOf(1).every(c => !c.alive) && ${S}.units.filter(u => u.slot.floor===1).every(u => u.wiped)`), "정보팀 wiped: its clerks die, its units at ×0.5");
  // 직무 교육 강화: armed clerks next spawn
  await g.ev(`(() => { const s=${S}; s.G.floors[3].unlocked=true; s.G.floors[3].up.clerkEdu=1; s.spawnClerks(); })()`);
  expect(await g.ev(`${S}.clerks.every(c => c.m.pistol && c.m.gunUp && c.m.stats.fortitude >= 15)`), "직무 교육 강화: upgraded pistols, HP/SP 15~21");
  // 환상체 대응 매뉴얼 (original): clerks hold up to WAW; agents' fear is unchanged
  const before = await g.ev(`${S}.clerkFearPanics({ risk: 'TETH' })`);
  await g.ev(`(() => { const s=${S}; s.G.lob=30; s.upgradeFloor(1,'manual'); })()`);
  expect(before && await g.ev(`!${S}.clerkFearPanics({ risk: 'WAW' }) && ${S}.clerkFearPanics({ risk: 'ALEPH' })`), "manual: clerks stand up to WAW, not ALEPH");
  expect(await g.ev(`(() => { const s=${S}; const e=s.G.employee; e.sp=e.stats.prudence; const sp=e.sp; s.feared=new Set(); s.applyFear('me', { risk: 'HE', name_ko: 't' }, 'x'); return (sp - e.sp) / sp; })()`) > 0.25, "agents still take full fear (HE vs level I: 30%)");
  await g.ctx.close(); return g.errors;
}
