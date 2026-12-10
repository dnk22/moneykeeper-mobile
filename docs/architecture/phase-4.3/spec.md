# Phase 4.3 — Storage Infrastructure Refactoring

Status: owner-approved design and revised validation scope; 4.3.0 only. Date: 2026-12-10.
Owner decision: Mít executes 4.3.1–4.3.5. Unit and regression tests are sufficient for the current development milestone; iOS native smoke/build/runtime validation is deferred to the later business-module refactoring phases, not passed or waived for production.
Baseline: dev `2f514e97e79875111421f31e894bd7b671aac052`; implementation branch: `refactor/storage-core`.
Phase 4.2 reached its iOS development milestone (see [final report](../phase-4.2/final-report.md)). No production acceptance is implied.

## 1. Scope and frozen decisions

Refactor the existing MMKV and Keychain integration only. Preserve RN CLI, React Native 0.88.1, React 19.3.0, Yarn 3.6.4, MMKV 4.3.2, Keychain 10.0.0 (resolved from ^10.0.0), Nitro Modules 0.35.9 and existing patch, Zustand 5.1.0, native MMKVCore 2.4.0, Firebase/OP-SQLite/Drizzle and native configuration. No upgrade or lockfile churn is required. iOS only; Android native files untouched.

- Functional-first: named operations, one lazily created native MMKV instance per JS runtime; no singleton service wrapper class. Classes remain appropriate for scoped errors and real lifecycle needs.
- Keep MMKV synchronous and Keychain asynchronous; no unified generic storage interface, speculative backend, multi-instance partitioning or provider factory.
- Owner chooses static MMKV key (option A); retain effective `process.env.MMKV_ENCRYPTION_KEY` configuration and exact existing key value and storage namespace. No per-install Keychain dependency, rotation, new key, re-encryption, storage migration or asynchronous startup solely for encryption.
- Keep automatic synchronous Zustand hydration, existing allowlists, merge semantics and version 1. Add narrow fail-closed ownership protection and failure diagnostics; no global bootstrap rewrite or new global store.
- No global clearAll public operation. Scoped key removal only; App owns reset and auth policy.
- Keep HTTP token service/DTOs in HTTP; move native Keychain calls to Storage Core. Preserve Firebase SDK credentials/session ownership untouched.

## 2. Static audit findings and disposition

Evidence: tracked source at baseline (not a native execution). Dependency versions checked against package.json, yarn.lock and Podfile.lock. Historical scanner identifies four persisted Zustand stores and HTTP token storage; re-scan current source, including tests and mocks.

| ID | Priority | Evidence | Scope |
| --- | --- | --- | --- |
| ST01 | P1 | core/storage/index.ts exports StorageService.getInstance(), constructor calls createMMKV at import | Lazy functional MMKV API; initialization failures normalized |
| ST02 | P1 | process.env.MMKV_ENCRYPTION_KEY vs Babel react-native-dotenv allowUndefined true; effective key not verified in all builds | Verify configuration without values; retain static strategy, stop on unsafe ambiguity |
| ST03 | P1 | core/http/auth-token-storage.ts imports react-native-keychain directly | Native SDK only in keychain.client.ts |
| ST04 | P1 | setTokens awaits writes but ignores false results; two independent services may diverge | Normalize single-operation result; token-pair policy deferred to 4.4 |
| ST05 | P1 | auth.store.ts default localData null, onRehydrateStorage only logs; AuthSession starts without explicit hydration guard; persist actions may overwrite evidence | Distinguish missing from failure, guard Auth ownership and protect stored bytes |
| ST06 | P2 | storageService.clearAll() exposed despite scoped App reset | Remove after current consumer scan; no global reset |
| ST07 | P2 | zustand.adapter.ts also owns generic record/prototype validators | Move to appropriate shared utility; reuse existing implementation |
| ST08 | P1 | core/http/interceptors.ts lacks await for getAccessToken, getRefreshToken, setTokens and clearTokens; header can contain Promise string | Inherited HTTP issue; record for 4.4, no interceptor redesign here |

Phase 4.2 inherited financial atomicity, tombstones, interrupted cleanup and pending-queue risks remain open; no claim fixed by storage changes.

## 3. Layout and technical API

Paths under src/core/storage/ (create files only with real responsibilities):

| File | Responsibility |
| --- | --- |
| mmkv/mmkv.client.ts | Lazy native initialization, synchronous get/set/remove/contains, result normalization |
| mmkv/mmkv.config.ts | Existing namespace and static key source |
| keychain/keychain.client.ts | Native get/set/reset, async operations and verified SDK return handling |
| keychain/keychain.config.ts | Existing service/username/accessibility configuration, if distinct responsibility |
| adapters/zustand.adapter.ts | StateStorage mapping; hydration/error observation and narrow per-key write protection as needed |
| shared/storage.keys.ts | Existing MMKV key registry; no changed values |
| shared/storage.types.ts | Minimal technical types if justified |
| shared/storage.error.ts | Scoped StorageError and normalization |
| __tests__/ | Focused unit/contract tests |
| index.ts | Explicit public exports; no raw SDK handles |

Suggested named operations (confirm actual types): getItem(key): string | undefined; setItem(key,value): void; removeItem(key): void; containsItem(key): boolean; getSecureItem(key): Promise<string | undefined>; setSecureItem(key,value): Promise<void>; removeSecureItem(key): Promise<void>. Preserve real absence semantics and existing string contracts. Keychain username 'username', service identifiers and default accessibility/security options unchanged. Do not claim token validity merely because a string exists. Keep token-specific policy in HTTP.

Only respective native clients import react-native-mmkv or react-native-keychain in production. Core remains independent of App/modules/UI. Public imports for consumers; narrowly expose Zustand adapter or shared pure validation utility. No import cycles. Native mocks/tests are permitted.

StorageError carries code, safe message, operation and cause; candidate codes INITIALIZATION_FAILED, READ_FAILED, WRITE_FAILED, REMOVE_FAILED, SECURE_STORAGE_UNAVAILABLE (add INVALID_DATA or narrower code only if needed). Narrow unknown errors, do not rewrap a StorageError, never log raw SDK errors or keys, values, tokens, PIN, UIDs, encryption material or internal paths. No toasts, logout, navigation, auto retries or recovery in storage. Missing key/credential differs from rejected read. MMKV operations synchronous throw; Keychain promises reject. Audit the precise native boolean/false return meaning: absent Keychain item or idempotent remove may be normal; failed write/reset must not report success; verify actual API. MMKV contains/getString wrong-type or unreadable cases must not blindly be treated as absence; document limitations of the native API.

## 4. Protected data and encryption

| Storage | Existing identifier |
| --- | --- |
| MMKV instance | money-keeper-storage |
| Zustand settings | moneykeeper:settings |
| Zustand auth | moneykeeper:auth |
| Zustand account metadata | moneykeeper:accounts |
| Zustand category mapping | moneykeeper:categories |
| Legacy key | LEND_BORROW_ID |
| Keychain access service | access_token |
| Keychain refresh service | refresh_token |

Preserve serialized Zustand {state,version} contracts, persisted allowlists, ownerId, localData.userId, isReady, databaseId, cleanupPending, dataCleared and onboarding. Preserve legacy scoped removal at existing reset boundary. Never move financial records or PIN/token/credentials into MMKV. The static key is an owner-approved limited protection strategy, not a secure secret or integrity proof.

4.3.1 verify installed SDK public types, locked API and build configuration source. A prior native report used encrypted MMKV fixture, not proof of every build's effective configuration. Do not print or copy env values, real storage content or secrets. Inspect tracked configuration and test unchanged configuration forwarding with synthetic fixtures. Effective key presence/behavior in native Debug/Release remains DEFERRED_BY_OWNER for later business-module iOS validation. Linux cannot prove iOS effective key. Do not change process.env access to @env or introduce a new fallback unless verified equivalent and separately approved if effective key changes. If a concrete configuration mismatch, unreadable existing file, or unsafe proposed change is discovered, stop the affected change and record blocker; lack of deferred native evidence alone is not a blocker for the unchanged-config source refactor; no automatic unencrypted downgrade, new key, namespace switch, rekey or wipe. Do not claim encryption migration is unnecessary until effective configuration is compatible. No extra dependency.

## 5. Hydration safety (critical)

Automatic synchronous Zustand hydration stays in place, not skipHydration/async global bootstrap. Audit installed Zustand middleware behavior: createJSONStorage parsing, version mismatch, merge validation, callbacks, and set/persist sequencing. Lazy native creation alone does not delay actual hydration. A read error, JSON parse error, unsupported version or malformed critical ownership metadata is not successful empty hydration. A legacy auth record legitimately lacking databaseId is accepted under existing Phase 4.2 ownership rules; invalid provided ID or malformed ownership fields must not be silently treated as trusted absence. Preserve valid owner/cleanup markers exactly; distinguish a valid null localData and genuine missing key. Never treat a failed read as null/default or overwrite original bytes with defaults. The SDK may not expose every wrong-key/corruption failure; do not claim detection beyond verified behavior.

Use a minimal per-key hydration outcome/guard as needed, including success/failure (and pending if observable). Critical auth hydration failure blocks session restoration, login/signup/onboarding/logout/cleanup and Main/data access before those operations mutate metadata or DB. App/AuthProvider/session boundary owns this decision; preserve UI/UX and use existing safe localized feedback/blocked state. Ensure auth event callbacks, initial reset and failure cleanup cannot overwrite/remove the unreadable auth key. Prevent subsequent automatic persist/default writes or clearStorage on failed critical hydration; do not make success claims for skipped writes. Zustand set may mutate memory before persistence fails; ensure critical ownership/readiness transitions do not authorize DB access after failed persistence. Test these actual paths, not only callback logs. Only release guard after verified valid hydration/approved recovery, no automatic destructive repair. Scope narrow; if safe guard requires material auth policy changes, stop and surface decision. Noncritical preferences may fall back to safe in-memory defaults without silently destroying corrupted bytes; preserve existing explicit scoped reset policy when ownership is verified. No automatic logout or global MMKV reset. No new persisted hydration state or security store. Full Auth lifecycle/recovery redesign deferred to 4.6.

## 6. Consumer migration

Four Zustand stores (auth/settings/account/category), settings utils, reset-user-state and their tests/mocks: update imports, preserve semantics and serialization. HTTP auth-token-storage: call Storage Core secure functions while keeping service/API shape and async behavior; no unrelated interceptor changes, token-pair migration, token refresh or signout policy. Only minimal App guard for hydration safety above. No changes to Firebase/Database/financial logic or UI redesign. Record other findings, including ST08, in handoff. Scan all actual consumers before removing old exports/paths; no blanket repo refactor.

## 7. Roadmap and ownership

| Phase | Deliverable | Owner |
| --- | --- | --- |
| 4.3.0 | Specification and rules | ChatGPT |
| 4.3.1 | Locked SDK/config compatibility verification | Mít |
| 4.3.2 | MMKV Core | Mít |
| 4.3.3 | Keychain Core | Mít |
| 4.3.4 | Zustand adapter and consumer migration, hydration safety | Mít |
| 4.3.5 | Cleanup, unit and regression validation | Mít |

Mít owns implementation and final development-milestone validation through 4.3.5. No separate Codex task in Phase 4.3. Run unit and existing automated regression tests; retain lightweight differential TypeScript and architecture checks as engineering safeguards, not additional native testing. Do not build iOS, run CocoaPods/SPM, Metro/Hermes production bundling, simulators or device smoke as acceptance gates in this phase. Record native gates DEFERRED_BY_OWNER for later business-module refactoring. Preserve configuration and stop on concrete unsafe regressions. No broad manual business regression effort, dependency upgrades, Android/native churn, PR, merge or release. Use branch already created; commit and push only scoped changes after review.

## 8. Development milestone acceptance

Freeze baseline and compare diagnostics by identity; inherited 108 TS errors and ESLint tooling blocker per Phase 4.2 report are historical, re-run on actual checkout. Existing Jest regression suite, targeted storage/hydration/ownership unit tests and SDK result/error contract tests. Immutable install if needed, differential TypeScript, existing scanner and lint where operational are lightweight checks; do not expand this into a native validation task. Verify lazy init once, no native handle leak, missing vs failure, false result handling, scoped reset, malformed/unsupported critical auth persistence and subsequent write protection, same-UID data continuity, no implicit overwrite/cleanup on failure. Preserve legacy fixture keys and version, use synthetic data only. Review no SDK imports outside owners, no global clearAll, no private data in logs, no unrelated diff. Native Debug/Release build/launch, effective existing MMKV encryption configuration and real persistence after cold restart, native Keychain CRUD and app login/bootstrap/DB readiness smoke are DEFERRED_BY_OWNER until later business-module iOS testing. Do not run these checks now. Keep a concise native follow-up register so they are not lost. Mock and unit tests do not prove native behavior. No real tokens/records or production writes. No claim of production-ready security or exhaustive business validation.

Record exact SHA, commands, result/evidence, blockers, open technical debt and deferred native follow-up under docs/architecture/phase-4.3/. Use approved engineering rules. This design commit does not install dependencies, run tests or change app source.
