import { defineConfig } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';

// Explicit opt-in. The normal Vitest config never starts a database.
export default defineConfig({
  plugins: [tsconfigPaths()],
  esbuild: { jsx: 'automatic' },
  test: {
    include: ['scripts/attendance-local/*.test.{ts,tsx}'],
    fileParallelism: false,
    testTimeout: 60_000,
  },
});
