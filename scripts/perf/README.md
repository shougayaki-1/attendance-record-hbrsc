# Attendance Web #3 / #5: synthetic-only performance verification

Fixed specification: https://github.com/shougayaki-1/attendance-record-hbrsc/tree/5f78c7404febadc6797a0c5b253930028179e3ea/docs/attendance-web-final

This is the initial build/fixture/ordinary-public-page layer. It does not prove authenticated Home, real database queries, answer saves, delivery, or production performance.

## Reproduce

- Install lockfile: `npm ci --ignore-scripts --no-audit --no-fund` (once the package cache is ready, the same command with `--offline`).
- `node scripts/perf/run-local.mjs types`, `node scripts/perf/run-local.mjs test`, `node scripts/perf/fixture-test.mjs`.
- `node scripts/perf/run-local.mjs build`, then `node scripts/perf/assets.mjs --enforce`.
- For ordinary public-entry browser smoke: install the pinned Chromium via `npx --no-install playwright-core install chromium`, run `node scripts/perf/run-local.mjs serve` in another terminal, then `node scripts/perf/smoke.mjs`; stop the local server afterwards. It does not sign in or submit forms, and blocks cross-origin page requests.
- The wrapper replaces the inherited runtime environment with synthetic values and a loopback-only dependency endpoint; the product's runtime env validation is unchanged. Do not supply real credentials or copy .env files.

Use `measure-baseline.mjs` in the prior commit's build; the wrapper and mocked font fixture can be copied into an otherwise unchanged clean checkout. The wrapper uses Next's existing font-testing hook for the baseline's Google-font imports, not external downloads. Updated code uses system fonts; actual font CSS/bytes of old production are not measured. For both builds, use the same runtime, package lock (aside from test tools), production command, and synthetic settings. The manifest measure includes client chunks and sums individual gzip bytes, not JS execution/response time. `assets.mjs` includes inherited layout and root-main chunks, which can overlap (deduplicated). Generated PWA manifest URLs must resolve; empty or unresolved manifests fail the measurement rather than claiming zero.

## Remaining integrated measurement

The business/API/identity redesign is a separate integration task. Its data/flow is not mocked into the old product under this patch. Owners should drive the integrated UI with the shared 20/80/300 participants and 24/120 occurrences from `fixtures.mjs`, extending the fixture with the final read model. Auth HTTP and DB API HTTP are separate categories from SQL, and all three counts are distinct. Record cold/after-cache, same UI and expected outcomes, 9+ alternating runs (median/range), 20+ for p75, standard/slow 2Mbps/100ms/CPU x4. Browser test results here validate only public entry and the static offline document, not authenticated operation latency. The first-wave CI gate measures Home/detail manifest estimates (350/400 KiB), PWA (3 MiB), type checks, ordinary unit tests and the synthetic public-entry smoke. Next targets 250/300 KiB, 1 MiB. The 5→3 request, 100→50ms reaction, 800→500ms save, zero full refresh and Web Vitals targets are not yet measured or gated here; add integrated tests when the actual new APIs and frontend exist. Do not close issues as completely accepted from this PR alone.

The PWA worker source is `next.config.ts` + `public/sw-logic.js`; generated files are ignored and generated again by production build. The offline document is non-personal static HTML and does not allow offline writes.
