# Phase 4.5A.4 — iOS native acceptance

Date: 2026-12-11 (ICT). Branch: `refactor/expo-modules`. Reviewed candidate: `6f66ec3df6e534e2a794c6048c9769b52da384c2`. In-place baseline: merged `dev` at `fb5ef954b71824f391910a90049d186c912d35c8`.

Native source and CocoaPods revision tested: `c0947630750a10df3c9ae051e093e7477bd5ad89`.

## Native integration

- Reused the owner's installed dependencies and pod resolution. Installed Expo `58.1.1`, React Native `0.88.1`, React `19.3.0`, and RNFirebase App/Auth/Database `27.2.0` match the pinned candidate. No package version or Yarn lock changes.
- Reproduced the candidate pod graph via `bundle exec pod install --deployment` in an isolated candidate worktree. The candidate lock, both installed manifests and the generated app project matched byte-for-byte. Compared to `dev`, CocoaPods added 12 Expo pods, removed zero pods, and changed zero previously recorded podspec checksums. The lock and project contain the generated Expo provider source registration, configure phase, and Swift flags.
- Firebase iOS SDK `13.1.1` resolves through the existing workspace SPM pins. The default-app configuration, dynamic-framework policy, Firebase embedding and duplicate-signature build phases and the app bundle ID were preserved. The local privacy-manifest diff from the owner's pod run only reordered equivalent plist data and remains outside the commits.
- The existing Debug artifact identified a launch regression during the dynamic-to-static graph transition. Its debug dylib referenced `ReactAppDependencyProvider.framework`, while the new pod project produces `libReactAppDependencyProvider.a`. The artifact was excluded from acceptance.
- The first clean Release build exposed an ambiguous access level for `import Expo` in both Swift delegates. Both imports are explicitly `internal`, consistent with generated `ExpoModulesProvider.swift`. The provider file stays CocoaPods-generated.
- Toolchain: Xcode `27.2 (27B52)`, iOS SDK `27.2`, arm64 iPhone 17 Pro Simulator with iOS `26.2`, Node `22.22.2`, Yarn `3.6.4`, Ruby `3.3.1`, Bundler `4.0.3`, CocoaPods `1.15.2`. The simulator devices were created solely for this acceptance.

## Build and runtime results

| Check | Result | Evidence |
| --- | --- | --- |
| iOS baseline Release | PASS | Clean simulator build of the merged dev SHA and launch of the original production AppRegistry entry. |
| iOS candidate Release | PASS | `xcodebuild` succeeded with arm64 simulator destination. The original production app launched, returned from the background, and cold-started with the embedded Hermes bundle. The owner's Metro stayed available. The test build displayed results encoded only in its own embedded bundle. |
| iOS candidate Debug | PASS | A clean DerivedData build with the regenerated CocoaPods project succeeded. The app loaded the production screen through the existing Metro instance, with no embedded JS bundle, and resumed after backgrounding. |
| Debug dev menu | PASS | Command-D opened the React Native developer menu on the Debug simulator. Reload and Open DevTools were present. |
| Expo native module | PASS | Generated provider registered `KeepAwakeModule`. A temporary probe beside the real App in the candidate Release runtime called `globalThis.expo.modules.ExpoKeepAwake.isActivated()` and received a boolean on both runs. |
| Firebase QA | PASS | The original candidate Release UI signed in with one approved synthetic identity and reached the authenticated flow, which requires a successful UID-scoped Realtime Database profile read. The session survived termination and relaunch. No financial cloud writes or account creation were used. |
| In-place Release upgrade | PASS | Installed the real candidate over the baseline on the same simulator and `org.native.moneykeeper` identity. No uninstall or data-directory reset. The simulator relocated the container path. A stopped, read-only SQLite check confirmed the same schema, database generation, single synthetic account, amount `125.25`, and `PRAGMA integrity_check=ok`. |
| OP-SQLite / Drizzle | PASS | Used the production driver, migrations and typed executor. Read the existing account and inserted, updated, read and removed one disposable test row inside scoped transactions. The original row and database generation matched after the second cold launch. |
| MMKV, Zustand and Keychain | PASS | Through the existing Storage Core, the probe verified the MMKV value, hydrated synthetic owner/readiness with the original database generation, and read the same Keychain fixture after installation and process restart. |
| Fetch, URL, AbortController | PASS | Both Release runtimes resolved a relative URL, received HTTP 200 with the expected synthetic body from an IPv4 loopback fixture, and rejected a slow request with `AbortError` after cancellation. No REST integration was enabled. |
| Native linkage and signing | PASS | The baseline Release and both candidate builds passed deep, strict simulator signature checks and arm64 Mach-O inspection. Each had 51 embedded dynamic frameworks and one `FIRApp` defining image, `FirebaseCore`. Candidate Expo Keep Awake and React App Dependency Provider were linked statically. ExpoModulesJSI, React, Hermes and Firebase framework install names resolved. |
| URL and universal-link delivery | DEFERRED | No registered app URL scheme or associated-domain entitlement was available for a synthetic end-to-end URL delivery. |
| Distribution signing and archive, Android native, real REST | DEFERRED | Simulator only. No distribution, Android build, or credentialed REST smoke. |

## Reproduction and regression

- `bundle exec pod install --deployment` and `cmp ios/Podfile.lock ios/Pods/Manifest.lock`. Compare the generated project after replay with the committed file.
- `xcodebuild -workspace ios/moneykeeper.xcworkspace -scheme moneykeeper -configuration <Debug|Release> -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' -derivedDataPath <fresh-path> ARCHS=arm64 CODE_SIGNING_ALLOWED=YES CODE_SIGN_IDENTITY=- build`.
- `TZ=Asia/Ho_Chi_Minh yarn test --runInBand --watchman=false` passed 478 tests across 36 suites after the Swift fix. This includes the existing fail-closed ownership regressions. Runtime acceptance verified matching ownership. No corrupt ownership was injected into the simulator fixture.
- Simulator probes used temporary apps with the same native binaries, identities and application component. The probes wrapped the production `App`, and both unmodified Release artifacts were also launched. Probe scripts, build logs and account metadata are outside Git.
- Git scope was checked with `git diff --check`. PR #5 targets `dev`, is Draft, and remains open.
