// npm test: everything side by side. The soak is split by seed.
import { spawn, execSync } from "node:child_process"; import { fileURLToPath } from "node:url"; import path from "node:path";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."); if (!process.argv.includes("--no-build")) execSync("npx vite build", { cwd: root, stdio: "ignore" });
const srv = spawn("npx", ["vite", "preview", "--port", "4196", "--strictPort"], { cwd: root, stdio: "ignore", detached: true }); await new Promise((r) => setTimeout(r, 1500));
const run = (n, ...a) => new Promise((r) => { const p = spawn("node", [`tests/${n}`, ...a], { cwd: root }); let o = ""; p.stdout.on("data", (d) => (o += d)); p.stderr.on("data", (d) => (o += d)); p.on("close", (c) => { console.log(`\n== ${n} ${a.join(" ")} ${c ? "FAILED" : "ok"}\n${o.trim()}`); r(c); }); });
const R = await Promise.all([run("shapes.mjs"), run("rules.mjs"), run("soak.mjs", "20", "1"), run("soak.mjs", "20", "101"), run("play.mjs", "http://localhost:4196/")]); try { process.kill(-srv.pid); } catch { /* gone */ } process.exit(R.some(Boolean) ? 1 : 0);
