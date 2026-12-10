# Phase 4.2 implementation scope

The owner assigned 4.2.1–4.2.5 to Mít on the existing checkout and assigned 4.2.6 (full regression and native iOS acceptance) to Codex on Mac. Implement against `refactor/local-database-core` starting at `598111401aa1ff5ea6b56daddfe8804cf3f87f17`. The development base is `996ce95319aa54824b61ef278052b0a4ab734faa`.

The original compatibility audit requires a native spike. Under the owner's adjusted sequence, implementation can proceed once the exact published package, public adapter, migration tooling and feasible checks pass. CocoaPods/SPM, Debug/Release simulator, device/JSI and the real native database gates remain **DEFERRED_TO_CODEX**, not passed or waived. The result is a review candidate, not an authorization to merge or release. Do not modify Android, use production Firebase data or perform a legacy import/reset. The existing SQLite file and its sidecars remain untouched.

Use OP-SQLite 19.0.7 and Drizzle ORM/Kit 1.0.0-rc.6. Preserve existing cloud paths/payloads, local-first reads, manual refresh, financial rules and session ownership. Do not change iOS global dynamic linkage, Firebase SPM, Hermes/New Architecture or app identity. Regenerate Podfile.lock using CocoaPods on Mac only; its old entries are not evidence of the final native dependency set.

## 2026-12-10 owner scope update

Phase 4.2.6 is an iOS-only development milestone. The required validation covers production-entry Debug and Release launch, focused OP-SQLite/Drizzle native smoke, authorized app bootstrap and a representative Account/Transaction/Balance flow. The earlier exhaustive parity, upgrade/recovery, identity-switching, logout, sync, performance, Android and Expo checks are deferred by the owner. Existing architecture, data safety constraints and inherited production risks still apply.
