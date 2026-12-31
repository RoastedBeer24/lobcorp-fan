import { defineConfig } from "vite";
import { parse } from "./src/view/bbparse.js";
// *.bbmodel: read at build time and slimmed to what the game draws (Blockbench's own settings stay in the file)
const bbmodel = { name: "bbmodel", transform(code, id) { if (id.split("?")[0].endsWith(".bbmodel")) return { code: `export default JSON.parse(${JSON.stringify(JSON.stringify(parse(JSON.parse(code))))})`, map: null }; } };
export default defineConfig({ base: "./", plugins: [bbmodel], build: { outDir: "dist", chunkSizeWarningLimit: 4000, rollupOptions: { output: { manualChunks: (id) => (id.includes("node_modules/three") ? "three" : id.includes(".bbmodel") ? "models" : undefined) } } } });
