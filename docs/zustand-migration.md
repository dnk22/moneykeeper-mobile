# MoneyKeeper Zustand migration

Status **PARTIAL**. The implementation starts from `origin/dev` at `4585b5933ed9aa61f31f38f655ad56ec679d1b78` on the local branch `refactor/migrate-redux-to-zustand`. Implementation commit `87ee1c3`. The attached v1.1 brief defines the work and limits native verification to iOS. The branch is suitable for draft review. Authenticated acceptance and the existing logout data-loss risk still block merge.

## Implementation

| Store | Feature owner and durable state |
| --- | --- |
| App | `src/store/app.store.ts`. In-memory loading and reset. |
| Auth | `features/Auth/store`. `moneykeeper:auth` stores UID-bound onboarding, database ownership, readiness, and an explicit cleanup marker. Firebase determines runtime identity. |
| Settings | `features/Settings/store`. `moneykeeper:settings` stores UID-owned preferences. The PIN, actions, and runtime state are excluded. |
| Account | `features/account/store`. `moneykeeper:accounts` keeps the typed `statementDate` and `paymentDate` map. Credit-card history can read the existing Watermelon account fields when the map is absent. The dormant statement listener was removed and existing notification services were left in place. |
| Category | `features/transaction/TransactionCategory/store`. `moneykeeper:categories` holds the category-ID-to-name mapping used in the transaction editor and debt/report screens. |
| Transaction | `features/transaction/store`. The history invalidation counter stays in memory. The old `lendBorrowId` selector and action had no callers. |
| Financial statement | `features/Report/FinancialStatement/store`. View, summary, detail, page, and refresh state stay in memory. Focus cleanup and an auth snapshot guard prevent old results from publishing. |

Zustand 5.1.0 was added through Yarn 3.6.4. Its React peer range accepts React 19.3.0, and Immer and the traditional external-store shim are optional peers. Removed Redux Toolkit 2.11.2, React Redux 9.2.0, Redux 5.0.1, Redux Persist 6.0.0, the Redux mock packages, and direct Immer 11.1.4. The listener, slices, selectors, reducers, Provider and PersistGate were removed. The lockfile retains the existing RN 0.88.1, MMKV 4.3.2, Nitro 0.35.9 and WatermelonDB 0.28.0 resolutions. [Zustand npm manifest](https://registry.npmjs.org/zustand/5.1.0) · [Persist API](https://zustand.docs.pmnd.rs/reference/middlewares/persist) · [useShallow](https://zustand.docs.pmnd.rs/guides/prevent-rerenders-with-use-shallow)

Persist uses synchronous JSON storage with the existing `money-keeper-storage` ID and encryption configuration and version 1 keys. Old Redux payloads stay inert. The old direct `LEND_BORROW_ID` used the same ID-to-name contract as the otherwise unpopulated Redux mapping. The new store rebuilds it from local Watermelon categories when missing, requires all four existing lending/borrowing categories, and clears the verified direct key during reset. Reset writes default state first, then removes the scoped keys. The first simulator smoke exposed the old adapter's obsolete `delete()` call. The adapter now calls MMKV 4's `remove()`.

Settings share one defaults definition. Patches validate known fields, retain untouched references, replace arrays as units, and keep valid falsy primitives. The existing contract has no nullable settings fields. `quickSelectBy` defaults to `useCount`, matching the former consumer fallback. `isMostView` remains in the settings model and `isGridView` remains optional. Hydration fills omitted fields from current defaults and excludes PIN values. The PIN had no active authenticator. Category preferences still write Firebase first. Account grouping/sorting retain the existing local-first cloud write and queue fallback. The existing bottom bar actively renders the flat variant. The migrated settings retain its stored preference. Login and signup fields start blank.

## Lifecycle and data safety

Firebase's first callback gates navigation. A Firebase UID can enter Main only with matching onboarding and completed local initialization. A known, ready UID can restore offline using persisted metadata and the local category data. Otherwise onboarding resolves through Firebase, and initialization uses the existing services. Unresolved bootstrap reads become recoverable after 15 seconds. A new UID claims an empty unowned database before the first write. Populated unowned data or another UID's database blocks access and remains intact. A transition discards previous feature state while keeping any existing database ownership associated with its original UID. The owned database may contain valid zero accounts.

Initialization and explicit cleanup run in one sequence. UID and generation guards protect publication and newly initiated writes. The existing initializer upserts accounts and transactions by ID and updates balances by account/transaction identity. Incomplete initialization is retried only for its known owner while Main is gated. Existing data without an ownership marker cannot safely be adopted because the old store and database did not record a trustworthy application owner.

Explicit logout preserves the pre-existing policy for verified owned data. It can delete local financial records and `SYNC_QUEUE` before Firebase confirms sign-out. This is an unresolved P0 risk. The durable cleanup marker keeps Main gated after a failed sign-out, including after restart. An explicit logout without verified database ownership signs out without deleting those rows. Cold launch, listener callbacks, and generic store reset never delete financial data.

## Validation

| Check | Baseline | Migration |
| --- | --- | --- |
| `yarn install --immutable` | Exit 0 | Exit 0 |
| `yarn tsc --noEmit` | Exit 2, 173 diagnostics | Exit 2, 164. Each remaining diagnostic matches the pre-change file, code and source expression or diagnostic text. |
| `yarn eslint src index.js babel.config.js metro.config.js jest.config.js --ext .js,.ts,.tsx` | Exit 2, missing `eslint-plugin-jsx-a11y` | Same |
| `yarn test --runInBand --watchman=false` | Exit 0, 2 suites and 9 tests | Exit 0, 5 suites and 25 tests. The original 9 scenarios remain. Firebase, WatermelonDB and MMKV boundaries are mocked in the added suites, and the persisted stores use the actual Zustand middleware. |
| iOS Metro production bundle | Exit 0 | Exit 0 with the original `index.js` entry and Hermes stable transform profile. |
| iOS CocoaPods deployment | Existing lock matched installed manifest | Exit 0, lock matched manifest |
| iOS Debug and Release simulator | The prior native upgrade report has passing builds. A new pre-change native build was deferred. | Both built successfully. A Release rebuild after the adapter correction also passed. |
| Android | OUT OF SCOPE / NOT RUN | OUT OF SCOPE / NOT RUN |

```sh
node node_modules/react-native/cli.js bundle --platform ios --entry-file index.js \
  --dev false --unstable-transform-profile hermes-stable --bundle-output /tmp/moneykeeper-main.jsbundle
(cd ios && bundle exec pod install --deployment)
for configuration in Debug Release; do
  xcodebuild -workspace ios/moneykeeper.xcworkspace -scheme moneykeeper \
    -configuration "$configuration" -sdk iphonesimulator \
    -destination 'generic/platform=iOS Simulator' -derivedDataPath /tmp/moneykeeper-zustand-ios \
    ARCHS=arm64 CODE_SIGNING_ALLOWED=NO build
done
```

Final verification used Xcode 27.2 and an isolated arm64 iOS 26.2 simulator. The actual Release app completed unauthenticated startup and displayed the login form. A separate Hermes diagnostic entry running inside a copy of the Release app wrote and observed two linked synthetic account/transaction pairs through WatermelonDB JSI. After a process restart, it read two accounts with VND 400 summed initial amounts, two transactions with VND 70 summed amounts, and the saved Zustand `config.hideBalance` preference from native MMKV. Read-only SQLite returned `integrity_check: ok` and the same counts and totals.

Live Firebase login, signup, logout, restoration and authenticated UI acceptance need an authorized test account. Theme and widget interaction, account grouping/sorting, credit-card statements, history refresh, debt and report UI were not manually driven after login. A physical iPhone remains for owner acceptance. No native project files, WatermelonDB schema/models/migrations/JSI configuration, financial formulas, agent guidance or Expo dependencies changed. PR title for draft review is `refactor: migrate Redux Toolkit to Zustand`, targeting `dev`. The commits remain local.
