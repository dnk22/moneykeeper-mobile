# Phase 3.3 — Supporting Modules

**Gate: PARTIAL — implementation prepared for owner review; local TypeScript, Jest, Metro and iOS runtime validation not run.** Phase 3.4 is not started.

## Baseline and scope

- Branch: `refactor/modular-architecture`; reviewed parent `cf1536f7dfce2468685649bfa215b9cfd7c6cb50`.
- Implemented in the existing branch via a single scoped commit; no force push or merge.
- 45 physical source moves (18 identical Git blobs), 52 modified existing source paths and 38 new source paths (including public entries, extracted symbols and two test suites).
- The Phase 3.0–3.2 audit artifacts, AGENTS.md, skills, dependencies, assets, native projects, WatermelonDB infrastructure/schema and MMKV configuration are unchanged.

## Module ownership

| Module | Changes |
| --- | --- |
| Settings | Settings/Appearance screen entries, persisted store, defaults, types, merge helpers, category settings service, onboarding settings service and remote repository. Preserve cloud-first settings update, active UID checks, defaults, nested merge and PIN exclusion. |
| Bank | Bank picker, local query, bank type and request contracts, BANK_TYPE, bank service and a remote repository extracted from FirebaseDataSource. Keep default read then user read, both session guards, timeout and user-first result ordering; keep search/fallback behavior. |
| Contact | Embedded ContactList screen entry, local repository and service, TContact, device repository. Existing UI cache, permission flow, name formatting (including the different spacing for search), selection and settings prompt remain. No remote contact repository added. |
| Category | Category screens, shared ParentItem, CategoryHeaderRight, per-screen components/hooks, local/remote repository, default data, category constants/type and store. CategoryContext now has a dedicated module owner; navigator keeps the same provider and state. |

`convertDataToFb` was extracted unchanged into `core/firebase/payload.ts` and all three existing Firebase consumers were retargeted. This avoids pulling legacy account grouping into a remote category repository. The bank API response type now imports from its technical Core owner.

Explicit screen entry files and narrow store/type/constants/repository/service exports were introduced where used. Internal module imports are relative. Settings service and remote repository leaf files are explicit narrow entry points to preserve the existing independent Jest mocks and avoid eager composition imports.

## Deferred work

- The existing Firebase auth/database/user/settings cycle persists with Settings repository at its new path. Retain the actual auth/session/bootstrap behavior until 3.6. The bootstrap's category/settings reads and local bank/category seed writes remain in their existing orchestration until 3.6.
- Legacy `MAP_LEND_BORROW` depends on transaction enum values and remains with its original implementation pending 3.4; account/transaction/balance/report types and queries remain with their later phases.
- No rewrite of account or transaction workflows, contact SQL, category cloud mutation timing, native permission handling, or existing queue semantics.
- The unresolved unused `./CommonStack` import remains the known 3.6 item.

## Validation evidence and limitations

| Check | Result |
| --- | --- |
| Git-tree scope / moves | Checked against exact parent tree; prior artifacts and configuration unchanged. |
| Static internal import resolution | 461 tracked src TS/JS files considered: 117 changed/new blob contents scanned, 344 unchanged blobs matched to baseline edges. 1,739 local/asset/ambient literal-reference rows. Only known `SettingsStack -> ./CommonStack` unresolved. No new missing literal target. |
| Core/UI reverse dependencies | No detected local Core reverse edge or UI edge into business/application/legacy implementation. |
| CategoryContext cycle | Navigator owns provider, consumers import dedicated context. Old R1 no longer appears in conservative static graph. |
| Existing Firebase cycle | One candidate SCC, four members, with the relocated Settings repository. |
| TypeScript / Jest / ESLint / Metro / native iOS | **NOT RUN**. Connector-only repository access; no installed project dependencies or Xcode/simulator available. Do not interpret static scan as compiler, AST/Metro, or runtime validation. |
| Existing regression tests | Existing tests retained, imports and mocks retargeted. Two new suites add 6 test cases for Bank bootstrap ordering/guard/null fallback and device Contact mapping/denied permission. They have not been executed. |

The static scan uses exact staged tree paths, literal import/export/require/Jest paths and previously recorded Phase 3.2 edges for unchanged content. It is not the TypeScript AST scanner; computed imports, package resolution and Babel/Metro elision are not proven. See [dependency audit](dependency-audit.md) and [migration delta](migration-delta.tsv).

## Local exit gate before Phase 3.4

From this branch, run:

```sh
yarn tsc --noEmit --pretty false
yarn test --runInBand --watchman=false
yarn eslint src
OUT=$(mktemp -d /tmp/moneykeeper-phase33-graph.XXXXXX)
node docs/architecture/phase-3.2/scan-imports.cjs "$OUT"
QA=$(mktemp -d /tmp/moneykeeper-phase33.XXXXXX)
mkdir -p "$QA/assets"
yarn react-native bundle --platform ios --dev false --entry-file index.js \
  --unstable-transform-profile hermes-stable --bundle-output "$QA/main.jsbundle" \
  --assets-dest "$QA/assets"
```

Compare diagnostics by occurrence against 163 Phase 3.2 diagnostics, not just count. Expect all 48 existing tests plus the 6 new cases to run; do not treat that expectation as a pass. ESLint previously blocked on missing jsx-a11y plugin. Verify actual iOS settings restart, appearance, bank picker, contact picker/permission, category edit tabs, parent/icon selection, return navigation, lend/borrow mapping, and cloud-first category settings under an authorized synthetic session. No reset of production/user data. Capture actual gate results in a follow-up report. Android remains outside scope.
