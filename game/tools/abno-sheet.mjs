// Contact sheet of abnormalities: each in its unit, each loose in a corridor (front and side), and their E.G.O
// pictures.   npx vite preview --port 4198 &   then   node tools/abno-sheet.mjs <out.png> id,id,… [egoId,egoId,…]
import { createRequire } from "module"; import fs from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");
const out = process.argv[2] || "abno-sheet.png", ids = (process.argv[3] || "").split(",").filter(Boolean), egos = (process.argv[4] || "").split(",").filter(Boolean);
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await b.newPage({ viewport: { width: 1280, height: 720 } }); page.on("pageerror", (e) => console.log("ERR", e.message, String(e.stack).split("\n")[1]));
await page.goto("http://localhost:4198/?view=3d"); await page.click("#tNew"); await page.waitForSelector("#cGo"); await page.click("#cGo");
await page.waitForFunction(() => window.__game.scene.keys.facility.started === true); await page.waitForTimeout(300);
const clip = { x: 340, y: 110, width: 600, height: 500 }, tiles = [];
for (const id of ids) {
  await page.evaluate((id) => { const s = window.__game.scene.keys.facility; s.G.units = [id].concat(new Array(15).fill(null)); s.daySnapshot = JSON.stringify(s.G); s.retryDay(); }, id); await page.waitForTimeout(500);
  await page.evaluate(() => { const s = window.__game.scene.keys.facility, u = s.units[0], d = u.slot.door; s.ui.forceClose(); s.ui.result = () => {}; s.applyFear = () => {}; s.hitEmployee = () => {}; for (const n of s.agents) { n.update = () => {}; n.x = 900; } s.player.body.enable = false; s.player.x = d.x - 3; s.player.y = d.y + 26; s.view3d.yaw = Math.PI; s.view3d.pitch = 0.08; });
  await page.waitForTimeout(700); tiles.push([await page.screenshot({ clip }), id]);
  const loose = await page.evaluate(() => { const s = window.__game.scene.keys.facility, u = s.units[0]; if (!u.data.breach) return false; s.startBreach(u); const br = u.breach; br.update = () => {}; const d = u.slot.door; br.x = d.x + 46; br.y = d.y - 26; br.phase = "move"; s.player.x = d.x - 6; s.player.y = d.y - 26; s.view3d.yaw = -Math.PI / 2; s.view3d.pitch = 0.08; return true; });
  if (loose) for (const [h, lab] of [[-1.5708, "front"], [-0.5, "3/4"]]) { await page.waitForTimeout(350); await page.evaluate((h) => { const s = window.__game.scene.keys.facility, r = s.view3d.brs.get(s.breachers[0]); if (r) r.h = h; }, h); await page.waitForTimeout(150); tiles.push([await page.screenshot({ clip }), `${id} loose ${lab}`]); }
}
const pics = egos.length ? await page.evaluate((egos) => { const I = window.__icon; return egos.flatMap((id) => [I("weapon", id, 200, 200), I("gift", id, 120, 120), I("emp", { suit: id, gifts: {}, look: {} }, 150, 200)]); }, egos) : [];
const W = 300, H = 250, per = 6;
await page.setViewportSize({ width: W * per, height: Math.ceil(tiles.length / per) * (H + 16) + (pics.length ? Math.ceil(pics.length / 9) * 210 : 0) + 10 });
await page.setContent(`<body style="margin:0;background:#22242c;font:11px sans-serif;color:#ff0"><div style="display:flex;flex-wrap:wrap">${tiles.map(([buf, l]) => `<div style="width:${W}px"><div>${l}</div><img width=${W} height=${H} src="data:image/png;base64,${buf.toString("base64")}"></div>`).join("")}</div><div style="display:flex;flex-wrap:wrap;align-items:center">${pics.map((u) => `<img src="${u}">`).join("")}</div></body>`);
await page.screenshot({ path: out, fullPage: true }); console.log("wrote", out); await b.close();
