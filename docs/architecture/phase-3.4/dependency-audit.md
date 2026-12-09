# Phase 3.4 dependency audit

Run from the repository root on a stage-consistent snapshot.

```sh
OUT=$(mktemp -d /tmp/moneykeeper-phase34-graph.XXXXXX)
node docs/architecture/phase-3.4/scan-imports.cjs "$OUT"
```

The scanner adds tracked root `data/` TypeScript files and checks that directory against the index. This covers the Phase 3.3 regression found by TypeScript. Earlier snapshots are kept intact. The scanner resolves iOS/native path candidates and TypeScript aliases, classifies runtime and type edges plus test mocks, and uses exact directory/file casing.

| Snapshot | Edges | Local | Package | Assets | Unresolved local | Runtime SCCs | Type SCCs |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Phase 3.2 | 2,407 | 1,498 | 724 | 184 | 1 | 2 | 1 |
| Phase 3.3 reviewed, AST rerun | 2,468 | 1,556 | 727 | 184 | 1 | 1 | 1 |
| Phase 3.4 | 2,541 | 1,629 | 727 | 184 | 1 | 1 | 0 |

The sole unresolved path is the existing SettingsStack `./CommonStack` import, owned by Phase 3.6. There are zero case mismatches and zero detected nonliteral local edges. The old CategoryContext SCC from Phase 3.2 remains absent. The remaining runtime SCC is the previously deferred Firebase auth, user, database and Settings repository cycle. The scanner labels it `R1` in the current output because it numbers current SCCs. It is the same cycle originally identified as `R2` before CategoryContext was extracted.

The earlier type cycle between the mixed database types and account constants disappears. `TAccountType` is defined beside the enum it references and re-exported through Account's types entry. Transaction owns its runtime enum and lend/borrow mapping. Category consumes that narrow constants entry. Transaction consumes Category repositories and component entries. The two Account transfer/adjustment route values are supplied by App composition. Account has zero runtime imports into Transaction, while Transaction has six runtime imports into the Account public APIs. The new financial modules have zero imports into app implementation, and no Core or UI reverse edges were detected.

The query barrel now contains only the existing report query exports. Legacy report queries, Dashboard, Auth and app bootstrap stay with later owners. Existing route types and navigation helpers remain temporary contracts. Firebase remote repositories still use the existing legacy Firebase database service. Controlled per-screen entries preserve registration and keep repository imports independent from screen composition. The financial characterization test intentionally mocks concrete repository leaves so both public entry and same-module direct imports use the same doubles.

This graph covers literal imports, exports and supported call expressions. TypeScript elision is a conservative approximation of Babel/Metro behavior. Native and Metro evidence is reported separately.
