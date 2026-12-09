# Database and persistence parity

## Source contract

| Area | Verified |
| --- | --- |
| WatermelonDB | The same 0.28.0 connection and registered models use `SQLiteAdapter`, database `personalExpense`, schema version 1 and `jsi: true`. Registration order, `onSetUpError`, disabled migrations and `clearAllData` body are identical. The probe never calls the clear operation. |
| Schema and models | All 7 SQLite table definitions, metadata and indexes match the baseline. All 81 application column names reconcile against the Phase 3.0 inventory. The source schema contract matches after normalizing only its import specifier. The decorators, relationships, optional/index flags and timestamps are preserved. |
| Babel | The override now matches only `src/core/database/models/*.ts` with the same default lowering profile. Test paths with both slash styles match. With Metro's iOS Hermes-stable caller, legacy decorated-field descriptor counts before and after are 29 account, 8 balance, 6 bank, 1 contact, 4 queue, 20 transaction and 10 category. Emitted model code matches after normalizing require paths. |
| SyncQueue | The same singleton and collection, table name plus optional record ID lookup, create/update and delete semantics, JSON serialization, return values and enum declaration order. Removing the barrel export moves initialization to real queue consumers. |
| MMKV and Zustand | Exactly one existing storage instance, ID `money-keeper-storage`, and the same encryption configuration. Storage, key definitions and Zustand adapter are byte-identical. Four persisted store implementations and scoped reset order differ only in import paths where touched. |

## Build provenance and runtime

Both devices were isolated iPhone 17 Pro arm64 simulators on iOS 26.2. The storage fixture bundles run on Hermes without Metro. The QA storage app uses `org.native.moneykeeper` on a single simulator throughout. The baseline app copy used the verified Phase 3.1 native artifact, whose original production HBC SHA-256 is `f74c34b2fb07bfc045fe6985774697b34305def0ef7ace705c31416e4828714b`. The baseline probe was bundled against the reviewed checkout at `624db98`, before any tracked source edit. The migrated probe uses a copy of the newly compiled 3.2 Release artifact. Its only difference from the fresh native artifact at install time is the separately bundled probe entry. Probe HBC hashes and installed bundle byte comparisons establish which JS each test ran.

| Bundle | SHA-256 |
| --- | --- |
| 3.1 storage probe | `901e418d68619c504af324187020002d9ee149d2ea6f1af3f9e31fe9f56dce78` |
| 3.2 storage probe | `58abe4d25134efc1e3a5f027d230c11179117a5a84946b5813ed6ef2e9711624` |
| 3.2 actual Release | `8e5842a3a1999e2a7456b77d951d9111dfe9eb380b01d793b016cc222cb83774` |

| Observation | 3.1 seed | 3.1 restart | 3.2 in-place install | 3.2 restart |
| --- | --- | --- | --- | --- |
| Probe console rendered in app | PASS, seeded | PASS, read existing | PASS, read existing | PASS, read existing |
| Actual underlying dispatcher and registry | JSI, 7 model class names | Same | Same | Same |
| WatermelonDB batch and reactive writes | Seed batch, then temporary create/update/query/delete and count observer | Temporary write and count observer | Temporary write and count observer | Temporary write and count observer |
| Committed fixture rows | 2 accounts, 2 transactions, 1 balance and 1 queue item | Same | Same | Same |
| Queue evidence | CREATE then UPDATE under the same matching key and ID. Temporary DELETE item read and removed. | Pending UPDATE retained. Temporary queue CRUD passed. | Same | Same |
| Native Zustand/MMKV | 4 hydrated stores with persist version 1. Owner, hideBalance, onboarding/local-data metadata, payment date, category marker and legacy key present. PIN absent from persisted state. | Same, with empty hydrated PIN | Same | Same |
| Closed-app read-only SQLite | Captured after baseline restart | Integrity OK, user_version 1, 81 columns | JSON snapshot matches baseline restart byte-for-byte | Same |
| Native MMKV data and CRC files | Captured after baseline restart | Baseline pair captured after terminate | Both match baseline byte-for-byte | Both match baseline byte-for-byte |

The baseline and post-install SQLite snapshots include the schema and index SQL, table metadata, counts, ordered record IDs and links, and serialized queue payload. Accounts `p32-account-a` and `p32-account-b` retained 125 and 275 VND. Their linked transactions retained 30 and 40 VND. The balance linked to the first account and transaction retained open 125, movement 30 and closing 155 VND. The single queue record retained its generated ID, `finance_transaction` as table, `p32-transaction-a` as record ID, UPDATE as persisted action 1 and payload `{"amount":30,"currency":"VND"}`. Account and transaction probes exercise the existing storage API with synthetic values.

CoreSimulator assigned a different filesystem container path on install. The fixture kept the same simulator and bundle ID, and the migrated process reported reading existing rows. Its SQLite snapshot and encrypted MMKV data and CRC comparison verify preservation across the install. There was no uninstall, erase, database reset, cloud sync or access to owner data.

The unmodified production artifact separately launched to the Vietnamese sign-in form on a fresh QA device. Its installed Hermes bytecode matched the freshly built bundle. Authenticated flows require an authorized synthetic Firebase account. Sign-in, owner data restoration, authenticated navigation, account/transaction flows and logout remain unverified. Keychain use through the Axios refresh flow and actual notification permission/scheduling delivery were not run. The probe establishes the exercised storage contracts. Full financial workflow and upgrade acceptance remain later gates.

## Reproduction

Use the checked-in synthetic [fixture source](storage-probe.fixture.js) only on dedicated disposable QA simulators. Run the bundle commands from the repository root. Copy the fixture into a temporary root entry named `phase32-fixture.local.js` and delete the temporary entry when done. For the reviewed baseline use the same fixture with these import prefixes reversed: `./src/core/database/` to `./src/database/`, `./src/core/sync/repositories/local/sync-queue.repository` to `./src/database/querying/syncQueue`, and `./src/core/storage` to `./src/services/storage`. Generate the baseline on 3.1 and migrated fixture on 3.2. Build the Release artifacts as described in [report.md](report.md), or use a verified baseline build.

```sh
yarn react-native bundle --platform ios --dev false \
  --entry-file phase32-fixture.local.js --unstable-transform-profile hermes-stable \
  --bundle-output "$QA/probe.js"
node_modules/hermes-compiler/hermesc/osx-bin/hermesc -O -emit-binary \
  -out "$QA/probe.hbc" "$QA/probe.js"
```

Copy each Release app to a QA directory and replace `main.jsbundle` only in the copy. Install the baseline probe copy, launch it and check the result view for `PASS STORAGE` and `Seeded baseline`. Terminate and relaunch, check `Existing fixture read`, terminate again and capture the baseline snapshot. Install the migrated probe copy over the same device and bundle ID. Check the result view after install and after one more process restart. After each termination resolve the current app data container again and invoke the read-only snapshot reader.

```sh
xcrun simctl --set "$SIM_SET" install "$SIM" "$QA/moneykeeper.app"
APP=$(xcrun simctl --set "$SIM_SET" get_app_container "$SIM" org.native.moneykeeper app)
cmp "$QA/probe.hbc" "$APP/main.jsbundle"
xcrun simctl --set "$SIM_SET" launch "$SIM" org.native.moneykeeper
# Inspect the synthetic result view before terminating.
xcrun simctl --set "$SIM_SET" terminate "$SIM" org.native.moneykeeper
DATA=$(xcrun simctl --set "$SIM_SET" get_app_container "$SIM" org.native.moneykeeper data)
python3 docs/architecture/phase-3.2/read-storage-snapshot.py \
  "$DATA/Documents/personalExpense.db" "$QA/snapshot.json"
```

Use `cmp` for the before and after JSON snapshots. With the app terminated, save and compare the native `money-keeper-storage` and `money-keeper-storage.crc` files under `Documents/mmkv` as opaque bytes. Runtime evidence is stored locally under `/tmp/moneykeeper-phase32`. No screenshots, raw stores, database files or build products belong in Git.
