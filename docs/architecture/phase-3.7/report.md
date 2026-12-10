# Phase 3.7 architecture consolidation

**Implementation complete. Native and merge acceptance remain PARTIAL.** The cleanup is verified through compiler differential, Jest, static architecture analysis, Metro/Hermes, a fresh iOS Simulator Release build and non-authenticated native smoke. Authenticated acceptance and the full update gate need separate evidence.

## Baseline and scope

- Branch `refactor/modular-architecture`. A fetch confirmed that local and remote both started at reviewed commit `063e985d24c9f9e483b86c2a07f6e8fbc2a2ef71`. The original migration baseline and fetched `origin/dev` were `2861498d23df67400fb785e979813e38ed847e14`.
- Reviewed input includes the attached Master Specification, the phase-specific brief and the committed [implementation plan](../phase-3.0/migration-plan.md), configuration inventory, mappings, artifacts and reports. A separate Final Implementation Plan file was not present in the checked workspace. The phase brief explicitly authorizes updating the architecture section of AGENTS.md in this phase.
- Baseline inventory has 964 tracked files, 720 under `src`, 338 under `src/modules`, 195 assets and eleven modules. Removing the one remaining legacy file leaves 719 tracked source paths across the six approved roots. The supplied Master Specification remains untracked.

## Changes

The removed module contained two side-effect-free declarations. The TypeScript checker identified `CREATE_MODE` and the empty legacy `BASE_URL` only at their original declaration sites. A separate Core HTTP `BASE_URL` declaration is unchanged. Git searches covered native/project configuration, scripts, data, mocks and runtime sources. The AST scan found no references to the old module and no computed import requiring further review.

Seven obsolete TypeScript aliases were removed. Babel's installed resolver compiled `'/*'` as the literal pattern `^/\\*(/.*|)$`, and there were no matching references. The obsolete alias map and commented examples were removed. The Babel root, iOS/native extensions, dotenv, worklets and WatermelonDB decorator override remain intact. Installed Babel confirmed all seven model classes still emit legacy decorated-field descriptors. Source, Babel and Jest resolution continue to work with the six approved aliases.

The [updated scanner and audit](dependency-audit.md) find zero boundary violations, unresolved local imports, case mismatches and cycles, including no combined mixed cycle. The 13 edge increase reflects splitting combined type and runtime imports. The existing localization package gap and five narrow Settings leaf accesses are recorded. No new compatibility export was needed.

The [mapping](final-file-mapping.tsv) accounts for all 410 original source rows. The reviewed inventory recomputes as 342 rows with exact planned paths and 68 with deviations, affecting 78 proposed destinations. All deviations have migration-delta evidence. The reconciliation labels 316 rows MATCHED, 62 RELOCATED, 16 RETAINED, 13 SPLIT and 3 CONSOLIDATED. Zero rows are unresolved. The two verified declaration removals are recorded under the original mixed constants row and in the [phase delta](migration-delta.tsv). The [twelve planned additions](planned-additions-reconciliation.tsv) are matched or reconciled with narrower APIs. All [195 original assets](retained-assets.tsv) keep the same Git blobs.

[Project README](../../../README.md) and [architecture overview](../README.md) document the actual setup and dependencies. [AGENTS.md](../../../AGENTS.md) changes only Section 3. The rest of the file is byte-identical. The financial notes in `logic.md` retain their full old body after a historical notice.

## Original Phase 3.7 validation

Environment was Node 22.22.2, Yarn 3.6.4, TypeScript 5.9.3, Xcode 27.2 (27B52) and iOS 26.2 on an iPhone 17 Pro arm64 simulator. The installed Pods manifest matches `ios/Podfile.lock`.

| Check | Actual result |
| --- | --- |
| `yarn tsc --noEmit --pretty false` | **FAIL, inherited.** Exit 2 before and after. All 156 diagnostics match by path, line, column, source expression, code, message and occurrence. Output is byte-identical. [Diagnostic delta](typescript-delta.tsv) |
| `TZ=Asia/Ho_Chi_Minh yarn test --runInBand --watchman=false` | **PASS.** Exit 0, 19 suites and the same 121 tests by name and outcome before and after. |
| `yarn eslint src` | **BLOCKED.** Exit 2. Existing configuration requires missing `eslint-plugin-jsx-a11y`. |
| Phase 3.4 and 3.7 AST scanners | **PASS.** Old inventories match before/after. New scan yields 2,683 rows and reproduces byte-for-byte. Two focused Node scanner cases pass. |
| Production iOS Metro and optimized Hermes | **PASS.** Exit 0. Bundle from `index.js` is byte-identical to the baseline bundle. All 115 distinct copied assets match, and Metro reports 117 asset entries. `hermesc -O -emit-binary` produced HBC format 99. |
| Fresh Release simulator build | **PASS.** Exit 0 in 4m 01s. The unchanged iOS workspace and scheme were built into new temporary DerivedData. |
| Actual Release launch | **PASS, pre-authentication.** Installed JS bytecode matched the new build. The Vietnamese Sign In screen rendered. |
| Native WatermelonDB/JSI probe | **PASS, isolated.** The committed Phase 3.4 probe ran separately in a copy of the new Release app. It reported JSI and seven tables. Real repository writes seeded only synthetic rows. The restart read the same rows and MMKV state. Read-only SQLite snapshots before and after restart matched, and normalized values match the prior Phase 3.4 financial probe. This verifies the exercised data paths on the current native build. |
| Authenticated iOS acceptance and upgrade | **NOT RUN.** Same-UID offline/cold startup, onboarding, logout and restart, live report parity, and full application upgrade/persistence acceptance remain open. No authorized synthetic Firebase session was available. The probe restart did not compare separate application versions. |
| Android and Debug | **NOT RUN.** Android remains outside scope and the requested native smoke used Release. |

```sh
QA=$(mktemp -d)
mkdir -p "$QA/assets"
yarn react-native bundle --platform ios --dev false --entry-file index.js \
  --unstable-transform-profile hermes-stable --max-workers 2 \
  --bundle-output "$QA/main.jsbundle" --assets-dest "$QA/assets"
node_modules/hermes-compiler/hermesc/osx-bin/hermesc -O -emit-binary \
  -out "$QA/main.hbc" "$QA/main.jsbundle"
xcodebuild -workspace ios/moneykeeper.xcworkspace -scheme moneykeeper \
  -configuration Release -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath "$QA/derived" ARCHS=arm64 CODE_SIGNING_ALLOWED=NO build
```

The Release app's HBC SHA-256 is `1566a8bafcaa245309384c52c5f6494949f40668ddfcee4aa31861f44b5ef70c`. Local build and smoke evidence reside in `/tmp/moneykeeper-phase37`.

## Corrective follow-up

The corrective baseline is `213ed9ba2347934658935a2cb624cd72689c6810` on `refactor/modular-architecture`. Fetch confirmed local and remote were at that revision. The tracked working tree was clean and both supplied briefs remained untracked.

- **F-01** corrects classification of wrong-case spellings of the six active aliases, including missing targets. The scanner preserves the input spelling and records the expected alias and tracked path when available. The new fixture reproduced the reviewed scanner's `missing-package` classification for `Modules/auth/store`. [Dependency audit](dependency-audit.md)
- **F-02** restores the original P0 severity for logout cleanup including pending sync, cleanup recovery and multi-step financial write atomicity. The register traces all three risks to Phase 3.0 and cites the current implementation. Existing P1 entries and the other debts are preserved. The P0 findings remain open and mitigation requires a separately approved task. [Technical debt register](technical-debt.md)

| Corrective check | Actual result on Node 22.22.2 and Yarn 3.6.4 |
| --- | --- |
| `node --test docs/architecture/phase-3.7/verify-scanner.cjs` | **PASS.** The two existing tests passed before the change. With the added fixture, the reviewed scanner exited 1 on the casing assertion and the corrected scanner exited 0 with 3 passing tests. |
| `node docs/architecture/phase-3.7/scan-imports.cjs "$OUT"` | **PASS.** The reviewed scan and two corrected runs exited 0. All four output TSVs match each other and the committed evidence byte-for-byte. The tree retains 2,683 edges, zero unresolved local paths, casing or boundary violations, legacy references or cycles, and one inherited external package gap. |
| `yarn tsc --noEmit --pretty false` | **FAIL, inherited.** Exit 2 with 156 diagnostics. Output matches the original Phase 3.7 run byte-for-byte. |
| `TZ=Asia/Ho_Chi_Minh yarn test --runInBand --watchman=false` | **PASS.** Exit 0, with the same 121 tests in 19 suites by name and outcome. |
| Risk register, protected scope and `git diff --check` | **PASS.** The three original P0 risks are traceable, and unrelated debt entries match the reviewed register. Five Phase 3.7 files changed. Source, assets, persistence, AGENTS.md, historical evidence, entry, configuration, dependencies and native paths match the reviewed commit. The six source roots, 410 mapping rows and 195 original assets are unchanged. |
| ESLint, Metro/Hermes and native build/runtime | **NOT RUN for the corrective commit.** Results above are from the original Phase 3.7 implementation. |

The corrective implementation and its scanner checks are complete. Overall migration acceptance is **PARTIAL**. Authenticated Firebase, same-UID offline and cold startup, onboarding, logout, native report parity and true in-place upgrade persistence remain open. Phase 3.8 execution and merge readiness require separate review.

## Protection and review

Git verifies that the only change inside `src` is the obsolete constants file. Account, transaction and report logic, SDK configuration, persistence contracts, physical schema and JSI, package/dependency files, native projects, tests, earlier audit artifacts and skills are unchanged. Core's Notifee wrappers, demos and sample sync, both Report repositories, Notifications placeholder, inactive onboarding DateConfig and navigation drafts are preserved. [Technical debt register](technical-debt.md) tracks inherited issues and approval needs.

Phase 3.7 provides the code and evidence for owner review before Phase 3.8. Native acceptance and merge readiness remain open. The deliverables belong on the existing refactor branch. The isolated Phase 3.8 acceptance workflow and PR are reserved for that phase.
