# Phase 3.6 · Auth, Onboarding and App Composition

## Implementation

Branch: `refactor/modular-architecture`. Baseline: `8e944cb2491b1d8d46e11c57e11b7e1c58dbe806`, including both Phase 3.5 report fixes. No PR, merge, or Phase 3.7 work. Details and exact changes are in the [migration delta](migration-delta.tsv) and [dependency audit](dependency-audit.md).

- **Auth and Firebase:** Auth screens, Zustand store, profile and normalization are owned by `modules/auth`. SDK primitives live in `core/firebase`; the auth service retains the login UID checks around profile loading and the signup credential, display name, profile and settings write sequence. No Firebase path, payload, timeout setting, or SDK configuration was changed. The Auth store is byte-identical: MMKV namespace/key, version 1, hydration, partialization, ownership and cleanup markers are preserved.
- **Onboarding and session:** The existing welcome → theme → notification information → completion order is unchanged. DateConfig remains present but inactive. `useAuth` now resolves from a consumer contract, independent of the provider and workflow implementations. AuthSession still serializes operations, rejects stale identities, prevents early Main access and gates cleanup on verified ownership. The completion path still saves settings, marks onboarding, then prepares local data before Main.
- **Bootstrap and App store:** Initialization moves under `app/bootstrap` with bank → category → account/transaction/balance → settings/debt mapping ordering and guards intact. Bank reads already lived in the Phase 3.3 Bank repository and are reused, rather than extracted twice. Loading and scoped user reset move to `app/store`. Existing settings reset ordering and runtime/persisted ownership distinctions are retained.
- **Navigation and shell:** The AppRegistry name, provider nesting, single navigation ref, routes, params, initial routes, stacks/tabs and shared registry/options are unchanged. The pre-existing draft linking configuration and unregistered modal helper were moved but not activated. The stale unused Settings `CommonStack` import was removed.
- **HTTP:** Axios retry count/delay, token handling and response contracts are unchanged. App registers a narrow callback; on refresh failure it uses the existing navigation helper, which checks the true container ref readiness. This corrects the old reference to a nonexistent `NavigationService.isReady()` method without bringing the dormant Axios client into startup. No legacy token or retry policy was redesigned.

WatermelonDB schema/version and migrations, native projects, Firebase config, MMKV storage infrastructure, dependencies, lockfiles, engineering rules and the Phase 3.5 report implementations/tests were not changed.

## Validation

Node 24.22.3, repository Yarn 3.6.4, RN 0.88.1, TypeScript 5.9.3. Tests used synthetic data or SDK/native mocks; no real financial records or Firebase accounts were touched.

| Check | Result | Evidence |
| --- | --- | --- |
| `TZ=Asia/Ho_Chi_Minh yarn test --runInBand --watchman=false` | PASS | 121/121 tests, 19 suites; baseline 81/81 in 13. |
| `yarn tsc --noEmit --pretty false` | FAIL, no regression | 161 → 156 diagnostics. 153 matched after relocation, 3 were the same icon errors with reordered printed union members, 5 were resolved, 0 added. See [diagnostic delta](typescript-delta.tsv). |
| `yarn eslint src` | BLOCKED on both | `eslint-plugin-jsx-a11y` is missing under the existing configuration. No changes to dependencies or lint rules. |
| Import/SCC scan and scoped diff | PASS | No unresolved local imports or cycles, and no reverse Core or shared UI imports. Protected paths unchanged. |
| Production Metro iOS bundle and Linux Hermes compilation | PASS | Real `index.js` release bundle and optimized bytecode generation. This is not a native iOS build or app launch. |
| Inherited Phase 3.5 report checks | PASS on synthetic SQLite fixture | 48 successful query cases across both real query paths, including Dashboard exclusion and apostrophe-name detail; 38 unrelated cases unchanged against the pre-fix snapshot. This is not WatermelonDB JSI parity. |
| iOS Release build | BLOCKED | `xcodebuild` is not installed on this Linux computer. |
| Authenticated iOS runtime, restart and native report parity | NOT RUN | Requires macOS/Xcode, an isolated simulator and authorized synthetic accounts. |

New characterization covers three layers:

- Auth provider dependencies and session logic: login/profile and signup failure at individual provisioning steps; duplicate and stale callbacks; same-UID offline readiness, bootstrap timeout, failed sign-out and retry; guarded ownership, partial cleanup, onboarding settings/profile failures and Main routing. The old implementation was replayed with the new characterization cases where contracts did not move to a new interface.
- Bootstrap and state: real initializer ordering with mocked repositories; abort after a failed stage, stale debt mapping, pending-queue occupancy, scoped reset and preserved marker hydration.
- Navigation and HTTP: all four Auth/Onboarding flag pairs, shared-screen registration and options, concurrent refresh/original retry, token clearing before redirect, ref ready/not ready and 1/2/4-second error retry. Redirect is a mocked App-entry contract check, not a live HTTP or native navigation session.

To reproduce the JavaScript bundle:

```sh
QA=$(mktemp -d)
mkdir -p "$QA/assets"
yarn react-native bundle --platform ios --dev false --entry-file index.js \
  --unstable-transform-profile hermes-stable --max-workers 2 \
  --bundle-output "$QA/main.jsbundle" --assets-dest "$QA/assets"
```

## Outstanding gates and risks

Logout still clears verified-owner data (including pending sync rows) before Firebase sign-out. An interrupted clear can leave the cleanup marker pending and block a subsequent login. Signup can leave partial provisioning after a later write failure. These legacy behaviors were characterized with synthetic tests, not redesigned. The detached Axios service and dormant linking/modal helpers retain unrelated baseline gaps; they are not evidence of tested live integration.

Implementation and JavaScript validation are sufficient for code review, not native acceptance or merge. Before advancing the migration, run authenticated iOS Release smoke tests (including cold/offline startup, same-UID restart, onboarding, sign-out, keyboard/portal, report parity and real JSI data access) on a disposable simulator and authorized test account.
