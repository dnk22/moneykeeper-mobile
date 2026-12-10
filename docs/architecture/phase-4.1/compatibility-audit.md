# Phase 4.1.1 — SDK & native compatibility audit

Date: 2026-12-10. Baseline: `4764a11f9be200bd0f0e9f3e78a206d95d82bcaf` (specification commit; application code from dev `89dfc98862cfa8b7d98e6f0d86c58d8f7065d161`). Status: **STATIC AUDIT COMPLETE / PACKAGE AND NATIVE GATES OPEN**. No SDK installation, build, application change, or live cloud operation in this audit. Continue the source replacement on the existing SDK in 4.1.2; package/native upgrade remains conditional on the gates below.

## 1. Version decision

Upstream [v27.2.0 release](https://github.com/invertase/react-native-firebase/releases/tag/v27.2.0) dated 2026-11-25. Inspected the three package manifests and implementation sources directly at that tag.

| Item | MoneyKeeper locked | v27.2.0 tag |
| --- | --- | --- |
| RNFirebase app/auth/database | 24.0.0 each | 27.2.0 each |
| Firebase Apple SDK | 12.10.0 (Podfile.lock) | 13.1.1 |
| Firebase Android BoM | Not independently resolved from installed Android graph | 35.2.0 |
| Firebase JS SDK | 12.10.0 | 13.3.0 |
| Auth/database peer on app | 24.0.0 | Exactly 27.2.0 |
| Google Services Gradle plugin | Not declared in tracked Gradle files | 4.5.0 upstream pin |

npm app and auth version pages show latest 27.2.0. Database page available to the web tool was stale at 27.1.0. The tagged database manifest is 27.2.0, but this is not proof of publication. Direct registry requests through the web tool failed; npm view in the Linux audit runtime failed with EAI_AGAIN (registry.npmjs.org DNS). Do not downgrade or mix packages on that basis. Before changing manifests verify actual latest dist-tags and tarball/declaration availability for all three. If they do not match, report and obtain a decision on the highest common stable version. Prefer exact synchronized pins.

```sh
for pkg in app auth database; do
  npm view "@react-native-firebase/$pkg" dist-tags --json
  npm view "@react-native-firebase/$pkg@27.2.0" version peerDependencies peerDependenciesMeta dist.integrity --json
done
npm view @react-native-firebase/app@27.2.0 sdkVersions --json
```

Read-only npm commands are appropriate for verification; use Yarn for installation/lockfile. Verify optional Expo peers from the published metadata; do not install Expo or change React Native merely to satisfy an optional peer. Auth tag changes its dependency from plist to @expo/plist; that utility is not an Expo framework migration.

## 2. Breaking changes and API migration

| Major | Relevant effect |
| --- | --- |
| 25 | Public modular TypeScript shape alignment, including Auth and RTDB; replace SDK namespaces with root-exported types. |
| 26 | Namespaced APIs removed for App/Auth/RTDB; native bridge replaced by Codegen TurboModules; New Architecture required. |
| 27 | Firebase native/JS SDK major upgrades, Apple SPM-only, Android API 24 and KGP >=2.4.0, changed iOS public headers. |

Current Core audit: six namespaced Auth callsites; sixteen RTDB calls (seven ref, two once, two update, one each set/remove/on/off/setPersistenceEnabled). Current user property and snapshot val() are valid modular properties/methods. Delete old singleton architecture, not merely warnings. Existing auth service tests mock SDK instance methods; update them to modular functions. Historical scanner edge list at dbc5971 plus source-tree comparison to current dev identified only removal of Firebase demo and report-only changes since that scanner baseline. Re-run scanner on implementation; historical edge list is not current scanner execution.

See [API migration ledger](api-migration.tsv). Verified against v27.2.0 tag source, not installed npm declarations. Auth root exports User, UserCredential, UpdateProfile; remove FirebaseAuthTypes usage in Core, auth service and app contracts/workflow. Database root exports modular types; no FirebaseDatabaseTypes.Module. In v27.2.0 query.ts, off() explicitly throws; use the returned unsubscribe. onValue supports cancellation callback; distinguish cancellation from empty snapshot. setPersistenceEnabled is an async RN-specific API: establish disabled persistence before the first ref is used; do not fire-and-forget. SDK constructor schedules its internal server-time-offset listener, so validate ordering and native default-disabled policy rather than assume an arbitrary delayed initialization works. Test get() offline/cache/denied/timeout behavior; no claim of exact once() parity. Preserve current native Auth persistence; web setPersistence is unsupported. Verify actual SDK types on installation.

## 3. Native compatibility

| Gate | Current evidence | Target / disposition |
| --- | --- | --- |
| RN | 0.88.1; New Architecture on iOS Podfile and Android gradle.properties | Documented RN floor satisfied (SPM helper >=0.75); actual Codegen/TurboModule build NOT RUN |
| iOS deployment | Podfile floor 16.4 (max with RN floor) | RNFB manifest floor 15.0; retain existing effective target |
| iOS framework linkage | use_frameworks static; RNFirebaseAsStaticFramework true | BLOCKED: v27 requires dynamic; remove contradictory static override, check each native dependency |
| iOS Firebase resolution | Firebase/Auth, CoreOnly, Database pods 12.10.0 | SPM 13.1.1 with RNFB wrapper pods retained; inspect resolved graph and embedding, no duplicate old Firebase pods |
| iOS Xcode/Ruby | Historical Xcode 27.2 build; Gemfile.lock CocoaPods 1.15.2 / xcodeproj 1.25.1 | Verify current local toolchain and SPM integration on actual Mac; no inferred compatibility |
| iOS default app | AppDelegate.swift calls FirebaseApp.configure(); plist referenced by target | Verify correct Firebase project/bundle ID, app launch and keychain entitlements; inspect upstream v27 app-target FirebaseCore linkage and explicit import |
| Android SDK | minSdk 24, compileSdk 37, targetSdk 36 | Documented minimum satisfied; do not lower existing SDKs |
| Android Kotlin | 2.2.0, external Kotlin plugin; AGP 9-era old DSL flags | BLOCKED: use supported KGP >=2.4.0; choose exact compatible patch after actual Gradle/AGP resolution |
| Android Gradle | Wrapper 9.4.1, RN Gradle plugin; AGP version not explicitly pinned in project build.gradle | Resolve actual AGP and Kotlin classpath; verify Java 17 or 21; no metadata-skip flags |
| Android default app | No tracked google-services.json; no google-services plugin declaration in app/root Gradle; MainApplication only loads RN | BLOCKED: verify authorized native config, add supported Gradle integration and app-specific config securely, confirm matching project and application ID; no invented credentials |
| Hermes/JSI | Existing Hermes/New Arch, patched WatermelonDB and Nitro | Build/runtime smoke required, no disable or patch removal as workaround |

iOS v27 is not a migration of the entire native project to SPM: CocoaPods continues to manage RN and RNFB wrapper pods; Firebase Apple SDK resolves via SPM. Official v27.2.0 podspecs use firebase_dependency and default static_framework false; the checked-in static override must not survive the target configuration. The upstream firebase_spm.rb installs/validates embedding integration; prefer its supported path, inspect generated app target and frameworks, avoid copying scripts unless documented fallback is required. Inspect duplicate symbol/class and dyld risks as well as device/archive signing. Check WatermelonDB/JSI, MMKV/Nitro, Reanimated/Worklets, Notifee, FastImage, Keychain, keyboard, permissions, TrueSheet and existing patches. Do not assume their dynamic compatibility based on static builds. Preserve app identifiers, native lifecycle, permissions, signing, MMKV key and container continuity.

Android Kotlin version change affects the entire native build graph, not Firebase alone. [Kotlin Gradle compatibility table](https://kotlinlang.org/docs/gradle-configure-project.html) should be checked against resolved AGP and Gradle; KGP 2.4.20/2.4.21 is a candidate range, not an approved pin. Check included RN Gradle build and native modules. Do not alter Android DSL flags or upgrade AGP/RN globally just to bypass an error; escalate if necessary. Use Firebase's native default app configuration on both platforms before removing JS fallback. Do not disclose config values in reports.

## 4. Baseline evidence and gates

| ID | Result | Evidence |
| --- | --- | --- |
| SDK01 | PARTIAL | app/auth npm latest pages, three tagged manifests; database npm dist-tag unresolved |
| SDK02 | PASS (tag source) | exact pins and peers inspected; published tarball not installed |
| API01 | PASS (static) | callsite inventory and tagged modular exports reviewed |
| IOS01 | FAIL (configuration) | existing static linkage incompatible with v27 |
| IOS02 | BLOCKED | no Xcode in audit runtime; SPM resolution/build/run not executed |
| AND01 | FAIL (configuration) | KGP 2.2.0 below documented floor |
| AND02 | BLOCKED | native default app config not verified |
| AND03 | NOT RUN | Gradle graph and build not executed |
| BASE01 | NOT RUN | new baseline Jest/TS/lint/scanner not executed here; C1 historical Linux results 123 tests/19 suites, 156 inherited TS diagnostics, lint blocked; establish fresh baseline |
| RUN01 | NOT RUN | no real auth/RTDB, restart/offline, data or native runtime tests |

No phase 3.8 rerun; preserve owner-closed milestone and historical evidence. Audit is complete as a static assessment, not a native compatibility sign-off. Current audit container has Node and Java but no xcodebuild or Gradle command; registry DNS failed. Repository was inspected via GitHub, not a local installed worktree.

## 5. Next execution sequence

- 4.1.2: implement functional Core on locked RNFB 24.0.0 using modular calls supported by both versions. Keep legacy response contracts at required boundaries. Do not remove old paths/exports until consumers move in 4.1.3. Prefer an atomic replacement+consumer migration if an intermediate commit would break compilation. Do not write a shim that invokes deprecated SDK API.
- 4.1.3: migrate consumers and SDK mocks, preserve UID/session checks, normalize errors and safe UI messages. Verify actual type transitions on target install in 4.1.4. Test no-user, stale callbacks, missing vs denied/timeout, batch delete, payload parity and no raw UI error.
- 4.1.4: confirm registry gate, exact package versions and types; install with Yarn, resolve native changes on isolated worktree. macOS: bundle exec pod install, resolve SPM, verify lockfiles/build graph, debug/release simulator and device/archive as available. Android: ./gradlew --version, buildEnvironment, :app:dependencies, :app:assembleDebug and :app:assembleRelease with approved configuration; smoke test. Protect signing and app data. Commit reproducible targeted lockfile/native changes only after resolution.
- 4.1.5: execute relevant Jest, differential TS, lint, scanner, Metro/Hermes and native runtime acceptance. Verify real SDK calls with authorized synthetic accounts only, no production mutation. Report every unresolved gate explicitly. No merge/readiness claim without required compatibility validation or explicit owner decision.

## Sources

- [v27.2.0 release](https://github.com/invertase/react-native-firebase/releases/tag/v27.2.0)
- Tagged [app manifest](https://github.com/invertase/react-native-firebase/blob/v27.2.0/packages/app/package.json), [auth manifest](https://github.com/invertase/react-native-firebase/blob/v27.2.0/packages/auth/package.json), [database manifest](https://github.com/invertase/react-native-firebase/blob/v27.2.0/packages/database/package.json)
- Tagged [App modular API](https://github.com/invertase/react-native-firebase/blob/v27.2.0/packages/app/lib/modular.ts), [Auth root](https://github.com/invertase/react-native-firebase/blob/v27.2.0/packages/auth/lib/index.ts), [Auth types](https://github.com/invertase/react-native-firebase/blob/v27.2.0/packages/auth/lib/types/auth.ts), [RTDB root](https://github.com/invertase/react-native-firebase/blob/v27.2.0/packages/database/lib/index.ts), [RTDB query functions](https://github.com/invertase/react-native-firebase/blob/v27.2.0/packages/database/lib/modular/query.ts), [SPM integration](https://github.com/invertase/react-native-firebase/blob/v27.2.0/packages/app/firebase_spm.rb)
- Official migration [v25](https://rnfirebase.io/migrating-to-v25), [v26](https://rnfirebase.io/migrating-to-v26), [v27](https://rnfirebase.io/migrating-to-v27), [iOS SPM](https://rnfirebase.io/ios-spm)
- npm [app](https://www.npmjs.com/package/@react-native-firebase/app?activeTab=versions), [auth](https://www.npmjs.com/package/@react-native-firebase/auth?activeTab=versions), [database](https://www.npmjs.com/package/@react-native-firebase/database?activeTab=versions) (database result stale)
- [C1 baseline report](../phase-3.8/c1/report.md); repository package.json, yarn.lock, Podfile, Podfile.lock, Gemfile.lock, AppDelegate.swift, Xcode project, Gradle files and Core implementations at baseline.
