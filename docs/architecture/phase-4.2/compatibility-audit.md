# Phase 4.2.1 — OP-SQLite and Drizzle compatibility audit

Date: 2026-12-10. Baseline: `f84902cfe2fc165ac36d220ba1abc9cb903446ac` on `refactor/local-database-core`.
Scope: static audit only; no dependency installation, package pin, application modification or database access. Native compatibility spike remains a mandatory open gate. Status: **direct stable adapter BLOCKED; alternative integration proposed for verification**.

## Baseline (verified from tracked files)

- RN 0.88.1, React 19.3.0, Yarn 3.6.4; RNFirebase app/auth/database exact 27.2.0 in package.json, yarn.lock and Podfile.lock. Firebase Apple SDK 13.1.1 in Package.resolved (revision dc6dfd442b1f3ec215ed62b8beb2623ffab010d6).
- Podfile uses RCT_NEW_ARCH_ENABLED=1, dynamic frameworks, modular headers and deployment target max(16.4, RN minimum). Keep existing RNFirebase SPM integration and Hermes. Phase 4.1 report records simulator Debug/Release and runtime success at 30649da; inherited 140 TS diagnostics and blocked ESLint. That is historical evidence, not a new run. Physical signing and native denied-read fixture remain open; Android deferred.
- WatermelonDB 0.28.0 patched, simdjson 3.9.4. Podfile explicitly links hermesvm on WatermelonDB target under dynamic linkage, explicitly declares simdjson. Babel has legacy decorators plugin and model-specific transform override. Metro preserves SVG transformer and SVG extensions. Remove legacy-specific settings only after no active consumers remain (4.2.5).
- Schema version 1, seven tables, 81 declared application columns (not including Watermelon implicit fields). No legacy data transfer required per spec; distinct DB file, preserve original files.

## Candidate versions and provenance

| Package | Stable candidate | Evidence | Limit |
| --- | --- | --- | --- |
| @op-engineering/op-sqlite | 19.0.7 | [npm](https://www.npmjs.com/package/@op-engineering/op-sqlite), [release 2026-12-03](https://github.com/OP-Engineering/op-sqlite/releases/tag/19.0.7), [tag manifest](https://github.com/OP-Engineering/op-sqlite/blob/19.0.7/package.json) | Source manifest version is release placeholder 0.0.0; verify actual tarball |
| drizzle-orm | 0.45.4 | [npm versions](https://www.npmjs.com/package/drizzle-orm?activeTab=versions), [tag manifest](https://github.com/drizzle-team/drizzle-orm/blob/0.45.4/drizzle-orm/package.json) | Direct adapter has blocking incompatibilities below |
| drizzle-kit | 0.31.11 | [npm versions](https://www.npmjs.com/package/drizzle-kit?activeTab=versions), [tag manifest](https://github.com/drizzle-team/drizzle-orm/blob/drizzle-kit%400.31.11/drizzle-kit/package.json) | Generate/bundle not executed |

OP tag manifest declares react/react-native wildcard peers, optional sqlite-wasm peer, codegen OPSQLiteSpec; development RN 0.87.0 is not evidence for RN 0.88.1. Drizzle ORM peer OP-SQLite >=2 is optional; its development dependency is ^2.0.16. Broad peer acceptance is not evidence of API/transaction compatibility. Kit manifest lists esbuild, tsx, brocli and esm-loader and CLI bin.cjs. No need for Expo, Node SQLite driver, WASM or server package in the native app.

Registry DNS lookup from the available Linux container failed (curl exit 6); npm web metadata and GitHub tagged source were inspected, not downloaded npm tarballs or installed declarations. No Xcode in this Linux environment. Exact dist-tags, integrity, package contents, install and peer diagnostics must be verified on the implementation machine. No final pins or native compatibility claim.

## Critical findings

### C01 — P0: stable OP adapter does not await transaction callback

[Drizzle 0.45.4 session.ts L74–110](https://github.com/drizzle-team/drizzle-orm/blob/0.45.4/drizzle-orm/src/op-sqlite/session.ts#L74-L110) constructs a transaction, calls this.run(begin), invokes callback, calls this.run(commit), returns result without awaiting any of those operations. Nested savepoint implementation has the same issue. Its run implementation is async and calls executeAsync. For an async callback the commit can be dispatched before subsequent awaited statements finish, and async rejection escapes the synchronous catch. Awaiting db.transaction at the callsite cannot fix its internal ordering. [SQLiteAsyncDialect L1019–1050](https://github.com/drizzle-team/drizzle-orm/blob/0.45.4/drizzle-orm/src/sqlite-core/dialect.ts#L1019-L1050) performs migrations through an async transaction callback. Therefore the built-in stable OP migrator is affected, including migration journal writes.

### C02 — P0: native API/result shape mismatch

[Stable adapter L133–192](https://github.com/drizzle-team/drizzle-orm/blob/0.45.4/drizzle-orm/src/op-sqlite/session.ts#L133-L192) and [driver](https://github.com/drizzle-team/drizzle-orm/blob/0.45.4/drizzle-orm/src/op-sqlite/driver.ts) expect older OPSQLiteConnection, executeAsync, synchronous execute().rows._array, and executeRawAsync returning ordered row arrays. [OP 19.0.7 index](https://github.com/OP-Engineering/op-sqlite/blob/19.0.7/src/index.ts), [types](https://github.com/OP-Engineering/op-sqlite/blob/19.0.7/src/types.ts) and [functions L129–174](https://github.com/OP-Engineering/op-sqlite/blob/19.0.7/src/functions.ts#L129-L174) expose DB, async execute, executeSync, rows as object arrays, executeRaw returning RawQueryResult with rawRows and columnNames. Deprecated executeAsync and executeRawAsync aliases exist at runtime, but do not restore the old result shape; they are not listed on public DB type. Stable raw all/get may fall back to empty rows; typed select/returning can receive an object instead of arrays. This is a static contract incompatibility, not a measured native failure. Do not cast the DB to the old interface, swallow read errors or accept empty rows as success.

[Drizzle v1.0.0-rc.5 release notes](https://orm.drizzle.team/docs/latest-releases/drizzle-orm-v1rc5) explicitly report fixes for OP transaction async handling and query executors and bump tested OP version to v17. This corroborates both findings, not proof of compatibility of RC with OP 19.0.7. Do not adopt prerelease without owner approval. No downgrade just to satisfy an obsolete adapter.

### C03 — P1: iOS linkage and native packaging

[OP installation conflict guidance](https://op-engineering.github.io/op-sqlite/docs/installation/#use_frameworks) documents use_frameworks conflicts and per-pod static-library workaround. [19.0.7 podspec](https://github.com/OP-Engineering/op-sqlite/blob/19.0.7/op-sqlite.podspec) uses RN min_ios_version_supported, install_modules_dependencies, C++23, pure SQLite by default, optional iosSqlite/system SQLite and optional extra backends. Do not change global dynamic linkage: RNFirebase v27 SPM depends on it. First try exact candidate under existing linkage in isolated spike; if required test upstream per-pod pre_install static_library override only for op-sqlite, with actual linker/runtime checks. This is a hypothesis, not a known-working patch. Check duplicate sqlite symbols/headers, JSI/Hermes, embedded frameworks, FirebaseCore single FIRApp definition, deployment targets, Debug/Release and actual SQLite version/compile options. Coexistence with legacy Watermelon is test-only; if conflict requires removal use disposable worktree/probe only, preserve baseline and do not merge a partial replacement. Do not enable SQLCipher, Turso/libsql, FTS, performanceMode, custom flags or change durability by default; system SQLite fallback requires explicit review.

## Recommended integration candidate (not implemented)

Keep agreed OP-SQLite + Drizzle + Kit. Avoid direct stable drizzle-orm/op-sqlite adapter and its migrator for this pair. Evaluate public drizzle-orm/sqlite-proxy callback adapter **in-process**, not HTTP, no remote database. [Tagged driver](https://github.com/drizzle-team/drizzle-orm/blob/0.45.4/drizzle-orm/src/sqlite-proxy/driver.ts), [session](https://github.com/drizzle-team/drizzle-orm/blob/0.45.4/drizzle-orm/src/sqlite-proxy/session.ts). It accepts SQL, bound parameters and run/all/get/values methods. Source awaits begin/callback/commit/rollback (unlike direct OP adapter). Keep integration and result translation in Core only; repository schema/query builders remain Drizzle. Explicitly test result shapes for all/get/values, empty rows, typed projections, joins/duplicate column names, returning and rows affected. Use ordered native rawRows rather than Object.values on row objects; use a narrow Core native raw query function for existing named-column financial SQL where needed. Do not use unverified raw all/get casts or depend on undocumented internals.

Transaction isolation is still not automatic: OP [functions.ts L45–123, L185–275](https://github.com/OP-Engineering/op-sqlite/blob/19.0.7/src/functions.ts) queues native transaction/batch helpers and awaits callback, but ordinary direct execute calls are not covered by that JS queue. Design a single Core-owned exclusive operation gate (including reads, writes and close/migration) and a scoped executor, not a mutex acquired again inside a transaction. Prefer verified native transaction boundary using the same handle, with Drizzle proxy statements routed only to that scoped connection and awaited, or verified async proxy transaction under exclusive gate. Do not stack two BEGIN mechanisms, expose global handle or allow other commands into an open transaction. Reject unsupported nested transactions initially; test expired scope, callback failure after await, constraint failures, rollback, concurrent unrelated read/write, close race, and unknown commit state. Do not replay on ambiguous commit. Keep original cause on rollback failure. If this route needs unsupported API or fails gates, stop before consumer replacement; alternatives are separately approved RC/fixed stable, or reviewed narrow reproducible upstream patch. No full custom ORM.

## Migration tooling and mobile bundling

Use Drizzle Kit reviewed generated SQL and snapshots. [OP guide](https://orm.drizzle.team/docs/sqlite/connect-op-sqlite) currently uses RC examples; verify stable 0.31.11 generation with dialect sqlite, driver expo (bundling configuration name, not dependency on Expo), schema registry and generated output. Official bundling example uses inline-import for .sql and Metro sourceExts; verify exact stable generated format, preserve existing SVG transformer and Babel plugin ordering (worklets last), avoid importing Node filesystem code or CLI into native runtime. Prefer Core-owned imperative runner consuming bundled SQL/journal, not a React useMigrations hook or unsafe direct adapter migrator. Stable proxy migrator reads migration files through filesystem-oriented readMigrationFiles; do not assume usable on device. Validate journal order and migration content integrity, reject unknown/newer history, apply reviewed statements and corresponding history rows atomically through verified transaction/batch semantics. One authoritative history; do not introduce independent version counter. Never split on arbitrary semicolons; honor generated statement boundaries. Test fresh v1, restart no reapply, v2 fixture, injected invalid statement (DDL and history rollback), interrupted startup, unsupported future version, missing migration and modified history. Fail closed and do not drop DB.

## Consumer and data integrity constraints

Current initialize-app-data.ts scans all seven tables only when required by App workflow. auth-session.ts prepare() trusts persisted localData.isReady for same UID and may skip bootstrap; restoreCategoryMapping() trusts existing cached mappings. New distinct empty database needs verified readiness tied to DB identity, including legitimate empty databases, same-UID initialization and restart, stale mapping and cross-UID protection. Do not infer readiness merely from row count, clear all storage or weaken ownership. Preserve old file untouched and pending-data waiver development-only; do not change cloud data, logout policy or sync behavior.

Preserve schema semantics including text IDs, explicit seed IDs, timestamps milliseconds, nullable flags, REAL/INTEGER affinity as appropriate to existing data, _status/_changed where consumed, raw SQL aliases and order, Firebase payload shape, queue action enums. Explicit mapping of booleans, numeric aggregate results, null versus absent and raw rows; no financial rounding or changed business rules. Parameterize values and allowlist identifiers. Phase 4.2.4 inventory must re-scan current source and cover both report paths and all model/metadata consumers.

## Native spike handoff / stop conditions

On Mac, freeze baseline, record node/Yarn/Xcode/CocoaPods and actual registry versions:
```sh
npm view @op-engineering/op-sqlite@19.0.7 version peerDependencies dist.integrity --json
npm view drizzle-orm@0.45.4 version peerDependencies dist.integrity --json
npm view drizzle-kit@0.31.11 version dependencies dist.integrity --json
npm view @op-engineering/op-sqlite dist-tags --json
npm view drizzle-orm dist-tags --json
npm view drizzle-kit dist-tags --json
```
Inspect packed declarations/JS and lockfile with exact candidates; stop on discrepancy rather than guessing. Isolated worktree/synthetic new DB only. Verify native pod install, SPM lock, Metro/Hermes, Debug/Release simulator launch, actual SQLite open/CRUD/rollback/result mapping/migrations/restart/concurrency. Preserve existing Firebase and MMKV regressions. Capture commands, SHA, outputs, environment and status in validation matrix; no credentials/financial payloads in logs. Compare baseline diagnostics by identity. Do not proceed to full consumer migration until compatibility gates pass. No Android native changes. No PR/merge/release.

See [audit matrix](compatibility-matrix.tsv). Audit records evidence and recommended route, not an implemented adapter or passed spike.
