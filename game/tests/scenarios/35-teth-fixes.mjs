// Regressions from the full check of the TETH batch: errands released when an NPC is drawn, put to sleep or runs from a
// lit fuse; the bird's mark is not the match's; tools and deaths leave nothing behind; a unit without a gift opens.
import { S, expect, openGame, newGame, setUnits, until } from "../harness.mjs";
export default async function ({ browser, url }) {
  const g = await openGame(browser, { url }); await newGame(g); await setUnits(g, ["cherry_grave", "scorched_girl", "punishing_bird", "bracelet"]);
  await g.ev(`(() => { const s=${S}; s.G.lob=99; for (let i=0;i<3;i++) { s.deployDone=false; s.hire({dept:0}); } s.refreshStaff?.(); s.ui.forceClose(); for (const m of s.G.staff) m.stats={fortitude:45,prudence:45,temperance:45,justice:45}; s.G.employee.stats={fortitude:45,prudence:45,temperance:45,justice:45}; s.statsChanged?.('me'); s.applyFear=()=>{}; window.__U=(id)=>s.units.find(u=>u.data?.id===id); s.player.body.reset(4*16,4*16); })()`);
  // ordered to a work and still walking: drawn by the tree → the unit is free again; asleep → the same
  const a = await g.ev(`(() => { const s=${S}, u=__U('scorched_girl'), c=__U('cherry_grave'), [n0,n1]=s.npcs; u.cd=0; const ok=s.orderNpc(u, n0.id ?? n0.m.id, "insight"); const held=u.user===n0; s.setCaptive(n0, c); const freed=u.user===null; s.freeCaptive(n0);
    const ok2=s.orderNpc(u, n1.id ?? n1.m.id, "insight"); const held2=u.user===n1; s.putToSleep(n1); const freed2=u.user===null; s.wake(n1); return [ok, held, freed, n0.task==null, ok2, held2, freed2, s.canBeCaptive((s.putToSleep(n1), n1), c)]; })()`);
  expect(a[1] && a[2] && a[3] && a[5] && a[6] && a[7] === false, `an NPC walking to a work who is drawn or put to sleep lets the unit go; a sleeper is not drawn (${a})`);
  // running from a lit fuse while walking somewhere: thinks again afterwards
  const b = await g.ev(`(() => { const s=${S}, u=__U('scorched_girl'), [n0,n1,n2]=s.npcs; s.wake(n1); s.startBreach(u); const br=u.breach; br.update=()=>{}; const p=s.randomPointIn('main@0'); br.x=p.x; br.y=p.y; br.phase='fuse'; br.t=99; br.fuseT=99; n2.x=p.x+10; n2.y=p.y; n2.goHome(); n2.state='move'; n2.wandering=false; window.__r=n2; window.__br=br; return [n2.state]; })()`);
  await until(g, `window.__r.state === "idle" && window.__r.path.length > 0`, 2500);
  const b2 = await g.ev(`(() => { const s=${S}, n=window.__r; const st=n.state, run=n.path.length>0; s.breacherGone(window.__br); return [st, run]; })()`);
  expect(b2[0] === "idle" && b2[1], `an NPC running from the fuse is left free to think again (${b2})`);
  // the bird's target carries no match mark; a panic on another floor does not send it for that employee
  const c = await g.ev(`(() => { const s=${S}, u=__U('punishing_bird'), n=s.npcs[0]; s.startBreach(u); const br=u.breach; br.update=()=>{}; br.mark=n; const m1=s.bombMarkOn(n); s.breacherGone(br); s.startBreach(u, { panicker: { x: 100, y: 22*16*2+60, alive: true, isPanicking: () => true } }); const far=!!u.breach.forPanic; s.breacherGone(u.breach); return [m1, far]; })()`);
  expect(c[0] === false && c[1] === false, `the bird's mark is its own; a panic on another floor does not make it a visit (${c})`);
  // 발광 팔찌 returned whole: HP is not left above the maximum; dying while drawn clears the spell
  const d = await g.ev(`(() => { const s=${S}, u=__U('bracelet'), e=s.G.employee, R=window.__game; s.heal(999,999); s.toolUse(u,'me'); s.heal(999,0); const up=e.hp; s.toolReturn(u,'me'); const mx=e.hp; s.heal(999,0); const full=e.hp;
    s.setCaptive(s.playerTarget(), __U('cherry_grave')); s.state.asleep=true; s.die('test'); return [up > full, mx === full, s.state.captive == null, s.state.asleep === false]; })()`);
  expect(d.every(Boolean), `the bracelet's extra HP goes with it; death clears being drawn or asleep (${d})`);
  await g.ctx.close();
  // a unit whose abnormality has no gift: the E.G.O panel opens
  const g2 = await openGame(browser, { url }); await newGame(g2); await setUnits(g2, ["wall_lady"]);
  const e = await g2.ev(`(() => { const s=${S}, u=s.units[0]; s.ui.forceClose(); s.ui.u=u; try { s.ui.openEgo(u); return (document.body.innerText.match(/E\\.G\\.O Suit/) || []).length; } catch (x) { return 'ERR ' + x.message; } })()`);
  expect(e === 1, `the E.G.O panel of 벽을 보는 여인 (no gift) opens (${e})`);
  await g2.ctx.close(); return [...g.errors, ...g2.errors];
}
