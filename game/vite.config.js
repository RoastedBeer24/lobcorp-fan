import { defineConfig } from "vite";
// __BUILD__: build time (KST) shown in the menu, so it is easy to see which version a phone is running
const kst = new Date(Date.now() + 9 * 3600e3).toISOString().slice(5, 16).replace("T", " ");
export default defineConfig({ base: "./", build: { outDir: "dist", assetsInlineLimit: 0 }, define: { __BUILD__: JSON.stringify(kst) } });
