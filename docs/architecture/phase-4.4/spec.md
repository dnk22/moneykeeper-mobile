# Phase 4.4 — HTTP Core Refactoring

Status: 4.4.0 design and static audit; implementation and validation pending.
Date: 2026-12-10.
Baseline: dev `a6baa69fe3439dd75209f217c61c8b00383d3dec` (merge of PR #2, Storage Core).
Branch: `refactor/http-core`. Phase 4.3 report: 226 tests / 29 suites; 107 inherited TypeScript diagnostics, ESLint missing eslint-plugin-jsx-a11y. Re-run the actual baseline before implementation. Prior native and production gates remain open.

## 1. Scope and decisions

Replace the dormant/legacy Axios transport with React Native's built-in Fetch API, functional-first, with an explicit small typed client. Do not create a REST backend or switch the active Firebase Auth/RTDB and local-first financial flows. Preserve React Native 0.88.1, React 19.3.0, Yarn 3.6.4, Storage Core, Firebase, OP-SQLite/Drizzle, MMKV, native projects and all existing data. Remove direct Axios 1.13.2 only after complete consumer verification; update package.json/yarn.lock using Yarn, not manual lockfile churn or blanket upgrades. A legitimate transitive dependency is not a direct-import violation.

No generic interceptor/middleware framework, singleton service classes, new network dependency, global error base, UI feedback, global loading, auth navigation, cache, offline queue or synchronization engine. Scope is technical HTTP client and minimal necessary consumers only. No new backend URL, login/refresh endpoints, token issuance protocol, or production credentials. The implementation is an infrastructure readiness milestone, not authorization to deploy or enable REST.

## 2. Phase 4.4.0 audit

Observed at the pinned baseline: config.ts, interceptors.ts, auth-token-storage.ts, auth-failure.ts, api.constants.ts, types.ts, index.ts; extensionless demo and token-storage.test.ts also verified. App.tsx registers setAuthFailureHandler to navigate to AUTH at module load; AuthProvider uses Firebase AuthSession and storage readiness. Phase 3.7 mapping identifies detached HTTP and examples. GitHub code search targets default branch; empty search results do not prove no runtime consumers on dev. Full git grep/import/require/dynamic import/test/mock/alias/config/package inventory at 4.4.1 is mandatory.

| ID | Severity (if active) | Finding / disposition |
| --- | --- | --- |
| HTTP-01 | P1 | getAccessToken() not awaited before Bearer header; remove implicit token injection |
| HTTP-02 | P1 | refresh-token read, setTokens and clearTokens not awaited; remove legacy refresh lifecycle |
| HTTP-03 | P1 | same instance refresh interception, self-401 recursion/deadlock risk; no automatic refresh |
| HTTP-04 | P1 | retries 429/5xx for any method including writes; explicit bounded read-only policy |
| HTTP-05 | P1 | two Keychain services can diverge; defer token pair persistence protocol, preserve existing bytes |
| HTTP-06 | P2 | NEXT_PUBLIC_API_URL and placeholder URL; explicit validated base URL, no fallback |
| HTTP-07 | P2 | shared _retry counter for retry and refresh; remove |
| HTTP-08 | P2 | replacing retry config leaves old interceptor reference; use immutable per-client/request policy |
| HTTP-09 | P1 | raw AxiosError console logging risks credentials/payload; no raw diagnostics |
| HTTP-10 | P2 | plain object error + backend message exposure; scoped HttpError with safe metadata |
| HTTP-11 | P2 | raw Axios instance escapes boundary; no raw transport export |
| HTTP-12 | P1 | App navigation callback couples HTTP failure with Firebase session; remove confirmed dormant bridge |
| HTTP-13 | P2 | 10s vs 30s timeout and /auth/refresh vs /auth/refresh-token inconsistency; choose explicit 10s total default, no invented endpoint |

Priority reflects potential impact, not proof of current financial-flow incidents. Keep prior risk register and historic evidence unchanged.

## 3. Target API and responsibilities

Suggested layout (only files with real responsibilities):
- client/http.client.ts: request execution, functional createHttpClient(config) returning request/get/post/put/patch/delete (head if useful), named public export.
- client/http.config.ts: validate explicit base URL, immutable defaults; no import-time env read or network.
- client/http.request.ts / http.response.ts: URL, query, header/body and response parsing if justified.
- shared/http.types.ts, http.error.ts: focused request/response/error types, safe normalization.
- shared/http.retry.ts / http.abort.ts: pure retry and lifecycle utilities if needed.
- auth/ only if verified live consumers justify it; no speculative credential engine.
- index.ts: explicit named public exports, no raw transport handles; colocated tests.

Use native fetch and AbortController, injected fetch for deterministic tests. Create configured clients explicitly (not a global mutable singleton). Prefer a narrow JSON request API with typed query primitives, headers, unknown JSON body and AbortSignal. Treat JSON wire input as unknown; generic return types are not runtime validation. Allow caller decoder where useful; do not invent global envelope or unwrap a backend-specific data field. Preserve a proven consumer contract only at its boundary. Handle valid JSON, empty/204/205/HEAD as absence (undefined), invalid JSON as decode error; define any text response mode explicitly if actually needed. Non-2xx always rejects even if body is malformed. Do not pass raw server messages into public error.message.

Require a valid explicit HTTPS base URL (no embedded credentials, query/hash, placeholder, or silent fallback). Do not add a build env var absent a real REST backend. Resolve only relative endpoint paths within the configured origin/base path, preserve base path, reject absolute/protocol-relative URL, path escape, encoded traversal/separator ambiguity; use correct query encoding and no untrusted URL override. No implicit credentials, no production auth usage. Do not promise native redirect/cookie/abort behavior from mock tests: request redirect rejection where supported, do not enable credentialed use until native cross-origin redirect and cookie behavior are verified; actual RN capability is a deferred gate. Test URL utilities using the supported runtime APIs, not Node-only dependencies.

Return data/undefined on success; reject a scoped HttpError on failure. Codes distinguish invalid configuration/request, network, timeout, cancelled, HTTP status and invalid response. Include status when known, safe method/operation context and original cause where supported; avoid exposing URLs containing private paths, query, headers, body, credentials or raw backend error to UI/logs. No duplicate wrapping. Preserve cancellation versus timeout even when RN produces a generic AbortError. Core never navigates, shows toasts, signs out, changes Firebase or decides business recovery.

## 4. HTTP auth/token policy

Firebase remains the sole active identity provider. Do not use Firebase tokens for REST, modify Firebase Auth, or hook HTTP 401/403 into App logout/navigation. Treat these statuses as ordinary scoped HttpError with status. Do not auto-read Keychain, refresh, replay requests on 401, clear credentials, or persist HTTP tokens.

Legacy access_token / refresh_token Keychain services must not be renamed, read, wiped, migrated or rewritten as part of this refactor unless a verified active consumer requires a separately reviewed preservation contract. Phase 4.3 proved native calls are isolated in Storage Core; any future HTTP token operations must use its getSecureItem/setSecureItem/removeSecureItem, never react-native-keychain directly. Legacy token pair may be inconsistent; do not claim atomicity from two sequential operations or implement speculative rollback. If 4.4.1 confirms dormant usage, remove old token singleton, interceptor and auth-failure callback/registration and migrate/remove characterization tests only with documented rationale; preserve existing on-device bytes. Do not add a new public token pair API just to keep unused code. If an actual runtime consumer exists, characterize it and stop only the incompatible deletion/auth changes; report the unresolved contract instead of silently breaking it. Future REST authentication specification owns token ownership, issuer/audience, storage migration, atomicity, refresh rotation, single-flight, logout races and replay policy.

## 5. Timeout, cancellation, retry

Default total request budget: 10,000 ms including retries, delay and body consumption. Validate positive finite bounded timeout, use internal AbortController and external signal linkage, clean up timer/listeners in all terminal paths. Already aborted signal must prevent dispatch. Distinguish caller cancellation from deadline. Do not merely race a timeout without aborting transport; native cancellation cannot establish whether the server committed a write.

Default retries: zero; explicit opt-in for GET/HEAD only, maximum two additional attempts, bounded exponential backoff and bounded Retry-After (429/503 when valid and within remaining deadline). Allow only network failures and 408/429/502/503/504, not invalid response, cancellation, timeout, 401/403, arbitrary 4xx or 500 by default. No retry of POST/PUT/PATCH/DELETE regardless of options; reject invalid policy or deterministically disable it and test documented behavior. No retry after caller abort or expired total budget. No hidden global mutation, background retries, or inferred idempotency keys. Do not implement financial retry/reconciliation here.

## 6. Sub-phases

| Phase | Deliverable |
| --- | --- |
| 4.4.0 | Frozen audit/spec, AGENTS guidance and implementation prompt only |
| 4.4.1 | Current consumer/dependency/config/SDK inventory; baseline tests/static checks; prove or qualify dormant status |
| 4.4.2 | Typed Fetch client, URL/request/response validation, scoped HttpError |
| 4.4.3 | Explicit auth/token policy, isolate/remove legacy callback and token code if dormant; no credential mutations |
| 4.4.4 | Deadline, AbortSignal, conservative retry and cleanup tests |
| 4.4.5 | Migrate real consumers or document blockers, remove legacy transport/demo and direct Axios dependency when safe; immutable install and scan |
| 4.4.6 | Full automated regression, static differential, documentation and handoff |

## 7. Acceptance gates

Automated development scope (proposed carry-forward of Phase 4.3; no native changes): targeted tests and full existing regression, typecheck differential, architecture scanner and self-tests, lint where operational, lockfile reproducibility and direct import scan. No native build/smoke, no live endpoint, no real credentials or production data. Document actual results; do not claim owner approved native waiver beyond prior phase. Native Fetch URL/abort/redirect/cookie/error behavior and real HTTPS integration remain unverified; require device/platform tests before enabling REST/auth. Existing Phase 4.3 native gates and Android remain open. No production release.

Tests: configuration, URL containment/encoding, methods/body/headers, no import-time IO, JSON/empty/malformed/non-2xx, safe HttpError, no raw logs, no automatic credentials/auth callback/refresh, 401/403 terminal, caller cancellation before dispatch/during fetch/body/backoff, deadline vs abort, timer/listener cleanup, method-aware bounded retry including Retry-After, independent concurrent calls, no write replay. Cover actual affected consumer/App AuthProvider routing with regression tests. Mock transport and synthetic responses only; no cloud or storage mutation. Baseline vs candidate compare Jest, tsc diagnostics by path/code/message, scanner cycles/boundaries, package changes. Do not delete tests just to improve metrics.

Deliver execution-state.md, compatibility-audit.md, implementation-report.md, validation-matrix.tsv and exact SHA/commands/evidence. Keep old gates/risk history. Commit focused work on refactor/http-core, push, open PR to dev for review after implementation; never merge dev or main automatically.
