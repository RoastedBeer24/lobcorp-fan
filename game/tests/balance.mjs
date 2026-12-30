// Combat balance simulation (fan rules): runs Forsaken Murderer fights in fast game time and reports win rates.
// Used by scenario 25 and on its own: node tests/balance.mjs [runs]  (needs a preview server on 4199 or BAL_URL)
import { S, openGame, newGame, setUnits } from "./harness.mjs";

// one fight: `npcs` NPC agents (stats `st`, weapon `wp`) on floor 0, clerks optional, the player moved to floor 1
export async function fight(g, { npcs = 1, st = 20, wp = "baton", clerks = false, manual = false, neutral = false, limit = 120000 } = {}) {
  await setUnits(g, ["murderer"]);
  await g.ev(`(() => { const s=${S};
    s.G.lob=99; s.G.floors[1].unlocked=true; s.refreshFloors?.();
    const p=s.randomPointIn('main@1'); s.player.body.reset(p.x,p.y);
    if (${manual}) s.upgradeFloor(1,'manual');
    if (!${clerks}) { s.clerks.forEach(c=>c.destroy()); s.clerks=[]; }
    s.G.staff=[]; s.refreshStaff();
    for (let i=0;i<${npcs};i++) { s.deployDone=false; s.hire({dept:0}); }
    for (const m of s.G.staff) { m.stats={fortitude:${st},prudence:${st},temperance:${st},justice:${st}}; m.weapon='${wp}'; m.dept=0; }
    s.refreshStaff();
    for (const a of s.npcs) { a.hp=${st}; a.sp=${st}; }
    const u=s.units[0]; u.qli=1; s.lowerQliphoth(u,1,'t');
    const br=s.breachers[0], a=s.npcs[0]; br.x=a.x+40; br.y=a.y; br.path=[]; br.lungeCd=4;
    if (${neutral}) br.b = { ...br.b, resist: { RED: 1, WHITE: 1, BLACK: 1, PALE: 1 } };   // no weak type: weapons compared on their own
  })()`);
  let t = 0;
  while (t < limit) {
    await g.ev(`window.__game.__sim(5000)`); t += 5000;
    if (await g.ev(`!${S}.breachers.some(b => b.alive)`)) break;
  }
  return g.ev(`(() => { const s=${S}; const br=s.breachers.find(b=>b.alive);
    return { won: !br, t: ${t}, brHp: br ? Math.round(br.hp) : 0, alive: s.npcs.filter(a=>a.alive).length, of: s.npcs.length,
      clerksAlive: s.clerks.filter(c=>c.alive).length }; })()`);
}

if (process.argv[1]?.endsWith("balance.mjs")) {
  const { chromium } = (await import("node:module")).createRequire(import.meta.url)("playwright");
  const runs = +process.argv[2] || 4, browser = await chromium.launch();
  const g = await openGame(browser, { url: process.env.BAL_URL || "http://localhost:4199/" }); await newGame(g);
  const cases = [
    ["NPC 1명 (스탯 20, 제압봉)", { npcs: 1 }],
    ["NPC 2명", { npcs: 2 }],
    ["NPC 3명", { npcs: 3 }],
    ["NPC 1명 + 사무직(매뉴얼)", { npcs: 1, clerks: true, manual: true }],
    ["NPC 2명 + 사무직(매뉴얼)", { npcs: 2, clerks: true, manual: true }],
    ["NPC 1명 (스탯 45, 적안)", { npcs: 1, st: 45, wp: "redeyes" }],
    ["NPC 1명 (스탯 45, 필사즉생)", { npcs: 1, st: 45, wp: "daredevil" }],
    ["NPC 2명 (스탯 20, 소다)", { npcs: 2, wp: "soda" }],
    ["약점 없는 상대 · 적안", { npcs: 1, st: 45, wp: "redeyes", neutral: true }],
    ["약점 없는 상대 · 필사즉생", { npcs: 1, st: 45, wp: "daredevil", neutral: true }],
    ["약점 없는 상대 · 참회", { npcs: 1, st: 45, wp: "penitence", neutral: true }],
  ];
  for (const [name, o] of cases) {
    const rs = []; for (let i = 0; i < runs; i++) rs.push(await fight(g, o));
    const w = rs.filter((r) => r.won);
    console.log(`${name}: 승 ${w.length}/${runs}` + (w.length ? ` · 평균 ${Math.round(w.reduce((a, r) => a + r.t, 0) / w.length / 1000)}초 이내` : "") +
      ` · 직원 생존 ${rs.map((r) => `${r.alive}/${r.of}`).join(" ")}` + (o.clerks ? ` · 사무직 ${rs.map((r) => r.clerksAlive).join(" ")}` : "") + ` · 남은 HP ${rs.map((r) => r.brHp).join(" ")}`);
  }
  console.log("errors", g.errors.slice(0, 5));
  await browser.close();
}
