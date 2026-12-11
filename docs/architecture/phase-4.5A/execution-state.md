# Phase 4.5A execution state

- Frozen 4.5A.0 input: `b82fd0fc73e9ad5fa1f70ff259156d6373080752` on `refactor/expo-modules`, verified descendant of merged dev `fb5ef954b71824f391910a90049d186c912d35c8`.
- 4.5A.1 dependency milestone: `72318ed455af385b813e06a6092cf809315441e9`. Stable Expo 58.1.1 artifact verified; exact pin, complete Yarn lock and immutable install. No old descriptor resolution changed.
- 4.5A.2 native source and autolinking milestone: `7e568a275f394255ead58e39e20ef6cff12d91de`. Apple/Android static inventories verified. No generated Pods/SPM artifacts or native builds from Linux.
- 4.5A.3 tested code candidate: `bf57b0c85a09cd60fc9fbe7fc02ca5d18ec289e5`. Local test commit `1c5e822394da422346f97d7acaaf6d5115cb2345` has the identical Git tree `575f1ede4daa9de92f67949a285f3c6c54a5b8bf`. Diff after the code candidate is documentation only. Draft targets `dev`, not ready to merge; no self-merge.
- Gate A automated checks are recorded in [validation-matrix.tsv](validation-matrix.tsv). The [Mac handoff](codex-handoff.md) provides the baseline and reproduction steps for native acceptance.
- Phase 4.5A.4 native candidate: `c0947630750a10df3c9ae051e093e7477bd5ad89`. The regenerated CocoaPods project and lock reproduced in deployment mode. The Swift delegate import fix was exercised by fresh Debug and Release simulator builds.
- Native acceptance passed for the scoped iOS simulator gates, including launch, Expo module invocation, Firebase QA, native storage, loopback HTTP and the in-place upgrade from the reviewed dev SHA. See [native acceptance report](native-acceptance-report.md) for evidence and deferred checks.
- Draft PR #5 remains open on `refactor/expo-modules` against `dev`. Android native acceptance, distribution archive/signing and real REST verification remain deferred. 4.5A.5, 4.5B, 4.5C and 4.6 have not started.
