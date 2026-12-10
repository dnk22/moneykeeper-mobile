# Phase 4.2 execution state

- Branch: `refactor/local-database-core`; frozen baseline: `598111401aa1ff5ea6b56daddfe8804cf3f87f17`.
- Execution environment: Debian 13 x86-64, Node 24.22.3, repository Yarn 3.6.4. No Xcode, CocoaPods, iOS device or production QA credentials used.
- Confirmed package registry and tarball peers, preserved lockfile tooling, and ran the baseline checks before work.
- Next gate after candidate implementation checks: Codex 4.2.6 (native iOS and full regression, on the exact published commit; see `codex-handoff.md`).
- No release, merge, force push, Android validation, legacy data transfer or destructive recovery is approved.

## macOS Phase 4.2.6 checkpoint

- Actual input is `586052e7e932cc37bc14a9d17c4e311ec4381447`, matching the reviewed commit and fetched branch tip. This descends from the approved RC baseline above.
- The native and automated checks use a detached checkout with the same tracked application source. CocoaPods regenerated the existing local `Podfile.lock` byte-for-byte. Local Auth debug edits were kept outside the test and commit scope.
- Current artifact root is under `/tmp/mk426.GS7Tot`. It holds the detached checkout, restricted build/test logs and disposable fixture results. Simulator containers and credentials stay outside Git. The [final report](final-report.md) and [validation matrix](validation-matrix.tsv) describe the delivery and remaining gates.
## Final iOS integration evidence

- Native dependency lock commit `7889baf41f4108ff541db74dc376a1b8b6bea0c5`. Evidence is an independent documentation commit on the same branch.
- Production Debug and Release reached Main. The native CRUD/commit/rollback/restart probe and the real Account/expense smoke passed. Legacy readiness gate passed.
- Core fixture, launch, SQLite and readiness receipts are stored privately. QA writes are complete. The smoke account and expense remain synthetic evidence, and no further writes are needed for normal resumption.
- The remaining inherited lint and production risks and the explicitly deferred validation scope are tracked in the matrix. Owner review precedes Phase 4.3.
