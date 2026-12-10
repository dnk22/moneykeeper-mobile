# Phase 3.8-C1 · Handoff to Codex on Mac

**Candidate:** Review and freeze the commit titled `fix(report): include legacy nullable exclusion flags in dashboard totals` on `origin/refactor/modular-architecture`. Identify the exact SHA through Git before building; do not build a moving ref or assume a later HEAD is this candidate. Parent evidence is `dad81ce286e335238fb98d2655cbb7db69a34d11`. Compare with original B `2861498d23df67400fb785e979813e38ed847e14`; keep the failed C result `dbc59718ab61b7f486d19cb141623619a4ce4a36` as historical evidence.

Only the four Dashboard SQL predicates, the Dashboard regression test and this C1 evidence folder changed. [Report and Linux results](report.md). The historical matrix and evidence manifest are untouched. Do not treat the Linux replay, the previous C native installation or a substituted probe bundle as C1 acceptance.

## Rebuild and identify the produced app

Use a fresh detached checkout of the reviewed C1 SHA and the same Xcode, locked Pods and sanctioned QA configuration from [the original build record](../build-and-runtime.md). Keep the existing Mac QA root and old logs untouched; use a new temporary output root for the candidate. Review build prerequisites locally (the existing record documents ignored generated inputs in isolated checkouts). Example build commands in the isolated checkout:

```sh
OUT=$(mktemp -d)
mkdir -p "$OUT/assets"
yarn install --immutable
yarn react-native bundle --platform ios --dev false --entry-file index.js \
  --unstable-transform-profile hermes-stable --max-workers 2 \
  --bundle-output "$OUT/main.jsbundle" --assets-dest "$OUT/assets"
node_modules/hermes-compiler/hermesc/osx-bin/hermesc -O -emit-binary \
  -out "$OUT/main.hbc" "$OUT/main.jsbundle"
xcodebuild -workspace ios/moneykeeper.xcworkspace -scheme moneykeeper \
  -configuration Release -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath "$OUT/derived-clean" ARCHS=arm64 CODE_SIGNING_ALLOWED=NO build
```

The unsigned simulator build is compilation evidence, not authenticated-runtime proof. Continue the recorded Keychain/signing diagnosis with the authorized QA targets and local credentials; do not expose them or change tracked signing or permissions. Record executable architecture, build identity, and the built/installed Hermes hashes for the specific run. Verify that simulator installation matches the C1 production-entry payload.

## Native reruns and gates

1. Re-run both `legacy-null` and `explicit-zero` on separate disposable native probe instances. Use a temporary copy of [the frozen fixture](../scripts/native-parity.fixture.js). For the C1 probe run, change only its expected series for the legacy variant to `[40,45,30]` (both variants now use that expectation for C1), and leave the original B expectation `[40,52,37]`. Keep the source fixture, results and evidence for C unedited. The relative monthly query needs the controlled fixture day/timezone; if the month has rolled over, record the consistent date adjustment in new evidence. Re-check the two debt queries for synthetic apostrophe and missing-person cases.
2. Separately verify the real Dashboard widget/its functional caller and both affected query implementations, including report navigation and refresh after controlled edits/deletion. The class implementation has no additional live Dashboard consumer in the reviewed revision. Record candidate SHA, results and execution class for the affected acceptance rows without overwriting the frozen C matrix.
3. Complete authorized production-entry authenticated smoke and full B→C1 in-place S0/S1/S2 with real production bundles and verified payloads. Verify the UID, authenticated readiness, offline restart, stored transaction IDs/amounts/relationships, MMKV, SQLite integrity, pending sync queue and report parity. Preserve QA-UPGRADE and its original snapshots. Isolate all fault tests on distinct disposable synthetic fixtures; never use the upgrade device for destructive scenarios.
4. Re-run or explicitly justify each candidate-dependent case in [the acceptance matrix](../acceptance-matrix.tsv). RPT-04 remains a historical failure on C; report C1 native retest separately. Do not close Phase 3.8, merge or declare production readiness until the remaining approved gates and risks are resolved.

No credentials, signing materials, mobile build artifacts or raw snapshots belong in Git.
