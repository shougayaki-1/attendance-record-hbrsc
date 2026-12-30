import { defineConfig } from 'vite';
import { resolve } from 'node:path';
export default defineConfig({
  base:'./',
  resolve:{alias:{'@':resolve(import.meta.dirname,'../../../src')}},
  esbuild:{jsx:'automatic'},
  server:{host:'127.0.0.1',strictPort:true,port:42720},
  build:{outDir:'/tmp/attendance-unified-workspace-build',emptyOutDir:true,rollupOptions:{input:resolve(import.meta.dirname,'index.html')}},
});
