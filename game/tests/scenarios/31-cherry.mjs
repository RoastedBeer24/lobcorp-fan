// 벚꽃의 무덤: the counter and the bloom, captives with a blossom over the head, woken by a blow that does no harm
// (by me, by a regular employee who sees it, or by striking out myself), the one who arrives, the full-bloom heal.
import { S, expect, openGame, newGame, setUnits, until } from "../harness.mjs";
export default async function ({ browser, url }) {
  const g = await openGame(browser, { url }); await newGame(g); await setUnits(g, ["cherry_grave"]);
  await g.ev(`(() => { const s=${S}; s.G.lob=99; for (let i=0;i<4;i++) { s.deployDone=false; s.hire({dept:0}); } s.refreshStaff?.(); s.ui.forceClose(); for (const m of s.G.staff) m.stats={fortitude:45,prudence:45,temperance:45,justice:45}; s.G.employee.stats={fortitude:45,prudence:45,temperance:45,justice:45}; s.statsChanged?.('me'); window.__U=(id)=>s.units.find(u=>u.data?.id===id); window.__caps=()=>s.everyone().filter(o=>s.captiveOf(o)); })()`);
  // a panic in the unit and a Good result lower the counter; at 0 it blooms and calls up to five
  const a = await g.ev(`(() => { const s=${S}, u=__U('cherry_grave'), L=[]; const q0=u.qli; s.onWorkerPanic(u); const q1=u.qli; s.onWorkDone(u,'me','insight','normal',L,5); const q2=u.qli; s.onWorkDone(u,'me','insight','good',L,10); const q3=u.qli; s.onWorkDone(u,'me','insight','good',L,10);
    return [q0,q1,q2,q3,u.qli,!!u.vis.cap,__caps().length, s.onEnterUnit(u, s.npcs.find(n=>!n.captive) || 'me','insight')]; })()`);
  expect(a[0] === 3 && a[1] === 2 && a[2] === 2 && a[3] === 1 && a[4] === 0 && a[5] === true && a[6] >= 1 && a[6] <= 5, `counter 3 → panic 2 → normal 2 → good 1 → good 0: full bloom, 1–5 captives (${a})`);
  // me: cannot act while drawn; eight presses shake it off
  const me = await g.ev(`(() => { const s=${S}, u=__U('cherry_grave'), p=s.playerTarget(); if (!s.captiveOf(p)) s.setCaptive(p,u); const can=s.canAct(); for (let i=0;i<7;i++) s.captiveStruggle(); const still=!!s.state.captive; s.captiveStruggle(); return [can, still, !!s.state.captive, s.canAct()]; })()`);
  expect(me[0] === false && me[1] === true && me[2] === false && me[3] === true, `drawn to the tree I cannot act; the eighth press frees me (${me})`);
  // my blow wakes a captive and does no harm
  const hit = await g.ev(`(() => { const s=${S}, u=__U('cherry_grave'); for (const n of s.npcs) n.update=()=>{}; const c=s.npcs.find(n=>n.captive) || (s.setCaptive(s.npcs[0],u), s.npcs[0]); const hp=c.hp, sp=c.sp;
    s.hitsFrom({ x:c.x-8, y:c.y, facing:1, wp:{ type:'RED', dmg:[9,9], risk:'TETH', reach:16 }, dmg:[9,9], self:s.playerTarget(), name:'t', who:'me' }); return [!!c.captive, c.hp===hp, c.sp===sp, c.task==null]; })()`);
  expect(hit[0] === false && hit[1] && hit[2] && hit[3], `a blow wakes the captive: no HP or SP lost (${hit})`);
  // a regular employee who sees the blossom walks over and strikes them awake
  await g.ev(`(() => { const s=${S}, u=__U('cherry_grave'); for (const o of __caps()) s.freeCaptive(o); const [c, w]=s.npcs; s.setCaptive(c,u); u.vis.cap=true; u.st.capAt=s.time.now; c.x=w.x+40; c.y=w.y; delete w.update; w.state='idle'; w.task=null; w.path=[]; w.nextThink=0; window.__c=c; window.__hp=[c.hp,c.sp]; })()`);
  await until(g, `!window.__c.captive`, 9000);
  const ai = await g.ev(`[!window.__c.captive, window.__c.alive, window.__c.hp===window.__hp[0], window.__c.sp===window.__hp[1]]`);
  expect(ai.every(Boolean), `an NPC in sight of the blossom strikes the captive awake, unharmed (${ai})`);
  // the one who reaches the door is taken; the others wake with WHITE; the tree stays in full bloom, counter back at 3
  await g.ev(`(() => { const s=${S}, u=__U('cherry_grave'); for (const n of s.npcs) n.update=()=>{}; const [c, w, d]=s.npcs; u.vis.cap=true; u.st.capAt=s.time.now; s.setCaptive(d,u); s.setCaptive(w,u); const at={ x:u.slot.door.x, y:u.slot.door.y+(u.slot.top?12:-12) }; d.x=at.x+3; d.y=at.y; window.__w=w; window.__sp=w.sp; window.__d=d; })()`);
  await until(g, `!window.__d.alive`, 4000);
  const tk = await g.ev(`(() => { const s=${S}, u=__U('cherry_grave'), w=window.__w; return [!window.__d.alive, !w.captive, window.__sp - w.sp, !!u.vis.full, !!u.vis.cap, u.qli]; })()`);
  expect(tk[0] && tk[1] && tk[2] > 0 && tk[3] === true && tk[4] === false && tk[5] === 3, `arrival: taken; the other is let go with WHITE; full bloom kept, counter 3 (${tk})`);
  // the next work finished under full bloom heals everyone, and the bloom is spent
  const hl = await g.ev(`(() => { const s=${S}, u=__U('cherry_grave'), e=s.G.employee, n=s.npcs.find(x=>x.alive), L=[]; e.hp=3; e.sp=3; n.hp=2; n.sp=2; s.onWorkDone(u,'me','insight','normal',L,5); return [e.hp>40, e.sp>40, n.hp>40, n.sp>40, !!u.vis.full]; })()`);
  expect(hl[0] && hl[1] && hl[2] && hl[3] && hl[4] === false, `full bloom spent: everyone whole again (${hl})`);
  // E.G.O 벚꽃 is in the tables and the model draws
  const eg = await g.ev(`(() => { const ic = window.__icon; return [!!ic?.('abno','cherry_grave',64,64), !!ic?.('weapon','cherry',64,64), !!ic?.('gift','cherry',64,64)]; })()`);
  expect(eg.every(Boolean), `벚꽃의 무덤 and its E.G.O draw as models (${eg})`);
  await g.ctx.close(); return g.errors;
}
