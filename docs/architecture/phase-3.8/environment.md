# Phase 3.8 environment and source freeze

| Label | Revision | Detached checkout |
| --- | --- | --- |
| B, original integration baseline | `2861498d23df67400fb785e979813e38ed847e14` | `$QA/B` |
| C, reviewed candidate | `dbc59718ab61b7f486d19cb141623619a4ce4a36` | `$QA/C` |

The working branch is `refactor/modular-architecture`. Fetch confirmed B at `origin/dev`, and C at local HEAD and `origin/refactor/modular-architecture`. C has reviewed parent `213ed9ba2347934658935a2cb624cd72689c6810`. The tracked tree was clean. The two Phase 3.8 briefs, Master Specification and local QA handoff file are outside Git. The owner supplied the Master Specification and the companion acceptance matrix. The committed Phase 3.0 migration plan is available. No separate Final Implementation Plan file was found in the workspace.

- macOS 27.2.1 (26B131), arm64 host. Node 22.22.2, Yarn 3.6.4, TypeScript 5.9.3, React Native 0.88.1, WatermelonDB 0.28.0 and the Hermes compiler from the existing lockfile.
- Xcode 27.2 (27B52), iPhoneSimulator SDK 27.2, iOS Simulator 26.2 (23C54), iPhone 17 Pro, arm64. Jest uses `TZ=Asia/Ho_Chi_Minh`. Comparable native launches use the same process timezone and device/runtime defaults.
- B and C share identical package/lockfile and tracked native/dependency inputs. Local `node_modules`, CocoaPods and generated Codegen outputs were copied into each detached checkout. Both `ios/Pods/Manifest.lock` files match their committed `ios/Podfile.lock`. Neither install nor lockfile resolution was run.
- The existing Firebase and app configuration is identical across B/C. The two builds reuse the same original local environment configuration to preserve encryption continuity. Credentials and environment values are excluded from Git and evidence. The owner confirmed that the default Firebase project built into B/C is the approved QA environment and authorized the two existing synthetic identities A/B. The local handoff affirms synthetic data and QA cloud writes. No signup identity was supplied.
- The approved scope covers iOS Release simulator acceptance. The Master Specification also describes final Debug verification. Debug remains an open validation scope to review separately. Android and physical devices are outside this run.

## Build and simulator separation

`$QA` was created with `mktemp -d` and mode 0700. Production builds, graph outputs, screenshots, test logs, temporary probe bundles and SQLite snapshots stay under that tree. The current evidence location is `/tmp/moneykeeper-phase38.bHxMlz`. Actual checks and any test-specific constraints are in [build and runtime](build-and-runtime.md).

The simulator plan keeps candidate fresh, original-baseline upgrade and credential-free probe data in unrelated disposable containers. Only newly created verified QA device IDs are targeted. QA credentials are never embedded in the JavaScript bundle or passed as a command-line argument. No physical device, simulator erase or global network/keychain operation is involved.
