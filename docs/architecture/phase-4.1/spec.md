# Phase 4.1 — Firebase Infrastructure Modernization

## Baseline and scope

- Base: `89dfc98862cfa8b7d98e6f0d86c58d8f7065d161` (dev). Branch: `refactor/firebase-core`.
- Replace the existing Firebase Core architecture and upgrade all three RNFirebase packages (app, auth, database) together to the latest mutually compatible stable release published on npm. The upstream stable release observed on 2026-12-10 is 27.2.0; confirm all three dist-tags, exact versions and peer dependencies at implementation time. Do not infer npm availability from a GitHub tag alone.
- Keep React Native CLI 0.88.1, React Navigation, WatermelonDB, MMKV, Zustand and RTDB. Expo and SQLite replacement are deferred; custom sync and business refactors are separate phases.
- Owner has closed Phase 3.8 as a development milestone without further Codex acceptance. Preserve its original evidence, open native gates and the three inherited P0 risks. C1 Linux evidence is not native acceptance. This decision is not a release approval.

## Architecture and API contracts

Use modular architecture with business-owned remote repositories and functional Firebase adapters in Core. No DI framework, generic repository framework or speculative abstraction. Replace singleton service classes and obsolete initialization/config implementation; use focused named exports, module-level or lazy SDK instances as appropriate, and narrow entry points. No old Core implementation running in parallel after migration.

Target layout (create files only where justified):

```text
src/core/firebase/
  app/app.ts
  auth/auth.client.ts
  auth/auth.types.ts
  database/database.client.ts
  database/database.types.ts
  database/database.paths.ts
  shared/firebase.error.ts
  shared/firebase.types.ts
  shared/firebase.payload.ts
  shared/firebase.timeout.ts
  __tests__/
  index.ts
```

- App: native-first default app; Auth and Database use the same verified instance. Resolve initialization ordering deterministically. Verify iOS and Android default-app configuration before removing the JS fallback; fail explicitly if configuration is absent, never silently switch projects or create a named app as a workaround.
- Auth: modular current-user access, auth-state subscription/unsubscribe, email/password sign-in and signup, sign-out, password reset, profile update. Preserve user/credential and listener semantics; no new auth methods or session lifecycle redesign.
- Database: modular reference creation, reads, set, update, remove, atomic multi-location delete and value subscriptions. Default data is read-only through the adapter; user operations take an explicit UID captured for the logical operation, verify active identity and constrain paths to its namespace. Reject mismatches and invalid paths; retain server authorization as the security boundary. Define the no-user subscription behavior and stale-listener cleanup explicitly; do not use UID checks as a substitute for security rules.
- Preserve existing database paths, payload semantics (including null/delete and undefined handling), UID ownership, batch atomicity, timeout behavior and disabled Firebase disk persistence. Validate SDK read/cache/offline differences and initialization timing rather than assuming once/get equivalence. Do not introduce retry, cache policy, backfill or sync changes.
- Move path constants away from app initialization and keep provider runtime calls inside Core. Update affected imports and callers without changing domain behavior. Provider-specific types may remain at necessary existing boundaries until a scoped business refactor.

## Errors and feedback

- Firebase technical clients return the value or void on success; reads return null for genuinely absent records. Reject with scoped FirebaseError on failure. Keep code, message, optional service/operation/cause; normalize unknown input safely and preserve existing actionable codes. Keep existing session-error recognition and business response semantics intact.
- No new global AppError/BaseError, global Result migration, shared mapper or unrelated error-system refactor. Preserve legacy FirebaseResponse at necessary business boundaries, including existing throw/result behavior where required for compatibility.
- No raw technical messages, paths, stack traces or payloads in UI, even in development. Use concise localized context-specific feedback for affected callers. Keep sanitized technical diagnostics in controlled development logs; do not introduce production telemetry. No infrastructure UI effects, automatic logout/recovery or blind retries.

## Upgrade and execution gates

1. Confirm stable package versions and published APIs/types, migration guides for v25-v27, React Native compatibility and native SDK pins. Record baseline tests and a compatibility matrix. Check iOS SPM/CocoaPods integration, linkage/embedding, deployment target and Xcode requirements; Android Kotlin/Gradle/JDK/BoM requirements and default-app setup. Verify exact upstream release instructions rather than guessing versions or changing linkage globally.
2. Use reviewable commits for Core replacement and affected consumers, then targeted dependency/native changes and tests/docs. A compatibility spike may precede them on an isolated worktree. Keep native changes necessary for RNFirebase; if a React Native upgrade or broad native migration is required, record the blocker and obtain separate scope approval. Do not delete lockfiles as a shortcut.
3. Test the real Core public APIs: initialization, exact UID paths, no-user/mismatch/stale callback behavior, read missing vs denied vs timeout, auth operations, unsubscribe, all write operations including multi-location delete, error mapping and payload parity. Preserve all existing tests; update SDK mocks to modular functions and add regressions. Check no namespaced calls remain in active source; do not silence warnings. Use strict-deprecation checks where supported by the exact installed SDK.
4. Run relevant Jest, TypeScript differential, lint and dependency audit, and applicable iOS/Android Metro/Hermes and native builds. Validate real Firebase sign-in, profile/read/write and listener behavior using authorized synthetic data; include restart, offline/read-failure behavior and persistence smoke checks. Do not use real financial data or destructive cloud operations. Report unavailable gates honestly.
5. Record actual resolved versions/lockfiles, source mapping, compatibility evidence, changed files, protected contracts and remaining risks. No PR merge or release without explicit owner decision.

## Out of scope

Expo, React Native upgrade, WatermelonDB migration, MMKV/Keychain redesign, HTTP Core, Sync Engine, global error infrastructure, business rule changes, Phase 3.8 rerun, new Firebase products, cloud security-rule changes, unrelated formatting or dependencies. Fix only regressions introduced by this scope or required consumer compatibility/security changes.

## References

- [React Native Firebase releases](https://github.com/invertase/react-native-firebase/releases)
- [Modular migration guide](https://rnfirebase.io/migrating-to-v22)
- [Engineering instructions](../../../AGENTS.md)
- [Phase 3.8 evidence](../phase-3.8/report.md)
- [Phase 3.8-C1 evidence](../phase-3.8/c1/report.md)
