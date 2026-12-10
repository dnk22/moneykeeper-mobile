# Execution checkpoint

- Baseline `a7a92e238717a367391d941534e22ca643637cbf` on `refactor/firebase-core`, confirmed with origin. Dev baseline `89dfc98862cfa8b7d98e6f0d86c58d8f7065d161`.
- Numeric and diagnostic baselines are in the private run directory `/tmp/mk41.pEvZut`. C1 recheck passed 123 Jest tests in 19 suites. TypeScript has 156 inherited errors. ESLint remains blocked on the missing JSX accessibility plugin.
- Modular Firebase and required consumers have moved on the locked v24.0.0 dependency set. The scoped Jest run with the v24 deprecation-strict flag and existing Jest setup passed 130 tests in 20 suites. Source inventory has no active legacy SDK namespace method.
- Xcode 27.2 (27B52), Node 22.22.2, Yarn 3.6.4, Ruby 3.3.1, Bundler 4.0.3 and CocoaPods 1.15.2. Project deployment target 16.4. iOS configures the default app before the React Native scene starts.
- No QA cloud mutation or simulator reinstallation at this checkpoint. Next action is aligned v27.2.0 resolution and isolated iOS build/runtime validation.
