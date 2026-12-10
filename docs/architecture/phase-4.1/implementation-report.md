# Firebase infrastructure modernization

## Core and consumers

The original native iOS lifecycle calls `FirebaseApp.configure()` before the React Native scene starts. The app target retains the same Firebase plist, bundle ID and entitlements. `getDefaultFirebaseApp` lazily retrieves and caches the default native app for both Auth and RTDB. The path and type modules have no SDK initialization side effects.

| Former interface | Replacement | Consumers |
| --- | --- | --- |
| JS Firebase config service and named-app fallback | `getDefaultFirebaseApp` | Core Auth and RTDB |
| Auth service object in Core | Modular functions in `auth/auth.client.ts` | Auth module, App session workflow and Settings |
| `getDefaultPath` and `get` | `readDefaultData` and `readUserData` | Bootstrap and Bank, Profile and Settings repositories |
| `set`, `update`, `remove` and `removeMultiple` | UID-scoped functions in `database/database.client.ts` | Account, Transaction, Category, Profile and Settings repositories |
| Instance value listener and `off` | `subscribeToUserData` and returned SDK unsubscribe | Profile repository |

Application and module-level entry points retain their existing provisioning, ordering and fallback responsibilities. The Profile repository preserves its no-authentication null callback and no-op disposal. Authorization/read errors remain explicit. Read results and listener values are checked against the current identity and a captured session generation. Settings captures that guard across its read/merge/write. Financial writes with an acknowledged SDK result keep their existing outward success semantics. The adapter does not introduce a write timeout or retry after dispatch.

The payload helper preserves its existing shallow spread and the two WatermelonDB metadata keys with undefined values. The client passes the resulting shape to the SDK without trying to recursively reinterpret missing keys or nulls. Multi-location removal is a single root update with validated UID-prefixed keys and null values. Existing read deadlines are 15 seconds and 30 seconds for profile reads. The JavaScript timeout bounds the caller's wait while an in-flight native operation may continue.

The native RTDB wrapper sources for both 24.0.0 and 27.2.0 apply the false persistence default before creating references. The repo has no persistence-enabled Firebase preference. This replaces the previous fire-and-forget setter with the native initialization path. The actual native v27 `get()` is distinct from the v24 modular wrapper around `once('value')`. Runtime connectivity, cache and error behavior need their own validation.

## Validation baselines

The frozen audit baseline was `a7a92e238717a367391d941534e22ca643637cbf`. The modular v24 checkpoint is `96c8ce8`. Baseline Jest passed 123 tests in 19 suites. The v24 checkpoint passed 130 in 20 with the existing Jest setup and a temporary strict-mode bootstrap. The tests use modular SDK mocks. The app retains its native integrations and no app target, data schema or storage key changed in the v24 checkpoint.

TypeScript reported 156 baseline diagnostics and 140 at the modular checkpoint. The removed set was 16 diagnostics from the obsolete JS configuration. The settings navigation overload prints its existing alternatives in a different order after the source import graph changes. The configured ESLint command is blocked by the same missing plugin. Architecture scanning compared 2,683 baseline and 2,710 modular edges with no new boundary finding or dependency cycle. The three scanner tests passed.

## RNFirebase v27 candidate

npm reports stable 27.2.0 for App, Auth and Database. Auth and Database both require App exactly 27.2.0. The published packages resolve Firebase JS SDK 13.3.0 and declare Firebase Apple SDK 13.1.1. The Yarn upgrade uses exact pins and the immutable install passed. Yarn reports upstream transitive Firebase compat peer warnings and existing tooling peer warnings. There are no additional direct dependencies. [RNFirebase v27.2.0](https://github.com/invertase/react-native-firebase/releases/tag/v27.2.0)

The v27 Auth types use the public root exports. iOS uses dynamic CocoaPods wrappers and Swift Package Manager for Firebase Apple SDK. CocoaPods installed RNFirebase App, Auth and Database 27.2.0 and removed the prior Firebase 12.10.0 pods. The published RNFirebase helper added the app-target FirebaseCore product, relevant build settings and official embedding phases. AppDelegate explicitly imports FirebaseCore and still configures the same default app. [RNFirebase iOS SPM guide](https://rnfirebase.io/ios-spm) · [RNFirebase v27 guide](https://rnfirebase.io/migrating-to-v27)

V27 candidate JavaScript checks passed 130 Jest tests in 20 suites, static scanner and its three tests, production Metro on `index.js`, and optimized Hermes bytecode v99. Candidate TypeScript output is identical to the v24 checkpoint and retains 140 inherited diagnostics. ESLint still exits 2 because `eslint-plugin-jsx-a11y` is unavailable. The native build/run evidence is tracked separately in the validation matrix.

## iOS build and runtime

Xcode 27.2 on an arm64 host resolved 13 packages in `Package.resolved`. Firebase Apple SDK resolves to 13.1.1 at `dc6dfd442b1f3ec215ed62b8beb2623ffab010d6`. The app still targets iOS 16.4 and uses `org.native.moneykeeper` with its existing Firebase plist and simulated keychain entitlement. The Firebase configuration was compared without reading values into the report.

The first Release attempt failed linking WatermelonDB's C++ JSI symbols under dynamic CocoaPods linkage. The existing Hermes framework exports those symbols. A target-specific linker flag in the existing Podfile hook supplies that direct link while Hermes is enabled. The regenerated WatermelonDB binary links `hermesvm` and `React`. This change preserves WatermelonDB, its JSI path and the existing patches.

```sh
bundle exec pod install
xcodebuild -workspace ios/moneykeeper.xcworkspace -scheme moneykeeper \
  -resolvePackageDependencies -clonedSourcePackagesDirPath "$QA/spm"
xcodebuild -workspace ios/moneykeeper.xcworkspace -scheme moneykeeper \
  -configuration Release -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' \
  -clonedSourcePackagesDirPath "$QA/spm" -derivedDataPath "$QA/derived-Release" \
  ARCHS=arm64 CODE_SIGNING_ALLOWED=YES CODE_SIGN_IDENTITY=- build
```

CocoaPods installation, SPM resolution and final Release and Debug builds exited 0. The Debug build used the same command with its own configuration and DerivedData. The compiled Release app passes strict ad-hoc code-signature verification. Its installed Hermes bytecode matched the build product. The app launches as arm64 and the inspected app and framework binaries contain a single defined `FIRApp` class, in FirebaseCore. The delivery includes the Firebase wrappers, WatermelonDB, Hermes, Nitro/MMKV, Reanimated, FastImage, Permissions, the keyboard controller and TrueSheet.

The production-entry Release app launched on the dedicated QA simulator. Synthetic identity A reached onboarding through the normal sign-in form, retained the signed-in session on reopening, completed the defaults flow and reached Main. After a confirmed simulator process stop, a fresh launch opened Main. Read-only SQLite inspection while stopped reported integrity `ok` and schema version 1. The expected MMKV data and CRC files were present. Only the approved QA project and synthetic data were used. No signup or password-reset email was triggered.

See the [validation matrix](validation-matrix.tsv) for distinct build, mock, production UI and probe observations. Raw logs and simulator fixtures remain outside Git under the private checkpoint directory.

Debug opened Main using a separate loopback Metro server. Account and Reports tab interactions returned successfully. The Release onboarding interaction exercised the keyboard and the existing animated navigation. The simulator restart and JSI/persistence checks are scoped smoke coverage.

## Native Core QA probe

An isolated second simulator used a copy of the same signed native Release product with a disposable Hermes test entry. The application's production entry and committed source stayed intact. Synthetic identity B signed in and the probe verified the default app, Auth observer/UID and credential shape, profile and default reads, a missing path, and RTDB create, nested update, null deletion, listener delivery, unsubscribe invocation, atomic multi-location delete and final removal. The disposable remote path was verified absent before and after the test. The fixture also checked nested undefined omission, numeric/boolean fields and array values through actual serialization.

The probe bounded an uncached read with RTDB networking disabled for its own database connection. The result was an accepted error or deadline outcome, and the fixture restored connectivity without adding a write retry. A real WatermelonDB JSI query and MMKV writes/reads passed. After restart the probe verified its own Firebase session and MMKV marker. Two read-only signed-out requests to unseeded default-data keys returned missing results in this QA project. They did not produce a server denial. The fully isolated cloud-denied read/cancellation fixture was unavailable. Permission-denial normalization and a post-disposal callback are covered by Jest instead of a remote rule change.

The simulator confirmed useful runtime coverage for the requested Firebase migration. Physical signing and hardware remain unverified. Android native configuration and runtime remain deferred. No device or production release is authorized by this evidence.

Filtered simulator logs did not produce an RNFirebase namespaced-API deprecation, an Objective-C duplicate-class warning, or a missing-library dyld warning. The API check used the actual installed v27 exports. The standalone production Hermes output and final native app payload are separate artifacts.

The installed Release bytecode SHA-256 was `586a5850ae7af28010e80115d56629e92d09cb35388bd96e85046a3b3139be0c`. The tested source is `30649da86dd33ebd880be789e2469a5d8e01be5f`. The evidence-only follow-up has no application changes.
