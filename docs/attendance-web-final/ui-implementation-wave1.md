# Attendance Web UI implementation wave 1 — verification and boundaries

Base: `efdeff88`; final specification `5f78c7404febadc6797a0c5b253930028179e3ea`, docs/attendance-web-final. Draft-only, do not merge/deploy independently.

## Product route changes

- Shared desktop/mobile destination list, no role labels or role modes. Reduced desktop sidebar, family and personal settings separately named, management links remain local to permitted display context, existing membership links accessible through family settings. Team header drops category and internal ID. Team overview links now lead to event details. Existing authenticated routing and data access unchanged; display logic is not new authority.
- Home has unanswered-first sorting among already returned events, separate upcoming rows and location, compact cards, no home QR preload. Family page keeps existing QR connection entry. It does not claim complete target-first query semantics; existing home query limit remains.
- Schedule list and information list use URL presentation state (date, mode, team, important/unread filter). Detail return links preserve the supported list query; direct-entry fallback is the parent list. Cross-team navigation retains date and mode, drops old team-specific filters, and reports if same section is unavailable. Full scroll-position/draft persistence across arbitrary existing editors is **not** implemented; the existing create wrapper prompts before closing and pins creation to an explicitly selected team. The synthetic UI separately confirms draft discard.
- Creation dialogs mount only on user request; existing forms and server action logic remain unchanged. Existing team choice/resource prefetch is restricted to the selected ordinary context once creating. New domain event/response authoring contracts are part of a separate work package.
- Personal settings are grouped under disclosures with unchanged handlers. Existing cleanup/deletion semantics are not revised here.
- Important/unread filters operate on the already fetched announcement page. Server-side global pagination/filter correctness needs the common query implementation.
- The existing route still uses the old schema, targeting rules, family/response model, and backend. This PR will not complete the final cross-slice business acceptance until the new data contracts and feature adapters are integrated. It should not be released to production as if the new domain were live.

## Isolated UI harness

`src/features/attendance-navigation` includes a separate, synthetic multi-team sample. This is NOT S01's canonical 10-person fixture. It uses North/South teams for the combined family and staff UI, one view-only event, two pending family answers, and an existing answered participant. No Next root layout, middleware, actual account, external API, database, auth, notification or remote asset initialization occurs in the Vite harness at `scripts/attendance-preview/navigation`. No preview route is added to production.

```sh
# after the repository's locked npm dependencies are installed
./node_modules/.bin/tsc --noEmit
./node_modules/.bin/vitest run src/features/attendance-navigation
./node_modules/.bin/vite build scripts/attendance-preview/navigation --base ./ --outDir /tmp/attendance-navigation-demo
# optional locally installed Chromium + Playwright Core: serve only static synthetic output on loopback
python3 -m http.server 42719 --bind 127.0.0.1 --directory /tmp/attendance-navigation-demo
# in another terminal, set CHROMIUM_PATH and PLAYWRIGHT_MODULE if those tools aren't in the default resolution path
node scripts/attendance-preview/navigation/smoke.cjs
```

Results on development Mac (2026-12-30): TS pass, new unit tests 6 pass (navigation 4, fixture view-model 2), isolated Vite build successful (demo JS gzip 49.69 KiB; NOT production bundle metric), Chromium 390×844 and 1280×900 loopback normal-auth-free UI smoke passed: home first response, view-only with no answer button, preserved date/calendar, cross-team detail and desktop overflow. No outside requests allowed during smoke. Full repo unit suite using synthetic required env values: 158/159 pass; remaining test `google-drive.test.ts` (missing configuration) is existing base inconsistency addressed independently by performance/CI agent, not changed here. Actual production/authenticated browser, DB, iOS, real notification, end-to-end integration, final performance acceptance not tested. Keep regular CI gate and final cross-slice acceptance separately.

## Remaining integration

- Canonical S01 seed from roster feature (not `fixture.ts` in this feature); roster/response/family/staff components must be connected by the shared isolated adapter and then a properly approved server implementation.
- Preserve new preview/fixture files as reference only; no provider/auth/DB schema or access rule changes included.
- Existing root layout fonts/zoom/PWA and heavy leaf lazy wrappers belong to performance PR; both event and information detail pages may have independent import-only overlap (retain both changes when integrating).
