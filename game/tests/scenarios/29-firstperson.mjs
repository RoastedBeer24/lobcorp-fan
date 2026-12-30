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
  await g.ev(`(() => { const s=${S}; s.G.employee.weapon='redeyes'; s.G.employee.sp=20; ${place} s.lastSwing=-9999; s.startSwing(s.player.x); })()`); await until(g, `${S}._cs.res >= 1`, 2000);
  expect(await g.ev(`${S}._cs.res === 1 && ${S}.breachers[0].bleed === 1 && ${S}.stageOf('me') === 0`), "a hit with 적안 gives a stack and makes the target bleed");
  const hpB = await g.ev(`${S}.breachers[0].hp`); await until(g, `${S}.breachers[0].hp < ${hpB}`, 2500);
  expect(await g.ev(`${S}.breachers[0].hp`) < hpB, "bleeding damages over time");
  const dv = await g.ev(`(() => { const s=${S}, c=s.resOf('me'), e=s.G.employee; ${place} c.res=16; c.resAt=s.time.now; br.bleed=10; e.hp=1; c.skillAt=0; const st=s.stageOf('me'), ok=s.useSkill('me'); return [st, ok, c.res, br.bleed, 9999-br.hp, e.hp, e.sp]; })()`);
  expect(dv[0] === 2 && dv[1] && dv[2] === 0 && dv[3] === 0 && dv[4] >= 30 && dv[5] > 1 && dv[6] === 15, `포식 spends every stack and the bleeding, hits hard, heals, costs SP (${dv})`);
  expect(!(await g.ev(`(() => { const s=${S}; s._cs.skillAt=0; return s.useSkill('me'); })()`)), "포식 needs stacks");
  await g.ev(`(() => { const s=${S}; s.G.employee.weapon='penitence'; s.G.employee.sp=10; ${place} s.resOf('me').res=8; s.resOf('me').resAt=s.time.now; s._cs.last=-1e9; s.lastSwing=-9999; s.startSwing(s.player.x); })()`); await until(g, `${S}._cs.res >= 9`, 2000);
  expect(await g.ev(`${S}._cs.res === 9 && ${S}.G.employee.sp === 11`), "참회 at 경계 gives a stack and 1 SP per hit");
  const cf = await g.ev(`(() => { const s=${S}, c=s.resOf('me'), e=s.G.employee; c.skillAt=0; e.hp=20; const ok=s.useSkill('me'), sh=c.shield; s.hurt('hp', 10, 'RED'); const a=[e.hp, c.shield]; s.hurt('hp', 5, 'BLACK'); return [ok, sh, ...a, e.hp, c.res]; })()`);
  expect(cf[0] && cf[1] === 27 && cf[2] === 20 && cf[3] === 17 && cf[4] === 15 && cf[5] === 0, `고해 turns the stacks into a shield against RED and WHITE only (${cf})`);
  await g.ctx.close(); return g.errors;
}
