# Financial and report evidence

The candidate Jest run re-executed all 19 financial characterization tests. They cover account create/change ordering, signed amounts, transfer legs and fee fields, edits and recalculation of old affected accounts, delete variants, queue failure, equal timestamps, statement date rollover and lend/borrow mapping. The report suites also passed, including the two approved Dashboard exclusion and two bound debt-name cases. Mock assertions verify repository wiring, SQL construction and operation order for the examples they exercise.

The independently seeded native probe uses WatermelonDB repositories and raw SQLite reads on the same isolated synthetic VND fixture for B and C. It includes opening 125/275, expense 30, income 40, transfer 20 with a fee field of 2, adjustment 5, debt 10 and a flagged report exclusion of 7. The balance repository reads 98/290. The queue item and the byte-for-byte comparison preserve data independently of whether a report includes a row. The fixture writes deterministic opening and movement rows behind the native data layer, so it cannot establish actual financial workflow, fee application, business UI, remote fallback or currency-conversion semantics.

## Report regression

A plain transaction with omitted `excludeReport` persists as SQL `NULL` in B. The field is optional in both WatermelonDB schemas. The first native B run included those rows in the monthly Dashboard total and category breakdown. C reached the report assertion after checking JSI, balances, queue and MMKV. It failed on the same persisted fixture. The [Phase 3.5 report correction](https://github.com/dnk22/moneykeeper-mobile/commit/8e944cb2491b1d8d46e11c57e11b7e1c58dbe806) introduced `excludeReport = 0` in both Dashboard data paths. That predicate includes explicit zero and drops legacy `NULL` as well as explicit one. Clearing flagged rows is the approved change. Dropping unflagged legacy records is a compatibility discrepancy against B.

Expected totals are recorded by variant in the fixture. Series are ordered as income, expense and ordinary expense category. The apostrophe case exercises both debt detail functions against the same synthetic record, and both paths also query a missing synthetic person. The repository probe exercises queries directly. Main, authenticated business UI and both reports through their actual live callers remain open.

No source or SQL was changed during acceptance. Any remediation requires separate scope, preservation of optional legacy data, and repeat validation of both query paths and their Dashboard callers.

### Observed fixture results

| Dashboard input | B functional and class query | C functional and class query |
| --- | --- | --- |
| Ordinary transactions with `excludeReport IS NULL`, one explicit exclusion | `[40, 52, 37]` on initial run and restart. | `[null, null, no group]` on both C runs against the exact stopped B SQLite snapshot. |
| Ordinary transactions with explicit `excludeReport = 0`, one explicit exclusion | `[40, 52, 37]` on initial run and restart. | `[40, 45, 30]` on initial run and restart. Only the flagged expense of 7 is removed. |

The resulting row loss is at the query boundary. The original transaction records, linked balances and pending queue remain present in the probe. For the same fixture, both candidate debt detail branches returned the debt row for the apostrophe name and an empty result for a missing person. Both original branches errored on the apostrophe name. [Probe fixture](scripts/native-parity.fixture.js)
