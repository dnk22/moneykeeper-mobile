# MoneyKeeper — Coding Conventions

**Scope:** New and materially changed code. These conventions operationalize [AGENTS.md](../../AGENTS.md) for the current modular React Native architecture; they do not authorize a repository-wide cleanup, change business semantics or waive existing validation gates. If a convention conflicts with a verified persistence contract or approved specification, preserve the contract and request an explicit decision.

## 1. Source ownership and imports

| Area | Owns | Must not become |
| --- | --- | --- |
| `src/app/` | App composition, navigation, providers, bootstrap, consumer contracts and workflows | A replacement for domain-specific repositories or services |
| `src/modules/<domain>/` | Screens, domain components, hooks, services, repositories, state, types, constants and utilities | A dependency of Core or shared UI |
| `src/core/` | Technical database, storage, Firebase clients, synchronization infrastructure, HTTP and native integrations | A home for unrelated business rules |
| `src/ui/` | Reusable presentation primitives and UI infrastructure | A feature-specific business layer |
| `src/resources/`, `src/assets/` | Theme, localization, shared animation and static resources | A place for orchestration or business persistence |

- Follow [the current architecture](../architecture/README.md) and the approved dependency directions. Use exact-case aliases `app/*`, `modules/*`, `core/*`, `ui/*`, `resources/*`, `assets/*`. Prefer relative imports inside a module and a narrow explicit entry across module boundaries. Preserve existing documented narrow leaf contracts.
- Modules may consume the approved App Auth context, route types/constants, narrow navigation helpers and App loading store. Do not import concrete App providers, bootstrap, workflows or navigator composition from modules. App coordinates cross-module work.
- Use `import type` and `export type` where appropriate. Keep public entry points explicit and narrow. Data/service entry points must not eagerly import screens or introduce unnecessary runtime initialization. Avoid barrel chains, wildcard exports that expose internals and circular dependencies.
- Group external packages, cross-owner imports and relative imports consistently in changed files; do not reorder unrelated imports or side-effect-sensitive initialization.

## 2. File and symbol conventions

| Kind | Default for new code | Example / convention |
| --- | --- | --- |
| Domain / screen folder | lowercase, kebab-case for multiword names | `transaction`, `add-account` |
| Screen / component | PascalCase | `AddAccountScreen.tsx`, `BankSection` |
| Hook | `use` prefix, camelCase | `useAccountForm.tsx` (use `.ts` when no JSX) |
| Service | domain + `.service.ts` | `account.service.ts` |
| Repository | domain + `.repository.ts`, `local/` or `remote/` when useful | `account.repository.ts` |
| Store | domain + `.store.ts`, hook `use<Domain>Store` | `account.store.ts`, `useAccountStore` |
| Types / constants / utilities | descriptive owner names and suffixes when useful | `account.types.ts`, `settings.defaults.ts`, `account-form.ts` |
| Styles | `styles.ts` for colocated component styles | `StyleSheet.create` |
| Tests | colocated `.test.ts` / `.test.tsx` or `__tests__/` | follow nearest existing test suite |
| Entry | `index.ts` only where a meaningful public/route boundary exists | named explicit exports |

- Use English identifiers. PascalCase for components and types; camelCase for values/functions; UPPER_SNAKE_CASE for actual constants. Prefer descriptive verbs and nouns and the existing business vocabulary. Use consistent units in names where ambiguity would affect money or time.
- Do not rename existing `T...` types, enum values, persisted fields, navigation routes, native asset paths or exported symbols to satisfy a style preference. Keep legacy naming exceptions until the owning scope is explicitly refactored.
- Use `interface` or `type` according to the contract and nearby style. Prefer explicit domain types and typed input/output at public boundaries. Avoid `any`, unsafe assertions, non-null assumptions and suppression directives. Use `unknown` and validation for external or persisted input.

### Example module layout (illustrative, not a folder-generation mandate)

```text
src/modules/<domain>/
  screens/<screen>/
    <ScreenName>Screen.tsx
    components/
    hooks/
    styles.ts
  components/
  hooks/
  services/<domain>.service.ts
  repositories/local/<domain>.repository.ts
  repositories/remote/<domain>.repository.ts
  store/<domain>.store.ts
  types/<domain>.types.ts
  constants/
  utils/
  index.ts
```

Create only folders and entry points with real responsibilities and consumers. Keep screen-specific implementation colocated; extract shared code only when its ownership and reuse are clear.

## 3. Formatting and TypeScript

The checked-in `.prettierrc.json` is the formatting source of truth: semicolons, single quotes, print width 100, two spaces, no tabs, trailing commas, parenthesized arrow parameters. Let the installed formatter determine JSX formatting. Format touched code only, preserving required native and generated files.

Use the current strict `tsconfig.json` and installed Yarn toolchain. A documented convention is not a substitute for working ESLint. Existing ESLint plugin/preset issues and compiler errors remain separate tracked debt; do not install packages, loosen rules, or format the entire repository as part of an unrelated module change.

## 4. Components, hooks and native UI

- Screens own presentation and user-event orchestration, not raw SQL, remote database implementation or financial calculations. Services/workflows own multi-step operations; repositories own data access; pure utilities own reusable calculations within the correct domain.
- Use React Native `StyleSheet` and existing semantic theme, UI primitives, input/form conventions and typed React Navigation. Keep local screen state and form state local; reuse existing React Hook Form/Yup where appropriate. Do not introduce new form, navigation or styling frameworks incidentally.
- Use hooks for reusable stateful behavior and lifecycle management, not as generic wrappers. Clean up listeners, observers and timers. Derive values directly when possible; add memoization when supported by performance or correctness needs.
- Preserve safe areas, keyboard and portal behavior, accessibility, localization, platform differences and loading/error/empty states. Prevent duplicate submissions. Do not invent business success feedback or claim success before an operation succeeds.

## 5. State management (Zustand)

### Current ownership — verified at the Phase 4 baseline

| Store | Scope | Persistence |
| --- | --- | --- |
| `useAuthStore` | Session status plus onboarding/local readiness markers; App orchestrates session lifecycle | MMKV `moneykeeper:auth`, v1; only onboarding and localData |
| `useAccountStore` | Account statement metadata | MMKV `moneykeeper:accounts`, v1 |
| `useCategoryStore` | Lend/borrow category mapping | MMKV `moneykeeper:categories`, v1 |
| `useSettingsStore` | Settings and settings owner | MMKV `moneykeeper:settings`, v1; excludes PIN content |
| `useAppStore` | Application loading | Transient |
| `useTransactionStore` | Transaction refresh version | Transient |
| `useFinancialStatementStore` | Financial statement view/summary/detail/page and refresh state | Transient |

These are descriptions of existing contracts, not a new design for the session or persistence layer.

### Rules for new and refactored stores

1. Prefer component-local state when it is not shared. Use a domain store only for genuinely shared domain state and App for application orchestration. Do not mirror authoritative local database rows or create independent financial totals in persisted Zustand state.
2. Use typed state/actions, named `use<Domain>Store`, explicit reset actions when appropriate and immutable functional updates for changes depending on previous state. Keep store mutations deterministic; perform database, Firebase and other business effects through the appropriate service or App workflow.
3. Select narrowly (`useAppStore((state) => state.appLoading)`, for example). Avoid subscribing components to an entire store without reason. When returning a composite selection, preserve referential stability or use an appropriate shallow-comparison helper supported by the installed Zustand version. Do not call hooks outside React; controlled service/workflow access may use `getState()` when justified.
4. Persist only necessary fields with `persist`, the existing `zustandStorage` adapter and an explicit allowlist (`partialize`). Validate persisted input as untrusted data; preserve safe defaults, the established schema/version and sanitized hydration error handling. Never introduce raw PIN, token or credential persistence into Zustand; do not persist transient loading/refresh state.
5. Preserve existing namespaces, encryption, payload/version shapes, `ownerId`, onboarding/readiness/cleanup markers (including database generation), and reset sequencing. Changes require an approved data-migration and identity-isolation strategy. Do not clear MMKV globally or remove pending sync data as a convenience. A failed or invalid ownership hydration is not an absent value: block session/data access and preserve its persisted evidence; prevent default-state writes/removals until valid hydration or an explicitly authorized recovery.
6. App owns cross-domain reset orchestration (`src/app/store/reset-user-state.ts`). A module must not reset another module merely to refresh a screen. Known legacy logout/cleanup risks remain open; this rule does not claim that the current workflow is safe.
7. Tests for affected persisted stores should cover normal hydration, malformed or stale values, allowlist behavior, scope of reset, and UID ownership where relevant. Check real native persistence for changes to storage contracts unless owner explicitly defers native validation for the current development milestone. Phase 4.3 defers iOS runtime checks to later business-module refactors; unit and regression evidence does not substitute for eventual native acceptance.

## 6. Financial data, repositories and future module refactors

- Keep database/cloud contracts and financial meaning stable unless the owner approves a change. Preserve record IDs, relationships, serialized enum values, date/time boundaries, units, rounding rules, currency scope and pending sync semantics.
- Repository interfaces should reflect existing domain operations. Avoid speculative generic repositories. Use parameter binding where supported and keep transaction boundaries explicit. Never put network calls inside local database transactions.
- Do not infer financial correctness from parity alone. Capture existing behavior as characterization evidence; test separately against approved business invariants. Never combine currencies without an approved conversion rule.
- Work one domain or approved cross-domain workflow at a time. Before modifying semantics, document current behavior, intended behavior, affected callers, persistence/sync consequences, edge cases and acceptance criteria. Get approval for ambiguous business rules.
- Record pre-existing defects with severity, source/evidence, potential impact, affected scope and owner decision. Existing defects may be deferred to their owning module refactor; a new regression is not automatically deferrable. Deferral does not remove compatibility, financial safety or release blockers.
- SQLite via OP-SQLite + Drizzle ORM and Drizzle Kit is the current local data layer following the owner-scoped [Phase 4.2](../architecture/phase-4.2/spec.md) iOS development milestone; legacy WatermelonDB data transfer and production acceptance are not implied. Expo, reactive query redesign and custom sync are separate future work; no additional migration is implicit.
- Keep native driver imports inside Database Core. Local repositories and necessary App persistence/bootstrap boundaries may use typed Drizzle queries and schemas; expose plain domain-compatible records rather than ORM/driver objects. Keep local/remote repository ownership and existing business/sync contracts. Prefer typed CRUD and bound raw SQL for complex queries, explicit verified transaction contexts, and no network calls in a local transaction.
- Core owns DB lifecycle/readiness, migrations, technical cleanup and DatabaseError. Use reviewed generated migrations with one authoritative history. The development-only legacy data-transfer waiver requires a new database file, preservation of old files, UID/readiness verification and no destructive automatic recovery. Preserve financial semantics, wire payloads and pending queue behavior; record inherited P0 risks separately.
- Prefer functional technical adapters with named exports when refactoring Core. Follow the technical-error/user-feedback separation in [AGENTS.md](../../AGENTS.md); keep provider-specific error contracts and migrate only the scoped infrastructure and required consumers.

### Storage infrastructure (Phase 4.3)

- Follow the [Storage Core specification](../architecture/phase-4.3/spec.md): `mmkv/` and `keychain/` own native calls; use named functions and a single lazy MMKV instance, not a wrapper singleton class. Keep synchronous MMKV and asynchronous Keychain APIs distinct. Public exports expose operations, not SDK handles. Preserve caller contracts during the cutover.
- Keep the Zustand persistence adapter focused; generic record guards belong in a suitable existing shared utility (no dependency on Zustand or native SDKs). Use existing automatic synchronous hydration. Report technical failures without sensitive values; App guards ownership/session decisions. Do not add global error abstractions, a second persistence store or retry/reset policy in infrastructure.
- Use a scoped StorageError with safe message, operation/code and original cause; missing values are not errors, but failed reads, invalid stored values and failed writes must not silently become missing/success. Verify actual Keychain false-return semantics and MMKV remove/contains/type behavior with locked SDKs. Preserve current Keychain service identifiers and username/accessibility semantics; token-pair coordination and HTTP retries remain Phase 4.4.
- Keep the established MMKV static encryption configuration and instance ID for this phase. No key rotation, new key storage, automatic unencrypted fallback, destructive recovery or persisted format change. No credential/PIN persistence in MMKV. Validate against synthetic fixtures, not personal data.

## 7. Review, testing and agent handoff

For each future implementation:

1. Inspect the applicable specification, AGENTS.md, existing patterns and current branch. Establish baseline behavior and identify protected contracts.
2. Agree on the exact owning module and permitted changes. Keep diffs focused and reuse shared primitives.
3. Run relevant regression tests, TypeScript, lint and dependency checks. Compare diagnostic identities, not only counts. Report inherited failures, new failures, blockers and checks not run. Use native runtime verification when behavior requires it.
4. For multi-stage acceptance, checkpoint the tested SHA, completed and pending case IDs, evidence locations, fixture state and next safe action. Protect QA credentials and artifacts; do not repeat cloud writes or destructive actions without checking prior execution. Coordinate concurrent agents with distinct ownership/worktrees.
5. Review the full diff and record remaining technical debt. Use explicit staging and English Conventional Commits. Do not merge, release or waive mandatory acceptance gates implicitly.

Use the current [Phase 3.7 scanner](../architecture/phase-3.7/dependency-audit.md) for architecture checks, [Phase 3.8 acceptance evidence](../architecture/phase-3.8/report.md) for the migration gate, and [the risk register](../architecture/phase-3.7/technical-debt.md) for inherited risks. See the [Phase 3.8-C1 addendum](../architecture/phase-3.8/c1/report.md) for the scoped Dashboard fix and outstanding native revalidation.

### Review checklist

- [ ] Scope and ownership are clear; no unrelated refactor, dependency or configuration changes.
- [ ] New code follows naming, import, component and store conventions; legacy interfaces remain compatible.
- [ ] Financial rules and persistence/UID invariants are preserved or explicitly approved.
- [ ] Test evidence distinguishes parity, correctness, static/mocked and native verification.
- [ ] Existing debt and new regressions are separately identified.
- [ ] No secrets, production financial records, generated bundles or private QA artifacts are committed.
- [ ] Final report includes the exact baseline and commit, executed checks and unresolved gates.
