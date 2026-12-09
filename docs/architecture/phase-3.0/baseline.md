# Phase 3.0 · Baseline thực đo

**Gate PARTIAL.** Audit đã hoàn thành. Kiểm thử iOS có đăng nhập và hành vi sau đăng nhập cần session Firebase test được cấp quyền. Chưa bắt đầu Phase 3.1.

- Repo `moneykeeper-mobile`. Local `dev`, `origin/dev` và SHA trong Master Specification đều ở `2861498d23df67400fb785e979813e38ed847e14` sau `git fetch origin` và `git pull --ff-only origin dev`. Không có branch trùng ở remote. Nhánh audit `refactor/modular-architecture`. Hai brief untracked của owner được giữ ngoài commit.
- macOS 27.2.1 arm64, Xcode 27.2 (27B52), simulator iPhone 17 Pro iOS 26.2 arm64 mới, Node 22.22.2, Yarn 3.6.4, Ruby 3.3.1, Bundler 4.0.3, CocoaPods 1.15.2. Verified workspace/scheme `ios/moneykeeper.xcworkspace`/`moneykeeper`. Pod manifest khớp lock nên dùng pods hiện có.
- Phiên bản đã cài: RN 0.88.1, React 19.3.0, Zustand 5.1.0, WatermelonDB 0.28.0, MMKV 4.3.2, Nitro 0.35.9, Firebase Auth/Database 24.0.0, React Navigation Native 7.3.0, TypeScript 5.9.3, Jest 29.7.0. Source và dependency baseline giữ nguyên.

## Ma trận kiểm tra

| Kiểm tra | Exit/kết quả | Chứng cứ và phạm vi |
| --- | --- | --- |
| `yarn tsc --noEmit --pretty false` | 2 · 164 diagnostics | [Danh sách theo file, dòng, cột, mã, message và expression](typescript-baseline.tsv), giữ từng occurrence. Baseline có hai TS2307 được phân tích ở dependency audit. |
| `yarn test --runInBand --watchman=false` | 0 · 6 suite, 44 test, 4,017 s | 0 test fail. JSON rerun cùng tham số xác nhận suite distribution. |
| `yarn eslint src` | 2 · thiếu `eslint-plugin-jsx-a11y` | ESLint 8.57.1 dừng khi nạp `.eslintrc.js`. Chưa có kết quả lint source. |
| Metro iOS `index.js` production | 0 · 21.634.464 byte JS và 117 asset files do Metro copy | Hermes stable transform profile, output tạm. Số file Metro copy là tập reachable theo bundle. |
| CocoaPods readiness | 0 · Podfile.lock khớp Pods/Manifest.lock | Dùng Pods đã cài. |
| iOS Release & Debug | 0 và 0 · `BUILD SUCCEEDED` | Scheme `moneykeeper`, arm64 simulator, code signing off. Release 3:33,56 và ~55 MiB app, Debug 3:54,03 và ~134 MiB app. |
| Launch app Release thật | 0 · màn hình đăng nhập hiển thị | Install/launch `org.native.moneykeeper` trên simulator riêng, xác nhận ảnh bằng Vision. Không nhập credential. |
| Firebase & UI sau đăng nhập | Chưa thực hiện | Thiếu account/session test đã được cấp phép. Cold restore có user, login/signup/onboarding, lỗi tự nhiên và các thao tác screen sau login còn thiếu bằng chứng native. |
| WatermelonDB JSI và MMKV | 0 · probe Hermes trong bản sao Release | Phân biệt với app launch thật. Query/write batch/observe, tạo–sửa–xóa tài khoản probe tạm, persistence qua restart, SQLite read-only. |
| Android | Ngoài phạm vi | Kiểm tra native chỉ thực hiện trên iOS. |

## Lệnh và bước tái lập

```sh
AUDIT_TMP=$(mktemp -d /tmp/moneykeeper-phase30.XXXXXX)
mkdir -p "$AUDIT_TMP/assets"
yarn tsc --noEmit --pretty false >"$AUDIT_TMP/tsc.log" 2>&1
yarn test --runInBand --watchman=false
yarn test --runInBand --watchman=false --json --outputFile "$AUDIT_TMP/jest-results.json"
yarn eslint src
cmp ios/Podfile.lock ios/Pods/Manifest.lock
xcodebuild -list -workspace ios/moneykeeper.xcworkspace
xcrun simctl list runtimes
yarn react-native bundle --platform ios --dev false --entry-file index.js \
  --unstable-transform-profile hermes-stable --bundle-output "$AUDIT_TMP/main.jsbundle" \
  --assets-dest "$AUDIT_TMP/assets"
for configuration in Release Debug; do
  xcodebuild -workspace ios/moneykeeper.xcworkspace -scheme moneykeeper \
    -configuration "$configuration" -sdk iphonesimulator \
    -destination 'generic/platform=iOS Simulator' -derivedDataPath "$AUDIT_TMP/derived" \
    ARCHS=arm64 CODE_SIGNING_ALLOWED=NO build
done
python3 docs/architecture/phase-3.0/record-baseline.py "$AUDIT_TMP/tsc.log" docs/architecture/phase-3.0
```

Lần đo dùng `/tmp/moneykeeper-phase30`. Simulator tạo bằng `xcrun simctl --set "$AUDIT_TMP/sim" create ... com.apple.CoreSimulator.SimDeviceType.iPhone-17-Pro com.apple.CoreSimulator.SimRuntime.iOS-26-2`. Boot/bootstatus, cài Release .app, launch, chụp screenshot và ghi nhận màn hình login. Dùng đúng UDID riêng cho mọi bước. Log thô, screenshot, app, JS bundle và dữ liệu simulator nằm ngoài commit.

Probe dùng temporary JS entry thay `main.jsbundle` chỉ trong bản sao .app, bundle Metro cùng Hermes profile rồi biên dịch bằng `node_modules/hermes-compiler/hermesc/osx-bin/hermesc -O -emit-binary -out ...`. Probe bỏ qua AuthProvider/Firebase JS, dùng `database.adapter.underlyingAdapter._dispatcherType` và yêu cầu `jsi`. Batch tạo hai account VND (125, 275) và transaction liên kết (30, 40). Observe count từ 0 đến 2. Account tạm dùng số tiền 1, update 2, read verify rồi xóa. Đặt `settings.config.hideBalance=true` qua store thật. Terminate rồi launch lại cùng container.

| Checkpoint | Accounts | Transactions | Zustand | SQLite |
| --- | --- | --- | --- | --- |
| Probe lần đầu | 0 → 2, VND 400 tổng initialAmount | 0 → 2, VND 70 tổng amount | Ghi hideBalance | integrity ok, schema 1 |
| Khởi động lại | 2 → 2, VND 400 | 2 → 2, VND 70 | Đọc lại hideBalance | integrity ok, schema 1 |

`sqlite3 -readonly` chạy `PRAGMA integrity_check`, `PRAGMA user_version`, đếm/cộng tiền, ordered IDs, transaction account links, balance và queue counts. Hai snapshot byte-for-byte giống nhau, SHA-256 `5a9b34971d1324be592c66fdaee10223e9384d411891d07a0881dce7eda11ca7`. Probe không tạo balance/queue, hai bảng có 0 row. Đây là storage smoke; không thay thế characterization số dư, hành vi cloud, fixture upgrade 3.8 hay luồng sau đăng nhập.
