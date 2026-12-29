// First-person 3D view: loads, walks where the camera looks, attacks by look direction, and shows a breach without errors.
import { S, expect, openGame, newGame, setUnits, until } from "../harness.mjs";
export default async function ({ browser, url }) {
  const g = await openGame(browser, { url: `${url}?view=3d` }); await newGame(g);
  await until(g, `!!${S}.view3d`);
  expect(await g.ev(`!!${S}.view3d && document.getElementById("view3d").width > 100`), "3D view is running");
  await setUnits(g, ["murderer", "one_sin"]);
  // corridor, looking east (yaw −90°): W walks east, D walks south
  await g.ev(`(() => { const s=${S}; s.player.body.reset(8*16, 11*16); s.view3d.yaw = -Math.PI/2; })()`);
  await g.page.keyboard.down("w"); await until(g, `${S}.player.x > 8*16 + 12`, 6000); await g.page.keyboard.up("w");
  const p1 = await g.ev(`[${S}.player.x, ${S}.player.y]`);
  expect(p1[0] > 8 * 16 + 8 && Math.abs(p1[1] - 11 * 16) < 3, `W walks toward the look direction (${p1})`);
  const y1 = p1[1]; await g.page.keyboard.down("d"); await until(g, `${S}.player.y > ${y1} + 5`, 6000); await g.page.keyboard.up("d");
  expect((await g.ev(`${S}.player.y`)) > p1[1] + 4, "D strafes right of the look direction");
  // a breacher straight north of the player: hit only when looking at it
  await g.ev(`(() => { const s=${S}; s.startBreach(s.units[0]); const b=s.breachers[0]; b.update=()=>{}; b.x=10*16; b.y=11*16-12; s.player.body.reset(10*16, 11*16); s.lastSwing=-9999; s.view3d.yaw=Math.PI; s.playerHits(); })()`);
  const hp0 = await g.ev(`${S}.breachers[0].hp`), max = await g.ev(`${S}.breachers[0].hpMax`);
  expect(hp0 === max, "looking away: no hit");
  await g.ev(`(() => { const s=${S}; s.view3d.yaw=0; s.playerHits(); })()`);
  expect((await g.ev(`${S}.breachers[0].hp`)) < max, "looking at it: hit");
  await g.page.waitForTimeout(400);
  expect(await g.ev(`${S}.view3d.brs.size === 1`), "the breacher has a 3D model");
  await g.ctx.close(); return g.errors;
}
