# Static and JavaScript validation

B and C commands ran from their detached checkout. Logs and JSON results are under each label's artifact directory inside the restricted QA root.

| Command | B | C |
| --- | --- | --- |
| `TZ=Asia/Ho_Chi_Minh yarn test --runInBand --watchman=false` with JSON output | Exit 0. 44 tests in 6 suites. | Exit 0. 121 tests in 19 suites. Case names and outcomes exactly match the reviewed Phase 3.7 run. |
| `yarn tsc --noEmit --pretty false` | Exit 2. 164 baseline diagnostic occurrences. | Exit 2. All 156 inherited occurrences match the Phase 3.7 diagnostic baseline. Output is byte-identical to the reviewed local Phase 3.7 run. |
| `yarn eslint src` | Exit 2. BLOCKED by missing `eslint-plugin-jsx-a11y`. | Exit 2. Same inherited blocker. |
| `node --test docs/architecture/phase-3.7/verify-scanner.cjs` | NOT RUN. The original tree predates the scanner. | Exit 0. Three scanner tests pass. |
| `node docs/architecture/phase-3.7/scan-imports.cjs "$OUT"` | NOT RUN. The original tree predates the scanner. | Exit 0. Exactly 2,683 edges. All four output TSVs match Phase 3.7 byte-for-byte. |

C has zero unresolved local imports, casing mismatches, legacy references, prohibited dependency findings and dependency cycles. The inherited `react-native-localization` gap is unchanged. No imported package, compiler option or historical test was modified during Phase 3.8.

For B→C TypeScript differential, the [occurrence ledger](typescript-occurrences.tsv) maps each source to its final destination and compares code, message and source expression. It finds 151 exact message/context pairs, one relocated navigation alias and type import with the same TS2724, four equivalent printed types/overloads, and eight diagnostics present only in B. The latter cover Contact state typing, old Settings/SVG references, obsolete Axios symbols and the old Firebase barrel/client. The ledger masks source literals after matching. No candidate-only occurrence was found.

The [final mapping](../phase-3.7/final-file-mapping.tsv) still accounts for all 410 original non-asset rows, and 195 asset blobs exactly match B. Git verification covers the six current source roots, frozen candidate paths, B/C package and native configuration equality, and an unchanged schema body after normalizing its relocated import, with byte-identical migration and table constants. The database adapter, MMKV and SDK contracts are evaluated separately in the native evidence.
