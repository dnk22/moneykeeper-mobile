# Authentication, offline and isolation

## Live authorized QA

The owner approved the native default Firebase QA project and existing synthetic identities A/B. The installed B/C default configuration fields match. QA-FRESH used B identity in the candidate app, and QA-UPGRADE used A identity in the original app. Credential entry used a private owner-provided file and stdin. The UI observer extracted approved labels and state flags without emitting field contents, identity identifiers or tokens.

Both apps reached the unauthenticated Sign In UI. The form accepted exact synthetic email entry and a masked, populated password field. The submitted form remained at Sign In in both apps. Original B displayed the generic authentication failure message on retry. Candidate C did not visibly reach Main or onboarding during observation. An authorized signup identity was unavailable. Live success, cloud provisioning, readiness, full onboarding, authenticated navigation and restart remain unverified.

## Fault and offline evidence

The 22 candidate Auth session tests and 16 Auth service tests passed. They reproduce same-owner offline restore and timeout behavior, rejection of mismatched UID, stale and duplicate callbacks, missing profile, no Main during unsuccessful onboarding, logout after cleanup and the persisted marker on cleanup failure. They also characterize deletion of pending rows before sign-out and failure at each signup step. These observations were made with controlled mocks.

No device-specific network denial was verified. An attempt to apply a test-only network restriction on a disposable helper could not resolve the necessary simulator runtime library. No host network setting changed. The probe's local pending-record restart and synthetic owner hydration do not measure offline startup with a real Firebase identity or reconnect/replay. No QA-FAULT fixture was seeded. Native UID transitions, destructively testing logout, profile fault injection and financial interruption remain open. The upgrade simulator has no fault or logout activity.

## QA authentication diagnosis

The original app's exact retry message maps to its `auth/keychain-error` case in the frozen Auth service. This is consistent with the unsigned simulator app lacking the existing keychain entitlement. The candidate remained gated and did not expose an equally specific error in the accessibility observation. A restricted HTTPS diagnostic using the two existing test accounts obtained HTTP 200 from the approved project's Firebase Auth endpoint for both A/B. Each token could read its own bootstrap profile. Both profiles were present, and the app's completed-onboarding marker did not resolve to true in the read-only diagnostic. This establishes valid credentials and access to the basic profile endpoint. The diagnostic used ephemeral tokens in memory and emitted only outcome labels. [Firebase Authentication REST API](https://firebase.google.com/docs/reference/rest/auth/)

The isolated simulator builds used the project's existing signing configuration for a separate ad-hoc signing diagnostic. Only the simulator product and the details recorded in [build and runtime](build-and-runtime.md) are in scope.
