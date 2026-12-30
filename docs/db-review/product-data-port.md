# Product ordinary data boundary (not yet connected)

`src/lib/attendance-next/data-port.ts` defines purpose-specific roster, schedule and answer records. `src/server/attendance-next-data.ts` is a server-only integration point for an already legitimately prepared ordinary product source. It does not select an account/team's access scope, construct a client or connect the review schema. Without a configured source the result states are unavailable/rejected; old Web routes and their established data source are unchanged. No new endpoint, configuration or alternative access path exists.

| Product intent | Ordinary dependency | Confirmed UI value |
|---|---|---|
| Date-based roster | readRoster | RosterRead: bounded selected rows, grade if supplied, group IDs, cursor |
| Schedule | readSchedule | ScheduleRead: supplied rows, start/end, domain counts, cursor |
| Individual answer | readAnswer | AnswerRead: generation/revision, answer value or confirmed absence, re-answer state |
| Ordinary answer save | commitAnswer (one atomic unit), separate readAnswer | confirmed or unchanged only when committed revision and requested ordinary values are independently read back; conflict, rejected and unknown are distinct |

The underlying atomic operation must implement the ordinary state changes as one transaction: current answer, append-only history, target generation and expected revision handling, relevant aggregate/version updates. The service wrapper neither emulates it as separate writes nor retries a response that cannot be confirmed. The product must provide the actual approved data source. The review SQL does not include the full ordinary data contract: publication details, notes, grade/target history transactions, cancellation semantics, staff/account/participant relation, and delivery and protection remain incomplete. New storage must not be inferred from an existing household or role string.

The six tests exercise normal data result propagation, no data source, incomplete/unavailable response, single ordinary commit + independent readback, unchanged/conflict/rejected/unknown, and uncertain saved result. The tests use in-process values only; no service or database is contacted. Typecheck, complete 193 unit tests, and edited-file lint passed. This does not constitute product DB connection or any formal acceptance case.
