// numeric check of every first-person move: where the grip and the tip are on screen (NDC, ±1 = the frame's edge)
import { createRequire } from "module"; const { chromium } = createRequire(import.meta.url)("playwright");
import { S, openGame, newGame, setUnits } from "../tests/harness.mjs";
const SETS = { baton: [["diagR", 380], ["diagL", 380], ["sweepR", 300], ["slam", 480], ["H:sweepL", 520], ["S:shove", 380]],
  penitence: [["diagR", 380], ["sweepL", 380], ["slam", 520], ["H:slam", 520], ["S:confess", 900]],
  redeyes: [["sweepR", 380], ["sweepL", 380], ["diagR", 380], ["spin", 520], ["H:cross", 520], ["S:devour", 620]],
  regret: [["sweepR", 520], ["sweepL", 480], ["slam", 620], ["H:quake", 620], ["S:whirl", 920]],
  daredevil: [["sweepR", 280], ["sweepL", 280], ["rise", 300], ["thrust", 300], ["overhead", 420], ["H:iaiDown", 520], ["S:chiburi", 520]],
  wingbeat: [["flick", 300], ["flickL", 300], ["diagR", 340], ["sweepL", 460], ["H:sweepR", 520], ["S:bless", 850]] };
const only = process.argv[2] ? process.argv[2].split(",") : Object.keys(SETS);
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const g = await openGame(b, { url: "http://localhost:4198/?view=3d", viewport: { width: 1280, height: 720 } }); g.page.on("pageerror", (e) => console.log("ERR", e.message));
await newGame(g); await setUnits(g, ["one_sin"]); await g.page.waitForTimeout(1000);
await g.ev(`(() => { const s=${S}, v=s.view3d; s.ui.forceClose(); s.agents.forEach((a) => { a.update = () => {}; a.x = 900; }); s.hitsFrom=()=>{}; const vu=v.update.bind(v); v.update=()=>{}; window.__step=(t)=>vu(t,16); window.__T=s.time.now+100000; s.player.body.reset(15*16, 11*16); v.yaw=Math.PI/2; v.pitch=0;
  window.__probe=() => { const fp=v.fp, T=v.constructor, w=fp.weapon; w.updateWorldMatrix(true,false); const V=w.position.constructor; const g0=w.localToWorld(new V(0,0,0)).project(v.cam), tip=w.localToWorld(new V(0,fp.tipLen,0)).project(v.cam); return [g0.x,g0.y,tip.x,tip.y].map(x=>Math.round(x*100)/100); }; })()`);
for (const w of only) {
  await g.ev(`(() => { const s=${S}; s.G.employee.weapon='${w}'; s._cs=null; s.swing=null; s.skillAnim=null; for (let i=0;i<50;i++) { window.__T+=16; window.__step(window.__T); } })()`);
  console.log(`\n## ${w}  idle grip/tip`, JSON.stringify(await g.ev(`window.__probe()`)));
  for (const [mv, dur] of SETS[w]) {
    const heavy = mv.startsWith("H:"), skill = mv.startsWith("S:"), anim = mv.replace(/^.:/, "");
    await g.ev(`(() => { const s=${S}; s.swing=null; s.skillAnim=null; for (let i=0;i<50;i++) { window.__T+=16; window.__step(window.__T); } window.__T+=300; window.__t0=window.__T; window.__tc=0; ${skill ? `s.skillAnim={ id:'${anim}', start: window.__t0 };` : `s.swing={ start: window.__t0, dur: ${dur}, dir: 1, anim: '${anim}', fin: false, heavy: ${heavy}, total: ${dur + 300} };`} })()`);
    const out = [];
    for (const u of [0.15, 0.3, 0.4, 0.47, 0.55, 0.65, 0.85]) { const t = Math.round(u * dur); const p = await g.ev(`(() => { for (; window.__tc<=${t}; window.__tc+=16) window.__step(window.__t0+window.__tc); return window.__probe(); })()`);
      const off = Math.abs(p[2]) > 1 || Math.abs(p[3]) > 1, goff = Math.abs(p[0]) > 1 || p[1] < -1.25; out.push(`${u}:${p[2]},${p[3]}${off ? "!" : ""}${goff ? "g" : ""}`); }
    console.log(mv.padEnd(11), out.join("  ")); await g.ev(`window.__T=window.__t0+${dur}+2000`);
  }
}
await b.close();
