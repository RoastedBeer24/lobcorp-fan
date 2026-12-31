// Abnormality selection (original odds table, tool days, no-pick days, unknown cards) and E.G.O on NPCs; sprite icons.
import { S, expect, openGame, newGame } from "../harness.mjs";
export default async function ({ browser, url }) {
  const g = await openGame(browser, { url }); await newGame(g);
  // day 4 is a tool day, day 5 has no selection, day 2 a normal one
  const r = await g.ev(`(() => { const s=${S}; return { d2: s.rollSelection(2), d4: s.rollSelection(4), d5: s.rollSelection(5), d21: s.rollSelection(21) }; })()`);
  // day 2 (original): Spider Bud, Forsaken Murderer and Crumbling Armor are excluded
  expect(r.d2.length === 1 && r.d2[0].kind === "normal" && r.d2[0].cands.length === 3 && !r.d2[0].cands.some((id) => ["spider_bud", "murderer", "armor"].includes(id)), `day 2: exclusions respected (${JSON.stringify(r.d2)})`);
  expect(r.d4.length === 1 && r.d4[0].kind === "tool" && r.d4[0].cands.every((id) => ["heart", "old_faith", "bracelet", "adjust", "prophecy", "theresia"].includes(id)), `day 4: tool selection (${JSON.stringify(r.d4)})`);
  expect(r.d5.length === 0, "day 5: nothing to select (original)");
  expect(r.d21.length >= 1 && r.d21.every((x) => x.kind === "normal"), "day 21: two normal selections when room allows");
  // unknown → only the subject number and line on the card
  const card = await g.ev(`${S}.extractCard('spider_bud')`);
  expect(!card.known && !card.name && card.code === "T-02-43" && card.line.length > 5, "unknown abnormality: code + line only");
  // end of day 1 → vote → day 2 adds the winner
  await g.ev(`(() => { const s=${S}; s.dayEnergy=s.quota(); s.endDay(); })()`); await g.page.waitForTimeout(400);
  expect(await g.ev(`document.querySelectorAll('#voteBox .extractCard').length >= 1 && !document.querySelector('#voteBox img')`), "vote shows mystery boxes");
  const pick = await g.ev(`document.querySelector('#voteBox .extractCard').dataset.id`);
  await g.page.click('#voteBox .extractCard'); await g.page.waitForTimeout(100);
  await g.page.click('[data-act="nextDay"]'); await g.page.waitForTimeout(500);
  expect(await g.ev(`${S}.G.units.includes('${pick}')`), "the voted abnormality was contained");
  // NPC E.G.O: equip an extracted suit on an NPC, stock shared
  await g.ev(`(() => { const s=${S}; s.G.lob=30; s.hire({dept:0}); s.G.stock.suits.penitence=1; s.G.stock.weapons.penitence=1; })()`);
  const id = await g.ev(`${S}.G.staff[0].id`);
  await g.ev(`${S}.equip('suit','penitence','${id}')`);
  expect(await g.ev(`${S}.G.staff[0].suit === 'penitence'`), "NPC wears the suit");
  await g.ev(`${S}.equip('suit','penitence','me')`);
  expect(await g.ev(`${S}.G.employee.suit !== 'penitence'`), "only one piece in stock: the player can't take it too");
  // the equip window can target the NPC and shows icons
  await g.ev(`(() => { const s=${S}; s.ui._eqWho='${id}'; s.ui.openEquip(); })()`); await g.page.waitForTimeout(200);
  expect(await g.ev(`document.querySelectorAll('#modal .whoTabs button').length === 2 && document.querySelectorAll('#modal td img.ico').length >= 3`), "equip window: person tabs and item icons");
  await g.page.click('#modal [data-act="equip"][data-slot="weapon"][data-id="penitence"]'); await g.page.waitForTimeout(200);
  expect(await g.ev(`${S}.G.staff[0].weapon === 'penitence' && ${S}.agentOf(${id}).m.weapon === 'penitence'`), "NPC weapon equipped from the window");
  // original: E.G.O is lost with the employee who dies wearing it
  await g.ev(`(() => { const s=${S}; s.agentOf(${id}).takeDamage('hp', 999, 'RED'); })()`); await g.page.waitForTimeout(200);
  expect(await g.ev(`${S}.G.stock.weapons.penitence === 0 && ${S}.G.stock.suits.penitence === 0`), "the dead NPC's E.G.O is gone from stock");
  await g.ctx.close(); return g.errors;
}
