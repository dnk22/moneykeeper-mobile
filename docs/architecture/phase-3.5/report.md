# Phase 3.5 — Reporting & Dashboard

**Gate: PARTIAL.** Source migration and static review completed; local TypeScript/Jest/Metro and native application validation are not executed in this connector-only environment. Do not treat the phase as ready to merge. Phase 3.6 is not started.

## Scope and baseline

Branch: `refactor/modular-architecture`. Parent: `72c816e4508c9dca6606e1fb2d8defde7954736e` (reviewed Phase 3.4). This phase follows the approved Master Specification and retains WatermelonDB, all native settings, Zustand, Firebase, financial formulas and existing UI behavior. No dependency upgrade, schema change, new repository abstraction, sync rewrite, or AGENTS.md/Skills change.

- 65 physical moves (31 identical Git blobs), 9 existing source modifications, 17 added source paths, 1 obsolete report-only barrel removed.
- Report has 58 tracked source files; Dashboard has 24. See [migration delta](migration-delta.tsv).
- No protected Core/UI/assets/resources, native, root configuration or earlier audit files changed.
- Both report implementations remain separate: the public local entry exposes the functional queries formerly exported by the legacy query barrel; the class implementation is imported independently within Report by Financial Statement. This avoids adding eager class initialization to the functional entry.
- Financial Statement Store stays runtime-only, with identical implementation. Report enum and debt types have one module owner. The two existing financial statement type contracts are retained separately because the CategoryDetail variant has an extra `total` field.
- Dashboard retains the widget keys `expenseAndIncome`, `wallets`, `history`, registry require/default contract, ordering and visibility behavior. No new store or repository. Notification placeholder remains registered. WidgetSettings is preserved without adding a route that did not exist. The unused legacy DIMENSIONS.home object is retained under Dashboard constants, rather than deleted.
- ReportCard and screen-specific summary components are colocated. Expense/income hook is named `useExpenseAndIncome`. Account actions from Phase 3.4 remain composed in the existing shared screen registry.
- Transaction history's three report query consumers and the global store reset/test are retargeted. Legacy Auth and navigation contracts are deliberately left until Phase 3.6.

## Preservation evidence

Direct source comparison against the parent after removing import declarations confirms byte-equivalent trimmed bodies for both report query implementations, financial statement conversion utilities, total helper, financial statement store and Dashboard screen. Both query files have 14 calls to `Q.unsafeSqlQuery` before and after (28 call sites in total). This is structural/source evidence, not executed SQL parity. Period enum values remain MONTH=0, QUARTER=1, YEAR=2, FREE=3. Existing date filters, UTC boundaries, query return shapes and error handling remain.

## Validation

| Check | Result |
| --- | --- |
| Git scope and moves | Verified against exact parent tree. |
| Static literal path resolution | 514 tracked source/data TS/JS files considered: 60 changed/new blob contents scanned, 454 unchanged blobs matched to baseline edges. 1,833 local/asset/ambient reference rows; only the existing `./CommonStack` unresolved path. |
| Dependency boundaries | No detected Core reverse edge or UI reverse edge into app/business/legacy implementation. The only candidate runtime SCC is the existing Firebase auth/database/user/settings cycle (deferred 3.6). |
| Query and helper source bodies | Direct comparison passed for the six files described above. |
| Jest | NOT RUN. 73 previous passing tests are the reported Phase 3.4 baseline. Four additional characterization cases cover grouping, sign/absolute totals, zero/empty handling and report period enum; expected 77 tests, not a result. |
| TypeScript | NOT RUN. Compare occurrences with the 161 diagnostics of Phase 3.4. |
| ESLint | NOT RUN; previous baseline blocked by missing jsx-a11y plugin. |
| Metro production bundle / iOS runtime / report parity | NOT RUN. Need local dependencies and simulator. |
| Authenticated acceptance | Still outstanding from earlier phases; do not waive it. |

Static scan reuses previous AST edges for unchanged blobs and scans literal paths in changed/new files; includes root `data/`. It is not a full compiler/Metro/AST validation. Counts exclude external package edges and are not directly comparable with the prior AST total. See [static import check](static-import-check.tsv).

## Required local gate

Run on the actual checked-out Phase 3.5 revision:
```sh
yarn tsc --noEmit --pretty false
TZ=Asia/Ho_Chi_Minh yarn test --runInBand --watchman=false
yarn eslint src
OUT=$(mktemp -d /tmp/moneykeeper-phase35-graph.XXXXXX)
node docs/architecture/phase-3.4/scan-imports.cjs "$OUT"
QA=$(mktemp -d /tmp/moneykeeper-phase35.XXXXXX)
mkdir -p "$QA/assets"
yarn react-native bundle --platform ios --dev false --entry-file index.js \
  --unstable-transform-profile hermes-stable --bundle-output "$QA/main.jsbundle" \
  --assets-dest "$QA/assets"
```

Run the actual production bundle in the compatible iOS Release shell. On an authorized development account, verify Dashboard widgets and settings restart, report cards/navigation, current/month/quarter/year/custom reports, debt/loan summary and person detail, Financial Statement owned/debt tab and modal actions, account history summary and credit-card summary/due. Preserve prior validation gaps in the final report. Compare fixed-date report queries on the same synthetic database before/after; see [parity plan](report-parity-plan.md). Do not reset user data or write to a real cloud account.
