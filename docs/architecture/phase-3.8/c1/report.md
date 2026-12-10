# Phase 3.8-C1 · Dashboard report NULL compatibility

**Linux corrective verification: PASS for the affected queries. Native acceptance and merge readiness remain open.** This addendum does not change the frozen Phase 3.8 result or mark RPT-04 as passed.

## Baseline and root cause

- Branch: `refactor/modular-architecture`. Interim evidence HEAD: `dad81ce286e335238fb98d2655cbb7db69a34d11`. The frozen C app is `dbc59718ab61b7f486d19cb141623619a4ce4a36`; its app sources and pinned packages match the interim evidence HEAD. Original B is `2861498d23df67400fb785e979813e38ed847e14`; both SHAs are ancestors of the verified branch. Work started in a clean detached worktree.
- Reviewed the approved Master Specification, repository AGENTS.md, the committed [implementation plan](../../phase-3.0/migration-plan.md), the 3.5 [parity plan](../../phase-3.5/report-parity-plan.md) and [correction](https://github.com/dnk22/moneykeeper-mobile/commit/8e944cb2491b1d8d46e11c57e11b7e1c58dbe806), [Phase 3.7](../../phase-3.7/report.md), and the [original Phase 3.8 evidence](../report.md). No separate untracked Final Implementation Plan from the owner's Mac was available; the committed plan and explicit C1 scope were used.
- The schema's transaction `excludeReport` field is an optional boolean. When a legacy row has SQL `NULL`, the expression `excludeReport = 0` evaluates to unknown, so a `WHERE` clause discards the row. Original B counted it (and also counted explicit exclusions). Phase 3.5 intended to exclude the explicit true flag, not to discard unflagged legacy rows.

## Code and caller scope

Only four predicates changed: the aggregate and category queries in each of `src/modules/report/repositories/local/report.query.ts` (`getExpenseIncomeInRangeDate`) and `src/modules/report/repositories/local/report.repository.ts` (`ReportLocalQuery.getExpenseIncomeInRangeDate`). Each now requires **(flag IS NULL OR flag = 0)**, using `t.excludeReport` in the category query. Parentheses keep all status, date and transaction-type conditions in effect.

The Dashboard ExpenseAndIncome widget's `useExpenseAndIncome` uses the functional path via the public Report local entry, defaulting to `month`. The class's equivalent method is exercised by the committed Phase 3.8 probe and tests; there is no separate production Dashboard caller to that class method in this source revision. Financial Statement uses other methods on the same class and is unchanged. Totals still compute signed sums, exclude transfers, and return a row with SQL NULL aggregates when there are no qualifying rows. Categories retain the transaction/category joins, parent grouping, income and transfer exclusions, and descending expense order. There is no new currency filter or conversion. The VND native dataset remains the reference; a separate single-currency USD fixture checks the same SQL semantics, not mixed-currency correctness.

Other report SQL already uses `excludeReport = 0` in separately scoped methods, including detailed expense/income. Those methods were not changed or newly classified as correct by this task. Both debt lookups still bind the parameterized person name. No stored flags, schema, data backfill, balance logic, auth, Firebase, queue, native configuration, dependencies, or historical acceptance evidence changed.

## Observed results on Linux

The series is **income, expense, ordinary expense category** (not all category groups). Both implementations returned the same series below independently.

| Monthly fixture from Phase 3.8 | Original B | Reviewed C (before) | Corrected C1 |
| --- | --- | --- | --- |
| Ordinary flags SQL NULL | 40, 52, 37 | NULL, NULL, no group | **40, 45, 30** |
| Ordinary flags explicitly 0 | 40, 52, 37 | 40, 45, 30 | **40, 45, 30** |

Original B includes the explicitly excluded 7; C1 intentionally does not. Mixed flags, all excluded, no transactions, both directions of flagged transactions, multiple and nested categories, deleted rows, transfers, outside dates, all four range boundaries and the apostrophe/missing-person cases are in the [case ledger](test-results.tsv). The old candidate fails 12 SQL cases against corrected expectations; it matches the reviewed historical behavior when run with the reviewed profile. C1 passes 24/24 scenario/path checks covering 44 SELECTs. For all 40 Dashboard SELECTs, the emitted before/after SQL is byte-identical after reversing just the approved predicate; all four emitted debt statements and every binding match the pre-fix output exactly.

The [replay](dashboard-sql-parity.cjs) transpiles each checkout's actual production query module, constants and schema with installed TypeScript. Only the database bridge is substituted: it invokes the real WatermelonDB `Q.unsafeSqlQuery`, captures the SQL and parameters, and executes them through Node's SQLite 3.54.1 on `:memory:` tables encoded from the repository schema. It copies the report-visible fixtures (same six transactions, two VND accounts and three categories from [the native fixture](../scripts/native-parity.fixture.js), and a linked lend balance for debt projection), not the native persistence snapshot. The clock is fixed at 2026-12-05T12:00Z and timezone at Asia/Ho_Chi_Minh. Native JSI, app workflow, MMKV, Firebase, queue execution and installed assets are not part of this Linux evidence.

```sh
SCRIPT=docs/architecture/phase-3.8/c1/dashboard-sql-parity.cjs
TZ=Asia/Ho_Chi_Minh node "$SCRIPT" . corrected > /tmp/c1-corrected.json
# For read-only worktrees at the exact SHAs described above:
TZ=Asia/Ho_Chi_Minh node "$SCRIPT" /path/to/original-B original > /tmp/c1-original.json
TZ=Asia/Ho_Chi_Minh node "$SCRIPT" /path/to/reviewed-C reviewed > /tmp/c1-reviewed.json
# Expected exit 1 and regression evidence for uncorrected C:
TZ=Asia/Ho_Chi_Minh node "$SCRIPT" /path/to/reviewed-C corrected > /tmp/c1-red.json
```

## Validation ledger

Linux x86-64, Node v24.22.3, repository Yarn 3.6.4 and TypeScript 5.9.3. Reused an immutable installation of the exact same lockfile and package config. Exit codes below are from independent C1 runs.

| Check | Result |
| --- | --- |
| New Jest regressions before patch (targeted Dashboard/debt) | **FAIL as expected**, exit 1: 2 new checks failed, 4 pre-existing checks passed. |
| `TZ=Asia/Ho_Chi_Minh yarn test --runInBand --watchman=false` | **PASS**, exit 0, 123/123 (19 suites), vs baseline 121/121. |
| `yarn tsc --noEmit --pretty false` | **FAIL, inherited**, exit 2: same 156 diagnostic occurrences, full before/after output byte-identical. |
| `yarn eslint src` | **BLOCKED**, exit 2 both times: repository plugin `eslint-plugin-jsx-a11y` is missing. |
| `node --test docs/architecture/phase-3.7/verify-scanner.cjs` | **PASS**, exit 0: 3/3. |
| `node docs/architecture/phase-3.7/scan-imports.cjs "$OUT"` | **PASS**, exit 0: 2,683 edges, all scanner TSVs byte-identical to the independent before run. No new boundary, casing, local resolution or cycle issues; existing localization package gap unchanged. |
| Production iOS-target Metro and Linux `hermesc` | **PASS**, both exit 0, using the real `index.js`; no installed app or iOS JSI tested. |
| iOS Release build, authenticated runtime and upgrade on C1 | **NOT RUN** on Linux. See [Mac handoff](handoff.md). |

Original Phase 3.8 already recorded B/C simulator runs. They are historical evidence for those SHAs, not results for C1. The [three inherited P0 risks](../risk-and-readiness.md) remain open and out of C1 scope.
