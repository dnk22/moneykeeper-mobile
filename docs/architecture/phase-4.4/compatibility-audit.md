# Phase 4.4.1 — HTTP consumer and compatibility audit

Frozen checkout `1e2672a2e22e42ea86573bbfda6dd5365aa0530f`; verified against the committed manifest, Yarn lock, app entry, production import graph, all tracked source/config and extensionless demo. No real network or credential operation was used.

## Current consumers

- A tracked-source scan covered source/config and extensionless `src/core/http/demo` (fully commented). The AST inventory checked static and dynamic import/require, aliases and Jest mock forms; no computed/dynamic runtime consumer or script or native configuration referenced Axios or a REST endpoint. The frozen dependency scanner reported 2,832 edges, one inherited missing localization package, and no prohibited boundary or production cycle.
- `src/app/App.tsx` registers the only external runtime edge, a dormant HTTP-failure callback into the navigator; it never calls the HTTP transport. `src/modules/bank/services/bank.service.ts` has the only external type-only edge, using the legacy response shape for a strictly local bank lookup. Preserve its status/data/optional message shape in Bank itself. Keep AuthProvider, Firebase AuthSession and normal navigation.
- Direct Axios 1.13.2 is the only resolution from `yarn why axios`. The Axios barrel and token service are exercised by their own synthetic tests only. Retire the obsolete interception, token-wrapper and old global navigation callback tests (11 cases) after replacing coverage with terminal status, no credentials/read replay, and live App/Bank boundary tests. Do not delete historical reports. There is no verified live token reader/issuer or REST endpoint; do not access or modify existing on-device Keychain items.

## Installed runtime source and type evidence

- Locked RN 0.88.1 uses the bundled `whatwg-fetch` transport via XHR, with `setUpXHR` wiring AbortController/AbortSignal. The Fetch shim attaches abort to `xhr.abort()` and removes it on completion. This is a source finding, not a device test.
- Installed `Libraries/Blob/URL.js` recognizes components but its relative constructor largely concatenates strings and does not enforce WHATWG boundary normalization. React Native's RequestInit types omit `redirect`; the installed Fetch shim sends requests via XHR without honoring this flag and surfaces final responseURL where provided. The client must not depend on WHATWG-only normalization. Use a narrow validated HTTPS authority/path grammar, encoded query primitives and relative segments.
- Explicitly request `credentials: 'omit'` and `redirect: 'error'` and reject reported redirected/mismatched response URLs. These are not native guarantees: the iOS source includes a redirect handler that can forward cookies for a destination independently of the initial XHR credential mapping. Post-flight URL checks cannot prevent a redirect already made by native code. Keep REST dormant and do not enable real endpoint or credentialed integration until device testing resolves abort, redirects, cookie isolation and TLS behavior. See [React Native Networking](https://reactnative.dev/docs/network).

| ID | Observed baseline risk | Planned 4.4 disposition |
| --- | --- | --- |
| HTTP-01 | Unawaited Keychain access value could stringify as a promise in a header | Remove implicit token header and dormant reader |
| HTTP-02 | Unawaited refresh/write/clear | Remove dormant refresh lifecycle, no Keychain operation |
| HTTP-03 | Refresh reused same intercepted client, allowing self-interception | No refresh or 401 replay |
| HTTP-04 | Any method retried on broad 429/5xx policy | No default retry; explicit bounded GET/HEAD whitelist only |
| HTTP-05 | Two legacy Keychain services may diverge | Bytes and Storage Core preserved; no speculative pair policy |
| HTTP-06 | Legacy HTTP env and placeholder URL | Explicit tested HTTPS configuration, no implicit base/env |
| HTTP-07 | Shared retry field coupled retry and auth | Per-request attempt count, no shared auth state |
| HTTP-08 | Mutable replacement retry settings could leave stale closure | Immutable client defaults and request-local retry policy |
| HTTP-09 | Raw Axios logging could disclose payload/credentials | No raw logs; technical cause only on scoped errors |
| HTTP-10 | Backend text/raw object treated as public error | Safe message/code, method and status; body not read on HTTP failures |
| HTTP-11 | Raw transport escaped ownership via getter | Named functional client operations only, injectable test transport |
| HTTP-12 | App callback coupled HTTP failures to Firebase navigation | Remove dormant bridge; retain verified App/AuthProvider routing |
| HTTP-13 | Conflicting deadlines and refresh paths | Explicit 10-second total default, no refresh endpoints |
