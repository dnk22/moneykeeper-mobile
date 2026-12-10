# MoneyKeeper architecture

`index.js` registers `src/app/App.tsx` with React Native. The application uses six source roots and eleven business modules.

| Root | Ownership |
| --- | --- |
| `app` | Providers, bootstrap, navigation composition, workflows, App loading state and consumer contracts |
| `modules` | Business screens, colocated UI and hooks, services, repositories and module state |
| `core` | WatermelonDB lifecycle and contracts, technical Firebase clients, MMKV, queue, HTTP, notifications, permissions and generic utilities |
| `ui` | Reusable controls, visual navigation helpers, charts, keyboard/provider and presentation utilities |
| `resources` | Theme, localization and shared animation |
| `assets` | Static assets and registries |

| Module | Ownership |
| --- | --- |
| Account | Account forms and dashboard, account repositories, grouping, statement metadata and reminders |
| Auth | Sign-in, signup, password recovery screen, Firebase profile/provisioning and auth store |
| Balance | Headless balance queries and updates |
| Bank | Bank selector and local/default/user bank access |
| Category | Category screens, selection, mappings, preferences and repositories |
| Contact | Contact selector, device access and local contact records |
| Dashboard | Main dashboard, widget composition and widget settings |
| Onboarding | Initial setup screens and onboarding models |
| Report | Financial, expense/income and debt reports, and both local query implementations |
| Settings | Appearance, settings store and remote settings |
| Transaction | Expense/income, transfer and adjustment flows, histories and transaction repositories |

App composes all layers. Modules use Core and shared UI, and cross a module boundary through an explicit public entry or a narrow existing contract. Approved App imports are Auth context, route constants/types, navigation helpers and the App loading store. App providers, bootstrap, workflows and runtime navigator composition stay above modules. Core has no App, module or UI reverse dependency. Shared UI can use technical utilities, resources and assets.

Use relative imports inside a module and explicit public and type exports. A public data entry should avoid importing screen composition. Existing Settings defaults, repository and service leaves have documented consumers. Preserve those narrow interfaces and their independent mocks pending a separately scoped API review. [Dependency audit](phase-3.7/dependency-audit.md)

## Data, session and navigation

Technical Firebase identity and database operations live in Core. Auth handles profile and provisioning behavior. App coordinates the session, UID ownership, offline readiness, initialization, logout/reset and the conditional Auth, Onboarding and Main navigation trees. Bootstrap keeps its existing banks → categories → accounts/transactions/balances → settings/readiness sequence. Business SQL lives in local repositories and Firebase operations in owner-specific remote repositories.

WatermelonDB retains its SQLite/JSI adapter, physical models, schema version, decorators and migrations. MMKV persists Auth, Account, Category and Settings with their existing namespaces and contracts. App loading state, Transaction state and Financial Statement state remain in their current stores. Balance uses the existing repository. Account deletion is an App workflow supplied to its consumers through screen composition. The detached Core HTTP client exposes a callback that App may subscribe to.

## Verification and migration history

Jest characterizes financial effects, session lifecycle, ownership and routing with synthetic data or mocks. Import-graph checks, Metro/Hermes builds and native simulator probes provide separate evidence. Native authenticated acceptance remains tracked independently of static validation. The [technical debt register](phase-3.7/technical-debt.md) records retained behavior and future work.

- [Phase 3.0 plan](phase-3.0/migration-plan.md) and [original file mapping](phase-3.0/file-mapping.tsv)
- [Phase 3.1](phase-3.1/report.md), [Phase 3.2](phase-3.2/report.md), [Phase 3.3](phase-3.3/report.md), [Phase 3.4](phase-3.4/report.md), [Phase 3.5](phase-3.5/report.md), [Phase 3.6](phase-3.6/report.md)
- [Phase 3.7 report](phase-3.7/report.md), [final mapping](phase-3.7/final-file-mapping.tsv), and [dependency audit](phase-3.7/dependency-audit.md)
