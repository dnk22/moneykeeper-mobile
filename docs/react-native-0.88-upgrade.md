# MoneyKeeper React Native 0.88 upgrade

Status **PARTIAL**. The working branch is `upgrade-react-native-0.88`, based on `dev` at `a5d79ddecd3332868a10c216103940388d208a61`. The existing local branch `upgrade` occupies the requested `upgrade/` prefix. The attached brief defines the implementation scope and the final verification is limited to iOS at the owner's request. The implementation uses React Native Community CLI and CocoaPods. The branch is local and intended for a draft PR to `dev`.

| Implementation commit | Change |
| --- | --- |
| `d71e7ede373ce47c83f1d96a9ae06f9aed6d3e09` | React Native and dependency upgrade |
| `cbb69d812b4fb6ce07e4b17042c250eeeb9e8865` | MMKV and Nitro compatibility |
| `515ef7da4b0723047b27653e4e088e937f612526` | Xcode 27.2 Pod deployment targets |

## Dependency decisions

The Expo reference is `bundledNativeModules.json` extracted from the published stable `expo@58.1.1` tarball. The initial `58.0.0` tarball still lists RN `0.88.0-rc.3`. The Community CLI reference is the published `@react-native-community/template@0.88.1`. Versions in the table are resolved versions from the baseline and updated installs. Risk describes the remaining runtime verification needed. [Stable Expo npm artifact](https://registry.npmjs.org/expo/-/expo-58.1.1.tgz) · [Expo SDK 58 reference](https://docs.expo.dev/versions/v58.0.0/) · [Community CLI template](https://registry.npmjs.org/@react-native-community/template/-/template-0.88.1.tgz) · [Upgrade Helper](https://react-native-community.github.io/upgrade-helper/?from=0.84.1&to=0.88.1)

| Package | Baseline → target | Evidence and decision | Risk |
| --- | --- | --- | --- |
| `react-native` | 0.84.1 → 0.88.1 | SDK manifest and CLI template. Strict RN types, Metro 0.87, web-based event dispatch, and iOS scenes. | High |
| `react`, `react-test-renderer` | 19.2.3 → 19.3.0 | SDK manifest and CLI template. The renderer remains needed by the account tests. One React resolution. | Medium |
| `@types/react` | 19.2.0 → 19.3.3 | The template range `^19.2.0` and RN peer range accept the resolved stable published version. Removed the React and React type overrides. | Low |
| `@types/react-test-renderer` | 19.1.0 → 19.1.0 | Kept the template range for the existing renderer. | Low |
| `@react-native/babel-preset`, `@react-native/metro-config`, `@react-native/typescript-config`, `@react-native/eslint-config` | 0.84.1 → 0.88.1 | CLI template and each package's published manifest. | Medium |
| `@react-native/jest-preset` | — → 0.88.1 | Standalone preset from the CLI template. | Low |
| `@react-native-community/cli`, `cli-platform-ios`, `cli-platform-android` | 20.1.0 → 20.2.0 | CLI template. | Medium |
| `typescript` | 5.9.3 → 5.9.3 | The CLI template uses 6.0.3. The existing compiler resolves RN strict API types, and retaining it keeps the validation focused on the RN upgrade. | Low |
| `jest`, `babel-jest`, `@types/jest` | 29.7.0 / 29.7.0 / 29.5.14 | Retained the existing Jest 29 family supported by the template. | Low |
| `@babel/core`, `@babel/preset-env`, `@babel/runtime`, decorators | 7.29.0 / 7.29.2 / 7.29.2 / 7.29.0 | Existing supported ranges and installed versions. | Low |
| `react-native-reanimated`, `react-native-worklets` | 4.3.0 / 0.8.1 → 4.7.1 / 0.13.0 | SDK manifest and both published `compatibility.json` files cover RN 0.88. Worklets 0.13 satisfies the Reanimated peer. Use `react-native-worklets/plugin` last. [Reanimated compatibility](https://docs.swmansion.com/react-native-reanimated/docs/guides/compatibility/) | High |
| `react-native-gesture-handler` | 2.31.0 → 3.4.0 | Expo lists `~3.3.0`. The maintainer lists RN 0.88 support starting at 3.4. Renamed list and button exports plus Reanimated Swipeable. [Gesture Handler support](https://docs.swmansion.com/react-native-gesture-handler/docs/fundamentals/getting-started/) | High |
| `react-native-screens` | 4.24.0 → 4.30.1 | Expo `~4.30.1`. Existing navigation screen peers accept it. | Medium |
| `react-native-keyboard-controller` | 1.21.3 → 1.22.7 | Expo exact pin. Existing calculator and `KeyboardProvider` entry points are retained. | High |
| `react-native-safe-area-context` | 5.7.0 → 5.11.1 | Expo `~5.11.1`. | Medium |
| `react-native-pager-view` | 8.0.0 → 9.0.7 | Expo exact pin. The package retains `setPage`, `onPageSelected` and the default export used by Account Dashboard. Tab View and Material Top Tabs accept its peer version. [Published Pager View source](https://registry.npmjs.org/react-native-pager-view/-/react-native-pager-view-9.0.7.tgz) | High |
| `react-native-svg` | 15.15.4 → 15.16.0 | Expo exact pin. Candidate 15.16.1 differs from the selected manifest. | Medium |
| `@shopify/flash-list` | 2.3.1 → 2.3.2 | Expo `~2.3.2`. The native scroll accessor is used in list sheets. | Medium |
| `@react-native-community/datetimepicker` | 9.1.0 → 9.2.1 | Expo exact pin. Candidate 9.2.2 differs from the selected manifest. | Medium |
| `@lodev09/react-native-true-sheet` | 3.10.0 → 4.2.1 | Published 4.x stable with RN ≥0.82 and New Architecture. Use `scrollableRef` for the three sheets containing lists. The Expo Router peer is optional. [True Sheet migration](https://sheet.lodev09.com/next/migration) | High |
| `@react-navigation/native` | 7.2.2 → 7.3.0 | Satisfies the True Sheet peer. Other navigation packages remain on the existing v7 resolutions. [Published peer manifest](https://registry.npmjs.org/@lodev09%2freact-native-true-sheet/4.2.1) | Medium |
| `@react-native-segmented-control/segmented-control` | 2.5.7 → 2.8.0 | Its declarations no longer inherit a React Native `NativeMethods` type that the strict API omits. [Published package](https://registry.npmjs.org/@react-native-segmented-control/segmented-control/-/segmented-control-2.8.0.tgz) | Medium |
| `@react-native-menu/menu` | 2.0.0 → 2.2.0 | First checked stable release with `<React/RCTBridge.h>`, required by the new prebuilt React framework header layout. [Published package](https://registry.npmjs.org/@react-native-menu/menu/-/menu-2.2.0.tgz) | Medium |
| `@d11/react-native-fast-image` | 8.13.0 → 8.13.0 + patch | Types only. Use the public RN `ViewStyle` for layout instead of imports absent from the strict API. | Low |
| `react-native-draggable-flatlist` | 4.0.3 → 4.0.3 + patch | 4.0.3 remains published stable. Keep the v2 gesture builder through Gesture Handler 3's supported detector path and switch its renamed list exports. Schedule the previous deferred reset with `requestIdleCallback`. [Gesture Handler 3 migration](https://docs.swmansion.com/react-native-gesture-handler/docs/guides/upgrading-to-3/) · [Expo SDK 58 upgrade notes](https://expo.dev/blog/how-to-upgrade-to-sdk-58) | High |
| `@nozbe/watermelondb` | 0.28.0 → 0.28.0 + patch | Latest published stable. See WatermelonDB section. | High |
| `react-native-mmkv`, `react-native-nitro-modules` | 4.3.0 / 0.35.3 → 4.3.2 / 0.35.9 + patch | Android AGP rejected the duplicate namespace in the MMKV Core 2.4.0 AARs. MMKV 4.3.2 uses 2.4.1 with distinct namespaces and was generated against Nitro 0.35.9. Backport Nitro's two-argument iOS JSI hook from 0.37, whose full upgrade requires a newer Android toolchain. [MMKV releases](https://github.com/margelo/react-native-mmkv/releases/tag/v4.3.2) · [Nitro releases](https://github.com/margelo/nitro/releases) | High |
| `@testing-library/react-native`, `redux-mock-store`, `@types/redux-mock-store` | — → 13.3.3 / 1.5.5 / 1.5.0 | Existing test imports. Jest 29 and React 19.3 satisfy the testing-library peer ranges. | Low |
| `redux` | 5.0.1 transitive → 5.0.1 direct | Uses the same Redux as Redux Toolkit and supplies the peer for Redux Persist and the existing mock store. | Low |

Firebase app/auth/database remain aligned at 24.0.0. Notifee 9.1.8, Keychain 10.0.0, Tab View 4.3.0 and Theme Switch Animation 0.8.0 retain their resolved versions. Their startup, persistence and integration behavior still require device checks. The other UI libraries and JS infrastructure listed in the brief retain their baseline direct resolutions. The remaining peer warnings concern existing Firebase web compatibility packages, toolchain peers for Babel/TypeScript, and the drag list's Babel peer. The newly introduced True Sheet navigation peer is satisfied.

Reanimated 4.7.2, SVG 15.16.1 and DateTimePicker 9.2.2 are published stable. The Expo 58.1.1 manifest selects the lower patch in each case. Runtime compatibility of those higher patches was outside the selected dependency set. [Reanimated 4.7.2](https://registry.npmjs.org/react-native-reanimated/4.7.2) · [SVG 15.16.1](https://registry.npmjs.org/react-native-svg/15.16.1) · [DateTimePicker 9.2.2](https://registry.npmjs.org/@react-native-community%2fdatetimepicker/9.2.2)

## Native and source changes

- iOS app, test target and Podfile declare a 16.4 minimum. The previous app target was 15.6. Devices below 16.4 cannot install the upgraded build. `AppDelegate` configures Firebase. `SceneDelegate` starts module `moneykeeper`, retains the RN factory and forwards React URL and user-activity callbacks. Debug uses `index` through Metro and Release uses `main.jsbundle`. The legacy Xcode Start Packager phase referenced a script removed from RN. `yarn ios` still uses the CLI, and launches directly from Xcode use `yarn start` for Debug.
- CocoaPods keeps static Firebase linkage, modular headers, `react-native-permissions`, vendored `simdjson`, and the existing static-framework compiler settings. `yarn pod` now runs a regular install. An explicit `pod update React-Core-prebuilt --no-repo-update` upgraded a binary that initial `pod install` retained at 0.84.1. The resolved lock pins `React-Core-prebuilt` 0.88.1 and Hermes 260318099.0.5. When CocoaPods removes React's configuration marker, the Podfile directs React's own build phase to reselect the matching Debug or Release binary. The initial Debug link had picked up the Release framework, confirmed by its Mach-O UUID. The final Podfile also raises stale Pod and privacy bundle deployment targets to the app's existing 16.4 floor. Xcode 27.2 rejected generated targets declaring iOS 9.0 through 12.4.
- Android uses one settings-plugin autolinker and invokes the already installed CLI through Node. The default `npx` invocation exited 126 under Gradle, while the direct CLI reached native configuration. The template versions are Gradle 9.4.1, AGP 9.2.1, Kotlin 2.2.0, NDK 27.1.12297006, compile SDK 37, build tools 37.0.0 and target SDK 36. Minimum SDK remains 24. AGP 9's Kotlin and DSL opt-outs match the template. The debug test key remains the only configured signing key. Android Firebase still requires the owner's authorized project configuration, including `android/app/google-services.json` and Google Services plugin setup. [Android Gradle Plugin compatibility](https://developer.android.com/build/releases/agp-9-2-0-release-notes)
- `src/components/` and `src/libs/custom-keyboard/` use the public RN types for input, list and spinner APIs. The calculator portal uses `StyleSheet.absoluteFill` for the same absolute backdrop. Swipe-to-delete uses Reanimated Swipeable, keeping the existing thresholds and action. The contact, account and statement picker sheets pass the list ref to True Sheet. The form rules and financial calculations remain in their original implementations.
- `babel.config.js` retains env, aliases and legacy decorators, and selects the standard transform profile only for WatermelonDB's decorated models. Hermes' class-preserving transform otherwise rejected the models' definite assignment syntax. All seven model files were compiled with the Hermes caller profile and verified to emit legacy decorator descriptors. `metro.config.js` retains the SVG transformer. Jest uses the standalone RN preset. The two account test suites keep their nine scenarios and fixture data, with the mocks and labels aligned to the current bank service, navigation and native alert flow.

## WatermelonDB

`0.28.0` is the latest stable release. The Yarn patch opts the Android library into AGP 9 `BuildConfig` generation and uses the bridgeless `RCTBridgeProxy` to get the existing runtime pointer on iOS. The RN 0.88.1 TurboModule manager injects that proxy into legacy modules and implements the `runtime` selector. The patch preserves the synchronous registration and leaves the existing dispatcher selection and SQLite code in place. The upstream report describes a successful compile for an async-adapter app and leaves JSI runtime unverified. [WatermelonDB compatibility issue](https://github.com/Nozbe/WatermelonDB/issues/1969) · [RN bridge proxy source](https://github.com/react/react-native/blob/v0.88.1/packages/react-native/React/Base/RCTBridgeProxy.mm)

The schema, migrations, database name `personalExpense`, `jsi: true`, MMKV and Redux storage identifiers, module name `moneykeeper`, iOS bundle ID `org.native.moneykeeper`, Android ID `com.moneykeeper`, and bundled Firebase files are preserved. No Expo dependency, generated Expo project, or separate package manager lockfile was added. No production accounts or financial data were used.

On an isolated iOS 26.2 simulator, a diagnostic JS entry ran inside the compiled RN 0.88.1 Release app with the actual MoneyKeeper schema and adapter. It required the `jsi` dispatcher, inserted two account rows in a batch, observed the updated query, and read both rows back. The first launch recorded 0 → 2 rows and a synthetic VND total of 400. A fresh process read 2 → 2 rows and the same total. A read-only SQLite query confirmed 2 rows and a total of 400, and `pragma integrity_check` returned `ok`. This isolated run omitted MMKV and Firebase JavaScript to verify the database path independently.

With the final MMKV/Nitro pair, the iOS Release app reached the login screen. A second isolated fixture verified the JSI dispatcher and MMKV together. It recorded 0 → 2 rows with total 400 on the first launch and 2 → 2 with total 400 after a process restart. The isolated MMKV value survived the restart and SQLite integrity returned `ok` again.

The iOS follow-up used the compiled RN 0.84.1 and 0.88.1 Release apps with a Hermes diagnostic bundle built for each version. The probe used the MoneyKeeper schema and `personalExpense` database inside a disposable simulator. On 0.84.1 it wrote two accounts and two linked transactions in a batch and observed the account count reach two. The 0.88.1 build was installed over 0.84.1 under the same app identifier. The simulator assigned a new absolute data container path and preserved the contents. The probe required the JSI dispatcher and read the saved rows and an isolated MMKV value both immediately after installation and after a process restart.

| iOS 26.2 checkpoint | Accounts and sum of initial amounts | Transactions and sum of amounts | Isolated MMKV value | SQLite integrity |
| --- | --- | --- | --- | --- |
| RN 0.84.1 after the batch | 2 / VND 400 | 2 / VND 70 | 400 written | `ok` |
| RN 0.88.1 after installation over 0.84.1 | 2 / VND 400 | 2 / VND 70 | 400 read | `ok` |
| RN 0.88.1 after process restart | 2 / VND 400 | 2 / VND 70 | 400 read | `ok` |

The three read-only SQLite query outputs matched byte for byte. They included schema version 1, record IDs, account currencies, transaction-to-account links, and the amounts. This covers the isolated storage paths with synthetic data. Physical devices, production datasets, Redux restore, and authenticated app flows remain unverified.

## Validation

| Gate | Result |
| --- | --- |
| `yarn install --immutable` | PASS. Baseline and target install, with peer warnings. |
| `bundle exec pod install --deployment` | PASS against the regenerated CocoaPods lock. |
| CLI autolinking | PASS. 28 iOS and 27 Android native libraries detected and Android ID `com.moneykeeper` confirmed. |
| Metro production bundle | PASS on both platforms using `--unstable-transform-profile hermes-stable`. |
| `yarn tsc --noEmit` | FAIL. Baseline reported 180 diagnostics. Target reported 173. Every remaining diagnostic matched a baseline file, diagnostic code and source line. |
| Repo ESLint config | BLOCKED on the baseline and target by missing `eslint-plugin-jsx-a11y`. On changed files, the alternate RN config reported 12 errors and 24 warnings at baseline, and 12 errors and 23 warnings at target. |
| `yarn test --runInBand --watchman=false` | PASS. 2 suites and 9 tests. The upgraded test run emits a `TouchableHighlight` warning about a fragment child in the Add Account suite. Baseline failed on duplicate Jest configs and lacked test dependencies when run with the explicit config. |
| iOS Debug and Release | PASS on Xcode 27.2 with the final Podfile. Both `moneykeeper` scheme configurations compiled for the arm64 iOS simulator with signing disabled. The original Release app reached the login screen on iOS 26.2 without using an account. |
| Android native validation | Out of scope for the final verification. The initial arm64-v8a Debug and Release APKs compiled. In the initial smoke test, the app reported a missing default Firebase app and the isolated SQLite probe selected the asynchronous dispatcher. |
| iOS data and runtime gates | PASS for Release startup to login and the synthetic in-place upgrade. WatermelonDB selected JSI, SQLite integrity remained `ok`, and MMKV persisted after restart. Full authenticated app flows and production datasets remain unverified. |

The initial build host used macOS 15.8.3 and Xcode 26.3. The iOS follow-up used macOS 27.2.1, Xcode 27.2, Simulator SDK 27.2 and a separate iOS 26.2 arm64 simulator. Node 22.22.2, Yarn 3.6.4, Ruby 3.3.1, Bundler 4.0.3 and CocoaPods 1.15.2 were used. RN's package engine is `^22.13.0 || ^24.3.0 || >=26.0.0`.

The RN 0.84.1 iOS comparison build used an isolated copy of `dev`. CocoaPods deployment mode flagged three mismatched spec checksums. A regular install refreshed those checksums while preserving the `PODS` resolutions. The isolated Release shell built on Xcode 27.2 with a local `IPHONEOS_DEPLOYMENT_TARGET=16.4` override and `SKIP_BUNDLING=1` so it could load the RN 0.84.1 diagnostic bundle. The final unsigned iOS Release simulator app occupied about 55 MiB on disk. Comparable baseline app size, startup, idle memory and database performance measurements were unavailable.

### Reproduce

```sh
yarn install --immutable
(cd ios && bundle exec pod install --deployment)
yarn tsc --noEmit
yarn eslint src index.js babel.config.js metro.config.js jest.config.js --ext .js,.ts,.tsx
yarn test --runInBand --watchman=false
node node_modules/react-native/cli.js config

for configuration in Debug Release; do
  xcodebuild -workspace ios/moneykeeper.xcworkspace -scheme moneykeeper \
    -configuration "$configuration" -sdk iphonesimulator \
    -destination 'generic/platform=iOS Simulator' -derivedDataPath /tmp/moneykeeper-ios \
    ARCHS=arm64 CODE_SIGNING_ALLOWED=NO build
done
```

Before merge, repeat the in-place upgrade with an isolated copy of representative existing data and validate Android runtime. Verify the actual `jsi` dispatcher, reactive queries, batch writes and persistence after a process restart. Record account and transaction counts and financial totals before and after installing the upgraded build over the baseline. Exercise calculator focus and modal handling, account and transaction CRUD, transfers, reports, tab/swipe/drag gestures, sheets, theme changes, Redux restore, Firebase Auth and Database on an authorized test project, and credit-card reminders. The separate Expo integration should follow these merge gates and verify its combined native setup independently.

## Suggested draft PR description

**Title** `chore: upgrade React Native to 0.88 and prepare for Expo SDK 58`

Upgrade MoneyKeeper to React Native 0.88.1 and React 19.3.0. Align native dependencies with the stable Expo 58 reference where the maintainers support the target. Update the CocoaPods and Gradle projects, adapt the affected RN APIs and gestures, and keep the current database and storage contracts.

Use the validation table in this report for the build and smoke-test evidence. Keep the PR in draft until both platforms pass with representative pre-upgrade data and authorized Firebase test configuration.
