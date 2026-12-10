# Phase 3.6 · Dependency audit

Baseline: `8e944cb2491b1d8d46e11c57e11b7e1c58dbe806`. Run the unchanged Phase 3.4 scanner against each clean or staged source snapshot:

```sh
QA=$(mktemp -d)
node docs/architecture/phase-3.4/scan-imports.cjs "$QA"
```

| Evidence | Baseline | Phase 3.6 |
| --- | ---: | ---: |
| Analyzed source/config files (including tests and root `data/`) | 527 | 540 |
| Import/reference edges, all resolutions | 2,573 | 2,670 |
| Unresolved local imports | 1 | 0 |
| Local case mismatches | 0 | 0 |
| Runtime SCCs (components with a cycle) | 1 | 0 |
| Type-only SCCs | 0 | 0 |
| Core imports of App, Modules or UI | 0 | 0 |
| Shared UI imports of Modules or App | 0 | 0 |

The baseline four-member runtime cycle joined the Firebase auth service, database service, user profile and Settings remote repository. Database now reads the current user from the technical Auth client; no path goes from that client back into provisioning. The sole unresolved local path, `SettingsStack -> ./CommonStack`, was an unused import. It was removed without changing shared-screen registration.

Business modules reach App through the Auth context, App store, route constants/types and the narrow navigation helper. No production module import went to an App provider, bootstrap, workflow, or navigator implementation. Core HTTP publishes a local callback without importing App or starting the otherwise unused Axios singleton from App.

[Scoped local production import edges](import-edges.tsv) include incoming/outgoing edges of the migrated areas. [Baseline SCC edges](strong-components-baseline.tsv) and [final SCC edges](strong-components.tsv) come from the same scanner; only the header in the final file means no SCC remained. The scanner is static evidence, not a native runtime check. The entry was also exercised by the production iOS JavaScript build.
