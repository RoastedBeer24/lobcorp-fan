// HE that escape: 나무꾼 (kills the one who enters at 0, flurry, eats bodies), 도와드립니다 (charge to the wall, then spent),
// 루돌타 (room aura), 허수아비 (feeds on a kill), 나비 장례 (lane shot, SP emptied kills), 포큐버스 (rooted, melee only).
import { S, expect, openGame, newGame, setUnits, until } from "../harness.mjs";
export default async function ({ browser, url }) {
  const g = await openGame(browser, { url }); await newGame(g); await setUnits(g, ["woodsman", "helper", "rudolta"]);
  const prep = `(() => { const s=${S}; s.G.lob=99; for (let i=0;i<4;i++) { s.deployDone=false; s.hire({dept:0}); } s.refreshStaff?.(); s.ui.forceClose(); for (const n of s.agents) n.update=()=>{}; for (const m of s.G.staff) m.stats={fortitude:45,prudence:45,temperance:45,justice:45}; s.G.employee.stats={fortitude:45,prudence:45,temperance:45,justice:45}; s.statsChanged?.('me'); s.applyFear=()=>{}; window.__U=(id)=>s.units.find(u=>u.data?.id===id); s.player.body.reset(4*16,4*16); for (const o of s.agents) { o.x=3*16; o.y=6*16; } })()`;
  await g.ev(prep);
  // 나무꾼: 절제 III+ finishing a work empties the counter; it waits; whoever enters dies and it walks out
  const w = await g.ev(`(() => { const s=${S}, u=__U('woodsman'), [n0,n1]=s.npcs, L=[]; n0.m.stats.temperance=70; s.statsChanged?.(n0); s.onWorkDone(u, n0, 'attachment', 'good', L, 18); const ready=!!u.vis?.ready, out=!!u.breach; const died=s.onEnterUnit(u, n1, 'attachment'); return [u.qli, ready, out, died, !n1.alive]; })()`);
  await until(g, `!!__U('woodsman').breach`, 2000);
  const w2 = await g.ev(`(() => { const s=${S}, u=__U('woodsman'), br=u.breach, n=s.npcs[2]; br.update=()=>{}; br.hp=100; const c=s.corpses[0]; br.x=c.x; br.y=c.y; s.breacherEat(br); const fed=br.hp; const p=s.randomPointIn('main@0'); n.x=p.x; n.y=p.y; n.hp=999; br.x=p.x-12; br.y=p.y; br.facing=1; const hp0=n.hp; s.breacherStrike(br, br.strikeBox(), br.b.flurry.final); return [!!br, fed, s.corpses.length, hp0-n.hp >= 10, br.b.flurry.hits]; })()`);
  expect(w[0] === 0 && w[1] && !w[2] && w[3] === true && w[4] && w2[0] && w2[1] === 300 && w2[2] === 0 && w2[3] && w2[4] === 7, `나무꾼: waits at 0, takes the next to enter and breaches; a body heals it 200; the flurry's last blow is heavy (${w}, ${w2})`);
  // 도와드립니다: winds up, crosses the room to the wall hitting what is in the way, then is spent for ~10 s
  const h = await g.ev(`(() => { const s=${S}, u=__U('helper'), n=s.npcs[2]; s.breacherGone(__U('woodsman').breach); s.startBreach(u); const br=u.breach, y=11*16; br.x=6*16; br.y=y; n.x=16*16; n.y=y; n.hp=999; br.target=n; br.cd=0; br.lungeCd=0; br.repath=1e12; window.__hb=br; window.__hn=n; window.__h0=n.hp; return [br.phase]; })()`);
  await until(g, `window.__hb.phase === 'lwind'`, 2500); const ph1 = await g.ev(`[window.__hb.phase, Math.round(window.__hb.lungeBox().w)]`);
  await until(g, `window.__hb.phase === 'recover'`, 6000);
  const h2 = await g.ev(`(() => { const br=window.__hb, n=window.__hn; return [br.phase, br.t > 7, window.__h0 - n.hp >= 15, br.x > 20*16]; })()`);
  expect(ph1[0] === "lwind" && ph1[1] > 150 && h2[0] === "recover" && h2[1] && h2[2] && h2[3], `도와드립니다: a long telegraphed charge to the end of the room, then out of power (${ph1}, ${h2})`);
  // 루돌타: no blows — everyone in its room is hurt every 3 s
  const r = await g.ev(`(() => { const s=${S}, u=__U('rudolta'), n=s.npcs[2]; s.breacherGone(window.__hb); s.startBreach(u); const br=u.breach; br.stepPath=()=>{}; const p=s.randomPointIn('main@0'); br.x=p.x; br.y=p.y; n.x=p.x+20; n.y=p.y; n.sp=999; window.__rn=n; window.__r0=n.sp; return [br.b.kind, br.ignored]; })()`);
  await g.page.waitForTimeout(3600);
  const r2 = await g.ev(`(() => { const s=${S}; const d=window.__r0 - window.__rn.sp; s.breacherGone(__U('rudolta').breach); return [d]; })()`);
  expect(r[0] === "roam" && r[1] === false && r2[0] >= 2, `루돌타: its room hurts (WHITE) without a blow struck (${r}, ${r2})`);
  await g.ctx.close();
  const g2 = await openGame(browser, { url }); await newGame(g2); await setUnits(g2, ["scarecrow", "butterfly", "porccubus"]); await g2.ev(prep);
  // 허수아비: 지혜 III+ → out; a kill and it stands feeding, +13 × 7
  const sc = await g2.ev(`(() => { const s=${S}, u=__U('scarecrow'), [n0,n1]=s.npcs, L=[]; n0.m.stats.prudence=70; s.statsChanged?.(n0); s.onWorkDone(u, n0, 'insight', 'good', L, 18); const br=u.breach; br.hp=200; const p=s.randomPointIn('main@0'); n1.x=p.x; n1.y=p.y; n1.hp=1; br.x=p.x-10; br.y=p.y; br.facing=1; s.breacherStrike(br, br.strikeBox()); window.__sb=br; return [!!br, !n1.alive, br.phase, br.hitsLeft]; })()`);
  await until(g2, `window.__sb.phase !== 'feed'`, 6000);
  const sc2 = await g2.ev(`[window.__sb.hp, window.__sb.phase]`);
  expect(sc[0] && sc[1] && sc[2] === "feed" && sc[3] === 7 && sc2[0] === 291, `허수아비: a kill, then it feeds — 13 HP seven times (${sc}, ${sc2})`);
  // 나비 장례: a shot down a fixed lane (stepping out of it is safe); SP emptied by it is death, not panic
  const bf = await g2.ev(`(() => { const s=${S}, u=__U('butterfly'), [n0,n1,n2,n3]=s.npcs, L=[]; s.breacherGone(window.__sb); n2.m.stats.justice=10; s.statsChanged?.(n2); s.onWorkDone(u, n2, 'insight', 'good', L, 16); const q=u.qli; s.onWorkDone(u, n2, 'insight', 'good', L, 16); const br=u.breach; br.update=()=>{};
    const y=11*16; br.x=8*16; br.y=y; n2.x=14*16; n2.y=y; n3.x=14*16; n3.y=y+22; n2.sp=1; n3.sp=999; const sp3=n3.sp; br.dirv=br.aimDir(n2); s.breacherLane(br, br.laneBox(br.dirv, br.b.ranged.range, 10), br.b.ranged, true); return [q, !!br, !n2.alive, !!n2.panic, n3.sp===sp3]; })()`);
  expect(bf[0] === 1 && bf[1] && bf[2] && bf[3] === false && bf[4], `나비 장례: 정의 II 이하 wears it down; its shot runs down one lane; emptied SP is death (${bf})`);
  // 포큐버스: a Good result by 절제 III 이하 kills; loose it is rooted, harmed only from close, gentler on the temperate
  const po = await g2.ev(`(() => { const s=${S}, u=__U('porccubus'), n=s.npcs[3], L=[]; s.breacherGone(__U('butterfly').breach); n.m.stats.temperance=45; s.statsChanged?.(n); u.qli=1; s.onWorkDone(u, 'me', 'instinct', 'bad', L, 2); const br=u.breach; const hp=br.hp;
    const far=br.hit(50,'RED',{ x: br.x+80, y: br.y, alive:true }); const near=br.hit(50,'RED',{ x: br.x+20, y: br.y, alive:true }); n.m.stats.temperance=95; s.statsChanged?.(n); n.sp=999; n.x=br.x+20; n.y=br.y; const a=n.sp; for (let i=0;i<20;i++) s.plantStrike(br, n); const lo=(a-n.sp)/20;
    return [!!br, br.b.kind, far, near, lo <= 4, s.areaOf ? 0 : 0]; })()`);
  expect(po[0] && po[1] === "plant" && po[2] === 0 && po[3] === 50 && po[4], `포큐버스: nothing reaches it from afar; 절제 V barely feels its thorns (${po})`);
  const po2 = await g2.ev(`(() => { const s=${S}, u=__U('porccubus'), n=s.npcs.find(x=>x.alive), L=[]; s.breacherGone(u.breach); n.m.stats.temperance=30; s.statsChanged?.(n); u.qli=1; const died=s.onWorkDone(u, n, 'instinct', 'good', L, 18); const I=window.__icon; window.__pn=n; return [died, u.qli, ...['woodsman','helper','rudolta','scarecrow','butterfly','porccubus'].map(id=>!!I('abno',id,64,64)), ...['logging','grinder','christmas','harvest','lament','pleasure'].map(id=>!!I('weapon',id,64,64) && !!I('gift',id,64,64))]; })()`);
  expect(po2[0] === true && po2[1] === 2 && po2.slice(2).every(Boolean), `a Good result raises the counter and takes the intemperate; models and E.G.O draw (${po2})`);
  // E.G.O extras: 분쇄기 lands three times a swing, 엄숙한 애도 alternates WHITE / BLACK, 분쇄기's gift favours 통찰
  const eg = await g2.ev(`(() => { const s=${S}, e=s.G.employee, u=__U('scarecrow'); e.weapon='lament'; const t=[1,2,3,4].map(() => s.moveSrc('me','c0').wp.type); e.gifts={}; const r0=s.workRate(e,u,'insight').rate, r0b=s.workRate(e,u,'instinct').rate; e.gifts={ eye:'grinder' }; s.statsChanged?.('me'); const r1=s.workRate(e,u,'insight').rate, r1b=s.workRate(e,u,'instinct').rate; return [t.join(''), Math.round((r1-r0-(r1b-r0b))*1000)]; })()`);
  expect(/WHITEBLACKWHITEBLACK|BLACKWHITEBLACKWHITE/.test(eg[0]) && eg[1] === 30, `엄숙한 애도 alternates types; 분쇄기's gift adds 3% to 통찰 only (${eg})`);
  await g2.ctx.close(); return [...g.errors, ...g2.errors];
}
