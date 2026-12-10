# Upgrade and persistence

## Required production-entry upgrade

QA-UPGRADE installed the original B Release product and verified its installed Hermes bytecode. Sign In appeared. The authorized synthetic A credentials were supplied through the normal screen. A ready session, authenticated deterministic fixture and controlled pending queue were not established. The production S0, S1 and S2 checkpoints remain uncollected. The production C product was never installed over this QA-UPGRADE fixture.

When rerun, establish stable B data under A, capture closed-database S0 read-only, and install C over B with the same bundle and credentials. Verify logical data-container continuity from snapshots and the app paths reported by the same simulator. Then record S1 after initial launch and S2 after cold restart. Retain original IDs, links, currency, per-account totals, WAL-consistent SQLite state, exact queue records and payloads, four safe logical MMKV v1 views, report snapshots and authenticated readiness. Keep fault experiments on separate disposable data.

## Credential-free probe

The supplemental probe uses local native databases with the original/candidate WatermelonDB adapter and MMKV plus Zustand stores. Its isolated copies replace only the embedded Hermes bundle and are not the production-entry applications. Run the [probe fixture](scripts/native-parity.fixture.js) once as B to seed, restart B, then install C on the same simulator and execute it twice. The [snapshot reader](scripts/read-probe-snapshot.py) opens SQLite with `mode=ro` and `query_only` while the app is stopped. It rejects non-fixture IDs and checks all 81 audited app columns.

An initial guard stopped on a changed absolute data directory after installing C. On the same device and bundle ID, the installed application still had the exact stopped B SQLite snapshot before C had executed. The repeated probe tests logical continuity by comparing identical schema, IDs, rows and encrypted MMKV bytes across the install even when CoreSimulator relocates the directory. This probe has no Firebase session. Its owner marker is synthetic, and its pending record is inserted through the local queue repository without a remote failure.

The file and repository evidence here does not mark a production S0/S1/S2 gate as passed. See [financial and report evidence](financial-report-parity.md) for the discovered result divergence on an unchanged persisted fixture.

### Read-only reproduction

In an isolated detached checkout, copy `native-parity.fixture.js` to a temporary root entry, substitute the role and variant placeholders, and use the Metro/Hermes flags from [build and runtime](build-and-runtime.md). Variants are `legacy-null` and `explicit-zero`. B maps the moved imports to the original database, query, storage and feature paths using the [final path mapping](../phase-3.7/final-file-mapping.tsv). C uses the fixture imports as written. The fixture is fixed to December 2026 because both Dashboard implementations derive the monthly window from the current clock. On a different month update both the fixed fixture dates and their guard before rerunning. The validator checks statuses, full rows, SQLite schema and indexes, and compares serialized queue payload across snapshots. Use separate disposable instances for the two variants and never install the probe into a simulator or device containing an actual app session.

### Observed legacy-null fixture

| Checkpoint | SQLite and queue | MMKV and JSI |
| --- | --- | --- |
| B initial and B restart | `integrity_check=ok`, version 1, 81 application columns in seven tables. Two accounts, six transactions, nine balance rows, three categories and one pending record. Exact export matched across the two B runs. | Native JSI and all four logical version-1 stores verified on both B runs. |
| First C installation before launch | Exact SQLite export matched the stopped B recheck despite a relocated data directory. Serialized queue payload and membership remained identical. | The runner compared the original encrypted MMKV file and its CRC byte-for-byte across installation before the diagnostic C launch. |
| Instrumented C initial and C restart | Both stopped read-only exports exactly matched the earlier B snapshot, including schema and indexes, all row identifiers, amounts and queue payload. | Native JSI and all four logical version-1 stores verified twice. Encrypted data and CRC matched the prelaunch diagnostic state. |

The C probe recorded the Dashboard result divergence even as storage remained stable. Neither a cloud replay nor signed-in owner behavior was exercised by this probe.

The explicit-zero variant also completed B initial and restart, C install with prelaunch comparison, C initial and C restart. The runner verified all stopped SQLite exports, encrypted MMKV data and CRC, native JSI, hydrated version-1 markers, and queue data on that separate fixture. No directory UUID is used as a substitute for verifying the actual data.
