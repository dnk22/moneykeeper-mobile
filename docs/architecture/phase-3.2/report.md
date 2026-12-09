# Phase 3.2 implementation report

**Gate: PARTIAL.** The structural migration, fresh iOS Release build, actual sign-in screen and isolated native storage checks passed. Authenticated Firebase runtime requires an authorized synthetic session and remains open from Phases 3.0 and 3.1.

## Starting point

- Branch `refactor/modular-architecture`, reviewed local and fetched origin HEAD `624db98ccb8e63d953ca24ea10d4f0c0e04abcfb`.
- Phase 3.0 audit commit `7b5d4db0906e0225db30872dbf0512d8f2792d1f` is in the ancestry. Fetched `origin/dev` was `2861498d23df67400fb785e979813e38ed847e14`. The tracked working tree was clean before implementation.
- Reviewed 3.0 inventory, dependency/configuration audit, database contract and validation plan, and 3.1 migration, diagnostics, cycles and validation artifacts. Both audit directories remain byte-identical. The two owner briefs remain untracked.

## Changes and ownership

| Before | After | Count |
| --- | --- | ---: |
| `src/database/{index.ts,constants.ts,models/,schema/,migrations/}` | `src/core/database/` | 12 |
| `src/database/{querying/syncQueue.ts,sync/index.ts}` | `src/core/sync/{repositories/local/sync-queue.repository.ts,sample-sync.ts}` | 2 |
| `src/services/storage/` | `src/core/storage/` | 3 |
| `src/services/firebase/{config.ts,types.ts,read-session-data.ts,demo}` | `src/core/firebase/` | 4 |
| Notifee service, separately implemented Notifee functions and inactive Firebase notification placeholder | `src/core/notifications/{notifee.service.ts,notifee-functions.ts,notification.remote.ts}` | 3 |
| `src/share/requestPermission/index.ts` | `src/core/permissions/index.ts` | 1 |
| Keychain helper, two HTTP constants files, Axios types and extensionless demo | `src/core/http/{auth-token-storage.ts,api.constants.ts,messages.constants.ts,types.ts,demo}` | 5 |
| `src/utils/types/env.d.ts` | `src/core/types/env.d.ts` | 1 |
| `TResponse` in legacy mixed request types | `src/core/types/response.types.ts` | 1 symbol |

There are 31 physical moves and 105 import or symbol retargets counted by the relocation inventory. Git recognizes all 31 renames. The Core queue path adopts the approved 3.2 grouping under `repositories/local`. The generic response type is exact. Business request types stay in the mixed legacy file. No compatibility shims were added. Only the WatermelonDB matcher in Babel and the declaration root in TypeScript required configuration edits.

The remaining business queries, `database/types.ts`, the seven Zustand stores, credit-card reminders and existing 3.1 UI stay under their assigned owners. The coupled Firebase auth/database/user/app-settings cluster, associated Firebase DB queries, and session/provider/bootstrap flows remain legacy through Phase 3.6. The Axios config/interceptors/index chain remains legacy through 3.6 because redirect handling imports navigation at runtime. Both mobile integration surfaces and their test assertions remain intact. [Migration delta](migration-delta.tsv) records exact paths and consumers. [Dependency audit](dependency-audit.md) records alias decisions and confirms three existing SCCs and zero local Core reverse dependencies.

A source normalization check covered 79 before/after file pairs, allowing only module specifier changes, the two mixed import splits and the intentional re-export changes, plus the separately verified exact type extraction. The test cases and snapshot assertions were preserved. Schema, model, Firebase path and timeout definitions, Keychain behavior, permission and notification implementations, dependency files, patches, native projects, and assets preserve source parity. [Database and persistence parity](database-persistence-parity.md) details the native checks.

## Validation

Toolchain: Node 22.22.2, Yarn 3.6.4, Xcode 27.2, iOS 26.2 Simulator, arm64. CocoaPods installation matches the committed lockfile.

| Command or scope | Result |
| --- | --- |
| `cmp ios/Podfile.lock ios/Pods/Manifest.lock` | Exit 0. |
| `yarn tsc --noEmit --pretty false` | Exit 2 both times. Phase 3.0 reported 164 diagnostics and 3.1 eliminated the SVG import error. All 163 reviewed 3.1 diagnostics reconcile with 3.2 by code, mapped path, source expression, diagnostic and occurrence. 139 retained, 21 moved, and 3 equivalent truncated SVG union messages with different display ordering. Zero added or resolved in 3.2. |
| `yarn test --runInBand --watchman=false --json --outputFile <temp>` | Exit 0 before and after, 7 suites and 48 passing tests. All before and after test names and outcomes match. Native queue and persistence evidence covers the sensitive move without introducing new mock cases. |
| `yarn eslint src` | Exit 2 before and after. Existing config references missing `eslint-plugin-jsx-a11y`. |
| Staged import graph and Babel model transform | Exit 0. 2,407 edges, only the existing `SettingsStack -> ./CommonStack` unresolved, no case mismatch or new cycles. Seven Babel model outputs match the baseline with module paths normalized. |
| Metro production iOS bundle | Exit 0. Metro reports 117 copied asset entries. All 115 distinct output files match 3.1 by path and bytes. All 195 tracked assets are unchanged. |
| Fresh iOS Simulator Release build | Exit 0, Xcode `BUILD SUCCEEDED`, 4 minutes 10 seconds. Newly built from a fresh temporary DerivedData directory. Hermes bytecode v99 present in the product and matched after install. |
| Actual Release app on fresh QA simulator | Exit 0 on install and launch. The Vietnamese sign-in form rendered, including email and password controls. |
| Native isolated storage fixture | Exit 0. Real JSI, 7 models, reactive CRUD, seed batch, queue upsert/JSON and four hydrated MMKV stores. SQLite integrity, schema and logical rows matched across restart, in-place upgrade and another restart. Both native encrypted MMKV files matched byte-for-byte. |
| Authenticated runtime | NOT RUN. No authorized synthetic Firebase session. Sign-in, data restoration, account and transaction flows and logout require owner review. |
| Debug build, Keychain refresh and notification delivery or OS permission prompt checks | NOT RUN. Core storage was exercised on the required fresh Release. HTTP/keychain and native permission/wrapper changes were limited to moving existing code and imports. |
| Android | Outside this phase's approved validation scope. |

```sh
QA=/tmp/moneykeeper-phase32
mkdir -p "$QA/assets"
yarn react-native bundle --platform ios --dev false --entry-file index.js \
  --unstable-transform-profile hermes-stable --bundle-output "$QA/main.jsbundle" \
  --assets-dest "$QA/assets"
xcodebuild -workspace ios/moneykeeper.xcworkspace -scheme moneykeeper \
  -configuration Release -sdk iphonesimulator \
  -destination 'generic/platform=iOS Simulator' -derivedDataPath "$QA/derived" \
  ARCHS=arm64 CODE_SIGNING_ALLOWED=NO build
```

The Release product is under `/tmp/moneykeeper-phase32/derived/Build/Products/Release-iphonesimulator/moneykeeper.app`. [TypeScript delta](typescript-delta.tsv) contains the per-diagnostic comparison.

## Risks and review

The known account status fallback still enqueues with `TRANSACTIONS` as table name. The legacy `BalanceModel` also has a decorated `_balanceId` property that has no column in the baseline schema. Both were outside the structural scope. The native fixture covers the exercised read/write and persistence paths with isolated records. Before later auth and financial refactors, review this partial gate and exercise post-login restoration, scoped state and a safe workflow using authorized synthetic Firebase data. Broader financial characterization and the full update acceptance fixture remain later gates.
