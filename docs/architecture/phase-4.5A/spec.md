# Phase 4.5A — Expo Modules Integration

Status: 4.5A.0 owner-approved specification; implementation and native acceptance pending.
Baseline: dev fb5ef954b71824f391910a90049d186c912d35c8 (merged Phase 4.5).
Branch: refactor/expo-modules.

## 1. Owner decisions (frozen)

1. Integrate stable Expo SDK 58.
2. Keep React Native 0.88.1 and React 19.3.0 exactly.
3. Integrate Expo Modules foundation only.
4. Keep RN Community CLI and manually managed ios/ and android/ projects.
5. Retain Metro, Babel and AppRegistry if compatible; only minimal necessary documented changes.
6. Use Expo autolinking after comparing actual native module inventories.
7. Preserve Firebase SPM and dynamic frameworks.
8. No unrelated dependency upgrade, downgrade or replacement.
9. No Expo Router, Prebuild/CNG, EAS, Expo Go requirement, OTA or dev-client migration.
10. Do not install expo-notifications in 4.5A; Notifee and current permissions remain until separately approved phases.
11. Implement corresponding Android integration and static audit; Android native acceptance deferred.
12. iOS native Debug/Release builds and infrastructure smoke/data preservation gates required before merge.
13. ChatGPT owns 4.5A.0 and 4.5A.5 review; Mít owns 4.5A.1–3; Codex on Mac owns 4.5A.4.

## 2. Baseline and upstream evidence

- Source baseline: RN 0.88.1, React and react-test-renderer 19.3.0, RN CLI 20.2.0, Yarn 3.6.4 node-modules linker, Node engine ^22.13.0 || ^24.3.0 || >=26.0.0, New Architecture and Hermes enabled. iOS 16.4 floor, historical Xcode 27.2/iOS simulator 26.2. Android compile/build tools 37, target 36, min 24, Kotlin 2.2.0, Gradle 9.4.1, NDK 27.1.12297006; preserve settings.
- [SDK 58 reference](https://docs.expo.dev/versions/v58.0.0/), [existing RN project integration](https://docs.expo.dev/bare/installing-expo-modules/), [autolinking](https://docs.expo.dev/modules/autolinking/), [precompiled Expo modules](https://docs.expo.dev/guides/prebuilt-expo-modules/). Documentation may track newer releases: verify every applicable instruction against selected stable npm artifact and matching SDK 58 template/source, not main or latest blindly.
- Prior RN upgrade audit (docs/react-native-0.88-upgrade.md) used expo@58.1.1 published bundledNativeModules.json, not installed Expo. Start with 58.1.1 as candidate, verify exact stable availability, peer requirements, resolved core/autolinker/toolchain and RN 0.88.1 compatibility. Compare other stable 58.x only if justified; pin selected exact expo version, report reason and artifact integrity. SDK family compatibility is not proof of exact-patch, binary or native compatibility. Do not silently change RN/React to satisfy a manifest. If no compatible candidate, stop and report.
- Phase 4.5 reported 478/478 Jest (36 suites), 105 inherited TS diagnostics, 2918 edges, zero cycles/prohibited imports, scanner fixtures 3/3, ESLint blocked by missing eslint-plugin-jsx-a11y. Re-run actual merged baseline; prior report is not a new test pass.
- Preserve OP-SQLite 19.0.7, Drizzle 1.0.0-rc.6, RNFirebase app/auth/database 27.2.0, MMKV 4.3.2, Nitro 0.35.9, Keychain, Zustand, navigation and all existing direct resolutions. Retain three Yarn patches (Nitro, Fast Image, Draggable FlatList). Gesture Handler 3.4.0 is an intentional existing divergence from prior Expo ~3.3.0 reference. Check actual package manifests/lockfile, not assumptions about version ranges.

## 3. Dependency and native integration requirements

Add only expo as direct runtime dependency by default. Required Expo transitive foundation modules are expected; enumerate all new native packages, peer issues, duplicate RN/React/Hermes/Metro resolutions and transitive changes. A directly imported tool/module must be declared if required for reproducibility; justify any additional direct dependency and obtain approval if beyond agreed foundation. Use Yarn 3.6.4, exact candidate and yarn.lock; immutable install after resolution. No npm/pnpm lockfile, broad expo install --fix, blanket pod update, deletion of lockfiles or dependency drift. Use read-only SDK compatibility checks (expo install --check, relevant diagnostics) and document intentional deviations instead of suppressing failures.

iOS:
- Inspect actual ios/AppDelegate.swift and ios/SceneDelegate.swift (not ios/moneykeeper/). Current AppDelegate calls FirebaseApp.configure(); SceneDelegate retains RCTReactNativeFactory, dependency provider, Debug dev menu and RCTLinkingManager forwarding, creates scene window. Info.plist uses UIScene manifest. Adapt to selected SDK 58 ExpoAppDelegate / ExpoAppSceneDelegate / factory-provider contract and correct super calls according to versioned source; verify factory ownership and lifecycle exactly once. No copy-paste generic legacy AppDelegate template.
- Preserve Firebase default app initialization exactly once before dependent JS access, existing Firebase project identity, SPM product graph, Info.plist scene configuration, bundle identifier, signing/entitlements, module name moneykeeper, debug root index, release main.jsbundle, launch options, URL/user-activity routing, dev menu and one React runtime. If Expo runtime bootstrap import or registration adaptation is required, prove existing app name and lifecycle unchanged.
- Add Expo autolinking to existing Podfile and compare RN CLI and Expo native package paths/versions, exclusions and duplicates. Preserve use_modular_headers!, use_frameworks! :linkage => :dynamic, react-native-permissions setup, react_native_post_install, prebuilt React-Core configuration marker repair, 16.4 minimum floor, existing compiler/privacy bundle deployment-target workarounds. Preserve Firebase SPM framework embed and duplicate-signature cleanup build phases; inspect their interaction with Expo native pods, generated providers, static/dynamic frameworks and signing. Do not regenerate Xcode project or switch Firebase to CocoaPods. Check exact RN/Hermes ABI and precompiled Expo module eligibility with selected patch; if source compilation is needed, document narrowly scoped reproducible settings and evidence. Never disable Hermes/JSI/New Architecture as workaround.
- Linux cannot resolve actual iOS pods/SPM or produce reliable Podfile.lock. Mít prepares reviewed native source/config only; Codex performs pod install, verifies resolution and commits real generated lockfile/project changes on Mac. Do not fabricate generated files or claim native PASS. Keep existing lockfile until actual resolution; report it as pending. Review all native lock diffs for unexpected upgrades.

Android:
- Integrate SDK 58 supported Expo settings/autolinking and app/host/activity lifecycle wrappers/dispatchers (actual APIs from selected artifacts). Baseline android/settings.gradle explicitly invokes installed RN CLI via node; compare discovered modules to avoid duplicate or missing RN packages. Keep app IDs, RN component name moneykeeper, namespace, SDK/NDK/Kotlin/Gradle settings, existing AGP 9 opt-outs and Hermes/Fabric. Preserve manifest, signing and permissions; do not provision Firebase or add messaging/notification permissions. No requirement to run native Android builds; disclose static-only coverage and inherited Firebase setup gap.

Toolchain:
- Retain RN CLI scripts, AppRegistry module name, app.json, Metro default and SVG transform, Babel dotenv/@env + module-resolver aliases + worklets last, Jest RN preset unless exact Expo integration needs limited changes. Inspect Expo import side effects (winter/global polyfills, fetch, URL, AbortController, encoding, environment, AppRegistry); verify actual HTTP Core assumptions and production bundle contents without enabling real REST. Do not move secrets into public Expo config, add telemetry, print env/credential values or adopt expo export/Expo CLI bundling without demonstrated need and scope review. Preserve existing JS bundle contract. Check JS entry initialization and Expo native module access in runtime, not merely JS import. If needed, use temporary diagnostic entry/fixture with synthetic data; no persistent startup probes or unrelated business changes.
- No app business module refactor, scheduling activation, new permission prompts, native capabilities expansion, storage format/schema/key changes, Firebase policy change or financial logic change. Preserve all Phase 4.1–4.5 contracts and known debt.

## 4. Risk register

| ID | Priority | Risk / gate |
| --- | --- | --- |
| EXPO-01 | P1 | Scene lifecycle or Firebase initialization regression; validate single factory/default app and cold/warm launch. |
| EXPO-02 | P1 | Dynamic frameworks, Expo precompiled ABI, Firebase SPM embedding/signature conflicts; inspect native graph, build both configurations, verify embedded dynamic libs and no duplicate symbols/static embeds. |
| EXPO-03 | P1 | Missing/duplicate autolinked modules or provider generation; compare resolved inventories and native runtime probe. |
| EXPO-04 | P1 | OP-SQLite/Nitro/Hermes JSI runtime regression; verify actual native persistence and integrity. |
| EXPO-05 | P1 | Unapproved dependency drift; exact before/after resolutions and immutable install. |
| EXPO-06 | P0 | App identity/container/credentials/data loss; isolated in-place installation with same identity, synthetic fixtures and restart verification; no reset or migration shortcuts. |
| EXPO-07 | P2 | Metro/SVG resolution and asset regression; debug and release bundle checks. |
| EXPO-08 | P2 | Babel aliases/env/worklets regressions; compile/import checks without disclosing values. |
| EXPO-09 | P2 | Android Gradle/autolinking mismatch; static audit, native deferred. |
| EXPO-10 | P1 | Debug/release bundle entry or dev menu divergence; actual native launch both builds. |
| EXPO-11 | P2 | Expo initialization changes global APIs, including native fetch assumptions; differential JS and native checks. |
| EXPO-12 | P1 | Linux-only evidence cannot satisfy native gates; frozen handoff to Mac required. |

No known financial atomicity, logout/recovery, queue or provisioning risks are resolved by this foundation integration. Previous native gates remain explicit; no production approval.

## 5. Milestones, Git and acceptance

| Phase | Owner | Deliverables |
| --- | --- | --- |
| 4.5A.0 | ChatGPT | Docs-only specification, audit and handoff, AGENTS update |
| 4.5A.1 | Mít | Exact stable Expo artifact selection, baseline/peer/dependency audit, pinned dependency and reproducible lock |
| 4.5A.2 | Mít | Minimal iOS + Android native integration source/config, autolinking before/after |
| 4.5A.3 | Mít | Toolchain and automated regression, frozen candidate, Mac handoff; no merge |
| 4.5A.4 | Codex/Mac | Actual Pods/SPM, Debug/Release builds, native runtime/infrastructure/data checks, generated lockfiles and evidence |
| 4.5A.5 | ChatGPT | Review candidate including native evidence; merge-readiness decision, no auto-merge |

Commit milestones on refactor/expo-modules. Protect dev/main; do not force-push. Mít pushes and opens draft PR targeting dev, reports exact accessible SHA and freezes candidate for Codex; no simultaneous editing. Codex continues same branch after owner handoff; commit native fixes and genuine generated artifacts. Re-run affected and full relevant checks after fixes; record exact tested SHA/tree and final docs-only commits. Do not mark PR ready or merge before native gates pass and owner reviews.

Gate A (Linux): actual baseline and candidate immutable install, Expo version and dependency inventory, native autolinking resolution where possible, config/Swift/Kotlin/Ruby static checks where available; focused/full Jest (TZ=Asia/Ho_Chi_Minh yarn test --runInBand --watchman=false), TS diagnostic comparison by path/code/message, existing lint (inherited blocker), architecture scanner and fixtures, git diff --check. Produce real iOS and Android production JS bundles with existing RN CLI scripts/arguments (outputs outside repo; no secret dumps); verify SVG, aliases, worklets and entry. No new attributable failures or unrelated dependency upgrades. Record CLI/autolinking checks unavailable on Linux as pending Mac gates, not PASS. Preserve exact baseline and candidate inventory and sanitized tool outputs.
Gate B (Mac): verify installed Xcode/Node/Yarn/Ruby/CocoaPods versions, actual pod install and repeatable lock/deployment verification, SPM resolution, iOS simulator arm64 Debug/Release build and actual launch (with Metro for Debug and offline embedded bundle for Release), native Expo Modules probe e.g. selected shipped module callable through real native runtime, not just an import or mocked JS; one RN factory/scene and Firebase default app, dev menu/linking and foreground/background/cold launch. Check framework linkage, duplicate embeds and ABI. If release archive/signing not exercised, record deferred distribution gate; no App Store claim.
Gate C (Mac): isolated disposable simulator with synthetic data and approved development Firebase test account only if authorized/available. Compare baseline install at same bundle identity to in-place candidate upgrade; no uninstall/erase, no production data, no global clear/reset. Verify real OP-SQLite/Drizzle read/write and integrity, preserved schema/record counts and totals, MMKV values/ownership metadata, Keychain synthetic isolated service bytes/access and Firebase session persistence after restart, without logging sensitive content. Use safe fixture-specific assertions and read-only checks for existing financial state. Test native global/HTTP client compatibility using local controlled/mock endpoints, no live REST activation; no financial cloud mutations. If authorized auth fixture unavailable, mark required auth gate BLOCKED and obtain approval/test setup rather than claiming pass. Preserve old files/data; do not change auth recovery, schema, keys or credentials to make smoke pass.

Maintain docs/architecture/phase-4.5A/compatibility-audit.md, execution-state.md, implementation-report.md, validation-matrix.tsv and codex-handoff.md. Record actual commands, environment, exact tested SHA, artifact versions, native inventory, decisions and evidence with no secrets. Separate inherited failures, blocked/deferred and passed. Native iOS acceptance required; Android native and full business acceptance deferred. No Phase 4.5B/4.5C/4.6 implementation.
