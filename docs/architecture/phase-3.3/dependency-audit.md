# Phase 3.3 dependency review

Parent: `cf1536f7dfce2468685649bfa215b9cfd7c6cb50`.

The connector-side review scanned literal local import/export/require/Jest references of 117 new/changed blob contents and reused Phase 3.2 AST edges for 344 unchanged source blobs. Paths were resolved against the exact staged Git tree with iOS/native extension and directory-index candidates. [Static reference table](static-import-check.tsv) contains 1,739 rows. The table is not the full AST graph and its counts are not comparable to the prior total of 2,407 edges including packages.

| Check | Observation |
| --- | --- |
| Missing local target | Only known `src/navigation/stacks/SettingsStack.tsx:7 -> ./CommonStack`. |
| Core reverse edges | None detected. |
| UI reverse edges | None detected into business/application/legacy code. |
| CategoryContext R1 | Removed in conservative graph: navigator imports module context and screen consumers share its instance without importing navigator. |
| Firebase R2 | Existing candidate SCC: settings remote repository -> legacy database -> legacy auth -> settings remote repository; user profile also belongs to the same SCC. Deferred to 3.6. |
| Account type T1 | Legacy type-only association between account enum and database types remains for 3.4. |

Remaining module dependencies on legacy navigation contracts, auth store/provider and Firebase database service are deliberately transitional, not permission to introduce new Core reverse dependencies. Category's transaction-enum-dependent mapping remains legacy until the financial phase.

The local AST scan and TypeScript/Jest/Metro validation are required to confirm results. Run the previous scanner from the actual checked-out Phase 3.3 commit (use a fresh output directory; do not overwrite Phase 3.2 evidence). Static classification for new paths is conservative and does not guarantee Babel/Metro runtime elision.
