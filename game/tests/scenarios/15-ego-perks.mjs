// E.G.O perks (original): 참회 weapon SP on attack, 참회 suit SP when hurt by RED/BLACK, 적안 move while suppressing;
// NPCs can receive gifts; Crumbling Armor's suit unlocks at observation IV.
import { S, expect, openGame, newGame, setUnits } from "../harness.mjs";
export default async function ({ browser, url }) {
  const g = await openGame(browser, { url }); await newGame(g);
  await setUnits(g, ["one_sin", "spider_bud", "armor"]);
  await g.ev(`(() => { const s=${S}; s.G.lob=30; s.hire({dept:0}); s.hire({dept:0}); s.endDeployment(); s.npcs.forEach(a=>a.m.auto=false); })()`);
  const pin = (v) => g.ev(`(() => { window.__r ||= Math.random; Math.random=()=>${v}; })()`), unpin = () => g.ev(`Math.random = window.__r`);
  // 참회 weapon: an NPC suppressing a panicker regains SP (fortitude II)
  await g.ev(`(() => { const s=${S}; const [a,b]=s.npcs; a.m.weapon='penitence'; a.m.stats.fortitude=40; a.sp=5; b.x=a.x+8; b.y=a.y; b.sp=0; b.startPanic('prudence'); })()`);
  const hit = (fort) => g.ev(`(() => { const s=${S}; const a=s.npcs[0]; a.m.stats.fortitude=${fort}; a.sp=5; const r=Math.random; Math.random=()=>0.01; s.npcSuppress(a, s.npcs[1]); Math.random=r; return a.sp; })()`);
  expect(await hit(40) === 15, "참회 weapon: +10 SP on attack");
  expect(await hit(20) === 5, "참회 weapon needs fortitude II");
  await g.ev(`${S}.npcs[1].endPanic(true)`);
  // 참회 suit: RED damage → +10 SP (any requirement-free), WHITE does not trigger
  await g.ev(`(() => { const s=${S}; const e=s.G.employee; e.suit='penitence'; e.sp=10; })()`);
  const hurt = (k, t) => g.ev(`(() => { const s=${S}; const e=s.G.employee; e.sp=10; const r=Math.random; Math.random=()=>0.01; s.hurt('${k}', 1, '${t}'); Math.random=r; return e.sp; })()`);
  expect(await hurt("hp", "RED") === 20, "참회 suit: +10 SP when hurt by RED");
  expect(await hurt("sp", "WHITE") === 9, "WHITE does not trigger it");
  // 적안: faster only while suppressing (a breach or a panicked colleague)
  const v = await g.ev(`(() => { const s=${S}; const a=s.npcs[0]; a.m.weapon='redeyes'; a.m.suit='redeyes'; a.m.stats.fortitude=40; const n=a.speed(); s.npcs[1].sp=0; s.npcs[1].startPanic('prudence'); const f=a.speed(); s.npcs[1].endPanic(true); return [n,f]; })()`);
  expect(Math.abs((v[1] - v[0]) - 5 * 0.8 * 1.25) < 0.01, `적안 weapon+suit: +2.5 move each while suppressing (${v})`);
  // NPC gift: 적안 from 거미봉오리 at observation II
  await g.ev(`(() => { const s=${S}; const u=s.units[1]; const i=u.st.info; i.basic=true; ['instinct','insight','attachment','repression'].forEach(w=>i.pref[w]=true); })()`);
  await pin(0.01);
  await g.ev(`(() => { const s=${S}; const a=s.npcs[1]; a.m.stats.prudence=40; a.state='work'; s.finishWork(s.units[1], 'instinct', 14, false, false, a); })()`);
  await unpin();
  expect(await g.ev(`${S}.npcs[1].m.gifts?.eye === 'redeyes'`), "NPC receives a gift by chance");
  // Crumbling Armor suit locked below observation IV
  expect(await g.ev(`(() => { const s=${S}; const u=s.units[2]; u.st.uniquePE=99; s.extract(u,'suit'); return !s.G.stock.suits.daredevil; })()`), "armor suit locked before observation IV");
  await g.ctx.close(); return g.errors;
}
