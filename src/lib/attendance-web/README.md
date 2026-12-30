# Shared Attendance Web product contract (#8)

This module contains Web-only types and narrow feature read/mutation contracts. It is independent of the existing runtime backend, not a migration or a second deployed data source.

Fixed specification: [final technical design and roadmap](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/5f78c7404febadc6797a0c5b253930028179e3ea/docs/attendance-web-final).

## Contracts

- `contracts.ts`: team, account, participant, date-effective enrollment/group membership, participant link, staff duty descriptions, occurrence, response target expression, target record, response and response revisions, summary types, read and mutation view DTOs.
- Each participant belongs to a team; staff role belongs to a team/account pair. Participant links and groups do not create staff assignment records.
- Target expressions represent unselected, all, conditions and fixed participants. The scope of an occurrence's publication is separate from its response target plan. Target calculation and occurrence/response mutations belong to the event/answer feature (#7/#18/#10).
- `AttendanceReadModel` declares navigation, roster, schedule, response roster, and staff settings. Other feature DTOs may narrow or extend this contract. `AttendanceMutationModel` declares the shape of confirmed, unchanged, conflicting, unknown and rejected results.
- Responses represent the current answer for a given occurrence and participant, not for each person who answers. Unanswered is derived from a target without an active current response.
- In an isolated test, `createSyntheticAttendanceModel` accepts predetermined accounts/teams/participants, target records, answers and optional related records. Its records are copied and its staff-setting mutations are only in-memory within that adapter. No server, DB or API is called. This is a synthetic data adapter, not an authorization implementation.
- For the S01 integration scenario, the event feature's published occurrence, current target rows and current responses may be supplied to the synthetic read adapter together with the 10-person roster and self-link. Schedule counts and response roster use these same represented records. The adapter does not replace the event feature's authoritative publication/answer computations.
- The fixed fixture represents two unrelated fictitious teams, 10 adult participants with only names, a self-link, separate staff roles and one future occurrence. It deliberately does not instantiate a family or a global person registry.
- The ordinary settings feature is a React component with an injected model, exercised by the isolated HTML harness. No operational permission/identity changes are carried out in this PR.
- Data persist only for the lifespan of the synthetic adapter. Reloading/restarting intentionally resets the fixture.

Production work remains: production domain storage and transactions, validated server data-read/mutation adapters, appropriate protection/retention of user records, integration with live application shell, end-to-end full product acceptance and measurement. Do not treat aggregate DTO tests or fixture editing as acceptance of those tasks. No changes to production DB, session, authorization, policies, deployment, external notifications or iOS are included.
