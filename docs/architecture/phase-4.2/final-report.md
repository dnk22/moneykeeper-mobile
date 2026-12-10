# Phase 4.2.6 iOS integration and smoke validation

Reviewed implementation and actual input `586052e7e932cc37bc14a9d17c4e311ec4381447`. Approved RC baseline `598111401aa1ff5ea6b56daddfe8804cf3f87f17`. The owner limited validation to a development milestone for iOS. The native evidence below is separate from the historical Linux implementation evidence.

## Dependencies and automated checks

- macOS 27.2.1 arm64, Xcode 27.2 (27B52), iOS Simulator SDK 27.2, iPhone 17 Pro simulator runtime iOS 26.2, Node 22.22.2, Yarn 3.6.4, Ruby 3.3.1, Bundler 4.0.3 and CocoaPods 1.15.2.
- `yarn install --immutable`, `bundle check`, `bundle install`, `bundle exec pod install` and Xcode SPM resolution succeeded. CocoaPods regenerated the native lock in an isolated copy. Comparison identified OP-SQLite 19.0.7 with neither WatermelonDB nor its obsolete simdjson integration. The Firebase SPM lock for Apple SDK 13.1.1 stayed identical. React Native 0.88.1, React 19.3.0, Drizzle ORM/Kit 1.0.0-rc.6 and RNFirebase 27.2.0 remain pinned.
- `TZ=Asia/Ho_Chi_Minh yarn test --runInBand --watchman=false` passed 168 tests in 24 suites. `yarn db:check` passed and reproduced the one-migration bundle. The dependency scanner passed with 2,792 edges. The source and native autolinking scan found no active WatermelonDB import or pod.
- `yarn tsc --noEmit --pretty false` exited 2 with 108 inherited diagnostics. Separate full diagnostics for dev baseline and candidate matched by source path, diagnostic code and normalized message. Three union displays were normalized by reordering constituent names. Compared with 140 baseline diagnostics, 32 are gone and no new ones were observed. `yarn eslint src` exited 2 because the existing configuration lacks `eslint-plugin-jsx-a11y`.

## Deferred review

| Finding | Disposition and follow-up |
| --- | --- |
| REV-01 async nested access | DEFERRED_BY_OWNER. Keep the existing passed executor rule. Revisit in Database Core work if an in-scope path reproduces the deadlock. |
| REV-02 physical schema constraints | DEFERRED_BY_OWNER for comprehensive validation, including TEXT primary-key nullability. Revisit in a versioned schema phase. |
| REV-03 migration recovery | DEFERRED_BY_OWNER for upgrade and interruption recovery fixtures. The first migration and restart are separate smoke gates. |
| REV-04 multi-step financial atomicity | Inherited P0. Separate corrective scope for financial services and sync. |
| REV-05 logout ownership and tombstones | Inherited P0. Preserve pending SyncQueue and interrupted-cleanup risk in the Auth/Sync follow-up. |
| REV-06 public API boundaries | DEFERRED_BY_OWNER for broad import cleanup. Current scanner evidence stays in the matrix. |

Exhaustive business cases, device signing/archive, legacy transfer, reactive work, sync replay, Android, Expo and performance optimization remain deferred by the owner. The existing rollback/reconciliation and financial risks still block production claims. See the [validation matrix](validation-matrix.tsv).

## iOS build and production-entry smoke

Xcode built arm64 Debug and Release from `ios/moneykeeper.xcworkspace` using scheme `moneykeeper`, independent DerivedData, the same resolved SPM packages, and ad-hoc simulator signing using the project's existing settings. Both build commands exited 0. The Release native bundling phase produced the real `index.js` Hermes v99 payload and the installed bytes matched. OP-SQLite packaged as a dynamic framework with compiled SQLite definitions and a dependency on Hermes. The upstream OP-SQLite static workaround was unnecessary in this build. [OP-SQLite iOS installation guide](https://op-engineering.github.io/op-sqlite/docs/installation/)

```sh
xcodebuild -workspace ios/moneykeeper.xcworkspace -scheme moneykeeper \
  -configuration Release -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' \
  -clonedSourcePackagesDirPath "$OUT/spm" -derivedDataPath "$OUT/derived-Release" \
  ARCHS=arm64 CODE_SIGNING_ALLOWED=YES CODE_SIGN_IDENTITY=- build
```

Debug used the same options and its own configuration and DerivedData. The Release product passed strict signature verification. The iOS bundle ID, Firebase plist/entitlements, global dynamic linkage, Hermes and New Architecture remained unchanged. The packaged framework scan found OP-SQLite, RNFirebase and MMKV/Nitro and no WatermelonDB or simdjson framework.

## Native DB probe and business smoke

A separate disposable simulator ran a validation-only Hermes bundle in a copy of the signed native Release product. The actual app launch and business observations used the untouched production entry. The probe verified the first migration, seven business tables, exact migration history and file generation, typed and parameter-bound reads, fractional and null values, create/update/delete, a committed transaction and a deliberately rejected transaction after an awaited insert. Following two runs of the probe, stopped read-only SQLite snapshots matched, integrity was OK and the three synthetic legacy database/sidecar markers matched byte-for-byte.

On the actual Release app, an existing synthetic QA identity signed in through the normal UI, bootstrapped Main, and reopened Main after termination. A new synthetic cash account displayed 125 ₫ in the Account list. The standard expense form recorded one 25 ₫ Taxi expense. Dashboard history showed its synthetic note and reopening the Account tab displayed 100 ₫. A stopped, read-only SQLite query confirmed one account, one expense and a corresponding linked balance row, with integrity OK. The database stored currency `vnd`, consistent with the existing settings representation. The native MMKV namespace and CRC remained present. Only the approved QA fixture was used for writes and identifiers were omitted from the evidence.
## Result for owner review

**PASS for the iOS development milestone.** The native integration commit is `7889baf41f4108ff541db74dc376a1b8b6bea0c5`.

The production-entry Debug app opened Main using an isolated loopback Metro server. An additional disposable simulator held a genuine synthetic Firebase session and a preserved legacy ready marker with no database generation. The new SQLite file was absent and encrypted MMKV and CRC matched byte-for-byte before production launch. The original production-entry Release then opened Main. A closed read-only check confirmed a fresh database generation, a single migration, catalog bootstrap and integrity OK.

Phase 4.3 and any merge or release remain separate owner decisions.
