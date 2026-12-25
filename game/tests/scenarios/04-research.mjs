// 정보·안전·교육팀 research effects.
import { S, expect, openGame, newGame, setUnits } from "../harness.mjs";
export default async function ({ browser, url }) {
  const g = await openGame(browser, { url }); await newGame(g);
  await g.ev(`(() => { const s=${S}; s.G.lob=200; s.unlockFloor(1); s.unlockFloor(2); s.unlockFloor(3); })()`);
  expect(await g.ev(`${S}.infoLevel('govis')`) === 0, "no G.O rings before research");
  await g.ev(`${S}.upgradeFloor(1,'govis'); ${S}.upgradeFloor(1,'dmgnorm'); ${S}.upgradeFloor(1,'manual')`);
  expect(await g.ev(`${S}.infoLevel('govis') && ${S}.infoLevel('dmgnorm') && ${S}.infoLevel('manual')`), "정보팀 research bought");
  expect(JSON.stringify(await g.ev(`${S}.regenHeal()`)) === "[6,6]", "regen 6/6");
  await g.ev(`${S}.upgradeFloor(2,'regenHp'); ${S}.upgradeFloor(2,'regenSp')`);
  expect(JSON.stringify(await g.ev(`${S}.regenHeal()`)) === "[12,12]", "regen MK2 + gas 12/12");
  expect(await g.ev(`${S}.upgradeFloor(3,'clerkEdu') !== false && ${S}.G.floors[3].up.clerkEdu === 1`), "직무 교육 강화 buyable (clerks are in)");
  await g.ev(`${S}.upgradeFloor(3,'hiring')`); await g.ev(`${S}.deployDone=false; ${S}.hire({dept:3})`);
  expect(Object.values(await g.ev(`${S}.G.staff[0].stats`)).every((v) => v >= 20), "hiring +5 → stats ≥ 20");
  // invaded main room stops the regenerator until 판별식 수정
  await setUnits(g, ["one_sin", "murderer"]);
  await g.ev(`(() => { const s=${S}; s.lowerQliphoth(s.units[1], 1, 't'); const b=s.breachers[0]; b.x=15*16; b.y=4*16; b.update=()=>{}; s.regen[0]=0; })()`);
  await g.page.waitForTimeout(800);
  expect(await g.ev(`${S}.regen[0]`) === 0, "invaded regenerator stopped");
  await g.ev(`${S}.upgradeFloor(2,'regenInvaded'); ${S}.regen[0]=0`);
  // poll instead of a fixed sleep: parallel runs lower the frame rate
  await g.page.waitForFunction(() => window.__game.scene.keys.facility.regen[0] > 250, null, { timeout: 6000 }).catch(() => {});
  expect(await g.ev(`${S}.regen[0]`) > 250, "판별식 수정: runs at half speed");
  await g.ctx.close(); return g.errors;
}
