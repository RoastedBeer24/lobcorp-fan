// First-person contact sheets, one per weapon: the ready pose, then every move at wind-up / strike / follow-through / recovery.
//   npx vite preview --port 4198 &   then   node tools/fp-moves-sheet.mjs <outdir> [weapon,weapon…]
import { createRequire } from "module"; const { chromium } = createRequire(import.meta.url)("playwright");
import { S, openGame, newGame, setUnits } from "../tests/harness.mjs";
import fs from "fs";
const SETS = { baton: [["diagR", 380], ["diagL", 380], ["sweepR", 300], ["slam", 480], ["H:sweepL", 520], ["S:shove", 380]],
  penitence: [["diagR", 380], ["sweepL", 380], ["slam", 520], ["S:confess", 900]],
  redeyes: [["sweepR", 380], ["sweepL", 380], ["diagR", 380], ["spin", 520], ["H:cross", 520], ["S:devour", 620]],
  regret: [["sweepR", 520], ["sweepL", 480], ["slam", 620], ["H:quake", 620], ["S:whirl", 920]],
  daredevil: [["sweepR", 280], ["sweepL", 280], ["rise", 300], ["thrust", 300], ["overhead", 420], ["H:iaiDown", 520], ["S:chiburi", 520]],
  wingbeat: [["flick", 300], ["flickL", 300], ["diagR", 340], ["sweepL", 460], ["S:bless", 850]],
  soda: [["shot", 170], ["S:can", 1500]],
  solitude: [["shot", 170]], expression: [["shot", 170]], wedge: [["shot", 220]], cherry: [["shot", 170]], match: [["shot", 260]], beak: [["shot", 170]], dream: [["shot", 170]],
  horn: [["thrust", 360], ["sweepR", 460], ["H:thrust", 520]], fragment: [["thrust", 360], ["sweepL", 460], ["H:thrust", 520]], wrist: [["diagR", 240], ["diagL", 240], ["thrust", 260]],
  cute: [["diagR", 300], ["diagL", 300], ["H:slam", 480]], lantern: [["sweepR", 520], ["sweepL", 480], ["slam", 620], ["H:quake", 620]] };
const out = process.argv[2] || ".", only = process.argv[3] ? process.argv[3].split(",") : Object.keys(SETS);
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const g = await openGame(b, { url: "http://localhost:4198/?view=3d", viewport: { width: 1280, height: 720 } }); g.page.on("pageerror", (e) => console.log("ERR", e.message));
await newGame(g); await setUnits(g, ["one_sin"]); await g.page.waitForTimeout(1200);
await g.ev(`(() => { const s=${S}, v=s.view3d; s.ui.forceClose(); s.agents.forEach((a) => { a.update = () => {}; a.x = 900; }); (s.clerks||[]).forEach((a) => { a.update = () => {}; a.x = 900; }); s.hitsFrom=()=>{}; const vu=v.update.bind(v); v.update=()=>{}; window.__step=(t)=>vu(t,16); window.__T=s.time.now+100000; s.player.body.reset(15*16, 11*16); v.yaw=Math.PI/2; v.pitch=0; })()`);
const box = await g.ev(`(() => { const r=${S}.view3d.canvas.getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; })()`);
const settle = `for (let i=0;i<50;i++) { window.__T+=16; window.__step(window.__T); }`;
for (const w of only) {
  const tiles = []; const shot = async (label) => { await g.page.waitForTimeout(40); tiles.push([await g.page.screenshot({ clip: box }), label]); };
  await g.ev(`(() => { const s=${S}; s.G.employee.weapon='${w}'; s._cs=null; s.swing=null; s.skillAnim=null; ${settle} })()`); await shot("ready");
  for (const [mv, dur] of SETS[w]) {
    const heavy = mv.startsWith("H:"), skill = mv.startsWith("S:"), anim = mv.replace(/^.:/, "");
    const us = skill ? [0.25, 0.45, 0.65, 0.9] : anim === "shot" ? [0.1, 0.3, 0.6, 0.95] : [0.28, 0.47, 0.6, 0.9];
    await g.ev(`(() => { const s=${S}; s.swing=null; s.skillAnim=null; ${settle} window.__T+=300; window.__t0=window.__T; window.__tc=0; ${skill ? `s.skillAnim={ id:'${anim}', start: window.__t0 };` : `s.swing={ start: window.__t0, dur: ${dur}, dir: 1, anim: '${anim}', fin: false, heavy: ${heavy}, total: ${dur + 300} };`} })()`);
    for (const u of us) { const t = Math.round(u * dur) + 8; await g.ev(`(() => { for (; window.__tc<=${t}; window.__tc+=8) window.__step(window.__t0+window.__tc); })()`); await shot(`${mv} ${u}`); }
    await g.ev(`window.__T=window.__t0+${dur}+2000`);
  }
  const html = `<body style="margin:0;background:#14141a;display:flex;flex-wrap:wrap;width:1500px">${tiles.map(([buf, l]) => `<div style="position:relative;width:300px"><img src="data:image/png;base64,${buf.toString("base64")}" style="width:300px;display:block"><span style="position:absolute;left:2px;top:0;color:#ff0;font:11px sans-serif;background:#000">${l}</span></div>`).join("")}</body>`;
  const p2 = await b.newPage({ viewport: { width: 1500, height: 300 } }); await p2.setContent(html); await p2.waitForTimeout(300); await p2.screenshot({ path: `${out}/fp_${w}.png`, fullPage: true }); await p2.close();
}
await b.close();
