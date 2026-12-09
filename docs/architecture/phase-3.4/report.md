# Phase 3.4 financial modules

**Gate: PARTIAL.** The scoped migration, characterization, import checks, production iOS bundle, actual pre-authentication launch, and isolated native financial storage parity passed. The authenticated supporting-module and financial workflows remain unverified in the real application because an authorized synthetic Firebase session was unavailable.

## Baseline

- Branch `refactor/modular-architecture`. Local and fetched origin started at reviewed Phase 3.3 `11fcc1d313ede8dbf656cbfc1a465bb1ce865270`. Phase 3.2 `cf1536f7dfce2468685649bfa215b9cfd7c6cb50` is its parent.
- Node 22.22.2, Yarn 3.6.4, Xcode 27.2, iPhone 17 Pro arm64 on iOS 26.2, installed Pods matching `Podfile.lock`. The tracked worktree was clean. The two owner-supplied documents were left untracked.
- The local Phase 3.3 gate found three TypeScript regressions in the root Category default data file. All three were fixed and re-baselined before moving financial implementations. The reviewed 3.3 baseline passed 54 Jest tests and actual iOS pre-authentication smoke. Two prior Contact diagnostics were already resolved in Phase 3.3. See [Phase 3.3 follow-up](phase-3.3-follow-up.md) and [diagnostic comparison](phase-3.3-typescript-delta.tsv).

## Module ownership

| Owner | Actual tree and public entry points |
| --- | --- |
| Balance | Headless `modules/balance/{repositories/local,types}`. Exposes existing `BalanceLocalDataSource`, `balanceLocalQuery` and the `TBalance` type. |
| Account | `modules/account/screens/{account-dashboard,add-account,savings}`, shared Account item modal, local and remote repositories, services, constants, types, utility and store entries. The local and remote entries expose `accountLocalQuery` and `accountsFb`. The service exposes `requestUpdateAccount` and `changeAccountStatusById`. The store entry exposes `useAccountStore`. |
| Transaction | `modules/transaction/screens/{add-transaction,transaction-history}` with separate normal and credit-card history screen entries and colocated HeaderBarConfig. Local and remote entries expose `transactionLocalQuery` and `transactionsFb`. The service exposes `updateTransaction`, `updateTransactionTransfer` and `deleteTransactionById`. Typed history/statement contracts, constants, store and history helpers have narrow entries. |
| App | `app/workflows/delete-account.workflow.ts` owns the exact delete-account orchestration. `app/navigation/account-screen-actions.ts` supplies the workflow and the existing transfer/adjustment route kinds to stable route components. |

AccountDashboard, the shared AddAccount route and the Report detail modal all previously called account deletion. The latter two were confirmed in source in addition to the dashboard caller listed in the prompt. Typed action props preserve all three. The existing Settings, Dashboard, Report and authentication owners stay in place. Report's only workflow change is passing the composed Account action through its existing tab scene. Both report query implementations, the report-specific types, report enum and total helper stay legacy for 3.5. Firebase's coupled clients and existing navigation composition stay for 3.6, along with the existing `./CommonStack` unresolved edge.

The implementation moves 103 existing files, with paths and symbols documented in the [migration delta](migration-delta.tsv). `git diff --stat 11fcc1d..b4a4b72` reports 171 paths, 1,103 insertions and 583 deletions before the final evidence commit. Git recognizes 103 renames. Repositories, stores, service bodies and utility implementations were moved before changing boundaries. The source check compares 92 non-import runtime statement sequences, 15 SQL-bearing literals, three extracted Account service/workflow functions, four utilities and their extracted types. Screen action wiring and existing AddAccount assertions were reviewed separately.

WatermelonDB remains the physical store with the same JSI configuration, models, decorators, schema, version and migration state. Core, UI, assets, native projects, dependency files, all seven stores' persisted contracts, pending queue schema and historical Phase 3.0–3.3 artifacts were preserved. The retained WatermelonDB queries and Firebase repository methods preserve payloads, local/network ordering and error behavior.

## Validation

| Command or gate | Executed outcome |
| --- | --- |
| `yarn tsc --noEmit --pretty false` | Exit 2 at pre-move, Balance and final. All 161 occurrences reconcile by path, source expression, code and message, with 116 retained, 42 moved and 3 truncated union display-order variants in final. No added or resolved after the corrected Phase 3.3 baseline. [Diagnostic delta](typescript-delta.tsv) |
| `TZ=Asia/Ho_Chi_Minh yarn test --runInBand --watchman=false` | Exit 0. All 54 baseline and 19 pre-move characterization cases pass in 10 suites before and after. Balance-only focused characterization also passes. |
| `yarn eslint src` | Exit 2. Known missing `eslint-plugin-jsx-a11y`. |
| Staged AST scan | Exit 0. 2,541 edges, no new unresolved import, case mismatch or runtime SCC. CategoryContext R1 remains absent. The account type cycle T1 is gone and the existing Firebase cycle remains. [Dependency audit](dependency-audit.md) |
| iOS Metro production | Exit 0. 117 asset entries, 115 distinct staged output files byte-identical to the baseline output. All 195 tracked assets remain unchanged. |
| Actual production iOS bundle in compatible Release shell | Exit 0. The installed Hermes bytecode matched the generated bundle. The actual application displayed the Vietnamese Sign In form. Final production HBC SHA-256 `091bfbbd1b5077307473106eb3978427cfb2ca891424d22756e4625f7e32021b`. |
| Isolated WatermelonDB financial parity and persistence | Exit 0. Fixture writes seeded through the reviewed repositories and through the final relocated repositories. The fresh-write result matches after ID normalization. Actual in-place upgrade/restart preserves exact row IDs, links, schema, balance and pending queue payloads, as well as both MMKV data/CRC files. [Parity report](financial-parity.md) |
| Actual authenticated runtime | NOT RUN. Awaiting authorized QA session for account forms, history, transfer, edit/delete, credit-card views, bank/contact/category selection and Firebase round-trips, plus the outstanding Phase 3.3 supporting screens. |
| Fresh native Release/Debug and Android | Phase 3.4 uses the compatible existing Release shell as authorized. No fresh native build was required for these source-only moves. Android is outside scope. |

```sh
OUT=$(mktemp -d /tmp/moneykeeper-phase34-graph.XXXXXX)
node docs/architecture/phase-3.4/scan-imports.cjs "$OUT"
QA=$(mktemp -d /tmp/moneykeeper-phase34.XXXXXX)
mkdir -p "$QA/assets"
yarn react-native bundle --platform ios --dev false --entry-file index.js \
  --unstable-transform-profile hermes-stable --bundle-output "$QA/main.jsbundle" \
  --assets-dest "$QA/assets"
```

The baseline status fallback enqueues the Account payload under the transaction table. This is documented as P1 with observed pre/post behavior. The `BalanceModel._balanceId` metadata discrepancy also remains. The parity exercise covers synthetic operations on real storage. Authenticated Firebase, native account deletion, full UX acceptance and upgrade acceptance require their own evidence.

## Local Git and rollback

| Commit | Scope |
| --- | --- |
| `7095753` | Phase 3.3 Category default data import regression |
| `a800e04` | Pre-move financial characterization |
| `aa3f74b` | Balance repository and type extraction |
| `a80a7b0` | Account, Transaction and typed cross-module deletion composition |
| `b4a4b72` | Screen-local names and relative references |

Account, Transaction and deletion were committed together to avoid an intermediate compatibility shim or dependency inversion. The report and reproducible evidence are in a separate local commit. The tracked working tree is clean after the evidence commit, and the owner input files stay untracked. Use ordinary `git revert` in reverse commit order if a rollback is needed. The narrow 3.3 Category import correction may be retained independently. Phase 3.4 stops here for explicit owner review before work on Phase 3.5.
