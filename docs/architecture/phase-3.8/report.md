# Phase 3.8 final integration and acceptance

**Overall migration gate: FAIL.** Both native Dashboard report paths in C omit transactions whose optional `excludeReport` flag is SQL `NULL`, although B includes them. The discrepancy is reproducible on unchanged SQLite data after installing the candidate probe over the baseline probe. Live authenticated business, a true production-entry upgrade and controlled offline/fault checks also remain open.

## Frozen comparison

B is `2861498d23df67400fb785e979813e38ed847e14` from `origin/dev`. C is the reviewed `dbc59718ab61b7f486d19cb141623619a4ce4a36` from `refactor/modular-architecture`. The two simulator Release builds use the same React Native and WatermelonDB versions, locked dependencies, Firebase configuration, native target and encryption environment. Only Phase 3.8 acceptance evidence and its disposable fixture tools are in this change. Earlier audit evidence and the protected application tree match C. [Environment](environment.md)

## Decisions

| Gate | Result | Evidence |
| --- | --- | --- |
| Implementation and source freeze | Reviewed C retained | Audited diff limited to Phase 3.8 evidence. |
| Static and JavaScript | Scanner, Jest, Metro and Hermes PASS. TypeScript FAIL and ESLint BLOCKED are inherited. | C graph 2,683 edges, 121/19 Jest, 156 inherited diagnostic occurrences and absent ESLint plugin. |
| iOS Release build | B/C production-entry products compiled, installed and bytecode verified | Dedicated simulator installs and both pre-authentication screens observed. |
| Production-entry authenticated runtime | BLOCKED | Auth and business matrix records the exact live scope and available synthetic diagnostics. |
| Persistence compatibility | Native probe provides partial evidence. Production S0/S1/S2 BLOCKED. | Probe keeps SQLite IDs, relationships, queue and MMKV values after C installation and restart. The real authenticated fixtures were not established. |
| Report parity | FAIL | Native Dashboard regression on the optional legacy flag, despite intact storage. Apostrophe detail succeeds in the candidate probe. |
| Merge readiness | BLOCKED | Resolve report discrepancy and complete mandatory native failure and compatibility gates before owner review. |
| Production readiness | BLOCKED | The three inherited P0 risk groups remain open. |

The required matrix contains 47 cases. The recorded results are 10 PASS, 5 FAIL, 31 BLOCKED and 1 NOT RUN. Supplemental native probe and authorized HTTPS diagnosis appear as evidence for their relevant cases.

## Evidence index

- [Acceptance matrix](acceptance-matrix.tsv) and [evidence manifest](evidence-manifest.tsv)
- [Static validation](static-validation.md) and [TypeScript ledger](typescript-occurrences.tsv)
- [Build and runtime](build-and-runtime.md) and [authentication, offline and isolation](auth-offline-isolation.md)
- [Financial and report parity](financial-report-parity.md) and [upgrade and persistence](upgrade-parity.md)
- [Risk and readiness](risk-and-readiness.md)

A corrective task for the optional Dashboard flag needs owner approval and a new frozen candidate. Re-run both native query paths and their actual UI callers, then exercise the authenticated workflow, pending-queue upgrade and isolated negative scenarios in the matrix. The current evidence branch is `refactor/modular-architecture`. Phase 3.8 covers the evidence commit and branch push. PR, merge and release remain owner decisions.
