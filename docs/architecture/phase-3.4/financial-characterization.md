# Phase 3.4 financial characterization plan

Start at reviewed Phase 3.3. Add executable baseline assertions to the existing implementations before moving them.

| Operation | Observed source order to characterize |
| --- | --- |
| Account create | Local add → awaited remote raw model write or same-record ACCOUNTS CREATE fallback → initial balance insert. |
| Account update | Local update → awaited remote raw write or ACCOUNTS UPDATE fallback → update initial balance only when changed. |
| Account active flag | Local toggle → remote object with inverted flag → legacy TRANSACTIONS UPDATE fallback. |
| Account delete | Local delete → clear related rows → serial recalculation excluding deleted account → remote account deletion or fallback → optional remote transaction deletion or fallback. Dashboard, shared AddAccount and the report detail modal all invoke it. |
| Transaction create | Formatted signs and comma parsing → local create → awaited cloud write or queue fallback → balance movement. |
| Transaction edit | Local edit and category usage handling → remote or queue → conditional movement edit → serial old-account recalculation from the previous timestamp. |
| Transfer create/edit | Same transaction orchestration. Destination absolute amount and raw fee fields preserved. Process both current movements in order, then previously affected accounts when editing. |
| Transaction delete | Local soft-delete → remote delete or fallback → source balance delete → optional destination balance delete. |
| Date and statement helpers | UTC date grouping, statement cutoff and month rollover at a fixed clock. |
| Native parity | Synthetic accounts, categories, transactions, balances and queue on the real adapter. Compare data across app process restart and installation of the new probe. |

Order-sensitive Jest fixtures capture effects and immediately reject on configured local or queue failures. Local SQL and actual native values need the separate parity probe. Unsupported behavior and legacy defects belong in the parity report.

## Pre-move ownership map

| Current location | Destination | Consumer handling |
| --- | --- | --- |
| `database/querying/balance.ts`, `database/types.ts#TBalance` | Balance local repository and types | Split the legacy query barrel and retarget bootstrap and financial callers. |
| `features/account/{AccountDashboard,AddAccount,Savings,store}` | Account screens and store | Explicit screen files, screen-local components and tests. Share ItemSettingsModal with Report through Account's component API. |
| `database/querying/account.ts`, `services/firebase/db/accounts.ts` | Account local and remote repositories | Direct public repository entries are independent of screens. |
| `services/api/accounts`, `services/notifications/account.ts` | Account service and credit-card notification service | Move account upsert/status intact. Extract deletion into app composition when Transaction is available. |
| `database/types.ts`, `utils/constants/account.ts`, `utils/algorithm/index.ts` | Account types, constants and grouping utility | Preserve enum values and grouping. Colocate the account type that names the enum with the enum to eliminate the existing type SCC. |
| `features/transaction/{AddTransaction,TransactionHistory,store}` | Transaction screens and store | Explicit entry files. Colocate shared HeaderBarConfig under history. Preserve each history screen's context and AddTransaction embedded components. |
| `database/querying/transactions.ts`, `services/firebase/db/transactions.ts`, `services/api/transactions/` | Transaction local/remote repositories and service/helpers | Preserve model outputs, SQL, category usage, local writer boundaries and sync fallback. |
| Legacy transaction types, menu constants, enum, lend/borrow map and date helpers | Transaction types, constants and history utilities | Split named imports and keep report-only declarations at their prior paths. |
| `services/api/accounts/index.ts#requestDeleteAccount` | `app/workflows/delete-account.workflow.ts` | Inject through the Account dashboard and shared screen registry. Include existing AddAccount delete and Report modal users. |

## Executed baseline

Commit `a800e04` adds 19 characterization tests to the pre-move code. Running `TZ=Asia/Ho_Chi_Minh yarn test --runInBand --watchman=false` passed 10 suites and 73 tests. The TypeScript re-baseline fell at 161 diagnostic occurrences with no diagnostic in the new tests. The [parity report](financial-parity.md) captures the subsequent Balance-only and final iOS runs and the cases that require a synthetic authenticated session.
