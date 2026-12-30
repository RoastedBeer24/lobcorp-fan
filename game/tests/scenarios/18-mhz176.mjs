// 1.76 MHz (original): animated static, Fortitude I ×1.2, counter by results, corrupted zones that spread and hurt,
// cleared at full counter; E.G.O suit/brooch with the set bonus; no weapon card.
import { S, expect, near, openGame, newGame, setUnits, until } from "../harness.mjs";
export default async function ({ browser, url }) {
  const g = await openGame(browser, { url }); await newGame(g);
  await setUnits(g, ["one_sin", "mhz176"]);
  const U = `${S}.units[1]`;
  await until(g, `${S}.view3d.abnos[1]?.id === 'mhz176'`, 4000); expect(await g.ev(`${S}.view3d.abnos[1]?.id`) === 'mhz176', "the signal is modelled in its unit");
  // Fortitude I ×1.2 vs II (same everything else)
  const rr = await g.ev(`(() => { const s=${S}, u=${U}, R=window.__rules, e=JSON.parse(JSON.stringify(s.G.employee));
    e.stats={fortitude:20,prudence:20,temperance:20,justice:20}; const a=R.successRate(e,u.st,u.data,'repression').rate;
    e.stats.fortitude=31; const b=R.successRate(e,u.st,u.data,'repression').rate; return [a,b]; })()`);
  near(rr[0] / rr[1], 1.2, 0.01, "Fortitude I works ×1.2");
  // counter changes by results
  await g.ev(`(() => { const s=${S}, u=${U}; u.qli=2; s.radioWorkDone(u,'good',10); })()`);
  expect(await g.ev(`${U}.qli`) === 3, "good result: +1");
  await g.ev(`(() => { const s=${S}, u=${U}; u.qli=1; s.radioWorkDone(u,'good',12); })()`);
  expect(await g.ev(`${U}.qli`) === 3, "all PE-boxes: +2");
  await g.ev(`(() => { const s=${S}, u=${U}; u.qli=1; const r=Math.random; Math.random=()=>0.5; s.radioWorkDone(u,'bad',2); Math.random=r; })()`);
  expect(await g.ev(`${U}.qli === 0 && !!${U}.radio`), "bad result (80%) drops it to 0 → noise starts");
  // spread: first zone right away, then more as time passes
  await g.page.waitForTimeout(300);
  expect(await g.ev(`${U}.radio.zones.length`) === 1, "first corrupted zone");
  await g.ev(`${U}.radio.next = 0`); await g.page.waitForTimeout(200);
  expect(await g.ev(`${U}.radio.zones.length`) === 2 && await g.ev(`${S}.radioZones.size`) === 2, "spreads to the next zone, overlays drawn");
  // damage: 4 WHITE every 3 s to whoever stands inside
  const z = await g.ev(`(() => { const s=${S}; const id=${U}.radio.zones[0]; const r={...s.radioZoneIds()}; return id; })()`);
  await g.ev(`(() => { const s=${S}, u=${U}; const e=s.G.employee; e.sp=20; e.suit='standard'; s.player.body.reset(u.slot.door.x, u.slot.out.y); u.radio.tick=0; })()`); await g.page.waitForTimeout(250);
  const sp = await g.ev(`${S}.G.employee.sp`);
  expect(sp === 16 || sp === 15, `standing in ${z}: −4~5 SP (${sp})`);
  // the work keeps going while it breaches; reaching the max clears everything
  await g.ev(`(() => { const s=${S}, u=${U}; s.raiseQliphoth(u, 4, 'test'); })()`); await g.page.waitForTimeout(100);
  expect(await g.ev(`!${U}.radio && ${S}.radioZones.size === 0`), "full counter clears all zones");
  // E.G.O: brooch + suit set bonus
  const v = await g.ev(`(() => { const s=${S}, R=window.__rules; const e=s.G.employee; e.suit='standard'; const z=[R.subs(e).atk, R.subs(e).move]; e.gifts={...(e.gifts||{}), brooch:'noise'};
    const a=[R.eff(e).prudence, R.subs(e).atk - z[0], R.subs(e).move - z[1]]; e.suit='noise'; const b=[R.eff(e).prudence, R.subs(e).atk - z[0]]; return { a, b, base: e.stats.prudence, listed: s.ui.giftLines(e).includes('노이즈') }; })()`);
  expect(v.a[1] === 2 && v.a[2] === 2 && v.a[0] === v.base, "brooch alone: attack +2, move +2");
  expect(v.b[0] === v.base - 10 && v.b[1] === 12, "with the 노이즈 suit: SP −10, attack +10 more");
  expect(v.listed, "brooch listed with the gifts");
  await g.ev(`(() => { const s=${S}; s.ui.u=${U}; s.ui.openEgo(); })()`); await g.page.waitForTimeout(200);
  expect(await g.ev(`document.getElementById('modalBox').textContent.includes('무기를 추출할 수 없습니다') && !!document.querySelector('#modalBox .egoCard img')?.src.match(/gift_noise|^data:image/)`), "E.G.O window: no weapon, brooch icon");
  await g.ctx.close(); return g.errors;
}
