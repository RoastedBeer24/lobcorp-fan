import { defineConfig } from "vite";
export default defineConfig({ base: "./", build: { outDir: "dist", chunkSizeWarningLimit: 900, rollupOptions: { output: { manualChunks: (id) => (id.includes("node_modules/three") ? "three" : undefined) } } } });
