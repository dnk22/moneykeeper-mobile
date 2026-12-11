# MoneyKeeper — Engineering Instructions

## 1. Project Context and Scope

MoneyKeeper is a personal finance mobile application for accounts, transactions, balances, credit cards, savings, debts, and financial reports. Prioritize financial correctness, reliable local persistence, privacy, and native mobile usability.

- Treat offline-first, local-first operation as a product direction; do not assume unfinished legacy flows already satisfy it.
- Read the relevant implementation and existing documentation before changing behavior. Use `package.json`, `yarn.lock`, and native configuration as the source of truth for installed versions and build settings.
- React Native, TypeScript, React Navigation, StyleSheet, Yarn, and manually maintained iOS and Android projects are the established foundation. Preserve existing integrations unless the task authorizes changes.
- Prioritize incremental infrastructure and business-module refactoring. [Phase 4.5A Expo Modules foundation](docs/architecture/phase-4.5A/spec.md) is merged with scoped iOS acceptance (Expo 58.1.1, RN 0.88.1, React 19.3.0); Android native and distribution remain deferred. [Phase 4.5B Notification Core](docs/architecture/phase-4.5B/spec.md) is integrated in dev; local notification native acceptance remains separately tracked. The owner authorizes [Phase 4.5C Permission Core](docs/architecture/phase-4.5C/spec.md) with focused unit tests only; feature integration/native permission checks are deferred. Phase 4.2 replaced WatermelonDB with OP-SQLite and Drizzle and reached the owner-scoped iOS development milestone; see [Phase 4.2 specification](docs/architecture/phase-4.2/spec.md) and [native evidence](docs/architecture/phase-4.2/final-report.md). Phase 4.3 authorizes only the scoped [Storage Core refactor](docs/architecture/phase-4.3/spec.md), retaining MMKV and Keychain. Custom cloud synchronization remains a separate future initiative. Do not describe these directions as implemented features.
- Do not initiate a framework, database, authentication, or cloud migration merely because a target architecture is documented here.
- Preserve platform compatibility. Treat iOS and Android differences explicitly; do not claim support for an untested platform.

## 2. Engineering Principles and Scope Control

- Prefer the simplest maintainable solution that meets the requirements. Apply separation of concerns, composition, and single responsibility pragmatically.
- Preserve existing behavior unless a change is explicitly requested or necessary to fix the scoped defect.
- Inspect adjacent implementations and reusable abstractions before creating new ones. Avoid duplicated business rules and speculative abstractions.
- Refactor incrementally. Do not combine unrelated cleanup, dependency upgrades, formatting changes, or UI redesigns with a focused task.
- Do not invent product requirements or financial rules. Identify ambiguous behavior, state assumptions, and obtain approval before material changes to business semantics or data contracts.
- Prefer explicit, testable logic over hidden side effects. Handle failures rather than silently swallowing them.
- Refactor one approved business scope at a time. Record inherited defects and their severity, evidence, owner approval needs and intended remediation scope; do not silently fix unrelated behavior or silently waive unresolved release gates. New regressions and unsafe data behavior must be surfaced immediately. Deferring a fix does not establish correctness, acceptance or permission to release.

## 3. Architecture and Dependency Boundaries

Use the existing modular structure and keep implementation with its owner.

| Area | Responsibility |
| --- | --- |
| `src/app/` | App composition, navigation, providers, bootstrap, workflows, consumer contracts, and app-level state |
| `src/modules/` | Business screens, colocated components and hooks, services, repositories, stores, types, constants, and utilities |
| `src/core/` | Technical infrastructure including the physical database, Firebase clients, storage, sync, HTTP, notifications, and permissions |
| `src/ui/` | Reusable presentation components, keyboard and navigation visuals, and UI infrastructure |
| `src/resources/` | Theme, localization, and shared animation resources |
| `src/assets/` | Static assets and asset registries |

- App may coordinate business modules, Core, and shared UI. Modules may use Core, shared UI, and other modules' narrow public contracts.
- Modules may use the App Auth context, route types and constants, narrow navigation helpers, and the existing App loading store. Keep concrete providers, bootstrap, App workflows, and runtime navigator composition out of module dependencies.
- Keep Core independent of App, business modules, and shared UI. Keep shared UI independent of business modules and App implementations.
- Colocate screen-specific components, hooks, styles, and types with their screen. Put reusable business rules in the owning module's testable functions or services, and persistence details behind established data-access boundaries.
- Keep screens focused on presentation and orchestration. Do not embed SQL, remote database calls, or financial calculations directly in UI components.
- Reuse existing shared primitives. Keep local and remote repositories with their business owner and technical clients in Core.
- For new and refactored infrastructure, prefer focused functions, named exports and lightweight adapters. Use classes or factories only when they solve an actual lifecycle, isolation or testability requirement; do not introduce singleton service classes merely to wrap a module-level SDK instance. Keep provider SDK operations inside their infrastructure boundary. Do not move business rules, recovery or UI effects into technical adapters.
- Prefer relative imports within a module, explicit public exports, and type-only imports and exports where appropriate. Avoid circular dependencies, unnecessary deep imports, compatibility shims, and speculative abstractions.
- Keep platform-specific code isolated where practical. Preserve existing native customizations.
- Follow nearby file and directory conventions. Introduce consistent naming within new modules without performing repository-wide renames.

## 4. Code Quality and TypeScript

- Use English identifiers, technical documentation, and meaningful comments. Explain non-obvious decisions and invariants rather than restating the code.
- Use PascalCase for components and types, camelCase for functions and variables, `use` prefixes for hooks, and UPPER_SNAKE_CASE for true constants.
- Maintain type safety. Prefer explicit domain types, `unknown` with narrowing at untrusted boundaries, and validated input where appropriate.
- Avoid unnecessary `any`, unsafe assertions, non-null assertions, and TypeScript suppression directives. Document narrowly scoped exceptions when unavoidable.
- Do not weaken compiler, lint, or test settings to conceal errors introduced by a change.
- Extract components, hooks, utilities, constants, styles, and types when they have distinct responsibilities. Do not split files merely to satisfy arbitrary line counts.
- Keep functions focused, name intermediate values clearly, and avoid unnecessary classes, generic abstractions, or wrapper layers.
- Remove obsolete imports and temporary debugging code introduced by the task. Avoid unrelated formatting churn.
- Follow [Coding Conventions](docs/engineering/coding-conventions.md) for new or materially changed code. Preserve existing public names, serialized values, file identities and contracts unless their change is explicitly in scope. Use the checked-in Prettier and TypeScript configuration; documented conventions do not imply that all legacy code already complies or that lint is operational.

### Error handling and user-facing feedback

- Separate technical errors from user-facing outcomes. For new/refactored infrastructure clients, return data (or void) on success and reject with a scoped technical error on failure; use null for genuinely absent data, not failed reads. Preserve existing consumer contracts at their boundaries during incremental migration.
- Prefer `unknown` with narrowing when normalizing exceptions. Preserve actionable error codes, operation context and original cause where supported; avoid redundant wrapping. Technical errors belong to their infrastructure owner (Firebase, local database, HTTP, storage or sync). Phase 4.5 retains scoped error classes; do not introduce a common base error or global result type. A small pure inspection/classification layer may project known safe metadata without replacing scoped errors or consumer contracts.
- Never expose raw SDK messages, exception details, internal paths, stack traces or diagnostic causes through user-facing feedback in development or production. Map failures to concise, localized, context-appropriate messages at the business/application boundary; give actionable validation feedback without revealing internals. Maintain safe fallbacks for unknown errors.
- Keep technical diagnostics available in controlled development logs/debuggers with sensitive data removed. Do not log raw errors, credentials, identity identifiers, database paths containing private identifiers or financial payloads. Do not add production logging/monitoring or enable verbose diagnostics without an approved privacy-safe design.
- Infrastructure must not show toasts/alerts, navigate, sign out as error recovery, or decide business recovery or retry policies. Let the owning business service or workflow classify outcomes. Distinguish local commit, remote acknowledgment and pending synchronization; never report an unverified operation as successful or instruct blind retry of a potentially committed financial write.
- Apply these principles incrementally to the module being refactored and necessary consumers. Do not rewrite unrelated error contracts or conceal errors to make feedback simpler.

### Error inspection and diagnostic logging

- Follow the owner-approved [Phase 4.5 specification](docs/architecture/phase-4.5/spec.md). Keep error inspection pure and technical; classify known scoped errors, preserve original causes, and fail closed on unknown or malformed inputs. Never infer retry, logout, recovery, commit, absence or UI policy from a technical category. Keep scoped error owners independent of the classifier; logger may consume classifier metadata, not vice versa.
- Use the functional Logger Core for application diagnostics once implemented. Emit only code-owned registered events and explicitly allowlisted metadata keys AND values. Never emit raw SDK errors, messages, causes, stack traces, arbitrary dynamic strings, identifiers, amounts, SQL, URLs, credentials or payloads. Regex-only sanitization and unrestricted context serialization are prohibited. Logger failure must never change business outcomes.
- Enable the application logger only in development; production defaults to no output and has no public enable override. No new dependency, remote logging, persistence, crash SDK, global console patch or blanket LogBox suppression. Remove unsafe raw application logs before removing the existing ignoreAllLogs call. Native and third-party diagnostics remain outside the application logger guarantee.
- Preserve current business error contracts during Phase 4.5; document inherited ambiguous outcomes and defer semantic changes to their owning module. Retain localized known-safe feedback; replace verified raw disclosures with contextual safe text without changing control flow. Automated unit/regression tests and existing static checks are the owner-approved Phase 4.5 acceptance scope; native build/smoke remains deferred, not passed or approved for production.

## 5. Components, Hooks, and Native UI

- Reuse existing shared inputs, lists, modals, text, icons, and theme infrastructure before creating new components.
- Define clear component contracts and use controlled inputs when appropriate. Keep complex form validation consistent with the existing form infrastructure.
- Extract reusable interaction and lifecycle logic into focused hooks. Follow the Rules of Hooks and clean up subscriptions, listeners, and timers.
- Avoid effects for values that can be derived during rendering. Do not introduce memoization without a clear correctness or performance reason.
- Use the existing design system, semantic theme colors, typography, and spacing. Support light and dark appearance where applicable.
- Localize new user-facing text through the existing localization infrastructure; preserve financial formatting, locale, and currency semantics.
- Account for safe areas, keyboard interactions, modal dismissal, accessibility labels, touch targets, and screen-reader behavior.
- Provide appropriate loading, empty, error, and success feedback. Prevent accidental duplicate submissions; do not report success before the relevant operation succeeds.
- Preserve existing UI/UX unless redesign is in scope. Maintain native interaction patterns on each platform.

### State management (Zustand)

- Keep transient component/form state local, domain state in its owning module, and application/session orchestration in the established App boundaries. Use local database repositories for authoritative financial data, not a second persisted copy of financial records or computed totals in Zustand.
- Use narrowly scoped, typed stores and actions. For new stores prefer `<domain>.store.ts` and `use<Domain>Store`. Subscribe to the smallest needed state with selectors; derive values instead of duplicating them, and use stable or shallow-compared selectors when returning composite values. Avoid new global stores or broad subscriptions without a justified shared need.
- Keep state updates immutable and store actions focused. Do not hide database writes, network calls, navigation or cross-domain orchestration in selectors or persistence/hydration callbacks. Route business operations through the owning service, repository or App workflow.
- Use the existing MMKV storage adapter, explicit persisted allowlists, versioned contracts, validated hydration and safe defaults for persisted Zustand state. Do not persist transient loading flags, refresh counters, credentials, tokens or raw PINs. Never change existing storage keys, encryption, persisted payloads, versions or migrations without an approved data-preservation plan.
- Preserve UID ownership, readiness and cleanup markers, including the database file generation introduced by Phase 4.2. Keep cross-module reset orchestration in App; never clear storage globally or reset another module as an incidental UI action. Distinguish a missing persisted value from an unavailable, unreadable or invalid value. Auth ownership hydration failure must fail closed before session restoration, database access, default-state persistence or destructive cleanup; do not overwrite or remove unverified ownership metadata as recovery. Retain synchronous automatic hydration and existing Zustand contracts; narrowly adjust the App guard where necessary. Test hydration, corrupt payloads, scoped reset and identity isolation when relevant. Preserve and disclose known legacy recovery limitations rather than rewriting session policy in an unrelated task.
- Phase 4.3 keeps one lazily initialized MMKV SDK instance with a synchronous functional API, a separate asynchronous Keychain API, and a focused Zustand adapter. Only their respective Storage Core clients import the native SDKs; HTTP owns token policy and uses Keychain through Storage Core. Phase 4.4 replaces the legacy Axios transport with a scoped native Fetch client under the [HTTP specification](docs/architecture/phase-4.4/spec.md). Preserve existing keys, instance ID, encoding, encryption configuration and credential service names. Expose scoped technical operations and StorageError, not global clearAll, provider handles, generic storage engines, automatic recovery or UI effects.

### HTTP infrastructure

- Use native Fetch for the scoped Phase 4.4 client, with explicit validated configuration, typed named APIs, scoped HttpError, bounded cancellation/deadline and no eager IO or raw transport handles. Remove direct Axios only after verifying current consumers. Do not introduce a REST backend, speculative auth protocol or generic interceptor framework.
- No implicit HTTP credential storage, token refresh, 401 replay, Firebase session mutation or navigation. Preserve existing Keychain service bytes; future approved token policy must use Storage Core. Treat 401/403 as technical HTTP errors. Do not log sensitive request/response details.
- Default to no automatic retry; opt-in bounded retry for GET/HEAD only as specified. Never replay writes automatically or treat an aborted write as proof of non-commit. Native Fetch behavior and credentialed integration require separate real-platform verification before enabling REST.

## 6. Financial Data Integrity

Financial correctness takes precedence over convenience, cosmetic improvements, or framework upgrades.

- Treat persisted financial records as authoritative. Do not create independent, conflicting financial totals or silently alter financial history.
- Ensure related changes to transactions, balances, and required synchronization records are atomic wherever the applicable data layer supports it. Flag legacy gaps rather than claiming guarantees that do not exist.
- Use explicit amount units and currency codes. Preserve the current storage representation until an approved migration; avoid uncontrolled floating-point arithmetic and define rounding at appropriate financial boundaries.
- Never aggregate different currencies without an explicit, approved conversion rule.
- Internal transfers between accounts must not be counted as ordinary income or expense. Handle both account movements and any separately defined fees correctly.
- Balance calculations must be deterministic, including transactions with identical timestamps, backdated changes, edits, deletions, and account reassignment.
- Do not invent accounting rules for credit cards, lending, borrowing, savings, refunds, fees, or adjustments. Follow verified domain rules and flag ambiguities.
- Ensure retries and repeated submissions cannot silently duplicate financial operations. Preserve pending changes when connectivity fails.
- Add regression coverage for changed financial rules, including relevant edge cases, not only happy paths.

## 7. Database and Synchronization Safety

- Preserve the current database and cloud contracts unless migration or synchronization changes are explicitly in scope.
- Phase 4.2 replaces local persistence with SQLite, OP-SQLite and Drizzle ORM/Kit under the [approved specification](docs/architecture/phase-4.2/spec.md). Keep native driver APIs in Database Core; allow typed Drizzle queries/schema only in persistence owners and necessary App bootstrap boundaries. Return plain domain-compatible records to business/UI consumers. Keep module-owned local and remote repositories, existing sync and refresh behavior, and financial semantics. No generic ORM wrapper, reactive layer or custom sync in this phase.
- For this development-only replacement, the owner waives legacy WatermelonDB data transfer, not future schema migrations or data safety. Create a distinct new DB, preserve old files, never reset cloud data or global persisted state, and verify UID ownership/readiness against the new file rather than trusting stale readiness markers. Review versioned Drizzle migrations, use one authoritative history and fail closed on migration failure. Do not extend this waiver to real user data or production upgrades.
- Never reset, drop, or destructively recreate user databases as a shortcut to fix schema or build errors. Use isolated disposable fixtures for destructive test operations.
- Schema changes require an explicit versioned migration, a data preservation strategy, and migration verification. Preserve record identifiers and relationships unless an approved migration maps them safely.
- Use parameterized queries where supported. Avoid unsafe interpolation of untrusted values.
- Keep local transaction boundaries explicit. Do not place network requests inside local database transactions.
- Do not delete pending synchronization records or overwrite unsynchronized local edits without an approved reconciliation policy.
- For future synchronization work, define durable outbox behavior, idempotency, retry, ordering, deletion semantics, and conflict resolution before implementation.
- Protect offline records during logout, account switching, initialization, and restore. Report unsafe legacy behavior discovered during an audit.
- Do not modify production data, cloud security rules, or remote schemas as an incidental part of a mobile task.

## 8. Performance

- Use relevant React Native performance guidance and measure meaningful changes rather than relying on assumptions.
- Avoid unnecessary full-history reads, unbounded lists, repeated queries, N+1 access patterns, and heavy synchronous work on the JavaScript thread.
- Prefer suitable database-side aggregation and list virtualization for large financial datasets; preserve correctness and deterministic ordering.
- Profile startup, memory, rendering, database queries, and interaction responsiveness in release builds when performance is in scope.
- Compare equivalent devices, datasets, and build configurations. Report observed measurements separately from estimates.
- Do not trade financial accuracy, accessibility, or reliable persistence for unverified performance gains.

## 9. Security and Privacy

- Do not commit secrets, private signing keys, tokens, or personal financial data. Do not expose them through logs, screenshots, test fixtures, analytics, or reports.
- Use appropriate secure native storage for sensitive credentials and secrets. Do not treat bundled environment variables as confidential secrets. Phase 4.3 explicitly retains the existing static MMKV key strategy for non-credential metadata; this is not a confidentiality or tamper-proof guarantee. Verify configuration without disclosing the key (native effective build verification deferred by owner for Phase 4.3; see spec), preserve the current value and never silently downgrade encryption, regenerate a missing key, or wipe unreadable data. Key rotation, per-install keys, encryption migration and PIN/biometrics remain separate approved scopes.
- Request only permissions needed by the feature and handle denial gracefully.
- Preserve authentication boundaries and user isolation. Do not bypass security checks to make tests or builds pass.
- Use synthetic or sanitized financial data for testing. Avoid destructive actions against real user accounts and cloud environments.
- Treat encryption, backup, restore, and key lifecycle changes as sensitive migrations requiring explicit design and validation.

## 10. Dependencies and Native Build

- Use Yarn and the repository's existing package-manager configuration. Update the relevant lockfiles when changing dependencies; do not introduce competing package-manager lockfiles.
- Verify the installed and target versions, peer dependencies, upstream compatibility guidance, and breaking changes before upgrades. Prefer supported stable releases and reproducible version resolution.
- Do not perform blanket dependency upgrades. Add libraries only when justified and existing functionality cannot reasonably meet the need.
- Preserve the React Native CLI and local native build workflow using Xcode, CocoaPods, and Gradle. Keep `ios/` and `android/` under manual version control.
- Phase 4.5A authorizes selective Expo Modules integration, not a workflow migration. After acceptance, use the verified stable Expo SDK compatibility matrix and published package artifacts as the baseline for React Native upgrades; align Expo-compatible feature packages individually using the existing Yarn lockfile. Prefer Expo modules for new native features when they meet technical, privacy, data and platform requirements; do not replace working third-party packages merely because Expo has an alternative. Do not run blanket expo install --fix or unapproved upgrades.
- Preserve RN CLI, manually managed native projects, existing application identities, Metro/Babel/AppRegistry where compatible, Firebase SPM and dynamic frameworks, native patches, Hermes/New Architecture, persisted storage and credential identities. Integrate Expo autolinking only after before/after native module inventory review. Do not run Expo Prebuild, regenerate native projects, introduce Expo Router, Expo Go/dev-client/cloud-build requirements, EAS or OTA without separate approval.
- Phase 4.5A added Expo foundation only; its native evidence does not cover Expo feature-module imports or notification delivery. Mít completes dependency/native source integration and automated regression on Linux, freezes a draft PR, then Codex on Mac resolves actual Pods/SPM and verifies iOS Debug/Release, real Expo runtime, lifecycle, native infrastructure and isolated in-place data preservation. Android integration receives static audit; Android native acceptance is explicitly deferred. Do not fabricate native lockfiles or report native PASS from Linux. Prior phase-specific native deferrals do not waive Phase 4.5A mandatory iOS gates. No merge before iOS gates pass and owner review; no production approval from scoped development tests.
- Firebase modernization must use supported modular SDK functions, not namespaced or compat API calls. Do not suppress deprecation warnings to claim migration success. Verify the same supported stable version for all installed RNFirebase packages, their actual published exports and native requirements, and reproducible lockfiles. Preserve the approved Firebase project, app identity, UID-scoped access, server authorization and existing wire contracts. Use native-first default-app initialization only after configuration has been verified for each platform; keep authentication and database instances tied to the same app. Do not silently create secondary apps or switch projects. Keep Firebase persistence policy unchanged unless separately approved.
- Follow the official native template and integration documentation for the exact target version. Preserve app identifiers, native lifecycle integrations, permissions, entitlements, and existing user data paths.
- Keep native patches reproducible and version-controlled using the repository's patch mechanism. Never rely on untracked edits to `node_modules`.
- Do not disable JSI, Hermes, or other important runtime capabilities as a silent workaround. Disclose the trade-off and obtain approval when the change is material.
- Do not routinely delete `Podfile.lock` or other lockfiles. Distinguish normal builds from deliberate dependency resolution.
- Validate both supported native platforms when changing native code unless the owner explicitly narrows the current phase. Phase 4.2 native scope is iOS only; Android native integration and validation are deferred. For Phase 4.3 the owner explicitly limits acceptance to unit and automated regression tests plus lightweight static checks; native iOS build/smoke is deferred to later business-module refactoring. This is a phase-specific development milestone, not a production waiver. Shared dependency changes may affect Android. Report all unverified platforms and remaining gates; do not claim cross-platform support.

- Phase 4.5B replaces Notifee with expo-notifications using the pinned SDK manifest, retains existing Expo/RN/React and unrelated dependencies, and audits native/transitive changes and Expo Winter/HTTP globals on actual import. Notification Core owns local immediate/once/daily/weekly scheduling, exact-ID cancellation, separate dismissal, explicit permission API and foreground handler, app-owned types and scoped NotificationError. No implicit permission requests, startup registration, new reminder flows, push token/remote setup, global cancellation, raw notification diagnostics or unapproved exact-alarm permission. No broad Permission Core or UI/business refactor. Audit legacy pending schedules before removal; do not assume uninstall of SDK cancels them. Mít performs Linux implementation/regression; Codex resolves real Pods and focused iOS notification acceptance, Android native deferred. Follow the Phase 4.5B specification and require owner review before merge.

- Phase 4.5C exposes functional typed permission checks, explicit requests and application settings with scoped PermissionError. Keep notification permission exclusively in Notification Core. Retain existing native permission dependencies and configurations; do not automatically prompt, navigate, retry or migrate feature consumers. Native permission integration and Android capabilities are deferred; unit tests are the approved scope.

## 11. Testing and Validation

- Inspect existing scripts and test conventions before running or adding checks. Use relevant installed skills when useful.
- Establish the baseline for the changed area when practical, particularly for framework upgrades and financial migrations. Distinguish pre-existing failures from regressions.
- For a business-module refactor, document the current behavior, approved target behavior, financial and persistence invariants, relevant callers, failure cases and acceptance criteria before changing semantics. Keep parity tests distinct from tests of approved business rules. Do not suppress a new regression by classifying it as legacy debt without evidence.
- Run relevant type checking, lint, and tests. Add focused tests for changed behavior and regression-prone code.
- For financial changes, cover precision, transfers, balance recalculation, invalid inputs, and failure paths as applicable.
- For database changes, verify migration, persistence after restart, and atomicity. For synchronization changes, cover offline failures, retries, duplicate prevention, and reconciliation.
- For native changes, run applicable iOS and Android debug/release builds and runtime smoke tests unless the owner explicitly defers them for the current phase. Phase 4.3 has an explicit native validation deferral; track these gates rather than reporting PASS. Compilation or mock tests alone do not prove database or native module runtime compatibility.
- Do not claim a check passed unless it was executed successfully. Report blocked, skipped, failed, and unverified checks with reasons and concrete reproduction commands where possible.
- Do not declare a migration ready to merge when a required compatibility or data-integrity gate remains unresolved. An explicit owner decision to close or defer a previous phase is not a test pass or production approval: retain historical evidence, outstanding gates and severity, and establish a new scoped baseline for the next task.

## 12. Agent Workflow and Skills

- Read the task, inspect the relevant source files, check existing changes, and identify constraints before editing.
- Use a concise implementation plan for complex or cross-cutting work. For small changes, proceed directly with the scoped fix.
- Load only relevant installed skills; do not read every skill by default. Useful examples include React Native best practices, React Native upgrades, React Navigation, and React Native testing when installed.
- Treat skills as technical guidance, not authorization to broaden scope or override repository constraints. Verify current upstream documentation when compatibility matters.
- Preserve completed work when continuing a session. Avoid repeating completed analysis or builds unless verification requires it.
- For multi-stage validation, maintain a sanitized checkpoint with the tested SHA, completed and remaining gates, evidence references and next safe action. Do not repeat financial/cloud mutations without checking their previous execution status. Separate concurrent agents by task, file ownership or Git worktree; do not modify an active frozen acceptance candidate or its fixtures without coordination.
- Inspect the final diff for unrelated changes, security issues, and regressions before reporting completion.

## 13. Git and Collaboration

- Use `dev` as the development integration branch and `main` as the release branch unless the user explicitly directs otherwise.
- For authorized implementation tasks requiring a new branch, use descriptive names such as `feature/...`, `fix/...`, `refactor/...`, `upgrade/...`, or `spike/...`.
- Preserve user changes and work from other sessions. Do not stage unrelated files, skill installations, or documentation changes accidentally. Prefer explicit staging over blanket `git add .`.
- Do not force-push, hard-reset, clean untracked files, or rewrite shared history without explicit authorization.
- Do not modify, commit, or push code for audit-only or discussion-only tasks.
- When commits or pull requests are requested, keep the scope focused, use English Conventional Commit messages, and target `dev` unless instructed otherwise.
- Do not automatically merge pull requests. Report the branch, commit, and PR link when created.

## 14. Completion Report

Report implementation results in Vietnamese unless the user requests another language. Keep reports proportional to the task and use English for code identifiers and commit/PR metadata.

Include the following when applicable:

- **Summary:** What changed and why.
- **Changes:** Key files, implementation decisions, and any assumptions.
- **Validation:** Commands executed, actual results, and checks not run.
- **Risks and blockers:** Known limitations, remaining compatibility issues, or data risks.
- **Git:** Branch, commits, and pull request link, if authorized and created.

A task is complete only to the extent supported by actual implementation and verification. Do not conceal uncertainty or mark unfinished work as complete.
