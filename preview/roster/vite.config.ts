import { defineConfig } from "vite";
import { resolve } from "node:path";
import tailwindcss from "tailwindcss";
import autoprefixer from "autoprefixer";

// Synthetic browser harness, deliberately outside Next routing, root layout and analytics.
export default defineConfig({
  root:resolve(__dirname),
  server:{host:"127.0.0.1",port:4181,strictPort:true},
  build:{outDir:resolve(__dirname,"dist"),emptyOutDir:true},
  esbuild:{jsx:"automatic"},
  css:{postcss:{plugins:[tailwindcss({content:[resolve(__dirname,"*.tsx"),resolve(__dirname,"../../src/features/attendance-roster/*.{ts,tsx}")]}),autoprefixer()]}},
});
