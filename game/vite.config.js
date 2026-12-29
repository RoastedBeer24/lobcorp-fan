import { defineConfig } from "vite";
// __BUILD__: build time (KST) shown in the menu, so it is easy to see which version a phone is running
const kst = new Date(Date.now() + 9 * 3600e3).toISOString().slice(5, 16).replace("T", " ");
export default defineConfig({ base: "./", build: { outDir: "dist", assetsInlineLimit: 0, chunkSizeWarningLimit: 1300,
  // Phaser in its own file: it rarely changes, so returning players keep it cached across game updates
  rollupOptions: { input: { main: "index.html" }, output: { manualChunks: (id) => (id.includes("node_modules/phaser") ? "phaser" : id.includes("node_modules/three") ? "three" : id.includes("node_modules/peerjs") || id.includes("node_modules/@msgpack") || id.includes("node_modules/eventemitter3") || id.includes("node_modules/webrtc-adapter") || id.includes("node_modules/sdp") ? "peer" : undefined) } } }, define: { __BUILD__: JSON.stringify(kst) } });
