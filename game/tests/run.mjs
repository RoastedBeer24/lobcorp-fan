// npm test: build, serve the build, run every scenario in tests/scenarios (in order), print a summary.
//   node tests/run.mjs [name-filter] [--no-build] [--mp]   (--mp also runs multiplayer scenarios; needs the `peer` package)
import { spawn, execSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import { Fail } from "./harness.mjs";

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, "..");
const args = process.argv.slice(2), filter = args.find((a) => !a.startsWith("--")), mp = args.includes("--mp");
let chromium;
try { ({ chromium } = require("playwright")); } catch { console.error("playwright is not installed (npm i -D playwright)"); process.exit(2); }

if (!args.includes("--no-build")) execSync("npx vite build", { cwd: root, stdio: "ignore" });
const PORT = 4199, url = `http://localhost:${PORT}/`;
const server = spawn("npx", ["vite", "preview", "--port", String(PORT), "--strictPort"], { cwd: root, stdio: "ignore" });
let peer = null;
if (mp) { try { const { PeerServer } = require("peer"); peer = PeerServer({ port: 9100, path: "/", host: "127.0.0.1" }); } catch { console.error("--mp needs the `peer` package"); } }
await new Promise((r) => setTimeout(r, 2500));

const files = readdirSync(path.join(here, "scenarios")).filter((f) => f.endsWith(".mjs") && (!filter || f.includes(filter))).sort();
const browser = await chromium.launch({ args: ["--disable-features=WebRtcHideLocalIpsWithMdns"] });
let pass = 0, fail = 0, skip = 0;
for (const f of files) {
  const mod = await import(pathToFileURL(path.join(here, "scenarios", f)));
  if (mod.multiplayer && !mp) { skip++; console.log(`  -  ${f} (multiplayer: --mp)`); continue; }
  const t0 = Date.now();
  try {
    const errors = await mod.default({ browser, url, mpUrl: `${url}?peer=127.0.0.1:9100` });
    if (errors?.length) throw new Fail(`page errors: ${errors.slice(0, 3).join(" | ")}`);
    pass++; console.log(`  ✓  ${f} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  } catch (e) { fail++; console.log(`  ✗  ${f}: ${e instanceof Fail ? e.message : e.stack}`); }
}
await browser.close(); server.kill(); peer?.close?.();
console.log(`\n${pass} passed, ${fail} failed${skip ? `, ${skip} skipped` : ""}`);
process.exit(fail ? 1 : 0);
