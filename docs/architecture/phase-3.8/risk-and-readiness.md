# Risk and readiness

The historical severity and ownership are unchanged. The new candidate Jest run reproduced the listed characterization coverage. The execution class in [the acceptance matrix](acceptance-matrix.tsv) identifies which native gates still need direct evidence.

| Priority | Inherited risk | Evidence and follow-up |
| --- | --- | --- |
| P0 | Verified-owner cleanup can delete pending sync and other local data before Firebase sign-out succeeds. | Candidate Auth session tests reproduced pending-queue deletion and a sign-out failure after cleanup. Agree on queue retention, reconciliation and sign-out ordering in a separately approved task. |
| P0 | Interrupted cleanup can leave a persistent marker and block recovery with partially cleaned data. | Candidate Auth session test reproduced preservation of the incomplete marker after a delete failure and on subsequent login. Characterize process interruption on an isolated disposable fixture before designing recovery. |
| P0 | Financial mutations, remote or queue effects, and balance writes span multiple operations. | Candidate financial tests reproduced serialized two-sided transfer writes and rejection of an earlier queue write before subsequent balance writes. Define local transaction and synchronization boundaries in a separate task. |
| P1 | Account status failure is enqueued in the transaction table family. | Candidate financial test reproduced `finance_transaction` as the existing fallback target. Review dispatch and pending-record handling before changing it. |
| P1 | Signup can leave a partially provisioned identity. | Candidate Auth service tests reproduced failure results at each sequential credential, display-name, profile and settings operation. Decide on safe repair or compensation before changing the contract. |

The [Phase 3.7 technical debt ledger](../phase-3.7/technical-debt.md) links the implementation and characterization sources. Mock results establish observed behavior in their controlled scenarios. Open mandatory live/runtime and same-container data gates prevent a merge-ready recommendation. The three P0 groups block production readiness independently of structural or compatibility results. PR, merge and release are separate owner decisions.

Phase 3.8 found a candidate Dashboard regression on legacy nullable flags in both native report implementations. Explicit-zero unflagged transactions retain the intended Phase 3.5 result. Original data and queue survived in the probe. The report gate remains failed pending an approved correction and verification through both real callers. [Financial and report evidence](financial-report-parity.md)
