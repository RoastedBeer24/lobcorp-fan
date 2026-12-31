// First-person systems: work acted out in the unit, solid people, combos / heavy attack / skill, magazines and reload.
import { S, expect, openGame, newGame, setUnits, until } from "../harness.mjs";
export default async function ({ browser, url }) {
  const g = await openGame(browser, { url }); await newGame(g); await setUnits(g, ["one_sin", "murderer"]);
  await g.ev(`${S}.agents.forEach((a) => { a.update = () => {}; a.x = 400; a.y = 60; })`);
  // 본능: reaching the lit spot clears a box; ignoring a box costs an NE-box
  await g.ev(`(() => { const s=${S}, u=s.units[0]; u.cd=0; s.startWork(u, "instinct"); })()`);
  await until(g, `${S}.workAct.cur && ${S}.state.working === true`, 15000);
  expect(await g.ev(`${S}.workAct.cur?.workId === "instinct" && !!${S}.workAct.cur.mark`), "the tending work shows a spot to go to");
  await g.ev(`(() => { const s=${S}, m=s.workAct.cur.mark; s.player.body.reset(m.x, m.y); })()`);
  await until(g, `${S}.units[0].workInfo?.pe === 1`, 4000);
  expect(await g.ev(`${S}.units[0].workInfo?.pe`) === 1, "standing on the spot → a PE-box");
  await until(g, `${S}.workAct.cur`, 3000); await g.ev(`${S}.workAct._finish(false)`);
  await until(g, `${S}.units[0].workInfo?.ne === 1`, 3000);
  expect(await g.ev(`${S}.units[0].workInfo?.ne`) === 1, "a failed box → an NE-box");
  await g.ev(`(() => { ${S}.time.timeScale = 8; window.__auto = setInterval(() => ${S}.workAct._finish?.(true), 40); })()`);
  await until(g, `!${S}.state.working`, 40000); await g.ev(`(() => { clearInterval(window.__auto); ${S}.time.timeScale = 1; })()`);
  expect(await g.ev(`!${S}.state.working`), "the work ends");
  // nobody walks through anybody
  await g.ev(`(() => { const s=${S}; s.ui.forceClose(); s.player.body.reset(8*16, 11*16); const a=s.agents[0]; a.x=8*16+3; a.y=11*16; })()`); await g.page.waitForTimeout(300);
  expect(await g.ev(`Math.hypot(${S}.player.x - ${S}.agents[0].x, ${S}.player.y - ${S}.agents[0].y)`) >= 8.5, "the player is pushed out of a colleague");
  // moves: combo steps, the baton's shove (pushes the breacher back), heavy attack damage
  await g.ev(`(() => { const s=${S}; s.agents[0].x=400; s.startBreach(s.units[1]); const br=s.breachers[0]; br.update=()=>{}; br.hpMax=br.hp=999; br.x=20*16; br.y=11*16-14; s.player.body.reset(20*16, 11*16); s.view3d.yaw=0; s._cs=null; })()`); await g.page.waitForTimeout(200);
  for (let i = 0; i < 3; i++) { await g.ev(`(() => { const s=${S}; s.lastSwing=-9999; s.startSwing(s.player.x); })()`); await g.page.waitForTimeout(220); }
  expect(await g.ev(`${S}._cs.step`) === 2 && (await g.ev(`${S}.breachers[0].hp`)) < 999, "three attacks in a row walk the combo and hit");
  const hp = await g.ev(`${S}.breachers[0].hp`); await g.ev(`(() => { const s=${S}; s.breachers[0].y=11*16-14; s.startHeavy(); })()`); await until(g, `${S}.breachers[0].hp < ${hp}`, 3000);
  expect(await g.ev(`${S}.breachers[0].hp`) <= hp - 8, "the heavy attack lands for more");
  const y0 = await g.ev(`${S}.breachers[0].y`); expect(await g.ev(`${S}.useSkill()`), "the skill is used"); await g.page.waitForTimeout(100);
  expect(await g.ev(`${S}.breachers[0].y`) < y0 - 5, "밀쳐내기 pushes the abnormality back");
  // guns: a magazine that empties and reloads
  await g.ev(`(() => { const s=${S}; s.G.employee.weapon="soda"; s._cs=null; for (let i=0;i<3;i++) { s.lastSwing=-9999; s.startSwing(s.player.x); } })()`);
  expect(await g.ev(`${S}._cs.ammo`) === 5, "each shot takes a round");
  await g.ev(`${S}.reload()`); expect(await g.ev(`${S}._cs.reloadUntil > 0`), "R reloads"); await until(g, `${S}._cs.ammo === 8`, 4000);
  expect(await g.ev(`${S}._cs.ammo`) === 8, "the magazine is full again");
  // weapon resources (rules.RESOURCES): 적안 stacks and bleeding, 포식; 참회 stacks, 고해's shield
  const place = `const br=s.breachers[0]; br.hpMax=br.hp=9999; br.bleed=0; br.x=20*16; br.y=11*16-12; s.player.body.reset(20*16, 11*16); s.view3d.yaw=0;`;
  await g.ev(`(() => { const s=${S}; s.G.employee.weapon='redeyes'; s.G.employee.sp=20; ${place} window.__r=Math.random; Math.random=()=>0.01; s.lastSwing=-9999; s.startSwing(s.player.x); })()`); await until(g, `${S}._cs.res >= 1`, 2000); await g.ev(`Math.random=window.__r`);
  expect(await g.ev(`${S}._cs.res === 1 && ${S}.breachers[0].bleed === 2 && ${S}.stageOf('me') === 0`), "a hit with 적안 gives a stack and, when the roll is made, makes the target bleed (2 at the first stage)");
  const hpB = await g.ev(`${S}.breachers[0].hp`); await until(g, `${S}.breachers[0].hp < ${hpB}`, 2500);
  expect(await g.ev(`${S}.breachers[0].hp`) < hpB, "bleeding damages over time");
  const dv = await g.ev(`(() => { const s=${S}, c=s.resOf('me'), e=s.G.employee; ${place} c.res=16; c.resAt=s.time.now; br.bleed=10; e.hp=1; c.skillAt=0; const st=s.stageOf('me'), ok=s.useSkill('me'); return [st, ok, c.res, br.bleed, 9999-br.hp, e.hp, e.sp]; })()`);
  expect(dv[0] === 2 && dv[1] && dv[2] === 0 && dv[3] === 0 && dv[4] >= 30 && dv[5] > 1 && dv[6] === 15, `포식 spends every stack and the bleeding, hits hard, heals, costs SP (${dv})`);
  expect(!(await g.ev(`(() => { const s=${S}; s._cs.skillAt=0; return s.useSkill('me'); })()`)), "포식 needs stacks");
  await g.ev(`(() => { const s=${S}; s.G.employee.weapon='penitence'; s.G.employee.sp=10; ${place} s.resOf('me').res=8; s.resOf('me').resAt=s.time.now; s._cs.last=-1e9; s.lastSwing=-9999; s.startSwing(s.player.x); })()`); await until(g, `${S}._cs.res >= 9`, 2000);
  expect(await g.ev(`${S}._cs.res === 9 && ${S}.G.employee.sp === 11`), "참회 at 경계 gives a stack and 1 SP per hit");
  const cf = await g.ev(`(() => { const s=${S}, c=s.resOf('me'), e=s.G.employee; c.skillAt=0; e.hp=20; const ok=s.useSkill('me'), sh=c.shield; s.hurt('hp', 10, 'RED'); const a=[e.hp, c.shield]; s.hurt('hp', 5, 'BLACK'); return [ok, sh, ...a, e.hp, c.res]; })()`);
  expect(cf[0] && cf[1] === 27 && cf[2] === 20 && cf[3] === 17 && cf[4] === 15 && cf[5] === 0, `고해 turns the stacks into a shield against RED and WHITE only (${cf})`);
  // 소다: 침잠 by chance, answered by every later blow; 뚜껑 따인 음료수 needs a full magazine and shares SP with two colleagues
  await g.ev(`(() => { const s=${S}; s.G.employee.weapon='soda'; s._cs.ammo=null; s._cs.wp=null; ${place} br.sink=0; window.__r=Math.random; Math.random=()=>0.01; s.lastSwing=-9999; s.startSwing(s.player.x); })()`); await until(g, `${S}.breachers[0].sink >= 2`, 2000); await g.ev(`Math.random=window.__r`);
  expect(await g.ev(`${S}.breachers[0].sink`) === 2, "a 소다 hit puts 침잠 on the target when the roll is made");
  const sk0 = await g.ev(`(() => { const br=${S}.breachers[0]; br.sink=8; const h=br.hp; br.hit(5, 'RED', null); return [h-br.hp, br.sink]; })()`);
  expect(sk0[0] > 5 && sk0[1] === 7, `침잠 adds WHITE damage to a blow and loses a stack (${sk0})`);
  const dr = await g.ev(`(() => { const s=${S}, e=s.G.employee, c=s.ammoOf('me'); c.skillAt=0; c.ammo=3; const no=s.useSkill('me'); c.ammo=8; c.reloadUntil=0; e.hp=5; e.sp=5; const ag=s.agents.filter(a=>a.alive&&!a.isClerk)[0]; if (ag) { ag.x=s.player.x+10; ag.y=s.player.y; ag.sp=2; } const ok=s.useSkill('me'); return [no, ok, c.ammo, e.hp, e.sp, ag ? ag.sp : 5]; })()`);
  expect(!dr[0] && dr[1] && dr[2] === 0 && dr[3] === 11 && dr[4] === 11 && dr[5] === 5, `뚜껑 따인 음료수: full magazine only, +6 HP / +6 SP, +3 SP to a colleague nearby, the magazine is gone (${dr})`);
  // 필사즉생: 거합 turns aside a blow landing as the sword is sheathed and answers it; 치부리 cuts oneself and bursts the bleeding
  const py = await g.ev(`(() => { const s=${S}, e=s.G.employee; e.weapon='daredevil'; e.hp=20; ${place} const c=s.cs('me'); c.heavyAt=0; s.heavy=null; s.startHeavy(); const hp0=br.hp, turned=s.dodged(s.playerTarget()); return [!!turned, c.heavyBonus, !!s.swing && s.swing.anim, !s.heavy, hp0]; })()`);
  expect(py[0] && py[1] === 1.5 && py[2] === "iaiDown" && py[3], `거합: a blow within the window is blocked and the cut comes at once (${py})`);
  await until(g, `${S}.breachers[0].hp < ${py[4]}`, 2000); expect(await g.ev(`${S}.breachers[0].hp`) <= py[4] - 20, "the answering cut lands harder than a plain heavy attack");
  expect(!(await g.ev(`(() => { const s=${S}, c=s.cs('me'); c.heavyAt=0; s.heavy=null; s.startHeavy(); c.parryUntil=s.time.now-1; return s.dodged(s.playerTarget()); })()`)), "outside the window the blow is not turned aside");
  const ch = await g.ev(`(() => { const s=${S}, e=s.G.employee, c=s.cs('me'); s.heavy=null; ${place} br.bleed=10; e.hp=20; c.skillAt=0; c.shield=0; window.__r=Math.random; Math.random=()=>0.01; const ok=s.useSkill('me'); Math.random=window.__r; return [ok, e.hp, br.bleed, 9999-br.hp, s._pst?.bleed || 0]; })()`);
  expect(ch[0] && ch[1] < 20 && ch[1] >= 17 && ch[2] === 0 && ch[3] >= 30 && ch[4] === 2, `치부리 costs a tenth of max HP, spends the target's bleeding for damage, may leave oneself bleeding (${ch})`);
  const hpS = await g.ev(`${S}.G.employee.hp`); await until(g, `${S}.G.employee.hp < ${hpS}`, 2500); expect(await g.ev(`${S}.G.employee.hp`) < hpS, "bleeding on an employee takes HP over time");
  const sp0 = await g.ev(`(() => { const s=${S}; s._pst.bleed=0; s.G.employee.sp=15; s.addStatus('me','sink',4,null); return s.G.employee.sp; })()`); await until(g, `${S}.G.employee.sp < ${sp0}`, 2500);
  expect(await g.ev(`${S}.G.employee.sp`) < sp0, "침잠 on an employee takes SP over time");
  // what a shield stops: blows from outside, not what is already inside; a blow stopped whole carries nothing through
  const sh = await g.ev(`(() => { const s=${S}, e=s.G.employee, c=s.cs('me'); s._pst.sink=0; s._pst.bleed=0; e.hp=18; c.shield=50; c.shieldUntil=s.time.now+60000; c.shieldTypes=['RED','WHITE']; s.addStatus('me','bleed',4,null);
    s._shieldBlocked=false; s.hurt('hp', 5, 'RED'); const whole=s._shieldBlocked, hpA=e.hp; s._shieldBlocked=false; s.hurt('hp', 60, 'RED'); const part=s._shieldBlocked; e.hp=18; c.shield=50; return [whole, hpA, part]; })()`);
  expect(sh[0] === true && sh[1] === 18 && sh[2] === false, `a blow the shield takes whole is marked (no 출혈 · 침잠 from it); one that breaks through is not (${sh})`);
  await until(g, `${S}.G.employee.hp < 18`, 2500); expect(await g.ev(`${S}.G.employee.hp < 18 && ${S}.cs('me').shield === 50`), "bleeding goes past the shield");
  // 필사즉생: harder blows the lower the HP; an open guard once the parry's instant has passed
  const dd = await g.ev(`(() => { const s=${S}, e=s.G.employee, c=s.cs('me'); s._pst.bleed=0; c.shield=0; const mh=${S}.G.employee.hp; e.hp=999; s.heal(999,0); const full=e.hp, a=s.desperateMul('me'); e.hp=full*0.3; const b=s.desperateMul('me'); e.hp=full*0.65; const m=s.desperateMul('me'); e.weapon='baton'; const n=s.desperateMul('me'); e.weapon='daredevil'; e.hp=full;
    c.heavyAt=0; s.heavy=null; s.startHeavy(); const g0=s.guardMul('me'); c.parryUntil=s.time.now-1; const g1=s.guardMul('me'); s.heavy=null; c.openUntil=0; return [a, b, Math.round(m*100)/100, n, g0, g1]; })()`);
  expect(dd[0] === 1 && Math.abs(dd[1] - 1.6) < 0.001 && dd[2] === 1.3 && dd[3] === 1 && dd[4] === 1 && dd[5] === 1.3, `필사즉생 ×1 at full HP to ×1.6 at 30%, other weapons untouched; after the parry window the wielder takes ×1.3 (${dd})`);
  // 적안: each hit heals a little once the weapon is awake
  const rh = await g.ev(`(() => { const s=${S}, e=s.G.employee, c=s.resOf('me'); e.weapon='redeyes'; s._cs=null; const r=s.resOf('me'); const br=s.breachers[0]; e.hp=10; r.res=2; r.resWp='redeyes'; s.onWeaponHit('me',[br],false); const a=e.hp; r.res=17; s.onWeaponHit('me',[br],false); return [a, e.hp]; })()`);
  expect(rh[0] === 10 && rh[1] === 11, `적안 heals per hit at its stages, not before (${rh})`);
  // walls and shut unit doors stop blows and bullets (the door's window is only seen through)
  const los = await g.ev(`(() => { const s=${S}, e=s.G.employee, br=s.breachers[0], u=s.units[0], d=u.slot.door, dir=Math.sign(u.slot.abno.y-d.y); e.weapon='soda'; s._cs=null; u.doorOpen=false;
    br.x=d.x; br.y=d.y+dir*22; const src={ x:d.x, y:d.y-dir*20 }; const shut=s.pathClear(src, br), ray=s.rayReach(src, 0, dir, 200); u.doorOpen=true; const open=s.pathClear(src, br); u.doorOpen=false;
    const h0=br.hp; s.hitsFrom({ ...s.moveSrc('me','c0'), x:src.x, y:src.y, dir:{ x:0, y:dir }, who:'me', anim:'shot' }); return [shut, open, ray < 30, br.hp === h0]; })()`);
  expect(los[0] === false && los[1] === true && los[2] && los[3], `a shut containment door stops a shot, an open one does not (${los})`);
  // the test console: /unlock all
  await g.page.keyboard.press("Backquote"); await g.page.keyboard.type("/unlock all"); await g.page.keyboard.press("Enter"); await g.page.waitForTimeout(150);
  const ul = await g.ev(`(() => { const s=${S}, G=s.G, i=G.abno.spider_bud?.info; return [G.lob, !!G.stock.weapons.daredevil, !!G.stock.suits.redeyes, !!(i && i.basic && i.escape && i.pref.instinct), !!s.ui.consoleOpen, Object.keys(G.employee.gifts).length]; })()`);
  expect(ul[0] === 999 && ul[1] && ul[2] && ul[3] && ul[4] && ul[5] === 0, `/unlock all: every abnormality's information, every weapon and suit, LOB to the top, no gifts (${ul})`);
  await g.page.keyboard.press("Backquote"); expect(!(await g.ev(`${S}.ui.consoleOpen`)), "the console closes with the same key");
  // 치부리 asks for nothing: it is used with nobody in front (the blade is flicked, the wielder still pays)
  const cb = await g.ev(`(() => { const s=${S}, e=s.G.employee, br=s.breachers[0]; s.ui.console?.open(false); e.weapon='daredevil'; s._cs=null; const c=s.cs('me'); c.skillAt=0; s.heavy=null; br.x=s.player.x+400; s.heal(999,0); const h0=e.hp, b0=br.hp, ok=s.useSkill('me'); return [ok, e.hp < h0, br.hp === b0, s.skillAnim?.id]; })()`);
  expect(cb[0] === true && cb[1] && cb[2] && cb[3] === "chiburi", `치부리 works with no target: the cost is paid, nothing is hit (${cb})`);
  // 후회: 진동 on a hit (the target and the wielder), 진동폭발 with the heavy blow, the turning skill
  const place2 = `const br=s.breachers[0]; br.hpMax=br.hp=9999; br.tremor=0; br.bleed=0; br.sink=0; br.phase='idle'; br.x=20*16; br.y=11*16-12; s.player.body.reset(20*16, 11*16); s.view3d.yaw=0; (s._pst ||= {}).tremor=0; s._pst.bleed=0;`;
  const tr = await g.ev(`(() => { const s=${S}, e=s.G.employee; e.weapon='regret'; s._cs=null; s.heavy=null; s.swing=null; s.skillAnim=null; e.sp=20; s.heal(999,0); ${place2} window.__r=Math.random; Math.random=()=>0.01; s.hitsFrom(s.moveSrc('me','c0')); Math.random=window.__r; return [br.tremor, s._pst.tremor]; })()`);
  expect(tr[0] === 2 && tr[1] === 1, `a hit with 후회 can set the target (2) and the wielder (1) shaking (${tr})`);
  const tb = await g.ev(`(() => { const s=${S}, e=s.G.employee, br=s.breachers[0]; br.tremor=9; s._pst.tremor=3; e.sp=20; const h0=br.hp; window.__r=Math.random; Math.random=()=>0.99; s.hitsFrom(s.moveSrc('me','heavy')); Math.random=window.__r; return [br.tremor, s._pst.tremor, h0-br.hp, 20-e.sp, br.phase === 'stagger' || br.freeze > 1]; })()`);
  expect(tb[0] === 0 && tb[1] === 0 && tb[2] >= 24 + 20 && tb[3] === 3 && tb[4], `진동폭발: both shakes spent — (9 + 3) × 2 on top of the blow, a stagger at 8 or more, the wielder's own 3 back as SP (${tb})`);
  const wh = await g.ev(`(() => { const s=${S}, e=s.G.employee, c=s.cs('me'); ${place2} e.sp=20; c.skillAt=0; window.__h0=br.hp; return [s.useSkill('me'), e.sp, s.skillAnim?.id, c.whirlUntil > s.time.now]; })()`);
  expect(wh[0] === true && wh[1] === 15 && wh[2] === "whirl" && wh[3], `회전 타격 is used for 5 SP (${wh})`);
  await until(g, `${S}.breachers[0].tremor >= 6 && ${S}.time.now > ${S}.cs('me').whirlUntil + 150`, 3500);   // (the blows' own 30% shake can reach 6 a blow early: wait for the turn to end)
  const wh2 = await g.ev(`(() => { const s=${S}, br=s.breachers[0]; return [br.tremor, s._pst.tremor, window.__h0 - br.hp]; })()`);
  expect(wh2[0] >= 6 && wh2[1] >= 3 && wh2[2] >= 25, `three blows around: 2 on the target and 1 on the wielder each time (${wh2})`);
  await g.ctx.close(); return g.errors;
}
