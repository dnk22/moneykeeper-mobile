# Financial parity evidence

## Before and after inputs

The pre-move characterization commit runs 19 added Jest cases against existing Account and Transaction services in addition to 54 reviewed Phase 3.3 cases. The post-move suite runs the same cases and mock effects against the relocated repositories, services and application workflow. The pre- and post-move suite and test names reconcile after mapping the two relocated AddAccount suite files. The moved AddAccount deletion test additionally asserts that composition passes the selected account ID into the injected action. Dates use Asia/Ho_Chi_Minh for the test process and explicit fixture timestamps for UTC grouping.

| Scenario | Executed evidence |
| --- | --- |
| Account create and edit | Jest asserts local, cloud or queue, then initial balance ordering and no balance write when the initial amount flag is false. JSI creates accounts of 1,000 and 500 VND and updates the source account to 1,100. |
| Account status | Jest asserts inverted flag, exact remote object and existing transaction-table fallback. |
| Expense, income and adjustment | Jest asserts comma parsing and observed signs for all three kinds. JSI writes expense and backdated income, moves the expense to another account and category, and checks category usage and resulting balances. |
| Transfer create/edit | Jest asserts source and destination order, amount signs, raw fee fields and old-account recalculation order. The JSI fixture persists a transfer of 100 VND with fee field 5 and both related balance movements. Transfer edit is characterized through Jest orchestration. |
| Transaction delete | Jest asserts normal and transfer balance deletion and the queue's raw payload. JSI verifies one soft-deleted temporary transaction, absence from the two history dates and removal of its balance. |
| Account delete with/without transfers | Jest exercises the actual workflow with mocked repositories. It verifies filtering, serial recalculation requests, cloud account and optional transaction deletion, and exact fallback payloads. Real-app deletion and combined native account delete were not exercised. |
| Backdating, same timestamp and statements | Jest checks UTC group ordering including equal timestamps and fixed-clock statement boundaries. JSI inserts an expense and transfer at the same timestamp before updating the expense date, and replays the same write sequence. |
| Debt and repayments | Jest asserts original enum ordering and exact COLLECT_DEBTS and REPAYMENT mappings. No extra debt lifecycle or new financial assumption is modeled. |
| Failures | Jest asserts rejection propagation for local and queue write errors, and stop-before-balance behavior. The fixture exercises actual queue upsert and JSON. It does not make Firebase writes. |

## Native fixture comparison

The [financial fixture](financial-probe.fixture.js) uses real WatermelonDB repositories, JSI, model decorators, SyncQueue, Zustand and MMKV on iPhone 17 Pro arm64 running iOS 26.2. It runs inside the compatible Phase 3.2 Release shell with an isolated bundle and a separate QA simulator. The baseline was seeded before any financial implementations moved. On the storage simulator, the Balance-only and final 3.4 probes were installed in place under the same application ID and then restarted. The app container was never uninstalled or erased. In a different simulator with zero account rows, the final probe also executed the entire seed and write sequence against the new implementations.

| Observation | Baseline seed/restart | Balance install/restart | Final install/restart | Final empty-database replay |
| --- | --- | --- | --- | --- |
| JSI report and schema | JSI, seven tables | Same | Same | Same |
| SQLite integrity and schema | `ok`, version 1, 81 application columns | Exact snapshot | Exact snapshot | Same schema and replay result |
| Record counts | 2 accounts, 4 transaction rows including 1 soft deletion, 6 balances, 2 categories, 1 pending queue item | Same | Same | Same |
| Current balances | Source 1,050 VND, destination 520 VND | Same | Same | Same |
| Categories and dates | Use counts 2 and 1, active source history dates 2024-01-10 and 2024-01-03 | Same | Same | Same |
| Queue | One persistent UPDATE matched to the transfer ID, payload `{"amount":-100,"toAmount":100,"fee":5}`, action 1 | Exact ID and payload | Exact ID and payload | Equivalent logical payload and transfer link |
| Persisted settings and account state | Synthetic Settings owner with hideBalance, statement day 10 and payment date 15, legacy marker present | Both encrypted MMKV data and CRC match byte-for-byte | Same | Same markers with generated account ID |

The read-only SQLite snapshot includes schema and index SQL, columns and order metadata, account IDs, transaction and destination IDs, soft-delete statuses, fee fields, balance rows and links, categories and pending queue. Across in-place installs and restarts the JSON bytes match, SHA-256 `b35c719fbc4c22d1f19f38792f96f3a991fb0eea01a67320866be7b9bd313ce8`. The independent replay compares logically after substituting account names and transaction labels for generated IDs and reducing wall-clock category timestamps to a presence flag. The normalized snapshots match, SHA-256 `d455265c12beec9231ca67e35984b0f012d388a80167ea06e9af6d626e67a0c6`.

Probe HBC SHA-256 values are `ed6c123348dad978d33299072de870dce69fd5095f886c7fc5ab28a6a610e0bf` at the pre-move baseline, `001bb5fb1b90bab4c6ce4dc861d1a825243b0ab63219943720b27cd1c0ed4ca4` after Balance and `1a5f441f1f665275a493c33e66191915e39fc2fb46eae4aa48b860983ebe4ea8` after all financial moves. Installed bundles were verified by byte comparison. These probes contain no Firebase credentials and run without app authentication. The real application runtime uses its separate production bundle.

## Reproduction

Follow [the Phase 3.2 isolated Hermes fixture setup](../phase-3.2/database-persistence-parity.md#reproduction). Use `financial-probe.fixture.js` as the temporary root entry. For Phase 3.3 use the existing `database/querying` barrel for Account, Balance and Transaction, the old `features/account/store/account.store` for AccountStore and `utils/constants` for transaction enum values. For the Balance-only commit use the new Balance repository entry and leave the other baseline imports. Keep the process, fixtures and values identical. Capture the seed and restart before installing migrated probe bundles and compare the installed HBC at every step.

```sh
yarn react-native bundle --platform ios --dev false \
  --entry-file phase34-finance.local.js --unstable-transform-profile hermes-stable \
  --bundle-output "$QA/finance.js"
node_modules/hermes-compiler/hermesc/osx-bin/hermesc -O -emit-binary \
  -out "$QA/finance.hbc" "$QA/finance.js"
python3 docs/architecture/phase-3.4/read-financial-snapshot.py \
  "$QA_CONTAINER/Documents/personalExpense.db" "$QA/financial.json"
python3 docs/architecture/phase-3.4/normalize-financial-replay.py "$QA/financial.json"
```

Read the SQLite snapshot while the app is terminated. Compare the in-place JSON and the two native MMKV files with `cmp`. Replaying on a second disposable simulator verifies writes separately. Captures, build products and stores are kept under `/tmp/moneykeeper-phase34` outside Git. The prior native fixture in Phase 3.2 and the final upgrade fixture remain separate.

## Known issues

- P1. Account status cloud failure currently enqueues `TRANSACTIONS` even though the payload is an Account. Jest confirms it at the pre-move and post-move paths. A separately approved change should verify dispatch and pending data handling before correcting the table.
- The existing `BalanceModel._balanceId` decorator has no schema column. Source audit finds only its declaration and no runtime consumer. The physical model and schema were retained.
- The cloud and local operations are not one atomic transaction. Existing partial failure windows and asynchronous semantics remain. Authorized end-to-end financial verification is still needed.
