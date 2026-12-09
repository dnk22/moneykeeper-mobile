# Phase 3.0 · Audit phụ thuộc

Phân tích tĩnh tại `2861498d23df67400fb785e979813e38ed847e14`. [Cạnh theo tệp](import-edges.tsv) ghi nguồn, dòng, cú pháp, symbols, đích dự kiến cho iOS, đích TypeScript, loại cạnh và phạm vi. [Cạnh theo nhóm](group-edges.tsv) có lớp `actual`, `projected` và `projected-split-candidate`. [SCC](strong-components.tsv) liệt kê toàn bộ cạnh nội bộ giúp tái tạo các vòng.

## Cách đo

```sh
D=docs/architecture/phase-3.0
BASE=2861498d23df67400fb785e979813e38ed847e14
node "$D/scan-imports.cjs" "$D" "$BASE"
python3 "$D/map-files.py" "$D" "$BASE"
```

Chạy tại repo root với checkout đúng SHA. `git ls-tree` chốt tập tệp theo SHA. TypeScript 5.9.3 đọc AST của 424 tệp, gồm source/declarations, các registry asset, hai demo extensionless, test và JS entry/config/script được Git theo dõi. Resolver đối chiếu alias trong tsconfig, đường dẫn tương đối, biến thể `.ios.*`/`.native.*`, extension và directory index với tập Git có phân biệt hoa thường. Đích TypeScript được ghi riêng. Graph ghi import/export-from, dynamic import/require literal, `require.resolve`, import-type và Jest mocks. Mã môi trường `@env` được phân loại riêng khi gặp, cấu hình thực tế vẫn được kiểm kê kể cả khi không tạo cạnh. Không suy ra đích từ biểu thức không literal. Kết quả là 2.396 cạnh, gồm 1.490 đích local, 184 đích asset, 720 package và 2 đích nội bộ thiếu.

`type-explicit` là type syntax. `type-or-unused-elided` là static import bị TypeScript emit bỏ và có thể là type-only hoặc import không dùng. Cột này không khẳng định Babel loại mọi cạnh tương đương. Cạnh export-from mặc định được giữ bảo thủ nếu không ghi type rõ. SCC dùng Tarjan trên đích local trong `src`, loại mock, test, asset và declaration khỏi đồ thị runtime. Cạnh `require` nằm trong hàm vẫn được tính có thể chạy. Phép đo không phân tích mã trong package, execution order thực, alias tạo động, native autolinking, production tree-shaking hoặc chi tiết conditional exports của Metro. Metro production iOS là kiểm chứng độc lập cho entry đang chạy.

## Đồ thị hiện tại

```mermaid
flowchart LR
  Entry["index.js / App"] --> Nav["navigation"]
  Entry --> Auth["services/auth"]
  Nav --> Cat["features/transaction/TransactionCategory"]
  Cat --> Nav
  Auth --> Init["services/initialization"]
  Auth --> Reset["store/reset-user-state"]
  Init --> F["services/firebase"]
  Init --> Q["database/querying"]
  Reset --> Stores["feature stores"]
  Work["services/api"] --> Q
  Work --> F
  Report["features/Report"] --> Q
  Q --> Models["database/models + database/index"]
  UI["components / custom keyboard"] --> Theme["resources/theme"]
  UI --> Assets["assets"]
```

Hình chỉ chọn các đường kiến trúc quan trọng. Cụ thể, đường Firebase tới persistence cục bộ đi qua bootstrap sử dụng data source và query. File TSV là bảng cạnh trực tiếp có số lượng và chứng cứ từng nhóm. Các import qua `database/querying/index.tsx` thực sự kéo contacts, report.query, account, transaction, balance và sync queue. Bank và category thường dùng đường dẫn query riêng.

| SCC | Đường đi và chứng cứ | Cắt vòng trong pha tương ứng |
| --- | --- | --- |
| R1 · 4 tệp | `navigation/tabs/TransactionCategoryTabs/index.tsx:8–9` import hai tab. `ExpenseIncomeTab/index.tsx:14` và `ExpenseIncomeTab/ParentItem/index.tsx:11` lấy `CategoryContext` từ navigator. `LendAndBorrowTab/index.tsx:4` lấy `ParentItem`. | 3.3 chuyển Context và type sang contract nhỏ của category và giữ provider trong tab composition. 3.6 chuyển navigator. Kiểm tra edit mode, tabsHide và popTo/params. |
| R2 · 4 tệp | `services/firebase/services/auth.ts:44,46` → user/AppSettings → `services/database.ts` → auth ở dòng 3. Tên đầy đủ nằm trong TSV. | 3.2 giữ cụm đang liên kết ở vị trí legacy nếu dịch phần kỹ thuật trước tạo vòng mới. 3.6 tách client Firebase thuần và UID khỏi provisioning profile/settings. Giữ thứ tự create user → profile → settings, lỗi, timeout và kiểm tra UID. |
| T1 · 2 tệp | `database/types.ts:2` dùng `ACCOUNT_CATEGORY_ID` trong type và `utils/constants/account.ts:1` dùng `TAccountType` trong type. Emit loại hai cạnh. | 3.3–3.4 tách `BANK_TYPE` khỏi hằng account, dùng import type đúng nghĩa và duy trì enum duy nhất với giá trị cũ. |

Hai đích thiếu ở baseline là `features/Settings/constants.ts:1` → `components/SvgIcon/const` (type `IconProps`, TypeScript TS2307) và `navigation/stacks/SettingsStack.tsx:7` → `./CommonStack` (import không dùng, TypeScript TS2307). Cả hai bị emit loại theo phân tích và Metro thực tế vẫn bundle được. Chúng là backlog path/type trong 3.1/3.6 và cần được xác nhận khi chuyển consumer. Không có case mismatch trong resolver được đo, kể cả `features/Auth`, `Dashboard`, `Report`, `Settings` và `account`. Các SVG, ảnh và declaration không bị tính là lỗi import runtime.

## Đồ thị chiếu theo đề xuất và quyết định tối thiểu

```mermaid
flowchart LR
  App["app composition + workflows"] --> Auth["auth"]
  App --> Dashboard["dashboard"]
  App --> Core["core"]
  Dashboard --> Account["account"]
  Dashboard --> Report["report"]
  Dashboard --> Settings["settings"]
  Report --> Account
  Report --> Category["category"]
  Account --> Balance["balance"]
  Account --> Bank["bank"]
  Transaction["transaction"] --> Account
  Transaction --> Category
  Transaction --> Contact["contact"]
  Transaction --> Balance
  Onboarding["onboarding"] --> Auth
  Onboarding --> Settings
  UI["ui"] --> Assets["assets / resources"]
```

Hình là hướng dây chuyền sau khi cắt các ràng buộc dưới đây. `group-edges.tsv` là phép chiếu bảo thủ từ cạnh hiện tại, dùng tập owner hai đầu khi có split. Vì vậy cạnh `projected-split-candidate` là ứng viên cần phân theo symbol trong chính commit di chuyển. Không dùng các cạnh này như bằng chứng về mã ở thư mục đích.

| Biên đang quan sát | Đề xuất, pha và điều kiện kiểm chứng |
| --- | --- |
| Account xóa local account → `clearTransactionsForAccount` → tính lại số dư tài khoản liên quan → hai Firebase deletes → queue khi lỗi. Transaction dùng query account/balance. | 3.4 chuyển đoạn `requestDeleteAccount` sang workflow App, nối bằng action props hoặc contract context độc lập tại composition. Giữ thứ tự, record IDs, danh sách transaction IDs, payload, queue action và error. Không chuyển `deleteTransactionById` thành cùng một nghiệp vụ. Chụp parity trên fixture có transfer liên tài khoản. |
| Transaction gọi category use count và query account, balance. | 3.3 công bố entry module category nhỏ. 3.4 thay query barrel bằng local repository owner. Kiểm tra expense/income, transfer, adjustment, edit/delete và query trước/sau. |
| Report trực tiếp dùng bảng account, transaction, category, balance và các kiểu. Màn hình dùng cả lớp `report.ts` và hàm trong `report.query.ts`. | 3.5 giữ cả hai riêng, giữ SQL JOIN và cùng kiểu trả về/model. Ghi nguồn consumer và kiểm tra category/debt/report totals, credit-card summaries trước khi đề xuất hợp nhất. |
| Auth/Onboarding/Settings và navigator dùng `useAuth` từ file provider. Provider import `AuthSession`; session import reset, store, Firebase và initializer. | 3.6 để provider và session dưới App, export hook/type từ `app/contracts/auth-context.ts` không import provider. Đặt type cho actions trong contract; App truyền implementation. Route constants/helpers/types là contract không kéo screen registry. Runtime toast, initial callback, sequence, UID/readiness giữ nguyên. |
| `reset-user-state.ts` nhập store nhiều module, secure scope do App quản lý. | 3.6 đặt cạnh app store và test. Duy trì thứ tự reset trước clear từng key và guard generation trước publish. Kiểm tra external identity change, offline, sign-out thất bại. |
| `services/axios/interceptors.ts:1–2,125` đưa chính sách quay về Auth vào kỹ thuật HTTP. | 3.2 giữ interceptors legacy cho tới khi App composition có thể đăng ký callback mất phiên ở 3.6. Không cho Core import navigator. Giữ điều kiện và thời điểm chuyển Auth cũng như refresh/Keychain semantics. |
| UI tham chiếu theme, assets, generic date/math, kể cả registry hình theo tên nghiệp vụ. Theme và resources phải ở tầng thấp. | 3.1 giữ registry và API chọn ảnh hiện có; tránh biến generic UI thành consumer của module business. Theo dõi chiều UI → resources, resources → UI nếu phát sinh. Xác nhận custom keyboard, portal, sheet, theme và modal. |
| Physical models chủ yếu import Watermelon/decorators và table constants. `account.model.ts:2` lấy type Associations. `syncQueue.model.ts:5,11` định nghĩa enum action và persisted record type. DB types riêng có phụ thuộc type enum. | 3.2 chuyển model bundle cùng constants, exact decorator override và giữ enum queue ở ranh giới persistence. 3.3–3.4 đưa contract mô tả nghiệp vụ về owner qua import type. Không phát minh enum lưu trữ trùng hoặc trộn dependency runtime Core → module. |
| `services/firebase/appInit.ts` đọc bank mặc định, bank user, category, account/transaction và settings. | 3.6 giữ assembly/sequence dưới App, tái dùng các remote repository đúng owner. Bank có thao tác đọc remote thật; Contact có native device repository và local Watermelon riêng, không có remote Contact đã được xác minh. Dashboard và Onboarding không thêm repository. |

Ngoài hai SCC đã đo, các cạnh chéo trên được xem là rủi ro ranh giới hoặc vòng có thể phát sinh trong lúc đổi barrel. Cần chạy lại graph từng pha và giữ độ tin cậy của kiểm thử contract tài chính, auth và lưu trữ.
