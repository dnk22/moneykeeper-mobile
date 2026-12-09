# Phase 3.0 · Kiểm kê cấu hình và hợp đồng dữ liệu

| Nguồn ngoài src hoặc cấu hình | Baseline quan sát được | Pha và cách kiểm chứng |
| --- | --- | --- |
| `package.json`, `.yarnrc.yml`, `yarn.lock`, `.yarn/patches/` | Yarn 3.6.4 node-modules, các resolution/patch RN, SVG, WatermelonDB hiện có. | Tất cả pha giữ dependency/lock/patch. Đối chiếu diff. |
| `index.js:5–9`, `app.json`, `ios/SceneDelegate.swift:29,45–47` | Register App từ `./src/App`. Module `moneykeeper`, Debug bundle root `index`, Release đọc `main.jsbundle`. | 3.6 sửa import App. Giữ app ID, entry, module name. Build/launch. |
| `tsconfig.json:11–24` | Alias `assets`, `components`, `features`, `navigation`, `resources`, `services`, `share`, `store`, `utils`, `database`, `libs`. `typeRoots` trỏ `./src/utils/types` và `./node_modules/@types`. | 3.1 thêm `app/*`, `modules/*`, `core/*`, `ui/*` theo path tồn tại. 3.2 chuyển env declaration/typeRoots. 3.7 bỏ alias rỗng. TSC và Metro iOS từng pha. |
| `babel.config.js:4–8,11–48` | Override `/[/\\]src[/\\]database[/\\]models[/\\].*\.ts$/` dùng `unstable_transformProfile: 'default'`. Module resolver chạy qua `./src`. Dotenv nhận `@env`. Legacy decorators đứng trước Worklets. | 3.1 giữ resolver no-@. 3.2 đổi phần models sang `/[/\\]src[/\\]core[/\\]database[/\\]models[/\\].*\.ts$/`. Chỉ giữ hai path nếu cả hai thực sự tồn tại. Soát emit, Hermes bundle, JSI/CRUD và restart. |
| `metro.config.js:14–20`, `declarations.d.ts`, `src/assets/svg/index.ts` | SVG đi source transform, ảnh đi asset resolver. Declaration hỗ trợ import. 8 registry TS ở assets. | 3.1–3.7 update relative require tại consumer chuyển. Giữ transformer/native extensions. Bundle thật và mở icon/ảnh. |
| `jest.config.js:2–9`, `jest.setup.js`, `scripts/jest/svgMock.js` | Preset RN, mock SVG global, setup native mocks. Tests inline mock alias. | Chuyển mock cùng producer/consumer trong từng pha và so suite/assertions. |
| `package.json` scripts, `scripts/update-packages.js` | Hai script `gen-images`/`gen-svg` trỏ `updateImagesPath.js`/`updateSvgPath.js` ở root. Hai file không tracked và không có trong workspace audit. Updater dùng cho bảo trì deps. | Rà registry/require thủ công. Ghi việc phục hồi generator vào backlog. Giữ updater, clean/nuke ngoài workflow này. |
| `ios/moneykeeper.xcodeproj/project.pbxproj:269`, `ios/.xcode.env`, workspace và shared scheme | Xcode gọi RN bundle script trong node_modules. Không thấy path TS màn hình hoặc model hardcode tại build phase. | 3.2, 3.6 và 3.8 build Release iOS. Giữ Bundle ID và native. |
| `ios/Podfile`, `ios/Podfile.lock`, `Gemfile.lock` | CocoaPods 1.15.2. Lock khớp manifest local. Firebase/permissions và React prebuilt giữ nguyên. | 3.2 build iOS, Metro có decorators, test JSI. |
| `README.md`, `logic.md`, hai báo cáo trong `docs/` | Lệnh, đường dẫn hiện tại, chứng cứ lịch sử RN/Zustand. | 3.7 rà hướng dẫn hiện hành. Giữ báo cáo lịch sử, viết báo cáo kiến trúc mới trong 3.8. |
| `src/navigation/stacks/SharedStacks/`, `navigation/helpers/{linking,navigate}.ts`, `navigation/types/` | Shared registry và helpers cùng route names/params. | 3.3 tách CategoryContext. 3.6 chuyển contracts/composition; kiểm tra deep link, back/popTo, dismissal và shared registry. |
| `src/features/Dashboard/constants.ts`, `src/assets/{images,svg}/` | Dashboard dùng require literal. 8 registry TS nằm trong 195 tệp assets. | 3.5 update đường dẫn widget. Giữ asset paths và widget keys. [Tài nguyên giữ lại](retained-assets.tsv) ghi consumer quan sát được. |
| `src/utils/types/env.d.ts`, `src/services/storage/index.ts` | Audit đọc tên và đường dẫn khai báo, tên cấu hình encryption/MMKV. | 3.2 giữ cấu hình và cập nhật tsconfig. Không sao chép giá trị môi trường. |

## Hợp đồng persistence

WatermelonDB 0.28.0 giữ DB name `personalExpense`, `jsi: true`, schema version 1, 7 model. `database/migrations/index.ts` hiện rỗng và option migrations trong adapter đang comment. [Hợp đồng cột](database-contract.tsv) chụp 7 bảng, 81 cột app, flags optional/index cùng dòng. System columns giữ cùng phiên bản/adapter. Giữ kiểu/case như `_id`, `dateRecord`, `accountId` và `creditCardStatementDay`; giữ `SyncQueueAction` và payload JSON.

MMKV instance ID `money-keeper-storage` và encryption config giữ nguyên. Adapter đồng bộ giữ `getString/set/remove`. Các key Persist version 1: `moneykeeper:auth` (onboarding, localData có UID/readiness/cleanup), `moneykeeper:settings` (ownerId và settings, loại PIN), `moneykeeper:accounts` (statement map), `moneykeeper:categories` (mapping). Runtime Auth UID/status/stage và ba store App, Transaction, Financial Statement không persist. Reset giữ thứ tự reset in-memory trước clear key, và xử lý `LEND_BORROW_ID` như baseline. Mỗi store sử dụng merge/hydration hiện có; API và test theo [bản đồ](file-mapping.tsv).

| Store | State và action công khai giữ nguyên |
| --- | --- |
| App | `appLoading`, `setAppLoading`, `resetApp`. |
| Auth | `status`, `userId`, `onboarding`, `localData`. `transition`, `setOnboarding`, `setLocalData`, `resetAuth`. Giữ bốn giá trị AuthStatus và optional cleanupPending/dataCleared. |
| Settings | `settings`, `ownerId`, `updateSettings(DeepPartial<TSettings>)`, `resetSettings`. Giữ nested merge, array replacement, defaults và PIN exclusion. |
| Account | `accountStatementInfo` với `statementDate`/`paymentDate`. `updateAccountStatement`, `removeAccountStatement`, `resetAccount`. |
| Category | `lendBorrowData`, `setLendBorrowData`, `resetCategories`. Khôi phục mapping thiếu/trống như baseline. |
| Transaction | `refreshVersion`, `refreshTransactions`, `resetTransactions`. |
| Financial Statement | `isOwnedViewType`, `dataSummary`, `dataDetail`, `pageView`, `refreshData`. `setViewType`, `setDataSummary`, `setDataDetail`, `setPageView`, `refreshStatement`, `resetStatement`. |

`services/firebase/config.ts`, `services/firebase/services/database.ts`, `services/firebase/db/` và `services/firebase/appInit.ts` là nguồn đối chiếu `FB_PATH`, UID prefix, snapshot shapes và thứ tự đọc/ghi. Các pha 3.2/3.3/3.6 so literal/path/payload qua mock và test account được cấp phép. Audit không xuất key, token hoặc nội dung môi trường.
