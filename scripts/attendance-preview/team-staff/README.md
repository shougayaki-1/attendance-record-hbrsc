# Staff settings synthetic product harness

This entry point uses the same TeamStaffEditor and the purpose-specific read/mutation contracts. It intentionally has no dependency on the existing application root, authentication/session, Supabase, credentials or provider services. It is not a deployed route and does not modify real staff assignments.

Base specification: [Attendance Web final design](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/5f78c7404febadc6797a0c5b253930028179e3ea/docs/attendance-web-final), Issue #8.

Compile the fixture UI locally after installing project dependencies:

    npm ci --offline --ignore-scripts --no-audit --no-fund
    ./node_modules/.bin/esbuild scripts/attendance-preview/team-staff/main.tsx --bundle --jsx=automatic --format=iife --outfile=/tmp/attendance-staff-preview/main.js

The HTML file can be copied into the same temporary directory and its module script changed to `./main.js`. Open only the resulting local file. The source HTML is also compatible with a standalone local Vite harness using the project root. No connection to the actual Next.js server is necessary. The application component uses existing Button/Input styling; the isolated esbuild smoke only verifies functional DOM interaction, not final rendered Tailwind/layout quality.

The blue and red teams use entirely invented accounts, groups and participants. Typical synthetic activities:
1. Add a staff member to blue team; describe a delivery or attendance-review duty and selected group.
2. Save, reopen and inspect the confirmed duty and target scope.
3. Remove that staff member with the explicit confirmation. This only changes the synthetic staff assignment.
4. Switch to red team; its staff directory and roles are independent.
5. Return to blue and inspect the same synthetic data in memory.

The role and duty descriptions are product inputs; this feature does not implement or authorize real access changes. The real server adapter, validated candidate source, authenticated context, database persistence, production issue acceptance and real deployment are deferred. These files must not be connected to live data as-is.
