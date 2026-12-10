# Execution checkpoint

- Baseline `a7a92e238717a367391d941534e22ca643637cbf` on `refactor/firebase-core`, confirmed with origin. Dev baseline `89dfc98862cfa8b7d98e6f0d86c58d8f7065d161`.
- Numeric and diagnostic baselines are in the private run directory `/tmp/mk41.pEvZut`. C1 recheck passed 123 Jest tests in 19 suites. TypeScript has 156 inherited errors. ESLint remains blocked on the missing JSX accessibility plugin.
- Modular Firebase and required consumers have moved on the locked v24.0.0 dependency set. The scoped Jest run with the v24 deprecation-strict flag and existing Jest setup passed 130 tests in 20 suites. Source inventory has no active legacy SDK namespace method.
- Xcode 27.2 (27B52), Node 22.22.2, Yarn 3.6.4, Ruby 3.3.1, Bundler 4.0.3 and CocoaPods 1.15.2. Project deployment target 16.4. iOS configures the default app before the React Native scene starts.
- No QA cloud mutation or simulator reinstallation at this checkpoint. Next action is aligned v27.2.0 resolution and isolated iOS build/runtime validation.

## Final code checkpoint

- Modular v24 commit `96c8ce8ba3187bacafb8b2e788ed57f02f70d7ad`. Upgrade candidate `30649da86dd33ebd880be789e2469a5d8e01be5f`.
- Yarn 27.2.0 pins, immutable install, iOS CocoaPods and exact Firebase Apple SDK 13.1.1 SPM resolution completed. The initial dynamically linked Release build exposed missing JSI symbols in WatermelonDB. Both Debug and Release built after the narrow Hermes link change.
- Production-entry Release QA A signed in, completed onboarding and reopened Main after a confirmed cold restart. Debug reopened Main using isolated Metro. SQLite integrity and the expected MMKV files were observed. The read/write probe on separate QA B exercised a disposable bank subtree and verified its final removal. Its isolated offline run and Auth/MMKV restart passed. A subsequent read-only probe signed B out locally and verified that two unseeded default-data keys returned missing. Do not repeat the cloud mutation as part of routine resumption.
- Logs in `/tmp/mk41.pEvZut` include `v27-yarn-immutable`, `v27-spm`, `v27-Release-r1`, `v27-Debug-r1`, `v27-Release-runtime.json`, `v27-Release-cold-restart.json`, `v27-Debug-runtime.json`, and `probe-runtime/v27-Probe-runtime.json`. No credentials, tokens or private paths were copied into Git evidence.
- [Validation matrix](validation-matrix.tsv) tracks remaining unmet checks. No Android work, physical signing or release was performed.
