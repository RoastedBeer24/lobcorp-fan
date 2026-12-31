// Escaped abnormalities by their data: 불타버린 소녀 (breach.bomb — a marked employee, a fuse, the whole room, back to
// her unit) and 우주 속의 조각 (breach.song — the room-wide song between tentacle blows); each with its own model.
import { S, expect, openGame, newGame, setUnits, until } from "../harness.mjs";
export default async function ({ browser, url }) {
  const g = await openGame(browser, { url }); await newGame(g); await setUnits(g, ["scorched_girl", "universe_fragment"]);
  await g.ev(`(() => { const s=${S}; s.G.lob=99; for (let i=0;i<3;i++) { s.deployDone=false; s.hire({dept:0}); } s.refreshStaff?.(); s.ui.forceClose(); for (const m of s.G.staff) m.stats={fortitude:45,prudence:45,temperance:45,justice:45}; s.G.employee.stats={fortitude:45,prudence:45,temperance:45,justice:45}; s.statsChanged?.('me'); window.__U=(id)=>s.units.find(u=>u.data?.id===id); })()`);
  // the counter: Bad lowers it (70%) — forced here; at 0 she is out and marks one employee
  const a = await g.ev(`(() => { const s=${S}, u=__U('scorched_girl'), R=Math.random; Math.random=()=>0; const L=[]; s.onWorkDone(u,'me','insight','good',L,10); const q0=u.qli; s.onWorkDone(u,'me','insight','normal',L,5); const q1=u.qli; s.onWorkDone(u,'me','attachment','bad',L,1); Math.random=R;
    const br=s.breachers[0]; return [q0, q1, !!u.breach, !!br?.b.bomb, br?.hpMax, !!window.__view3d.BREACH3D.scorched_girl, !!window.__view3d.BREACH3D.universe_fragment]; })()`);
  expect(a[0] === 2 && a[1] === 1 && a[2] && a[3] && a[4] === 120 && a[5] && a[6], `불타버린 소녀: Normal and Bad wear the counter down, at 0 she breaches as a bomber with her own model (${a})`);
  await until(g, `!!${S}.breachers[0]?.mark`, 3000);
  // she ignores the others, stops near her mark, and the fuse threatens the whole room; a bystander runs out of it
  const b = await g.ev(`(() => { const s=${S}, br=s.breachers[0], [n0,n1,n2]=s.npcs; br.mark=n0; n0.update=()=>{}; n2.update=()=>{}; const p=s.randomPointIn('main@0'); n0.x=p.x; n0.y=p.y; n1.x=p.x+14; n1.y=p.y+4; n2.x=p.x-10; n2.y=p.y; br.x=p.x+20; br.y=p.y; br.repath=0; window.__n=[n0,n1,n2]; window.__hp=n2.hp;
    s.player.body.reset(4*16, 4*16); return [s.bombMarkOn(n0), s.bombMarkOn(n1)]; })()`);
  expect(b[0] === true && b[1] === false, `one employee carries her mark (${b})`);
  await until(g, `${S}.breachers[0]?.phase === 'fuse'`, 3000);
  const c = await g.ev(`(() => { const s=${S}, br=s.breachers[0]; const th=br.threat(); return [br.phase, !!th?.room, th.box.w > 100, !!s.blastIn(window.__n[1]), window.__n[2].hp === window.__hp]; })()`);
  expect(c[0] === "fuse" && c[1] && c[2] && c[3] && c[4], `she stops by her mark without having struck anyone on the way: a fuse, a room-wide threat (${c})`);
  await until(g, `window.__n[1].path.length > 0`, 2500);
  expect(await g.ev(`window.__n[1].path.length > 0`), "a bystander in the room runs for another part of the floor");
  await g.ev(`(() => { const s=${S}, n1=window.__n[1]; n1.x=4*16; n1.y=4*16+10; n1.path=[]; n1.update=()=>{}; s.breachers[0].t=0.05; })()`);
  await until(g, `${S}.breachers.length === 0`, 3000);
  const d = await g.ev(`(() => { const s=${S}, u=__U('scorched_girl'), [n0,n1,n2]=window.__n, e=s.G.employee; return [s.breachers.length, !u.breach, u.qli, !n0.alive, !n2.alive, n1.alive, !s.state.dead]; })()`);
  expect(d[0] === 0 && d[1] && d[2] === 2 && d[3] && d[4] && d[5] && d[6], `the blast takes everyone in that room and nobody outside it; she is back in her unit, counter reset (${d})`);
  // 우주 속의 조각: a panic in the unit lowers the counter; loose, it sings at whoever shares its room (WHITE, three times)
  const f = await g.ev(`(() => { const s=${S}, u=__U('universe_fragment'), e=s.G.employee; s.onWorkerPanic(u); const q=u.qli; s.onWorkerPanic(u); const br=s.breachers[0]; for (const n of s.npcs) n.update=()=>{}; const p=s.randomPointIn('ctrl@0'); s.player.body.reset(p.x, p.y); br.x=p.x + (p.x > 88 ? -30 : 30); br.y=p.y; br.songCd=0; br.cd=0; br.phase='move'; e.sp=999; s.heal(0,999); window.__sp=e.sp; window.__hp2=e.hp;
    return [q, !!u.breach, br.b.attack.type, !!br.b.song, br.hpMax]; })()`);
  expect(f[0] === 1 && f[1] && f[2] === "BLACK" && f[3] && f[4] === 230, `우주 속의 조각: two panics in the unit and it is out (${f})`);
  await until(g, `${S}.breachers[0]?.phase === 'sing'`, 3000);
  expect((await g.ev(`${S}.breachers[0]?.phase`)) === "sing", "it stops and sings when someone shares its room");
  await until(g, `${S}.breachers[0]?.phase !== 'sing'`, 6000);
  const h = await g.ev(`(() => { const s=${S}, e=s.G.employee, br=s.breachers[0]; return [window.__sp - e.sp, br.songCd > 5]; })()`);
  expect(h[0] >= 4 && h[1], `the song hurts the mind of everyone in the room, then it is a while before the next (${h})`);
  const k = await g.ev(`(() => { const s=${S}, br=s.breachers[0], u=__U('universe_fragment'); br.hit(9999,'RED',null); const I=window.__icon; return [s.breachers.length, u.qli, !!I('abno','scorched_girl',64,64), !!I('abno','universe_fragment',64,64), !!I('weapon','match',64,64), !!I('weapon','fragment',64,64), !!I('gift','match',64,64), !!I('gift','fragment',64,64)]; })()`);
  expect(k[0] === 0 && k[1] === 2 && k.slice(2).every(Boolean), `suppressed like any other; models and E.G.O pictures draw (${k})`);
  await g.ctx.close(); return g.errors;
}
