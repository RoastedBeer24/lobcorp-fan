// The TETH tools run by the shared tool rules: 발광 팔찌 and 행동교정 (worn), 살갗 예언 (read), 테레지아 (run while you stand at it).
import { S, expect, openGame, newGame, setUnits, until } from "../harness.mjs";
export default async function ({ browser, url }) {
  const g = await openGame(browser, { url }); await newGame(g); await setUnits(g, ["bracelet", "adjust", "prophecy", "theresia"]);
  await g.ev(`(() => { const s=${S}; s.G.lob=99; for (let i=0;i<2;i++) { s.deployDone=false; s.hire({dept:0}); } s.refreshStaff?.(); s.ui.forceClose(); for (const n of s.agents) n.update=()=>{}; s.G.employee.stats={fortitude:45,prudence:45,temperance:45,justice:45}; s.statsChanged?.('me'); window.__U=(id)=>s.units.find(u=>u.data?.id===id); window.__R=window.__game.scene.keys.facility; })()`);
  const stat = `((k) => { const s=${S}, e=s.G.employee; return (e.effects||[]).filter(f=>f.stat===k).reduce((a,f)=>a+f.v,0); })`;
  // 발광 팔찌: 용기 +15, one small mend, the overheal clock, and the price of taking it off hurt
  const b = await g.ev(`(() => { const s=${S}, u=__U('bracelet'), e=s.G.employee; s.heal(999,999); s.toolUse(u,'me'); const on=!!u.tool, f=${stat}('fortitude'), out=!!u.vis?.out; const hp0=e.hp;
    u.tool.since -= 3100; s.toolsTick(s.time.now, 16); const mended=e.hp-hp0; s.heal(999,0); u.tool.since -= 15000; s.toolsTick(s.time.now, 20000); const full1=u.tool.full; e.hp-=5; s.toolsTick(s.time.now, 20000); const full2=u.tool.full; s.heal(999,0);
    s.toolReturn(u,'me'); return [on, f, out, Math.round(mended*10)/10, full1, full2, !!u.tool, ${stat}('fortitude'), s.state.dead]; })()`);
  expect(b[0] && b[1] === 15 && b[2] && b[3] === 2.4 && b[4] === 20000 && b[5] === 0 && !b[6] && b[7] === 0 && b[8] === false, `발광 팔찌: +15 용기, mends 2.4 once, the clock runs only at full HP; returned whole it is safe (${b})`);
  // 살갗 예언: each reading 지혜 +15 and WHITE hurts more
  const p = await g.ev(`(() => { const s=${S}, u=__U('prophecy'), e=s.G.employee; s.toolUse(u,'me'); const p1=${stat}('prudence'); s.toolUse(u,'me'); const p2=${stat}('prudence'); const v=(e.effects||[]).find(f=>f.vuln==='WHITE')?.v; e.sp=999; s.heal(0,999); const sp0=e.sp; s.hitEmployee(s.playerTarget(),'WHITE',10,'ZAYIN',false); return [p1, p2, v, Math.round((sp0-e.sp)*10)/10, !!u.tool]; })()`);
  expect(p[0] === 15 && p[1] === 30 && p[2] === 1.55 && p[3] === 15.5 && p[4] === false, `살갗 예언: two readings → 지혜 +30, WHITE ×1.55 (${p})`);
  // 행동교정: 정의 +15, 지혜 −10; 30 s before it may come off
  const a = await g.ev(`(() => { const s=${S}, u=__U('adjust'); s.toolUse(u,'me'); const j=${stat}('justice'), pr=${stat}('prudence'); u.tool.since -= 31000; s.toolReturn(u,'me'); return [j, pr, !!u.tool, s.state.dead, ${stat}('justice')]; })()`);
  expect(a[0] === 15 && a[1] === 20 && !a[2] && a[3] === false && a[4] === 0, `행동교정: 정의 +15 and 지혜 −10 (on top of the readings), safe to return after 30 s (${a})`);
  // 테레지아: every 5 s the department's SP, the 30 s limit, and walking away stops it
  const t = await g.ev(`(() => { const s=${S}, u=__U('theresia'), n=s.npcs[0], c=u.slot.console; s.player.body.reset(c.x, c.y - 6); n.sp=1; s.toolUse(u,'me'); const play=!!u.vis?.play; u.tool.since -= 5100; s.toolsTick(s.time.now, 16); const sp=n.sp; s.player.body.reset(c.x + 80, c.y - 6); return [play, sp]; })()`);
  await until(g, `!__U('theresia').tool`, 2000);
  const t2 = await g.ev(`(() => { const s=${S}, u=__U('theresia'); return [!u.tool, !!u.vis?.play, !!s.state.panic]; })()`);
  expect(t[0] && t[1] === 11 && t2[0] && t2[1] === false && t2[2] === false, `테레지아: +10 SP to the department every 5 s; leaving the console stops it (${t}, ${t2})`);
  // the prices: 테레지아 at 30 s → the reader of 살갗 예언 who loses their mind is taken (and so the day's run ends there)
  const d = await g.ev(`(() => { const s=${S}, u=__U('theresia'), c=u.slot.console; s.player.body.reset(c.x, c.y - 6); s.toolUse(u,'me'); u.tool.since -= 30100; s.toolsTick(s.time.now, 16); return [!u.tool, s.state.dead, !!s.state.panic]; })()`);
  expect(d[0] && d[1] === true && d[2] === false, `30 s of 테레지아 breaks the mind — and one who read 살갗 예언 today dies of it instead (${d})`);
  // an NPC-side check of the worn tools' deaths (a guest's agent takes the same path)
  const k = await g.ev(`(() => { const s=${S}, [n0, n1]=s.npcs, ub=__U('bracelet'), ua=__U('adjust'); s.started=true; n0.hp=5; s.toolUse(ub, n0); const dead0=s.toolReturn(ub, n0); s.toolUse(ua, n1); n1.startPanic(); return [dead0, !n0.alive, !n1.alive, !ub.tool, !ua.tool]; })()`);
  expect(k.every(Boolean), `taking 발광 팔찌 off while hurt kills; a panic under 행동교정 kills (${k})`);
  const ic = await g.ev(`['bracelet','adjust','prophecy','theresia'].map((id) => !!window.__icon('abno', id, 64, 64))`);
  expect(ic.every(Boolean), `the four tools draw as models (${ic})`);
  await g.ctx.close(); return g.errors;
}
