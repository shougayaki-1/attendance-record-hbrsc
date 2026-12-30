# Web performance initial implementation (#3, #5)

- Baseline main efdeff88bdf1718d9eb1154ed523eea1ebe0c3db, Mac arm64 Node 24.12.0, Next 15.5.9, production build, synthetic loopback-only service configuration.
- Before/after build-manifest measures, individually gzip-compressed unique route client chunks (root layout included). This is not browser transferred bytes or real production latency. Baseline external-font requests substituted by Next's documented local test hook; improved code uses native system font stack and allows viewport zoom.
- Prior third-design static SW evidence (288 entries) and historical #5 measurements are separate from the newly measured baseline.

| metric | fixed main (new local build) | improved (new local build) | status |
|---|---:|---:|---|
| Home route manifest JS gzip | 609086 B / 594.81 KiB | 302309 B / 295.22 KiB | First target ≤350 achieved; next ≤250 not achieved |
| Detail manifest JS gzip | 727596 B / 710.54 KiB | 325974 B / 318.33 KiB | First target ≤400 achieved; next ≤300 not achieved |
| PWA precache (raw bytes) | 10703420 B / 10.208 MiB / 142 entries | 271226 B / 0.259 MiB / 4 entries | First ≤3 and next ≤1 achieved |

Initial assets: ordinary component lazy imports and map preview explicitly opened; event statistics separated from the attendance list tab, information statistics from default text. Forms appear after being opened. The currently-authenticated route bundle is measured as build-manifest estimate, not actual logged-in traffic. PWA minimal offline/static assets do not contain individual data, no automatic reload on reconnect. Existing runtime authentication, server access checks and DB code are unchanged.

Types passed. Baseline ordinary tests 152 pass/1 fail due to old Drive test reasoning about environment values being read after import; fixed fixture invokes the existing missing-folder validation with explicit empty argument. The production Drive adapter was not altered, and no service was contacted by the unit tests. Improved ordinary tests 153/153 passed; three synthetic cohort size/integrity checks passed.

Ordinary public-entry verification: Chromium 156 headless shell, viewport 390×844, local synthetic production build. Public home→login form navigation, email field editable, static offline information directly available. 1/1 smoke passed, public entry 467ms single observation (not an authenticated Home metric). No form submission. Separate one-shot service worker probe: registration active, then waiting for current page controller timed out. Offline navigation under the service worker was not verified. The direct static document check passed. No repeated trial, no real account or protected page use.

Not measured: actual authenticated Home/detail render, query count or SQL time, save reaction/persistence, volatile cache and refresh in real business workflows, actual devices/network conditions (LCP/INP/CLS), deployment-region/cold-start. Remaining domain and API read model / localized save work is coordinated with #8 and the relevant UI/mutation packages; use the shared harness after integration. This is not full issue acceptance or production readiness.
