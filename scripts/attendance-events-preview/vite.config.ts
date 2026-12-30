import { defineConfig } from "vite";
import { resolve } from "node:path";

export default defineConfig({
  base: "./",
  resolve: { alias: { "@": resolve(import.meta.dirname, "../../src") } },
  esbuild: { jsx: "automatic" },
  server: { host: "127.0.0.1", strictPort: true, port: 4179 },
  build: {
    outDir: "/tmp/attendance-events-preview-build",
    emptyOutDir: false,
    rollupOptions: { input: resolve(import.meta.dirname, "index.html") },
  },
});
