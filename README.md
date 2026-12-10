# MoneyKeeper

MoneyKeeper is a personal finance app for managing accounts and recording expenses, income, transfers, and adjustments. It includes balances, bank and contact pickers, categories, credit-card statement views, debt and lending reports, and a configurable dashboard. The Phase 4.2 candidate stores financial data in SQLite via OP-SQLite and Drizzle. Firebase provides authentication and existing Realtime Database operations. The app also retains a local queue for some failed cloud writes.

The codebase uses business modules and a separate technical Core. Local-first behavior is a product direction. Selective Expo integration and custom synchronization are future projects.

## Stack

| Area | Versions |
| --- | --- |
| Mobile and tooling | React Native CLI 0.88.1, TypeScript 5.9.3, Yarn 3.6.4 |
| Navigation and state | React Navigation 7, Zustand 5.1.0, MMKV 4.3.2 |
| Persistence and cloud | OP-SQLite 19.0.7, Drizzle ORM/Kit 1.0.0-rc.6, React Native Firebase 27.2.0 |

The iOS and Android projects are maintained under version control. [Phase 4.2 native acceptance](docs/architecture/phase-4.2/codex-handoff.md) remains pending; Android is outside this phase. See [the current architecture](docs/architecture/README.md) for ownership and dependency rules.

## Development setup

Use Node as constrained by `package.json` (`^22.13.0 || ^24.3.0 || >=26.0.0`). Phase 3.7 used Node 22.22.2 and the repository's Yarn 3.6.4. Use the existing Ruby bundle and CocoaPods for iOS. The iOS deployment target is 16.4 and Phase 3.7 verified a simulator Release build using Xcode 27.2. See the [React Native upgrade notes](docs/react-native-0.88-upgrade.md) for native requirements.

```sh
yarn install --immutable
bundle install
yarn pod
yarn start
```

Use project-approved Firebase development configuration and retain the native app identity. The JavaScript configuration references `FIREBASE_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `FIREBASE_PROJECT_ID`, `FIREBASE_STORAGE_BUCKET`, `FIREBASE_MESSAGING_SENDER_ID`, `FIREBASE_APP_ID`, and `FIREBASE_MEASUREMENT_ID`. Storage configuration references `MMKV_ENCRYPTION_KEY`. The Fetch client requires an explicit HTTPS base URL; no REST backend is configured. Keep local values in the approved environment setup. Preserve the existing key material for any data container being tested across versions.

| Task | Command |
| --- | --- |
| Start Metro | `yarn start` |
| Run iOS with Xcode and the configured iPhone 17 Pro simulator | `yarn ios` |
| Run Android with the Android SDK and a connected device or emulator | `yarn android` (outside Phase 3 validation) |
| TypeScript | `yarn tsc --noEmit --pretty false` |
| Jest | `TZ=Asia/Ho_Chi_Minh yarn test --runInBand --watchman=false` |
| ESLint | `yarn eslint src` |
| Dependency audit | `node docs/architecture/phase-3.7/scan-imports.cjs "$OUT"` after creating a temporary output directory |

TypeScript currently reports 156 inherited diagnostics. ESLint is blocked by missing `eslint-plugin-jsx-a11y` under the existing configuration. See [Phase 3.7 results](docs/architecture/phase-3.7/report.md) for checks, native limitations and pending acceptance.

Build the production JavaScript bundle outside the repository.

```sh
QA=$(mktemp -d)
mkdir -p "$QA/assets"
yarn react-native bundle --platform ios --dev false --entry-file index.js \
  --unstable-transform-profile hermes-stable --max-workers 2 \
  --bundle-output "$QA/main.jsbundle" --assets-dest "$QA/assets"
```

## Architecture and workflow

- `src/app` composes providers, navigation, bootstrap, workflows, contracts and app state.
- `src/modules` owns business screens, services, repositories and module state.
- `src/core` owns technical infrastructure. `src/ui` owns reusable presentation.
- `src/resources` supplies themes, localization and animation. `src/assets` holds static resources.

Use the six aliases `app/*`, `modules/*`, `core/*`, `ui/*`, `resources/*`, and `assets/*`. Modules can use Core, shared UI, and approved App consumer contracts. Core and shared UI stay independent of business modules and App orchestration.

`dev` is the development integration branch and `main` is the release branch. Follow [AGENTS.md](AGENTS.md), the [coding conventions](docs/engineering/coding-conventions.md) and the [migration history](docs/architecture/README.md). Use disposable simulator containers and authorized synthetic accounts. Protect database files, encryption material, pending sync records and real financial data during testing.
