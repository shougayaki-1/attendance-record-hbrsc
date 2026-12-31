import {defineConfig} from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';
export default defineConfig({
  plugins:[tsconfigPaths({projects:['./tsconfig.json','./clean-web/tsconfig.json']})],
  esbuild:{jsx:'automatic'},test:{include:['clean-web/tests/**/*.test.{ts,tsx}']},
});
