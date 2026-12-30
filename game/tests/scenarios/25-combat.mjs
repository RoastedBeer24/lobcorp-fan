// Fan combat: ALT dash (invulnerable for a moment), the Murderer's lunge and stagger, out-of-combat recovery, clerks'
// magazines and reloads, no risk-level damage correction, and a short balance check (a lone day-1 NPC can't win).
import { S, expect, near, openGame, newGame, setUnits } from "../harness.mjs";
import { fight } from "../balance.mjs";
export default async function ({ browser, url }) {
  const g = await openGame(browser, { url }); await newGame(g);
  const R = "window.__rules";
  expect(await g.ev(`${R}.damageTaken({ suit: 'standard' }, 'RED', 10, 'ALEPH')`) === 10, "no risk-level correction");
  expect(await g.ev(`${R}.WEAPONS.baton.dmg.join()`) === "4,5", "baton RED 4~5");
  await setUnits(g, ["murderer"]);
  // dash: a short Shift press moves the player and gives i-frames; a strike during them misses
  const x0 = await g.ev(`${S}.player.x`);
  await g.page.keyboard.down("d"); await g.page.waitForTimeout(150); await g.page.keyboard.press("Shift"); await g.page.waitForTimeout(200); await g.page.keyboard.up("d");
  expect(await g.ev(`${S}.dashReady > 0 && ${S}.dodgeUntil > 0`), "a short Shift press starts a dash");
  expect(await g.ev(`${S}.player.x`) - x0 > 12, "the dash moves the player forward");
  await g.ev(`(() => { const s=${S}; s.dodgeUntil = s.time.now + 5000; const u=s.units[0]; u.qli=1; s.lowerQliphoth(u,1,'t'); const br=s.breachers[0]; br.x=s.player.x+8; br.y=s.player.y; br.facing=-1; br._upd=br.update; br.update=()=>{}; s.G.employee.hp=20; s.breacherStrike(br, br.strikeBox()); })()`);
  expect(await g.ev(`${S}.G.employee.hp`) === 20, "a strike during the dash's i-frames misses");
  await g.ev(`${S}.dodgeUntil = 0; ${S}.breacherStrike(${S}.breachers[0], ${S}.breachers[0].strikeBox())`);
  expect(await g.ev(`${S}.G.employee.hp`) < 20, "without i-frames it hits");
  // stagger: a burst of damage breaks its attack; recovery when left alone
  const st = await g.ev(`(() => { const s=${S}; const br=s.breachers[0]; br.phase='windup'; br.t=0.5; br.staggerCd=0; br.hit(25,'RED',null); br.hit(20,'RED',null); return br.phase; })()`);
  expect(st === "stagger", `group burst → stagger (${st})`);
  await g.ev(`(() => { const s=${S}; const br=s.breachers[0]; br.update=br._upd; br.lastHurt = s.time.now - 20000; br.phase='move'; br.hp = 100; s.player.body.reset(s.player.x, s.player.y); })()`);
  await g.ev(`window.__game.__sim(1000)`);
  expect(await g.ev(`${S}.breachers[0].hp`) > 100, "recovers when nobody fights it");
  // lunge: someone at mid range gets lunged at (telegraph phase first)
  const ph = await g.ev(`(() => { const s=${S}; const br=s.breachers[0]; s.dodgeUntil = s.time.now + 99999; br.hp=270; br.phase='move'; br.cd=0; br.lungeCd=0; br.target=s.playerTarget?.() || br.target; br.x=s.player.x-60; br.y=s.player.y; br.repath=0; return 1; })()`);
  await g.ev(`window.__game.__sim(300)`);
  const ph2 = await g.ev(`${S}.breachers[0].phase`);
  expect(["lwind", "lunge", "recover"].includes(ph2), `mid range → lunge (${ph2})`);
  // clerks: magazine and reload
  const clerk = await g.ev(`(() => { const s=${S}; const c=s.clerksOf(0)[0]; const G=c.gun(); c.ammo=1; c.lastSwing=-1e9; c.drawn=true; c.drawAt=-1e9; const br=s.breachers[0]; br.update=()=>{}; c.x=br.x+60; c.y=br.y; s.clerkFearPanics=()=>false; c._seeT=0; s.sees=()=>true; c.combat(s.time.now); return [c.ammo, !!c.reloadEnd, G.mag, G.reload]; })()`);
  expect(clerk[0] === 0 && clerk[1] && clerk[2] === 6 && clerk[3] === 2500, `clerk fires its last round and reloads (${clerk})`);
  // the pistol stays holstered until there is something to shoot, and the first shot waits for the draw
  const draw = await g.ev(`(() => { const s=${S}; const c=s.clerksOf(0)[1]; const was=!!c.drawn; c.ammo=6; c.lastSwing=-1e9; const br=s.breachers[0]; c.x=br.x-60; c.y=br.y; c._seeT=0; c.combat(s.time.now); return [was, !!c.drawn, c.ammo]; })()`);
  expect(!draw[0] && draw[1] && draw[2] === 6, `a clerk draws first and does not fire in the same instant (${draw})`);
  // balance: a lone day-1 NPC (stats 20, baton) does not suppress the Murderer
  await g.ctx.close();
  const g2 = await openGame(browser, { url }); await newGame(g2);
  const r = await fight(g2, { npcs: 1, limit: 60000 });
  expect(!r.won, `a lone day-1 NPC loses to the Murderer (${JSON.stringify(r)})`);
  let r3 = await fight(g2, { npcs: 3, limit: 90000 });
  if (!r3.won) r3 = await fight(g2, { npcs: 3, limit: 90000 });   // usually wins; one bad fight is allowed
  expect(r3.won, `three day-1 NPCs suppress it (${JSON.stringify(r3)})`);
  await g2.ctx.close(); return [...g.errors, ...g2.errors];
}
