import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// Deliberately outside Next app routing: no RootLayout, auth context, env, or analytics.
export default defineConfig({
  root: resolve(__dirname),
  resolve:{alias:{'@':resolve(__dirname,'../../src')}},
  server: { host: '127.0.0.1', port: 4177, strictPort: true },
  build: { outDir: resolve(__dirname, 'dist'), emptyOutDir: true, rollupOptions:{input:{isolated:resolve(__dirname,'index.html'),persisted:resolve(__dirname,'persisted.html')}} },
  esbuild: { jsx: 'automatic' },
});
