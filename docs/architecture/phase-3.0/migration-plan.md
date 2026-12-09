# Phase 3.0 · Bản đồ và kế hoạch di chuyển

SHA thiết kế và `origin/dev` đã fetch đều là `2861498d23df67400fb785e979813e38ed847e14`. Tree Git có 784 tệp, 605 trong `src/`, 195 asset và 410 dòng bản đồ ngoài asset. Số đếm bằng Master Specification. Hai brief là tệp untracked của owner và ngoài commit audit.

[Bản đồ 410 tệp](file-mapping.tsv) giữ case, kind, đích, owner, pha, action, rationale, consumer kèm dòng và imports/asset references. Tổng 316 MOVE, 64 MOVE_RENAME, 14 MOVE_SPLIT, 4 REVIEW_RETAIN, 12 KEEP. [Đếm nhóm](inventory-counts.tsv) tách tree, feature group, kind, owner và pha/action. [Assets giữ lại](retained-assets.tsv) có 195 dòng. [Đích trùng](destination-overlaps.tsv) có header và không có dòng do đối chiếu casefold không tìm thấy trùng. Mỗi tệp split dùng một dòng, các đích phân cách bằng ` | `. Số theo owner dùng đích đầu tiên để tránh đếm hai lần.

| Nhóm source hiện tại | Số tệp |
| --- | ---: |
| App.tsx + store | 4 |
| features | 208 |
| components + libs | 54 |
| navigation | 43 |
| services | 45 |
| database | 24 |
| share + utils | 20 |
| resources | 12 |
| Tổng ngoài assets | 410 |

| Pha | Dòng bắt đầu | Trình tự và gate |
| --- | ---: | --- |
| 3.0 | — | Baseline, inventory, SCC, risk, config và fixture plan. Chờ duyệt. |
| 3.1 | 80 | Aliases, generic UI/keyboard, navigation visuals. Tách helper generic trước. Kiểm tra UI và Metro. |
| 3.2 | 36 | Core DB/constants/schema/models/migrations, MMKV, queue, native wrappers, permission và HTTP. Áp decorator override cùng model move. Giữ Firebase auth/database ghép và Axios redirect ở path cũ khi chưa cắt được. JSI, persistence, Release. |
| 3.3 | 48 | Settings → Bank → Contact → Category. Chuyển mock/consumer theo owner. Settings restart và picker smoke. |
| 3.4 | 102 | Balance headless → Account → Transaction → cross-module workflow. Characterization trước extraction và parity tài chính/queue. |
| 3.5 | 61 | Report và Dashboard. Giữ hai report queries, update widget registry. Kiểm tra report/widget parity. |
| 3.6 | 83 | Auth → Onboarding → App/bootstrap/provider/navigation. Tách Firebase provisioning/client và Axios redirect tại composition. Giữ route API, useAuth, toast, lỗi sign-out, UID/readiness. Release và auth smoke. |
| 3.7 | — | Rà alias, cleanup paths, kiểm tra import/case/SCC, tránh shim vĩnh viễn. |
| 3.8 | — | Fresh install riêng, in-place trên fixture baseline, kiểm tra iOS, báo cáo cuối và PR theo quyền. |

Số là pha bắt đầu, split có thể kéo dài nhiều pha. Chạy TypeScript, Jest và Metro iOS theo từng pha, cùng các gate native/runtime của Master Specification. Nếu extraction buộc đổi thứ tự ghi tài chính, Firebase hoặc logout, dừng ở quyết định đó để owner duyệt.

- Placeholder `features/common/Notifications` đang được DashboardStack đăng ký. Giữ dưới Dashboard. Placeholder `services/firebase/services/notification.ts` là tệp riêng. Hai demo extensionless và sample sync được giữ trong Core. Static scan không chứng minh chúng xóa được.
- `share/dimensions` tách scaling/modal geometry sang UI, bottom-bar sizes sang App và các hằng history `PARENT_ITEM_TRANSACTION_HEIGHT`, `CHILD_ITEM_TRANSACTION_HEIGHT`, `MARGIN_TOP`, `MARGIN_LEFT`, `CHILD_LINE_WIDTH`, `CONTAINER_PADDING` sang Transaction. Giữ đơn vị, giá trị và consumer.
- Hai wrapper Notifee được giữ riêng, đối chiếu API class/function, IDs, repeat/cancel/trigger trước mọi đề xuất hợp nhất. Account reminder thuộc Account.
- Screen `index.tsx` có đích `*Screen.tsx` rõ trong bản đồ. Local components, styles và test theo screen. Balance không có screen. AppLoading, BlurScreen và app tab bar thuộc App. Header dùng chung vào UI, CategoryHeaderRight vào Category.
- Settings giữ repo remote và Zustand. Bank có default/user read từ Firebase. Contact device access nằm riêng khỏi local query. Dashboard/Onboarding không thêm repository. Category tách khỏi Transaction. Account deletion chỉ lấy orchestration từ service account, transaction delete giữ nghiệp vụ riêng.
- Split barrel/query theo symbol. Bảo toàn serialized enum một nguồn, không để Core kéo runtime logic module. Hai TS2307 giữ làm baseline, chủ sở hữu 3.1 và 3.6 xác nhận cách xử lý khi chạm consumer.

[Đề xuất tệp thêm](planned-additions.tsv) tách entry mới khỏi các đích do split/rename. Chỉ tạo entry khi có caller và dùng explicit exports. Không cho service barrel kéo màn hình vào runtime.
