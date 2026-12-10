# Phase 4.3 implementation report

Starting HEAD `93aceb735f932d2e8d0dd704a70452957eeccfe1` on `refactor/storage-core`; dev ancestor `2f514e97e79875111421f31e894bd7b671aac052`. Repository commands ran on Debian 13 x86-64, Node 24.22.3 and the committed Yarn 3.6.4. The candidate is the commit containing this report. No merge or release is in scope.

| Phase | Development milestone |
| --- | --- |
| 4.3.1 SDK and storage contract audit | PASS (static and synthetic checks); native settings and outcomes deferred |
| 4.3.2 MMKV Core | PASS (named, synchronous, lazy APIs; only scoped deletion) |
| 4.3.3 Keychain Core | PASS (verified read/write/reset response contracts; HTTP wrapper preserved) |
| 4.3.4 Zustand and consumers | PASS (real middleware with synthetic MMKV and mocked external boundaries) |
| 4.3.5 Regression, scope and documentation | PASS within the revised automated scope; inherited diagnostic and lint debt below |

## Implementation

- MMKV uses the same instance ID, static key expression, key names and options, initializes only when called, and never silently creates a fallback or clears the whole instance. Operation errors carry a safe message, code and original cause; missing, wrong type where detectable and actual failures are distinct.
- Keychain moved beneath Storage Core. HTTP preserves credential services, username, default options and sequential writes/parallel removals. A failed or malformed native acknowledgement is not success. Existing pair coordination and interceptor missing-`await` findings are not fixed in this phase.
- The four stores retain synchronous hydration, their existing version-1 envelopes and persistence allowlists. PIN and volatile actions are not persisted. Ordinary writes and clears do not overwrite protected bytes; the verified-owner App reset still clears its usable, scoped preference keys. Unreadable noncritical preferences can be reset/used in memory by the session without changing the original bytes. Failure to remove the unused legacy preference is not reported as deletion success and does not invalidate an otherwise verified session.
- Auth distinguishes clean absence/valid null from unreadable, invalid or unsupported records, and accepts the historical absence of `databaseId` while rejecting an invalid provided identifier. Critical writes persist before updating memory, and failed critical reads/writes/removals keep Main and session actions blocked. No default reset or cleanup is performed to recover. An explicit valid rehydration rechecks Firebase UID and the existing file-generation/cleanup guards before it can reopen Main; an absent-looking record after failure does not unlock the store. Phase 4.2 ownership and database migration/persistence semantics are unchanged.
- The package lock, native build configuration, Firebase, Database Core, business rules and interceptor source were unchanged. The dependency scanner and an explicit SDK import scan verified the native storage imports remain inside their owners (except test mocks). No additional dependencies or production data used.
- Relevant skills applied: React Native Best Practices (native/JS initialization boundaries and scoped data hooks), Upgrading React Native guidance for locked SDK/source comparison without an upgrade, React Navigation for Main gating without changing navigation behavior, and the software engineering workflow for focused ownership and verification. Implementation slices ran on GPT-6.2 Sol / high; the coordinating runtime's model was not independently verified.

## Evidence and remaining gates

- Full automated regression: **226/226 in 29 suites**, against 168/168 in 24 suites. Focused storage, HTTP, auth, preferences, bootstrap and provider run: **105/105 in 9 suites**. These use installed Zustand middleware and synthetic native/external mocks; no native claims. Covered automatic hydration, invalid envelopes and ownership IDs, actual persistence sequencing, stale UID/re-hydration, inability to persist ownership/readiness/cleanup and no Firebase/cleanup/Main after a lock.
- TypeScript: **108 → 107 inherited diagnostics**, 1 eliminated, 0 added by path/code/message; exit 2. ESLint remained blocked by missing `eslint-plugin-jsx-a11y` (exit 2). Dependency audit: 2,832 references, no new missing package or runtime cycles / prohibited boundaries; 3/3 scanner self-tests.
- Native effective MMKV key and restart persistence, Keychain CRUD/absence, iOS Debug/Release build/launch and real Auth/bootstrap/DB smoke are **DEFERRED_BY_OWNER** to future business-module iOS validation. Did not run CocoaPods, SPM, builds, Metro/Hermes production bundling, simulators, devices or native smoke. Locked SDK behavior may not reveal every wrong-key/corruption failure. No native compatibility/production security claim.
- Existing HTTP await/token pair risks (Phase 4.4) and prior financial atomicity, tombstone and logout/recovery risks remain open. The critical storage check does not roll back a native operation that had already completed or was already in flight. Production acceptance is not implied.

See the [SDK/source audit](compatibility-audit.md) and [validation matrix](validation-matrix.tsv).
