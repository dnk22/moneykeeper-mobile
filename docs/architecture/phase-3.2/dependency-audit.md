# Phase 3.2 dependency audit

The scanner reads tracked paths from the Git index and checks that the scanned sources and relevant configuration match the index before reading the worktree. Run from the repository root after staging the target snapshot.

```sh
node docs/architecture/phase-3.2/scan-imports.cjs docs/architecture/phase-3.2
```

| Snapshot | All edges | Local | Package | Asset | Unresolved local | Case mismatches |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 3.0 | 2,396 | 1,490 | 720 | 184 | 2 | 0 |
| 3.1 | 2,408 | 1,499 | 724 | 184 | 1 | 0 |
| 3.2 | 2,407 | 1,498 | 724 | 184 | 1 | 0 |

The local edge count drops by one. The legacy query barrel drops one queue re-export and the Firebase barrel drops two technical export statements. Account and transaction APIs each split a mixed query import into a Core queue import and a legacy business query import. The Settings navigator's `./CommonStack` reference remains the single unresolved tracked local path for Phase 3.6. The SVG registry path reported in 3.0 was resolved in 3.1. The configuration matches `@env` with the relocated ambient declaration. This snapshot contains no literal `@env` edge.

Phase 3.2 and 3.1 SCC TSVs match byte-for-byte. Comparison with 3.0 also preserves all SCC endpoints, syntax and classifications.

| Component | Members | Edges | Ownership |
| --- | ---: | ---: | --- |
| R1, runtime | 4 | 6 | Category tab context and navigator. Revisit across Category 3.3 and App composition 3.6. |
| R2, runtime | 4 | 5 | Firebase auth, user, app settings and database. Retained until 3.6. |
| T1, elided type | 2 | 2 | Business database types and account constants. Revisit with account/domain ownership. |

The scanner finds zero Core imports into local files outside Core, across runtime and type edges. The 3.2 scanner changes cover the two moved extensionless demos and the relocated `@env` target. It retains production versus test classification, the existing iOS and native platform precedence, and TypeScript elision heuristics. It records static syntax including literal calls and Jest mocks. It cannot prove runtime reachability, runtime behavior of computed imports, external consumers or Babel/Metro elision. Metro and the native Release build were validated separately. Neither demo nor the sample sync has a tracked consumer. The notification remote placeholder contains commented code.

## Legacy boundaries

- The query barrel still exports business queries and existing mocks continue to use it. The four observed queue callers resolve directly to the same queue singleton. Its constructor captures the existing collection and performs no database writes. Importing the business barrel alone no longer constructs the queue.
- The Firebase legacy entry keeps the auth and database exports. The removed technical re-exports had zero observed barrel consumers. Direct technical consumers use Core. Initialization stays in the same `config.ts` module, reached by the real Firebase callers. The Firebase runtime cycle and coupled app bootstrap/session modules stay in place for the approved 3.6 composition work.
- Axios `index.ts` loads `config.ts`, which loads `interceptors.ts`. The interceptor imports `navigationRef` and `ROUTES` at runtime. Carrying this chain into Core would invert the dependency. Phase 3.6 owns its integration with App navigation. The existing Axios entry retains its type exports and legacy client. The two distinct `BASE_URL` literals still have separate definitions and zero observed consumers.
- `database/*` still resolves business queries and types. `services/*`, `share/*` and `utils/*` still serve live legacy implementations. Their alias definitions are retained pending the owner phases. The source-root Babel resolver and existing Metro and Jest settings need no edits.
