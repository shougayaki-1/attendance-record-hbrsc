import {defineConfig} from 'vite';
import {resolve} from 'node:path';
export default defineConfig({
  base:'./',resolve:{alias:{'@':resolve(import.meta.dirname,'../../../src')}},esbuild:{jsx:'automatic'},
  build:{outDir:'/tmp/hbrsc-wave8-control-smoke',emptyOutDir:true,rollupOptions:{input:resolve(import.meta.dirname,'index.html')}},
});
