# Phase 4.2 — Local Database Core Replacement

## 1. Status, baseline and authorization

- Phase 4.2.0: owner-approved architecture and engineering rules; documentation only.
- Base: dev at `996ce95319aa54824b61ef278052b0a4ab734faa`; branch `refactor/local-database-core`. At branch creation, dev and refactor/firebase-core had the same HEAD. Continue phases 4.2.1–4.2.6 on this branch, with reviewable English Conventional Commits. No automatic merge or release.
- React Native 0.88.1, React 19.3.0, Yarn 3.6.4, RNFirebase app/auth/database 27.2.0 and existing manually managed native projects are the baseline. Confirm lockfiles and actual environment before implementation.
- Owner authorizes replacing WatermelonDB with SQLite via OP-SQLite and Drizzle ORM, using Drizzle Kit migration tooling. The owner subsequently approves exact Drizzle v1 RC candidates and official OP-SQLite adapter per [4.2.1 RC addendum](compatibility-rc-addendum.md), superseding stable-only selection for Drizzle. This supersedes the earlier deferral only for this scoped replacement.
- iOS is the current native integration and acceptance target. Android native integration/validation and Expo remain deferred; shared dependency and JS changes may affect Android. Do not claim Android compatibility or change Android native configuration in this phase without separate approval.
- Previous phase closure is not production approval. Preserve historical validation evidence, inherited P0 risks and unresolved native gates.

## 2. Scope and architecture

Replace local persistence only. Keep functional-first infrastructure, Repository + Data Mapper + Adapter patterns, existing module ownership and local-first product direction. No generic ORM/repository framework, DI container, speculative provider abstraction or duplicate database implementation after cutover.

```text
Screens / Hooks
    -> Business Services / App Workflows
        -> Local Repositories -> Local Database Core -> Drizzle ORM
                                                    -> OP-SQLite -> SQLite
        -> Remote Repositories -> Firebase Core -> Firebase RTDB
```

Local repositories remain responsible for local data access; remote repositories remain responsible for cloud access. Normal screen reads remain local. Preserve existing remote bootstrap, mutation and queue-fallback behavior and sequencing. Do not silently introduce remote-on-read, a new sync engine, outbox dispatch, reactive query layer or new offline success policy.

Core owns connection lifecycle, readiness, physical schema, migration execution, transaction primitives, technical cleanup and database errors. Module-owned repositories own domain SQL, CRUD, mapping and domain contracts; services/workflows own business rules and orchestration. Keep Core independent of App, modules and UI.

Driver independence is limited to the SQLite driver boundary: only Database Core may import OP-SQLite or driver-specific types. Local repositories and necessary App persistence/bootstrap boundaries may use the Core's typed Drizzle client, schemas and Drizzle query expressions. Drizzle is an intentional persistence dependency; do not hide all ORM operations behind a homemade ORM. No Drizzle query builders, driver handles or persistence-specific objects escape the data-access boundary into services, hooks, stores or screens. Necessary existing App persistence consumers are transitional narrow exceptions, not authorization for new direct DB reads in UI.

## 3. Target layout and responsibilities

Create only files with distinct responsibilities; consolidate small files where justified.

| Path under src/core/database/ | Responsibility |
| --- | --- |
| drivers/op-sqlite.driver.ts | Native connection creation, driver-specific integration and close; no business behavior |
| client/database.client.ts | Construct and expose typed Drizzle client using the selected driver; no import-time uncontrolled initialization |
| client/database.config.ts | New local database identity/path and reviewed SQLite pragmas; no private identifiers in diagnostics |
| client/database.lifecycle.ts | Deterministic open, migrate, ready and close; concurrent initialization, failure and recovery state |
| schema/account.schema.ts | Account table and inferred select/insert row types |
| schema/balance.schema.ts | Balance table and inferred row types |
| schema/transaction.schema.ts | Finance transaction table and inferred row types |
| schema/category.schema.ts | Transaction category table and inferred row types |
| schema/bank.schema.ts | Bank table and inferred row types |
| schema/contact.schema.ts | Contact table and inferred row types |
| schema/sync-queue.schema.ts | Existing sync queue table and inferred row types; preserve action values |
| schema/index.ts | Explicit schema registry / exports |
| migrations/migration.runner.ts | Execute checked-in generated migrations during initialization, verify history, surface failures safely |
| migrations/generated/ | Versioned SQL, Drizzle journal, snapshots and runtime migration bundle as required by verified stable adapter |
| operations/database.transaction.ts | Explicit transaction context and verified commit/rollback semantics; avoid redundant wrappers if official adapter suffices |
| operations/database.cleanup.ts | Authorized technical cleanup of active DB; no logout or ownership policy |
| shared/database.constants.ts | Stable table identifiers and DB constants |
| shared/database.types.ts | Narrow technical contracts, lifecycle/transaction types where justified |
| shared/database.error.ts | DatabaseError and normalization of unknown failures |
| __tests__/ | Core unit, integration and parity tests with synthetic fixtures |
| index.ts | Explicit supported public entry points |

Root `drizzle.config.ts`: Drizzle Kit schema and generation configuration. Keep schema/migration source-of-truth unambiguous; generated output and bundle integration must be reproducible.

## 4. Schema, migration and data preservation

- New DB starts at logical schema version 1, with seven existing business tables: account, finance_transaction, balance, transaction_category, bank, contact, sync_queue. Migration metadata tables may be added by tooling. Keep existing names, columns and data semantics where consumed; any justified technical representation changes require documented equivalence.
- Preserve text identifiers (including remote/bootstrap supplied IDs), relationships, serialized enum values, defaults, nullability, dates/timestamps, boolean/number conversion, currency/amount precision, ordering/tie-breakers, deletion predicates, and existing Firebase wire payloads. Do not convert monetary values to integer units or change financial rules merely because an ORM supports it.
- Inspect each schema/model mismatch and actual usage. Do not copy invalid decorators or invent userId/_balanceId columns. Use inferred persistence types and explicit mappings to stable domain DTOs.
- Retain _status/_changed and other compatibility fields if existing filters, payload conversion or sync semantics require them. Document soft/hard delete behavior, ID generation, timestamps, raw SQL row mapping and old _raw consumers. Remove ORM-specific model access without silently changing serialized contracts.
- Use Drizzle Kit to generate committed, reviewed migration SQL. Core owns runtime migration lifecycle, failure handling and readiness; prefer supported Drizzle migrator only if exact installed version supports the required semantics. Use a single authoritative migration history; no independent unsynchronized version counter. Verify first install, restart, upgrade fixture, interrupted/failing migration, unsupported newer schema and rollback. Never mark ready on migration failure or destructive reset as recovery.
- Owner explicitly waives transferring existing WatermelonDB data into the new DB because the app is in development. Use a distinct new database file; leave old DB files untouched. Existing unsynced records are NOT transferred and may be unavailable in the new app. This is a development-only cutover, not an upgrade path for real user data. No automatic deletion, copying of live WAL files, cloud reset or silent fallback to old DB.
- IMPORTANT: persisted auth/localData and settings ownership markers may outlive the old database. Verify same-UID fresh-new-file bootstrap, existing markers and restart. Never treat a new empty database as hydrated merely because old readiness was persisted, never mix owners, and never clear MMKV/Keychain or sign out as a shortcut. Any required narrow readiness compatibility adjustment must preserve identity policy and be documented/tested; escalate material policy changes.

## 5. Operations and errors

- Prefer type-safe Drizzle CRUD; complex reports may use parameterized raw SQL with verified result shapes. Bind all values and use fixed/allowlisted identifiers. Preserve LIKE matching semantics, date/time boundaries, NULL versus zero/false, deleted-row exclusion and deterministic ordering.
- Provide explicit transaction primitives with real SQLite rollback verified against the exact OP-SQLite/Drizzle adapter. All statements must use the correct transaction context; do not assume async callbacks, nested transactions, batches or unrelated operations share a transaction. No network calls in local transactions, no unawaited writes, and no claim of multi-service atomicity from a DB wrapper alone.
- Preserve current business transaction sequencing except necessary equivalent persistence implementation. Do not silently fix inherited multi-step financial atomicity, logout pending-queue deletion or partial-cleanup recovery risks. Record separate owner-approved corrective scopes; prioritize before release. New regressions are blockers.
- DatabaseError: scoped technical error with meaningful code, safe message, operation context and original cause where supported; unknown narrowing, no redundant wrapping. Genuine absence differs from failed reads. Preserve existing consumer outcome semantics at their boundaries; new technical errors must not leak into UI. No BaseError/global Result/ErrorMapper/logger rollout before Phase 4.5.
- Infrastructure does not navigate, toast, sign out, retry uncertain financial writes or decide destructive recovery. Sanitize diagnostics, no UID/private paths/financial payloads. Cleanup policy remains App-owned; use verified transaction semantics for technical cleanup without changing what existing authorized cleanup means.

## 6. Required consumer changes and protected behavior

| Area | Allowed replacement |
| --- | --- |
| Account, Balance, Transaction, Category, Bank, Contact | Local repository persistence/query implementation, plain record mapping, necessary consumers of old model contracts |
| Report | Both existing local query/repository paths; equivalent SQL results, joins, filters, date boundaries and order |
| Core Sync Queue | Replace local persistence only; preserve queue action values, matching, payload encoding, pending behavior and current fallback contracts |
| App bootstrap / initializer | New DB readiness and equivalent seed/import/upsert, explicit IDs, existing record checks and balance initialization |
| Auth session | Necessary readiness/cleanup integration only; preserve UID ownership, sequencing and session recovery policy |
| Other consumers | Remove legacy WatermelonDB imports, types, _raw and SDK operations through minimal equivalent repository/DTO changes |
| Remote repositories / Firebase | No redesign, no SDK upgrade, paths, UID guards, timeout, payload and sync behavior unchanged |

Keep local/remote repository directory layout, exported domain operation names and semantic return/error contracts. No blanket conversion of singleton repositories or UI hooks, navigation changes, new refresh mechanism, calculation changes or business module redesign. Necessary compatibility changes are not permission to change domain behavior. If parity and safe replacement conflict, report the blocker and seek a separately scoped owner decision.

## 7. Implementation phases

| Phase | Deliverable |
| --- | --- |
| 4.2.0 | Specification and engineering rules (this document) |
| 4.2.1 | Compatibility audit/spike: exact published stable OP-SQLite and owner-approved Drizzle ORM/Kit RC versions/peers, RN 0.88.1, iOS dynamic framework/SPM coexistence, adapter transaction and migration support, reproducible native build |
| 4.2.2 | Core driver, client, lifecycle, DatabaseError and transaction primitives |
| 4.2.3 | Seven-table Drizzle schema, versioned migration tooling and runtime execution |
| 4.2.4 | Required repository, bootstrap, session and consumer replacement preserving behavior |
| 4.2.5 | Remove WatermelonDB models, dependencies, patch, obsolete sample sync and unused native/Babel configuration only after consumer scan; retain unrelated integrations |
| 4.2.6 | Regression tests, native iOS build/runtime, persistence, migration and financial parity evidence |

Do not install or pin speculative dependency versions in 4.2.0. Verify published exact releases (stable OP-SQLite and owner-approved Drizzle RC) and exact integration at 4.2.1. No broad RN, Hermes, Expo, Firebase, MMKV or Nitro upgrades as a workaround. Do not remove lockfiles; update deliberately with Yarn and native tooling. Do not modify android/ in the current scope.

## 8. Definition of done and validation

Before implementation freeze a tested baseline and record diagnostic identities (not only counts), fixture and native configuration. Maintain a sanitized execution checkpoint, implementation report and validation matrix with exact SHA, commands, outcomes, evidence and blockers. Required gates:

- Reproducible dependency install and generated migration artifacts; verify actual selected package exports, adapter compatibility, lockfiles, native linkage and Metro bundling. Preserve Phase 4.1 Firebase/SPM configuration.
- Jest existing and new tests; TypeScript differential diagnostics, lint where operational, architecture scanner and SDK/import/legacy model scan. No new errors or suppressed checks. Zero active WatermelonDB imports/dependencies/resolutions/patches and no live legacy implementation at completion; historical docs/evidence may retain references.
- Real DB on iOS: fresh initialization, restart persistence, migration history and rollback/failure tests, actual transaction commit/rollback and failure injection, parameter binding, cleanup failure and ownership/readiness scenarios. Mock tests alone are insufficient.
- Synthetic financial parity across account CRUD, balance/recalculation, transaction create/edit/delete/transfer, fees, debt, report aggregation, equal timestamps, backdated entries, nullable exclusions, ordering and empty results; preserve Phase 3.8-C1 dashboard fix. Preserve existing remote payload/action/ID and queue semantics with contract tests; separately report inherited correctness gaps. Parity is not proof of correctness.
- Verify bootstrap with legacy persisted readiness marker and empty new DB, same UID restart and cross-UID isolation, logout behavior, offline behavior and Firebase auth/database regression. Only use authorized disposable accounts and synthetic cloud data; no destructive live writes. Distinguish native runtime checks from static/mocked evidence.
- Debug/Release iOS simulator builds and app launch, Metro/Hermes, authorized device/signing tests where feasible. Report unexecuted native/account gates accurately. Android deferred; do not claim both platforms supported.
- Review exact diff, no unrelated changes, no secrets, no automatic PR/merge/release. Required gates not run or failed remain open unless owner explicitly changes scope; waiver is not a pass.

## 9. Out of scope

Reactive queries, watch/subscription hooks, caching/invalidation redesign, custom sync engine (Phase 4.7), new cloud providers, global error/logging foundation (Phase 4.5), Storage/HTTP refactors, business architecture/financial algorithm changes, index optimization, new product features, legacy WatermelonDB data transfer, production deployment, Android native integration and Expo. Revisit reactive behavior in individual business refactors. Retain existing manual fetch/refresh behavior for this phase.

## 10. Evidence and follow-up

Use the [Phase 3.7 risk register](../phase-3.7/technical-debt.md), [Phase 3.8 evidence](../phase-3.8/report.md), [C1 parity addendum](../phase-3.8/c1/report.md) and [Phase 4.1 scope addendum](../phase-4.1/scope-addendum.md) as historical context. Re-scan current baseline rather than relying on historical import counts. Phase 4.2.0 authorizes design only; no install, schema creation, data access or runtime validation has been performed in this step.
