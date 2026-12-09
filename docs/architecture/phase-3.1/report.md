# Phase 3.1 · Foundation & UI

**Gate PARTIAL.** Đã triển khai phần foundation/UI và kiểm tra trên iOS. Kiểm thử sau đăng nhập còn thiếu tài khoản Firebase test được cấp quyền. Công việc dừng ở Phase 3.1.

## Phạm vi và nhánh

Tiếp tục nhánh hiện hữu `refactor/modular-architecture`. Sau `git fetch origin`, local và remote cùng ở commit audit `7b5d4db0906e0225db30872dbf0512d8f2792d1f`, hơn `origin/dev` một commit và không tụt. Base source `2861498d23df67400fb785e979813e38ed847e14`. Hai nhánh chưa diverge tại lúc bắt đầu. Commit Phase 3.1 giữ cục bộ. Phase 3.0, Master Specification và các brief được giữ ngoài thay đổi.

Di chuyển 63 tệp gồm 49 component files, 5 custom keyboard files, 4 navigation visuals và 5 generic utility files. Tách 5 file nguồn hỗn hợp thành các tệp đích theo symbol. Bốn file còn thực thi legacy, file `utils/system/index.ts` được thay bằng toast/haptics riêng. Có 132 tệp consumer được giữ tại vị trí hiện có và retarget, ngoài các tệp nguồn split. Tập kiểm tra sau khi loại module specifier so 195 cặp file TypeScript emit, gồm 63 moves và 132 consumer files, không phát hiện khác biệt runtime body. Các split được so trực tiếp theo symbol vì cấu trúc module đổi. [Migration delta](migration-delta.tsv)

## Cấu trúc sau Phase 3.1

```text
src/
├── App.tsx
├── app/navigation/constants/bottom-bar.constants.ts
├── modules/transaction/constants/transaction-history.dimensions.ts
├── ui/
│   ├── components/
│   ├── keyboard/
│   ├── navigation/
│   └── utils/
│       ├── dimensions/
│       ├── haptics/
│       ├── palette.constants.ts
│       └── toast/
├── core/
│   ├── types/utility.types.ts
│   └── utils/{algorithm.ts,calendar.constants.ts,date/,math/,string/,validations/}
├── assets/
├── resources/
└── database/, features/, navigation/, services/, share/, store/, utils/
```

- Alias mới `app/*`, `modules/*`, `core/*`, `ui/*`. Đã bỏ alias `components/*` và `libs/*` trong tsconfig vì code đã chuyển. Alias legacy còn lại trỏ vào các thư mục thật. Babel resolver root `./src`, Metro/SVG, Jest config và WatermelonDB override giữ nguyên. Jest mock của session dùng đích toast mới.
- `FormAction` chuyển thẳng vào `ui/components/FormAction`. App giữ cách lồng provider, chỉ đổi đường dẫn vào một bộ keyboard context/portal. MainBottomBar và CategoryHeaderRight giữ tại `navigation/` cho pha owner.
- Generic dimensions giữ nguyên snapshot/formulas/modal size. Bottom-bar size thuộc App, các hằng geometry đã kiểm chứng thuộc Transaction History. `DIMENSIONS.home` vẫn ở `share/dimensions` vì chưa có consumer tĩnh, hẹn rà ở 3.5. DynamicIsland chỉ trỏ đến helper dimensions.
- Toast/haptics tách riêng, giữ lựa chọn phản hồi, fallback, defaults và rest-prop override. Generic algorithm tách bốn helpers. Legacy grouping gọi thẳng comparator mới; statement/day grouping, report totals, Firebase payload conversion, enum business, các map và types business vẫn ở file thật theo pha ghi trong TSV. Giữ nguyên màu palette, giá trị calendar và helper `CustomOmit`.
- Settings route import type `SvgIconName` thật qua tên khai báo hiện có của SvgIcon. Cả sáu giá trị được xác nhận nằm trong `src/assets/svg/index.ts`. Giữ tên icon, fallback và props runtime. `./CommonStack` được giữ cho 3.6.

[Graph hậu thay đổi](dependency-audit.md) đo snapshot staged. Hai SCC runtime R1/R2, SCC type T1 và toàn bộ cạnh nội bộ của chúng giữ nguyên. UI/Core không có cạnh runtime local đi ngược vào feature, App composition hoặc business module trên phạm vi đã quét.

## Kết quả xác minh

| Kiểm tra | Trước → sau | Evidence |
| --- | --- | --- |
| `yarn tsc --noEmit --pretty false` | Exit 2, 164 → 163 | 125 diagnostic retained, 35 moved matches, 3 cùng expression/mã/subject với thay đổi thứ tự phần union được in. Một TS2307 Settings đã hết và không có diagnostic mới. [Delta theo occurrence](typescript-delta.tsv) |
| `yarn test --runInBand --watchman=false --json --outputFile …` | Exit 0 → 0, 6 suite/44 → 7 suite/48 | So suite path + full assertion name + status. Giữ 44 case và thêm 4 case cho toast/haptics. |
| `yarn eslint src` | Exit 2 → 2 | ESLint 8.57.1 vẫn thiếu `eslint-plugin-jsx-a11y` khi nạp config. |
| Metro production iOS, Hermes stable | Exit 0 sau di chuyển | Bundle 21.635.198 byte, copy 117 asset files như 3.0. Registry và toàn bộ 195 asset paths giữ nguyên. |
| App thật (iOS 26.2, iPhone 17 Pro arm64) | Exit 0 | Cài app Release baseline rồi bản sao cùng native shell với bytecode JS mới. Dùng `cmp` xác minh bundle đã cài. Cả hai hiện login ở system light/dark; vùng trung tâm 2.679.732 pixel khớp 100% theo từng mode. Báo cáo visual không tính status bar/home indicator. |
| Probe UI native cô lập | Exit 0 | Calculator field tự focus; context thấy keyboard mở và đóng. Modal và TrueSheet present/dismiss. FlashList load; toast onShow; InputField và SVG render; phép tính tổng hợp `2×3+4` cho `10`. Đây là probe, không phải hành vi sau login của app. |
| Firebase và UI sau đăng nhập | NOT RUN | Thiếu test account/session cấp quyền. Chưa xác minh điều hướng, thao tác list/modal/keyboard sau đăng nhập qua app thật. |

So TS bằng SHA baseline, đối chiếu với TSV 3.0 trước khi chỉnh, normalize đường dẫn đổi và ghép từng code/message/context. Ba occurrence khác presentation có cùng source expression/subject và cùng tập SVG keys, chỉ khác thứ tự hiển thị union hoặc phần phân giải alias. Giữ các lỗi runtime-independent đã có, không nới tsconfig.

### Tái lập Metro và smoke

```sh
AUDIT_TMP=$(mktemp -d /tmp/moneykeeper-phase31.XXXXXX)
mkdir -p "$AUDIT_TMP/assets" "$AUDIT_TMP/app"
yarn tsc --noEmit --pretty false
yarn test --runInBand --watchman=false --json --outputFile "$AUDIT_TMP/jest.json"
yarn eslint src
yarn react-native bundle --platform ios --dev false --entry-file index.js \
  --unstable-transform-profile hermes-stable --bundle-output "$AUDIT_TMP/main.jsbundle" \
  --assets-dest "$AUDIT_TMP/assets"
ditto "$BASELINE_RELEASE_APP" "$AUDIT_TMP/app/moneykeeper.app"
node_modules/hermes-compiler/hermesc/osx-bin/hermesc -O -emit-binary \
  -out "$AUDIT_TMP/app/moneykeeper.app/main.jsbundle" "$AUDIT_TMP/main.jsbundle"
ditto "$AUDIT_TMP/assets" "$AUDIT_TMP/app/moneykeeper.app"
```

Dùng simulator riêng và `simctl install`, `get_app_container` + `cmp`, `launch --terminate-running-process`, `ui <UDID> appearance light|dark`, `io <UDID> screenshot`. Native shell lấy từ build 3.0 trên Xcode 27.2, không chạy lại build native vì pha này không đổi mã native. SHA-256 HBC baseline `f62d568946ad735db5ce593bc43c83fbdafef00a8e657a953b8460871ab893bc`; HBC mới `f74c34b2fb07bfc045fe6985774697b34305def0ef7ace705c31416e4828714b`. Probe dùng bundle riêng trong một bản sao khác và không thay thế bằng chứng UI app thật. Log/screenshot/fixture để ngoài commit.

WatermelonDB/models/schema/JSI, Zustand/session state, Firebase payloads, nghiệp vụ, native project, assets, dependency/lockfile, AGENTS/skills và audit 3.0 không đổi. Chỉ retarget import khi cần. Android ngoài phạm vi. Trước pha phụ thuộc, owner rà tài liệu này và dùng tài khoản test để xác minh UI sau login. Giữ các gate tài chính, persistence in-place và thay đổi Core cho đúng pha.
