# MoneyKeeper 4.5A.4 — Mac handoff (not executed)

**Candidate:** Use the exact accessible SHA in the Phase 4.5A draft PR and the [execution checkpoint](execution-state.md). Keep `refactor/expo-modules` as the only write branch. The baseline for the in-place upgrade is merged `dev` at `fb5ef954b71824f391910a90049d186c912d35c8`, not an Expo Go install. Gate A is Linux static/JS evidence only. Gate B/C below must pass before the owner considers merging. Do not advance 4.5A.5/B/C/4.6 or auto-merge.

## Preparation

1. Verify Mac tooling before changing anything: `git status --short --branch`, `node -v`, `yarn -v` (repository pins 3.6.4), `ruby -v`, `bundle -v`, `xcodebuild -version`, `xcrun simctl list runtimes`, and enough disk for two builds. Historical Xcode 27.2 / simulator iOS 26.2 is context, not a native requirement substitute. Use an arm64 disposable iOS simulator and separate derived data directories. Do not reset a shared simulator, uninstall MoneyKeeper, or clear existing user data.
2. Fast-forward from the draft PR head, confirm `git rev-parse HEAD`, and run `yarn install --immutable`. Verify `expo@58.1.1`, React 19.3.0, RN 0.88.1, Hermes and New Architecture. Do not run `expo prebuild`, `expo install --fix`, `pod update`, or migrate away from RN CLI.
3. Resolve CocoaPods for real on Mac: use the repo Gemfile (run `bundle check` and install only its locked gems if needed), then `bundle exec pod --version` and `(cd ios && bundle exec pod install)`. Inspect `git diff -- ios/Podfile.lock` and workspace/project changes. Expect Expo/Core/JSI and the Expo package's bundled foundation pods/provider additions from the exact lock, only expected CocoaPods graph changes, unchanged React/RN/Hermes/JSI, Storage/DB, same app identity, and Firebase 13 via the existing SPM graph, not Firebase Apple pods. Verify generated `ExpoModulesProvider`, per-pod dynamic frameworks and any static artifact linkage. Repeat `(cd ios && bundle exec pod install --deployment)` once the genuine lockfile is in place to confirm reproducibility. Never hand-edit a generated lockfile or blanket-upgrade pods to make it pass.
4. Resolve packages on the existing workspace, not a regenerated project:
   ```sh
   xcodebuild -resolvePackageDependencies -workspace ios/moneykeeper.xcworkspace -scheme moneykeeper
   xcodebuild -workspace ios/moneykeeper.xcworkspace -list
   xcrun simctl list devices booted
   ```
   Preserve FirebaseCore/FirebaseAuth/FirebaseDatabase products, the Firebase default app and custom SPM embedding and duplicate-signature cleanup phases. Compare actual native libraries with the baseline; inspect `otool -L`, `codesign --verify --deep --strict`, and framework directories of the built app. Check for one copy of each dynamic framework, no erroneous static framework embedding, no duplicate symbols or signatures, correct types/architectures, and no Expo/RN/Hermes JSI ABI mismatch. Preserve app IDs, entitlements, runtime modules/permission choices and Info.plist. If changing the graph is necessary, keep changes scoped and explain them before touching protected dependencies.

## Gate B — iOS Debug and Release

Use the actual scheme and booted disposable device UDID:
```sh
yarn start --reset-cache
# In a separate terminal:
xcodebuild -workspace ios/moneykeeper.xcworkspace -scheme moneykeeper \
  -configuration Debug -destination "platform=iOS Simulator,id=$SIMULATOR_UDID" \
  -derivedDataPath "$DEBUG_DERIVED_DATA" build
xcodebuild -workspace ios/moneykeeper.xcworkspace -scheme moneykeeper \
  -configuration Release -destination "platform=iOS Simulator,id=$SIMULATOR_UDID" \
  -derivedDataPath "$RELEASE_DERIVED_DATA" build
# Use the exact app product path from the above build and read CFBundleIdentifier from its Info.plist.
xcrun simctl install "$SIMULATOR_UDID" "$APP_PRODUCT"
xcrun simctl launch "$SIMULATOR_UDID" "$BASELINE_BUNDLE_ID"
```

- Debug must load `index` through RN Metro on the app's debug transport; ensure dev menu (keyboard/shake) still works. Release must boot its embedded `main.jsbundle` with Metro stopped. Verify `moneykeeper` AppRegistry key, one Expo React factory/one RN runtime/one window per scene, initial and foreground/background lifecycle, warm resume and cold restart. Check existing URL/user activity routing with only permitted synthetic local URLs and confirm one delivery per invocation; don't add URL schemes or capabilities to force tests. Confirm only one Firebase default app and initialization before dependent reads.
- Call an actual registered Expo native module through the real runtime (inspect generated module names first; for example, call the verified read-only `await globalThis.expo.modules.ExpoKeepAwake.isActivated()` and assert the boolean result from an ephemeral, synthetic diagnostic). Use the app's production entry, or a scoped probe invoked by it without committing the probe. Assert presence, actual method result and no fake JS fallback; importing a package or enumerating a mock is not a pass.
- Compare actual runtime HTTP globals to baseline and run a controlled local-only check (GET/timeout/abort) without enabling real REST or credentials. Expo's main JS entry installs optional global replacements if imported; this phase deliberately keeps it out of startup. Preserve RN Fetch/URL/AbortController behavior, distinguish client JS policy from native redirect/cookie behavior, and keep Phase 4.4’s real REST verification open.

## Gate C — in-place data preservation on the same bundle ID

- Use a disposable and explicitly authorized synthetic fixture. Install and launch the baseline on the dedicated simulator, seed isolated app-owned records (synthetic local DB, known MMKV preferences/owner readiness, and a unique disposable Keychain service). Capture redacted baseline counts, schema/durable file identity and known totals with read-only checks. A Firebase development account must be explicitly authorized; if unavailable, mark the native authenticated gate **BLOCKED**, do not try a production account or create an account without permission.
- Install Release candidate *over* baseline on the same simulator and app identity, without uninstall, key rotation, re-provisioning, DB recreation or destructive cleanup. Verify the local container and original rows/totals and owner/readiness survive. Exercise controlled OP-SQLite/Drizzle read/write against synthetic records, inspect SQLite schema and `PRAGMA integrity_check` on a stopped read-only copy, verify MMKV values and Keychain fixture bytes through the app without printing them, and check Firebase session persists across a cold restart if the approved test account exists. Verify ownership failure stays fail closed, not a permission/data-loss bypass. Do not write financial records or credentials to a production backend.
- Native runtime failure, data loss, missing modules/provider, unexpected pod drift, duplicate Firebase/React instances, missing offline bundle or unknown ownership all block acceptance. Stop and preserve the fixture and evidence, rather than clearing it to get a green run.

Report exact head/tool versions, genuine Podfile.lock/project changes, separately evidenced Debug/Release launches, module probe, lifecycle, JSI/infrastructure/data preservation, and any blocked gate. Re-run affected Linux/JS assertions and full relevant regression after scoped fixes. Android native acceptance and distribution archive/signing (if not executed) remain deferred. Do not claim production readiness.
