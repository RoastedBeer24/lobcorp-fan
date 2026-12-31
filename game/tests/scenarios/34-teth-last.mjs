// 징벌 새 (pecks and leaves; struck, a killing bite for the striker), 뽀대 (goes home after a kill), 공허한 꿈 (sleep in
// straight lines; struck, the rooster) and 고기 초롱 (an unannounced trap in the corridor).
import { S, expect, openGame, newGame, setUnits, until } from "../harness.mjs";
export default async function ({ browser, url }) {
  const g = await openGame(browser, { url }); await newGame(g); await setUnits(g, ["punishing_bird", "ppodae", "void_dream", "meat_lantern"]);
  await g.ev(`(() => { const s=${S}; s.G.lob=99; for (let i=0;i<4;i++) { s.deployDone=false; s.hire({dept:0}); } s.refreshStaff?.(); s.ui.forceClose(); for (const n of s.agents) n.update=()=>{}; for (const m of s.G.staff) m.stats={fortitude:45,prudence:45,temperance:45,justice:45}; s.G.employee.stats={fortitude:45,prudence:45,temperance:45,justice:45}; s.statsChanged?.('me'); window.__U=(id)=>s.units.find(u=>u.data?.id===id); s.player.body.reset(4*16, 4*16); })()`);
  // ---- 징벌 새: a panic costs a point; out because of a panic it goes to that one and pecks sense into them
  const b1 = await g.ev(`(() => { const s=${S}, u=__U('punishing_bird'), n=s.npcs[0]; u.qli=2; s.onAnyPanic(s.npcs[1]); const q=u.qli; n.sp=0; n.startPanic('temperance'); const br=u.breach; n.updatePanic=()=>{}; n.applyRaw=()=>{}; n.sp=1; const p=s.randomPointIn('main@0'); n.x=p.x; n.y=p.y; br.x=p.x+8; br.y=p.y; br.repath=0; window.__n=n;
    return [q, !!br, br?.forPanic, br?.mark===n, br?.ignored, s.breacherFor(null)===null]; })()`);
  expect(b1[0] === 1 && b1[1] && b1[2] && b1[3] && b1[4] && b1[5], `징벌 새: a panic lowers the counter; at 0 it is out for the panicker, and nobody goes after it (${b1})`);
  await until(g, `!window.__n.panic`, 30000);
  await until(g, `${S}.breachers.length === 0`, 3000);
  const b2 = await g.ev(`(() => { const s=${S}, u=__U('punishing_bird'), n=window.__n; return [!n.panic, n.alive, s.breachers.length, u.qli]; })()`);
  expect(b2[0] && b2[1] && b2[2] === 0 && b2[3] === 4, `its pecks bring the panicker back, and it goes home by itself (${b2})`);
  // struck: red, 1000 HP, and only the striker matters — the bite kills
  const b3 = await g.ev(`(() => { const s=${S}, u=__U('punishing_bird'), n=s.npcs[1]; s.startBreach(u); const br=u.breach; const p=s.randomPointIn('main@0'); n.x=p.x; n.y=p.y; br.x=p.x+30; br.y=p.y; br.hit(5,'RED',n); window.__v=n; return [br.angry, br.hpMax, br.hp, br.foe===n, br.ignored]; })()`);
  expect(b3[0] && b3[1] === 1000 && b3[2] === 1000 && b3[3] && b3[4] === false, `struck, it turns on the striker (${b3})`);
  await until(g, `!window.__v.alive`, 6000);
  const b4 = await g.ev(`[!window.__v.alive, ${S}.breachers.length]`);
  expect(b4[0] && b4[1] === 0, `the bite kills the one who struck it, and it is back in its unit (${b4})`);
  // ---- 뽀대: 본능 외 작업 and Bad results wear it down; loose, one kill and it goes home
  const p1 = await g.ev(`(() => { const s=${S}, u=__U('ppodae'), R=Math.random, L=[]; Math.random=()=>0; u.cd=0; const dead=s.onEnterUnit(u, s.npcs[2], 'insight'); Math.random=R; const q=u.qli; s.onEnterUnit(u, s.npcs[2], 'instinct'); const q2=u.qli; s.onWorkDone(u, s.npcs[2], 'instinct', 'bad', L, 1);
    const br=u.breach, n=s.npcs[2]; const p=s.randomPointIn('ctrl@0'); n.x=p.x; n.y=p.y; n.hp=1; br.x=p.x-10; br.y=p.y; br.cd=0; br.target=n; window.__p=n; return [dead, q, q2, !!br, br?.b.returnOnKill]; })()`);
  expect(p1[0] === false && p1[1] === 1 && p1[2] === 1 && p1[3] && p1[4], `뽀대: a work other than 본능 and a Bad result bring it out (${p1})`);
  await until(g, `!window.__p.alive && ${S}.breachers.length === 0`, 6000);
  const p2 = await g.ev(`[!window.__p.alive, ${S}.breachers.length, __U('ppodae').qli]`);
  expect(p2[0] && p2[1] === 0 && p2[2] === 2, `one kill and it walks home (${p2})`);
  // ---- 공허한 꿈: 절제 I never wakes; loose, its light puts people to sleep; a blow wakes them unharmed
  const d1 = await g.ev(`(() => { const s=${S}, u=__U('void_dream'), n=s.npcs[3], L=[]; const fine=s.onWorkDone(u, n, 'attachment', 'good', L, 10); s.onWorkDone(u, n, 'attachment', 'bad', L, 1); const q=u.qli; s.onWorkDone(u, n, 'attachment', 'bad', L, 1); const br=u.breach; br.update=()=>{};
    const p=s.randomPointIn('main@0'); for (const o of s.agents) if (o !== n) { o.x=3*16; o.y=6*16; }   /* (nobody else in the light's way) */ n.panic=null; n.state='idle'; n.x=p.x; n.y=p.y; br.x=p.x-30; br.y=p.y; s.orbs=[{ x:p.x-12, y:p.y, vx:70, vy:0, area:'main@0', left:3, by:br }]; s.applyFear=()=>{}; n.applyRaw=()=>{}; window.__d=n;   /* nothing else may wake them in this check (the dead lie about: harm wakes) */ window.__hp=[n.hp,n.sp]; return [fine, q, !!br, br.ignored];   /* (the fright of seeing it would wake a sleeper: harm wakes) */ })()`);
  expect(d1[0] === false && d1[1] === 1 && d1[2] && d1[3], `공허한 꿈: two Bad results and it drifts out, left alone by the staff (${d1})`);
  await until(g, `window.__d.asleep`, 3000);
  const d2 = await g.ev(`(() => { const s=${S}, n=window.__d; const slept=!!n.asleep; window.__harm=0; n.applyRaw=()=>{ window.__harm++; }; s.hitsFrom({ x:n.x-8, y:n.y, facing:1, wp:{ type:'RED', dmg:[9,9], risk:'TETH', reach:16 }, dmg:[9,9], self:s.playerTarget(), name:'t', who:'me' }); return [slept, !n.asleep, window.__harm===0]; })()`);
  expect(d2.every(Boolean), `the light puts an employee to sleep; a blow wakes them without harm (${d2})`);
  // struck: the rooster — it stays, and its crow wakes sleepers into a panic
  const d3 = await g.ev(`(() => { const s=${S}, u=__U('void_dream'), br=u.breach, n=window.__d; s.putToSleep(n); br.hit(5,'WHITE',null); const ang=br.angry, ign=br.ignored; s.roosterCrow(br); return [ang, ign, !n.asleep, !!n.panic, br.hp < br.hpMax]; })()`);
  expect(d3[0] && d3[1] === false && d3[2] && d3[3] && d3[4], `struck, it is the rooster; its crow drags the sleeper out into a panic (${d3})`);
  const d4 = await g.ev(`(() => { const s=${S}, u=__U('void_dream'), e=s.G.employee, L=[]; u.breach.hit(9999,'WHITE',null); const m=s.npcs.find(n=>n.alive && !n.panic); m.m.stats.temperance=5; s.statsChanged?.(m); const died=s.onWorkDone(u, m, 'attachment', 'good', L, 10); window.__m=m; return [!u.breach, died]; })()`);
  await until(g, `!window.__m.alive`, 2000);
  expect(d4[0] && d4[1] === true && !(await g.ev(`window.__m.alive`)), `the rooster can be put down; an employee with 절제 I does not wake from the work (${d4})`);
  // ---- 고기 초롱: a work done too fast and it is gone — no alarm, nobody notices; whoever steps on it is eaten
  const l1 = await g.ev(`(() => { const s=${S}, u=__U('meat_lantern'), L=[], w=s.npcs.find(n=>n.alive) || 'me'; u.enterAt=s.time.now-60000; s.onWorkDone(u, w, 'insight', 'good', L, 12); const q=u.qli; u.enterAt=s.time.now-5000; s.onWorkDone(u, w, 'insight', 'good', L, 12); const br=u.breach;
    return [q, !!br, br?.hidden, br?.ignored, s.areaOf ? 0 : 0, document.getElementById('stage').classList.contains('alarm') && s.breachers.every(b=>b.hidden), br && Math.round(br.x), br && Math.round(br.y)]; })()`);
  expect(l1[0] === 1 && l1[1] && l1[2] && l1[3] && l1[5] === false, `고기 초롱: a work over in under 40 s empties its unit, with no alarm (${l1})`);
  await g.page.waitForTimeout(700);
  { const m = await g.ev(`(document.body.innerText.match(/.{0,30}고기 초롱\\s*탈출.{0,20}/) || [""])[0]`); expect(!m, `nothing on the screen says 고기 초롱 has escaped (${m})`); }
  const l2 = await g.ev(`(() => { const s=${S}, br=__U('meat_lantern').breach; let n=s.npcs.find(x=>x.alive); if (!n) return ['no npc']; delete n.applyRaw; n.panic=null; n.asleep=false; n.x=br.x+3; n.y=br.y; window.__l=n; return [br.phase]; })()`);
  await until(g, `!window.__l.alive`, 3000);
  const l3 = await g.ev(`(() => { const s=${S}, u=__U('meat_lantern'), br=u.breach; const dead=!window.__l.alive; br.hit(9999,'WHITE',null); const I=window.__icon; return [dead, !u.breach, u.qli, ...['punishing_bird','ppodae','void_dream','meat_lantern'].map(id=>!!I('abno',id,64,64)), ...['beak','cute','dream','lantern'].map(id=>!!I('weapon',id,64,64) && !!I('gift',id,64,64))]; })()`);
  expect(l3[0] && l3[1] && l3[2] === 1 && l3.slice(3).every(Boolean), `the jaws take whoever steps there; found, it can be put down; models and E.G.O draw (${l3})`);
  await g.ctx.close(); return g.errors;
}
