// Abnormality rules: Crumbling Armor, Spider Bud, Forsaken Murderer (breach motion), The Heart of Aspiration (case).
import { S, expect, openGame, newGame, setUnits, autoWork, until } from "../harness.mjs";
export default async function ({ browser, url }) {
  const g = await openGame(browser, { url }); await newGame(g);
  await setUnits(g, ["spider_bud", "murderer", "armor", "heart"]);
  // heart: case opens and closes around taking/returning it
  await g.ev(`${S}.useHeart('me')`); await until(g, `!${S}.units[3].v.sprite.visible`, 5000);
  expect(!(await g.ev(`${S}.units[3].v.sprite.visible`)), "heart taken out of the case");
  await g.ev(`${S}.heartHeld.since -= 40000; ${S}.heartHeld.attacked = true; ${S}.returnHeart('me')`); await until(g, `${S}.units[3].v.sprite.visible`, 5000);
  expect(await g.ev(`${S}.units[3].v.sprite.visible`) && !(await g.ev(`!!${S}.state.panic`)), "returned safely after 30 s");
  await g.ev(`${S}.G.employee.stats.fortitude = 55; ${S}.G.employee.stats.prudence = 31`);
  await autoWork(g, 2, "repression");
  expect(await g.ev(`${S}.G.employee.gifts.hat`) === "armor", "armor repression gives the GIFT");
  await autoWork(g, 2, "repression");
  expect(await g.ev(`${S}.G.employee.armorStage`) === 1, "next repression: stage up");
  // murderer breach plays its sheet; suppression
  await g.ev(`${S}.lowerQliphoth(${S}.units[1], 1, 't')`); await until(g, `${S}.breachers[0]?.img.texture.key === "murderer_br"`, 5000);
  expect(await g.ev(`${S}.breachers[0].img.texture.key`) === "murderer_br", "breach sprite sheet");
  await g.ev(`${S}.breachers[0].hit(9999, 'RED', null)`); await until(g, `${S}.breachers.length === 0`, 4000);
  expect(await g.ev(`${S}.breachers.length`) === 0 && await g.ev(`${S}.units[1].qli`) === 1, "suppressed, counter restored");
  // spider: insight work → cocoon death
  await autoWork(g, 0, "insight"); await g.page.waitForTimeout(800);
  expect(await g.ev(`${S}.state.dead`), "insight on Spider Bud → cocooned");
  await g.ctx.close(); return g.errors;
}
