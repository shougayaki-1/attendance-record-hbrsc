import { defineConfig } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';

export default defineConfig({
  plugins: [tsconfigPaths()],
  esbuild: { jsx: 'automatic' },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
    // ★追加: カバレッジ設定
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['src/lib/**/*.ts'], // 今回はまず lib 配下を重点的にチェック
      exclude: ['src/lib/constants.ts', 'src/lib/type-guards.ts'], // 定数定義などは除外してもOK
    },
  },
});
