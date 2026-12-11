# Phase 4.5 — Error Handling & Logging Architecture

Status: 4.5.0 owner-approved specification and targeted source audit; implementation pending.
Date: 2026-12-11.
Baseline: dev `2a670a8340f5cd831e2d6fdbfcbe4ad37a4d498e` (PR #3, HTTP Core).
Branch: `refactor/error-logging`. Phase 4.4 reported 343/343 Jest tests in 31 suites, 106 inherited TypeScript diagnostics, ESLint blocked by missing eslint-plugin-jsx-a11y; re-establish the actual baseline.

## 1. Frozen owner decisions

1. Retain FirebaseError, DatabaseError, StorageError and HttpError at their current owners and preserve their codes, messages, constructor contracts and causes.
2. No BaseError, global AppError replacement or global Result pattern.
3. Add a small functional Logger Core, separate from error inspection.
4. No dependency addition, removal or upgrade; preserve package.json, yarn.lock and native configuration.
5. Development diagnostics use a strict metadata allowlist; no arbitrary messages, payloads or raw errors.
6. Production application logger disabled by default. No public runtime override to enable production logging, no persistence, network sink, analytics, crash-reporting SDK or global console interception.
7. Remove LogBox.ignoreAllLogs() after unsafe application call sites are handled; no blanket suppression or new broad warning filters.
8. Do not refactor all business error contracts; preserve financial, auth, data and UI behavior, except narrowly replacing unsafe diagnostic disclosure or raw user-facing error text with a verified safe equivalent.
9. Unit tests, automated regression and existing static checks only. No iOS/Android build, native smoke, live cloud requests, actual account data or production acceptance.
10. ChatGPT owns 4.5.0; Mít owns 4.5.1–4.5.5. Commit on this branch; PR to dev for owner review, no automatic merge.

## 2. Targeted source audit

Evidence at the pinned baseline; full tracked-source/AST inventory still required in 4.5.1. Severity describes potential impact, not proven incidents.

| ID | Priority | Finding / disposition |
| --- | --- | --- |
| ERR-01 | P1 | app/workflows/delete-account.workflow.ts:74 console.log(error, ...); auth/screens/forgot-password/ForgotPasswordScreen.tsx:52,60 console.error(error). Remove or migrate unsafe raw logging without changing outcomes. |
| ERR-02 | P2 | app/App.tsx LogBox.ignoreAllLogs() suppresses warnings broadly. Remove after auditing unsafe diagnostics; do not alter native crash handlers. |
| ERR-03 | P2 | No shared privacy-safe diagnostic API established in inspected code; inventory remaining call sites and reuse existing safe practices. |
| ERR-04 | P2 | Mixed throws, FirebaseResponse, success booleans and local Bank response contracts. Preserve existing boundaries; document deferred work. |
| ERR-05 | P1 | core/sync/repositories/local/sync-queue.repository.ts getSyncQueueItemById catches failure as null; Bank service catches failure as status 200/data []; do not change lookup or replay semantics here. |
| ERR-06 | P2 | auth/services/auth.service.ts sign-in/up mapping drops metadata; report/repositories/local/report.repository.ts wraps generic message; auth/services/user-profile.service.ts and settings/services/onboarding-settings.service.ts return success:false only. Preserve contracts; record loss of diagnostic context, add safe diagnostic at a relevant existing boundary only if justified. |
| ERR-07 | P2 | FirebaseError permits caller-provided messages; AuthSession uses controlled message allowlist, stage wrapper and mapped login error text. Verify all direct error-to-UI paths; do not globally expose error.message or break known localized feedback. |
| ERR-08 | P3 | account and transaction services contain catch-and-rethrow blocks; no broad cleanup of financial workflows. |
| ERR-09 | P2 | AuthSession logs selected fields under __DEV__; storage Zustand adapter logs a fixed warning; other console calls vary. Migrate relevant call sites to one explicit diagnostic policy. |
| ERR-10 | P2 | resources/localization/index.ts imports missing react-native-localization; localization refactor and dependency changes deferred. |

Retain historical risk register. Phase 3.7 financial atomicity, queue loss, cleanup recovery, wrong account-status queue target, onboarding provisioning, inherited tooling and native gates remain open. Do not imply Phase 4.5 resolves them.

## 3. Error inspection and classification

Suggested location src/core/errors/ with error.types.ts, error.classifier.ts or error.utils.ts, explicit index.ts, colocated tests; create only necessary files. Use pure functions accepting unknown and returning a small safe discriminated/typed descriptor, not a new exception class or wrapper returned by every repository. Example inspectError(error: unknown): SafeErrorDetails. Include source (firebase/database/storage/http/unknown), category and only known allowlisted code/operation/service/method/status values where meaningful. Category candidates: authentication, permission, network, timeout, cancelled, validation, not-found, unavailable, data-integrity, uncertain-outcome, unknown. Keep only justified categories and mapping tests.

Recognize existing scoped classes with narrow leaf imports, avoiding SDK/barrel initialization; do not classify arbitrary objects solely by a matching name or code. Firebase codes are open strings: exact known-code allowlist (including verified aliases/case forms) with unknown fallback, never regex-only pass-through. Runtime-check finite enumerated metadata even for typed values. Map uncertain database commit explicitly to uncertain-outcome; never infer rollback, absence, retryability or commit from a category. Do not infer unauthenticated state from HTTP 401, permission from arbitrary text, or parse error.message for policy. Unknown errors/strings/null/objects, malformed properties, unusual getters/proxies must fail safely without throwing or exposing raw data. Do not traverse cause chains, stringify errors or inspect arbitrary user object keys to build diagnostics. Preserve original exceptions unchanged; caller still owns original cause for controlled debugging.

Technical inspection cannot decide retry, logout, toast, reconciliation, financial outcomes, user message or business recovery. Keep dependency direction one-way: scoped errors remain independent; errors inspection may import pure scoped error leaves; logger may import inspection; no scoped error leaf imports logger/inspection and no Core dependency on App/modules/UI/resources. Check import scanner and eager IO.

## 4. Logger Core

Suggested src/core/logger/ with logger.ts, logger.types.ts, logger.sanitizer.ts and/or logger.config.ts only where distinct responsibilities, index.ts, tests. Functional named exports or lightweight frozen logger object of functions; no singleton class, state store or generic logging framework. Example logger.error('account.delete.failed', error, { operation: 'deleteAccount' }); logger.warn/info/debug use a similarly narrow explicit API. Public API examples are illustrative; prefer the simplest tested contract. No raw free-form message API, arbitrary extra arguments or spread of consumer context.

- Levels debug/info/warn/error enabled only in development; production defaults to no output at all. Check __DEV__ safely (non-RN/test hosts default disabled unless explicit internal test configuration); evaluate the gate before inspecting arguments. Injectable internal sink or pure helper only where needed for tests; production callers must not bypass environment policy.
- Use code-owned static event identifiers registered in a finite allowlist (or equivalent typed registry with runtime validation). Context must be projected into a new small object from explicit allowlisted keys and **values**, e.g. finite approved operation/stage enums. A string format/length regex alone cannot protect against UID, email or financial values. Use known literal event/operation mappings and exact code allowlists. Unknown/invalid event and values are dropped or replaced by a fixed safe fallback; never echo them. Do not accept arbitrary dynamic strings, arbitrary numbers/amounts, objects, arrays, URLs, IDs, payloads, raw names/messages/stacks or causes. HTTP status is validated in its narrow numeric range; do not treat general numeric context as safe. Do not copy or enumerate untrusted arbitrary properties. Avoid calling user getters/toJSON/toString; handle malformed/proxy inputs fail closed. No recursive redaction, hashing identifiers or serializing arbitrary objects.
- Output only fixed level/event and projected safe primitive metadata to console methods through the approved sink. Logging must be best effort, non-throwing, no return value used as business outcome, never change original rejection/recovery semantics even if metadata extraction or console sink fails. Avoid duplicate logging of one failure at multiple layers; no catch-and-log everywhere. No log persistence, log export, remote sink, automatic global interception, new SDK or user-facing notification.
- Never log identity (UID/email/phone/name), credential/PIN/password/key/token, account/transaction IDs, balances/amounts/memos, SQL or binding params, Firebase paths, URLs/query/headers, backend body, raw exception/message/cause/stack, or customer data even in DEV. Use synthetic data and canary secrets for tests. Native/third-party logs are not controlled by this logger; record remaining native risks, do not claim universal log privacy.

## 5. Consumer migration and scope control

Inventory tracked app source, test/mocks, alias/require/dynamic imports, console methods (including aliases), LogBox suppression, error-message UI sinks, catch blocks with absent/success fallback, and error classes/contract owners. Separate live and dormant code and record paths/lines and disposition. No claim exhaustive from GitHub search or a single regex.

Migrate or remove verified unsafe application console calls and selected existing diagnostic calls, not all catch blocks. Prioritize delete-account workflow, ForgotPasswordScreen, AuthSession sanitized warning and Zustand hydration warning; scan for other leaks. Remove meaningless placeholder logs when safe without implementing unfinished features. For known raw error UI disclosures replace only with static contextual safe text, preserve existing known mapped Vietnamese messages and UI timing/behavior. Do not change toast API, haptics, navigation, loading, recovery, login, permissions, Firebase, DB, MMKV/Keychain persistence, sync queue, HTTP policy or financial behavior. Preserve original caught errors and rethrows, boolean/null/legacy result contracts; document debt instead of sweeping fixes. No new generic handleError() that logs/toasts/navigates. Do not introduce broken localization imports. Remove broad LogBox suppression after migration; no replacement ignoreAllLogs/console monkey patch. Inspect error propagation and UI behavior in touched tests; third-party/native diagnostics remain outside guarantee.

Future module refactors own localized mapping and business outcomes. For financial writes distinguish verified local commit, remote acknowledgement, durable pending queue and uncertain outcome. Never promise success or blind retry on an unverified commit. No implementation of new financial recovery policy now.

## 6. Sub-phases and deliverables

| Phase | Deliverable |
| --- | --- |
| 4.5.0 | Owner-approved specification, targeted audit, AGENTS guidance, handoff prompt; docs only |
| 4.5.1 | Exact current inventory, baseline and risk/disposition matrix |
| 4.5.2 | Pure error inspection/classification, safe scoped metadata, unit tests |
| 4.5.3 | Functional Logger Core, runtime allowlists, DEV/production policy, privacy and sink failure tests |
| 4.5.4 | Minimal consumer migration and LogBox cleanup; preserve existing contracts and regression coverage |
| 4.5.5 | Full automated acceptance, final audit, evidence, PR |

Maintain execution-state.md, compatibility-audit.md (or error-logging-audit.md), implementation-report.md, validation-matrix.tsv under docs/architecture/phase-4.5/. Include exact baseline/candidate SHA, commands/results, new vs inherited findings, deferred remediation owners and source evidence without raw confidential values. Retain old reports. Commit milestones on refactor/error-logging; push; create PR to dev, no merge.

## 7. Acceptance gates (owner-approved automated development scope)

- Baseline and candidate focused/full Jest: TZ=Asia/Ho_Chi_Minh yarn test --runInBand --watchman=false. Classify known scoped errors, known/unknown Firebase code, unknown error, safe enum projection, transaction uncertain, no SDK initialization, unchanged original cause, malformed getter/proxy/circular/array/object inputs. No sensitive raw input in output.
- Test every level under DEV and production (including absent __DEV__ if applicable), invalid event/context/code, arbitrary values resembling valid identifiers, fake error shape, nested secret canaries (UID, tokens, PIN, SQL, URLs, amounts), sink exceptions, no production inspection/console output, no raw SDK messages/cause/stack, no dynamic serialization. Test static event and value allowlists, no unrestricted metadata forwarding and no global console mutation.
- Regression: App routes/AuthSession, storage hydration/ownership fail-closed and persistence guards, deletion/error propagation, existing financial behavior, relevant UI feedback and loading behavior. If no previous test exists, add narrow focused characterization around touched boundaries. No business recovery changes or deletion of tests to improve counts.
- Run yarn tsc --noEmit --pretty false (compare path/code/message), existing architecture scanner and self-tests, lint where operational, git diff --check, final tracked-source console/LogBox/error-to-UI scan, exact dependency/native/data scope comparison. Document residual raw-log/unsafe-UI findings and blockers, do not claim zero leakage without evidence. No new in-scope diagnostics/cycles/prohibited imports. No added dependency, no changed lockfile, no changed native source, no real data or external sink.
- Inherited TypeScript and ESLint blockers remain visible; carry forward native gates from Phase 4.1–4.4 and Android deferral. Do not execute native builds, simulator/device smoke, Pods/SPM, production bundle or live backend. No production acceptance. Removing blanket LogBox suppression may expose pre-existing third-party warnings; their native behavior remains unverified.
