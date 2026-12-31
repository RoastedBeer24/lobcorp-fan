// 샤덴프로이데 (looked at: boxes fail, the counter runs down; loose, it only moves while looked at) and 빨간 구두 (the
// intemperate put them on and become what walks out; its call is broken by a blow).
import { S, expect, openGame, newGame, setUnits, until } from "../harness.mjs";
export default async function ({ browser, url }) {
  const g = await openGame(browser, { url }); await newGame(g); await setUnits(g, ["schadenfreude", "red_shoes"]);
  await g.ev(`(() => { const s=${S}; s.G.lob=99; for (let i=0;i<4;i++) { s.deployDone=false; s.hire({dept:0}); } s.refreshStaff?.(); s.ui.forceClose(); for (const n of s.agents) n.update=()=>{}; for (const m of s.G.staff) m.stats={fortitude:45,prudence:45,temperance:45,justice:45}; s.G.employee.stats={fortitude:45,prudence:45,temperance:45,justice:45}; s.statsChanged?.('me'); s.applyFear=()=>{}; window.__U=(id)=>s.units.find(u=>u.data?.id===id); s.player.body.reset(4*16,4*16); for (const o of s.agents) { o.x=3*16; o.y=6*16; } })()`);
  // looking: in the view and in sight — not behind me, not from another room
  const w = await g.ev(`(() => { const s=${S}, p={ x: s.player.x+40, y: s.player.y }; const dir=s.fpDir; s.fpDir=()=>({ x:1, y:0 }); const ahead=s.watched(p); s.fpDir=()=>({ x:-1, y:0 }); const behind=s.watched(p); s.fpDir=()=>({ x:1, y:0 }); const far=s.watched({ x: s.player.x+400, y: s.player.y }); window.__dir=dir; return [ahead, behind, far]; })()`);
  expect(w[0] === true && w[1] === false && w[2] === false, `watched: ahead and near, not behind, not far (${w})`);
  // an NPC works on it while I look: every box fails and the counter runs down; looking away it is an ordinary work
  const sf = await g.ev(`(() => { const s=${S}, u=__U('schadenfreude'), n=s.npcs[0]; n.state='work'; u.user=n; const a=u.slot.abno; s.player.body.reset(a.x-20, a.y); s.fpDir=()=>({ x:1, y:0 }); 
    const f1=s.watched(a); for (let i=0;i<4;i++) s.tickAbnos(s.time.now, 2600); const q=u.qli, out=!!u.breach; return [f1, q, out]; })()`);
  expect(sf[0] && (sf[1] === 0 || sf[2]) , `샤덴프로이데: watched while worked on, its counter runs down 1 per 5 s (${sf})`);
  await until(g, `!!__U('schadenfreude').breach`, 2000);
  // loose: frozen and tough unless looked at
  const lo = await g.ev(`(() => { const s=${S}, u=__U('schadenfreude'), br=u.breach, n=s.npcs[1]; s.npcs[0].state='idle'; const p=s.randomPointIn('main@0'); s.player.body.reset(p.x-30, p.y); br.x=p.x; br.y=p.y; n.x=p.x+12; n.y=p.y; n.hp=999; br.target=n; br.cd=0; br.sawCd=99;
    s.fpDir=()=>({ x:-1, y:0 }); const hp=br.hp; br.hit(100,'WHITE',null); const unseen=hp-br.hp; const x0=br.x; br.path=[{ x:p.x+30, y:p.y }]; for (let i=0;i<10;i++) br.update(s.time.now+i*50, 0.05); const still=br.x===x0 && br.phase==='move';
    s.fpDir=()=>({ x:1, y:0 }); const hp2=br.hp; br.hit(100,'WHITE',null); const seen=hp2-br.hp; for (let i=0;i<10;i++) br.update(s.time.now+1000+i*50, 0.05); const acts=br.phase!=='move' || br.x!==x0; return [unseen, still, seen, acts]; })()`);
  expect(lo[0] === 20 && lo[1] && lo[2] === 50 && lo[3], `loose: unseen it stands frozen and shrugs blows off (WHITE ×0.2); seen it acts and is soft (×0.5) (${lo})`);
  // 빨간 구두: its call draws one of 절제 II 이하; a blow wakes them; arriving, they put the shoes on and it walks out as them
  const rs = await g.ev(`(() => { const s=${S}, u=__U('red_shoes'), [n0,n1,n2,n3]=s.npcs, L=[]; s.breacherGone(__U('schadenfreude').breach); n2.m.stats.temperance=20; s.statsChanged?.(n2); n2.m.suit='standard';
    u.qli=1; const R=Math.random; Math.random=()=>0; s.onWorkDone(u, n3, 'insight', 'bad', L, 2); Math.random=R; const called=s.captiveOf(n2)===u, q=u.qli, noWork=s.onEnterUnit(u, n3, 'insight');
    s.hitsFrom({ x:n2.x-8, y:n2.y, facing:1, wp:{ type:'RED', dmg:[9,9], risk:'TETH', reach:16 }, dmg:[9,9], self:s.playerTarget(), name:'t', who:'me' }); const woke=!s.captiveOf(n2); s.tickAbnos(s.time.now, 16); const q2=u.qli;
    return [called, q, noWork, woke, q2]; })()`);
  expect(rs[0] && rs[1] === 0 && rs[2] === true && rs[3] && rs[4] === 1, `빨간 구두: it calls the intemperate one; a blow wakes them and it waits again (${rs})`);
  const rs2 = await g.ev(`(() => { const s=${S}, u=__U('red_shoes'), n2=s.npcs[2], L=[]; const mx=Math.floor(n2.m.stats.fortitude); s.onWorkDone(u, n2, 'insight', 'good', L, 16); window.__mx=mx; return [mx]; })()`);
  await until(g, `!!__U('red_shoes').breach`, 2000);
  const rs3 = await g.ev(`(() => { const s=${S}, u=__U('red_shoes'), br=u.breach, n2=s.npcs[2]; const r=[!!br, !n2.alive, br?.hpMax, br?.host?.name===n2.name, s.corpses.some(c=>c.who===n2), br?.b.resist.BLACK]; br.hit(99999,'RED',null); return [...r, !u.breach, u.qli]; })()`);
  expect(rs3[0] && rs3[1] && rs3[2] >= 45 && rs3[3] && rs3[4] === false && rs3[5] === 1.5 && rs3[6] && rs3[7] === 1, `one of 절제 II 이하 finishing a work wears them: gone, and it walks out with their look, suit and 4.5× HP; put down, the shoes are back (${rs3})`);
  // E.G.O: 피의 욕망 in intemperate hands, its gift with the weapon, 시선's four bites, pictures
  const eg = await g.ev(`(() => { const s=${S}, e=s.G.employee, R=window.__icon; e.weapon='desire'; e.gifts={}; e.stats.temperance=45; s.statsChanged?.('me'); const lowD=s.moveSrc('me','c0').dmg, sp1=Math.floor(e.stats.prudence*0.96); e.stats.temperance=70; s.statsChanged?.('me'); const hiD=s.moveSrc('me','c0').dmg;
    return [lowD.join('-'), hiD.join('-'), ['schadenfreude','red_shoes'].every(id=>!!R('abno',id,64,64)), ['gaze','desire'].every(id=>!!R('weapon',id,64,64) && !!R('gift',id,64,64) && !!R('emp',{ suit:id, gifts:{}, look:{} },64,64))]; })()`);
  expect(eg[0] !== eg[1] && eg[2] && eg[3], `피의 욕망 hits harder in the hands of 절제 III 이하; models draw (${eg})`);
  await g.ctx.close(); return g.errors;
}
