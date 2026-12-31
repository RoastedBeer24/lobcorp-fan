// The TETH abnormalities that never escape: 늙은 여인, 미녀와 야수, 벽을 보는 여인, 수줍은 오늘의 표정, 피의 욕조.
import { S, expect, openGame, newGame, setUnits, until } from "../harness.mjs";
export default async function ({ browser, url }) {
  const g = await openGame(browser, { url }); await newGame(g); await setUnits(g, ["old_lady", "beauty_beast", "wall_lady", "shy_look", "bloodbath"]);
  await g.ev(`(() => { const s=${S}; s.G.lob=99; for (let i=0;i<4;i++) { s.deployDone=false; s.hire({dept:0}); } s.refreshStaff?.(); s.ui.forceClose(); s.agents.forEach((a) => { a.update = () => {}; }); for (const m of s.G.staff) m.stats={fortitude:45,prudence:45,temperance:45,justice:45}; s.G.employee.stats={fortitude:45,prudence:45,temperance:45,justice:45}; s.statsChanged?.('me'); window.__U=(id)=>s.units.find(u=>u.data.id===id); })()`);
  // 수줍은 오늘의 표정: the face moves the rate, the hurt and heals with a PE-box
  const sh = await g.ev(`(() => { const s=${S}, u=__U('shy_look'), e=s.G.employee; u.vis={face:2}; const base=s.workRate(e,u,'instinct').rate; u.vis.face=0; const glad=s.workRate(e,u,'instinct').rate; u.vis.face=4; const mad=s.workRate(e,u,'instinct').rate;
    e.hp=5; e.sp=5; u.vis.face=0; s.behaviorOfTest = null; const B=(window.__beh ||= {}); return [Math.round((glad-base)*100), Math.round((mad-base)*100)]; })()`);
  expect(sh[0] === 30 && sh[1] <= -40, `수줍은 오늘의 표정: a glad face +30%, a furious one far below (${sh})`);
  // 미녀와 야수: 억압 weakens it, anything else restores it, 억압 twice kills it and takes the worker
  const bb = await g.ev(`(() => { const s=${S}, u=__U('beauty_beast'), a=s.npcs[0]; const L=[]; const d1=s.onWorkDone(u,a,'repression','good',L,10), w1=u.st.weak; s.onWorkDone(u,a,'instinct','good',L,10); const w2=u.st.weak; s.onWorkDone(u,a,'repression','good',L,10); const d3=s.onWorkDone(u,a,'repression','good',L,10); return [d1, w1, w2, d3]; })()`);
  expect(bb[0] === false && bb[1] === true && bb[2] === false && bb[3] === true, `미녀와 야수: weakened by one 억압, restored by another work, a second 억압 in a row is fatal (${bb})`);
  await until(g, `!${S}.npcs[0].alive`, 2000); expect(!(await g.ev(`${S}.npcs[0].alive`)), "the one who killed the beast becomes it");
  // 피의 욕조: a weak heart is taken, each one a hand and a PE-box more; the third hand takes anyone
  const bt = await g.ev(`(() => { const s=${S}, u=__U('bloodbath'), a=s.npcs[1], b=s.npcs[2]; const L=[]; const ok=s.onWorkDone(u,b,'instinct','good',L,10); a.m.stats.temperance=5; s.statsChanged?.(a); const dead=s.onWorkDone(u,a,'instinct','good',L,10); const h=u.st.hands; u.st.hands=3; const any=s.onWorkDone(u,b,'instinct','good',L,10); return [ok, dead, h, any, u.st.hands]; })()`);
  expect(bt[0] === false && bt[1] === true && bt[2] === 1 && bt[3] === true && bt[4] === 0, `피의 욕조: 절제 I is pulled in (a hand), three hands take whoever comes and are gone (${bt})`);
  // 벽을 보는 여인: 애착 lowers the counter; at 0 she screams at her department and the counter is back
  const wl = await g.ev(`(() => { const s=${S}, u=__U('wall_lady'), e=s.G.employee; const L=[]; e.sp=40; s.heal(0,999); const sp0=e.sp; s.onWorkDone(u,'me','attachment','good',L,10); const q1=u.qli; s.onWorkDone(u,'me','attachment','good',L,10); return [q1, u.qli, sp0 - e.sp]; })()`);
  expect(wl[0] === 1 && wl[1] === 2 && wl[2] >= 5, `벽을 보는 여인: two 애착 works bring the scream (WHITE to her department) and the counter returns (${wl})`);
  // 늙은 여인: other units' works wear her counter down; at 0 the solitude waits for whoever enters
  const ol = await g.ev(`(() => { const s=${S}, u=__U('old_lady'), o=__U('shy_look'), L=[]; u.cd=0; u.user=null; u.qli=4; u.vis={sol:false}; const q0=u.qli; for (let i=0;i<4;i++) s.onWorkDone(o,'me','instinct','good',L,10); const sol=!!u.vis?.sol; const out=s.onEnterUnit(u,'me','instinct'); return [q0, sol, out, !!u.vis.sol, u.qli, s.state.heldUntil > s.time.now, s.canAct()]; })()`);
  expect(ol[0] === 4 && ol[1] === true && ol[2] === true && ol[3] === false && ol[4] === 4 && ol[5] && ol[6] === false, `늙은 여인: four works elsewhere fill her unit with solitude; the next to enter carries it out and cannot act (${ol})`);
  await g.ctx.close(); return g.errors;
}
