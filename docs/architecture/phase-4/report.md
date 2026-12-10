# Phase 4 — AGENTS.md & Coding Conventions

## Scope and baseline

- Base commit: `50428b4794ace7fada58e0528266b6e32f435e15` on `refactor/modular-architecture` (Phase 3.8-C1).
- Working branch: `docs/phase-4-coding-conventions`, intentionally separate from the active Phase 3.8 acceptance branch.
- The owner authorized moving to Phase 4 and deferring existing business defects to scoped business-module refactors. Phase 4 follows the previously approved roadmap: formalize engineering/coding conventions before Expo integration; WatermelonDB replacement remains deferred.
- Source of truth: existing AGENTS.md, current architecture and phase reports, actual store implementations, package.json, TypeScript/Prettier/ESLint configuration and Git tree. The owner's separate local Master Specification / Final Implementation Plan was not available to this GitHub-based documentation implementation; do not infer additional requirements.

## Changes

| File | Change |
| --- | --- |
| `AGENTS.md` | Preserve existing rules; clarify deferred SQLite direction and debt handling, add explicit coding-convention reference, Zustand rules and test/handoff guidance. |
| `docs/engineering/coding-conventions.md` | Define module ownership, file/symbol naming, imports, formatting, TypeScript, UI, state management, persistence, domain refactor and review conventions. Includes actual seven-store inventory and four persisted v1 contracts. |
| `README.md` | Link the engineering convention guide. |
| `docs/architecture/phase-4/report.md` | Record scope, baseline, validation and open gates. |

The conventions apply to future or materially changed code. No bulk renaming, state-management refactor, financial changes, configuration repairs, new dependencies, Expo integration, database migration or sync redesign is included.

## Validation

- Static documentation review: checked the current AGENTS.md, six aliases, actual module naming, existing store definitions and the MMKV adapter/keys, app reset orchestration and formatter configuration against the frozen baseline.
- Source, native, dependency, schema and historical evidence must remain byte-identical to the base. The final Git tree and diff are reviewed independently after creating the documentation commit.
- Jest, TypeScript, ESLint, Metro/Hermes, native iOS/Android builds and runtime tests: **NOT RUN for Phase 4**. This is documentation-only work through the repository connector, not a new application verification run. Do not promote previous results to new Phase 4 test results.

## Outstanding gates

- Phase 3.8 native acceptance remains open. C1 Linux SQL/Jest evidence is preserved; RPT-04 still requires native revalidation. Existing authenticated, production-entry upgrade, offline and UID isolation gates remain outstanding.
- The three inherited P0 groups (logout/pending sync, partial cleanup recovery, financial write atomicity) and other technical debt remain tracked and open. No severity is lowered and no mitigation is claimed. Their implementation is deferred to separately scoped business work.
- This Phase 4 documentation change does not establish migration merge readiness or production readiness. No PR or merge is authorized by this report. The active Phase 3.8 branch and its test fixtures are not modified.
