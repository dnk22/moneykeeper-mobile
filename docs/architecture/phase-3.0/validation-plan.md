# Phase 3.0 · Kế hoạch kiểm chứng và risk register

## Test hiện có

Đọc test và chạy hai lượt Jest. Đây là phạm vi quan sát từ test code, không phải coverage đo theo dòng.

| Suite | Test qua | Phạm vi đang kiểm tra | Nơi chuyển theo bản đồ |
| --- | ---: | --- | --- |
| `features/account/AddAccount/__tests__/index.test.tsx` | 6 | Form, account type, chỉnh sửa và xác nhận xóa với mock | account/screens/add-account |
| `features/account/AddAccount/__tests__/BankSection.test.tsx` | 3 | Bank picker và thao tác quay lại với mock | account/screens/add-account |
| `services/auth/session.test.ts` | 14 | Auth callback, offline same UID, local readiness, old-operation guard, owner mismatch, signup/login, bootstrap timeout/stage, sign-out lỗi, toast | app/workflows |
| `services/firebase/profile-onboarding.test.ts` | 12 | Onboarding flags, profile missing/invalid, lỗi sanitized | modules/auth/utils |
| `services/initialization/helper.test.ts` | 4 | Áp settings, mapping debt đầy đủ/thiếu/trống, query error | app/bootstrap |
| `store/state.test.ts` | 5 | Settings merge, partialize, corrupt hydration, scoped reset, domain counters | app/store |

Test Phases 3.1–3.7 giữ assertions, retarget mock cùng đường dẫn thật, so diagnostic identity qua source mapping. Giữ runtime test trên iOS giữa pha, ngoại trừ cleanup-only 3.7. Firebase/mock test không thay native login. Cả trường hợp current baseline lỗi và case đã qua đều được giữ để so sánh.

## Characterization cần bổ sung ở pha phù hợp

- **3.1–3.3:** tương tác custom keyboard, safe area, portal, sheet/lazy tab, bank/category/contact selection và cancel, permissions cho contact, theme/light-dark, settings restart. Xác nhận tất cả scope của `settings.ownerId`, mảng Widget và PIN exclusion.
- **3.4:** fixtures tách VND khỏi currency khác. Tạo/sửa/xóa account, opening balance; expense/income, transfer hai tài khoản, adjustment, backdated/identical timestamps, đổi amount/currency/account link, edit/delete và khóa tài khoản. So dữ liệu/record IDs/tổng với baseline, bao gồm số dư các ngày liên quan và thứ tự writes. Ghi lỗi cloud và sync queue recordId/tableName/action/payload. Giữ credit-card statement day/payment due và notification IDs/repeat. Characterization đo parity, không chứng minh công thức kế toán đúng.
- **3.5:** dùng fixtures cùng dataset cho hai report implementations và đúng caller hiện tại. So phạm vi ngày, category/debt grouping, summary/detail, owned/liability view, widgets, refresh; không suy luận hai query tương đương.
- **3.6:** auth signup/login/onboarding, profile missing, offline cold launch, session A→B khi init đang chạy, unresolved bootstrap, permission errors, toast + sign-in path, sign-out lỗi và cleanup partial. Xác nhận App start, deep link, shared registry, route/back/popTo, Auth/Onboarding/Main. Mô phỏng lỗi cloud trong synthetic test, không chạy xóa trên tài khoản thật.
- **3.8:** test trên authorized synthetic user và simulator cô lập. Sau first callback đăng nhập và mở Main; xem dashboard, add/edit/delete transaction, history/statement, debt/report, widgets, theme, notification/permission và restart. Owner chấp nhận thiết bị iPhone riêng theo quy trình.

## Fixture in-place cho 3.8

1. Dùng simulator QA riêng, baseline đúng SHA, app ID `org.native.moneykeeper`, test user A/B được cấp quyền. Tạo fixture deterministic có mã giả, ví dụ `p30-account-a`/ `p30-account-b` hoặc recording map giữa tên và ID thật do app sinh. Lưu hai account VND, opening amounts 125/275, hai giao dịch sample 30/40, thêm transfer có link hai tài khoản và một khoản điều chỉnh. Thêm category mapping và statement metadata đúng schema hiện có. Ghi timestamp, ID, các liên kết và snapshot số tiền theo từng bảng/currency.
2. Đổi hideBalance/theme/widget order và lưu settings marker theo UID. Chuẩn bị một queue entry tổng hợp chưa sync qua lỗi cloud được kiểm soát. Ghi rõ membership FIFO/recordId/tableName/action/payload, có thể dùng stub offline trong test build được cấp quyền để tránh gửi dữ liệu ra ngoài.
3. Trước cài đè, ghi ordered ID, liên kết, amount/balance, totals report, count, PRAGMA integrity/user_version, key names/version, owner A, settings checksum được làm sạch và trạng thái queue. Baseline Phase 3.0 chỉ chứng minh hai account/transaction probe và hideBalance qua process restart.
4. Cài build refactor đè cùng bundle ID, giữ app container. Launch, restart và so toàn bộ snapshot với baseline, verify JSI. Đổi identity trong scenario không phá dữ liệu và xác nhận dữ liệu A bị chặn với B. Dùng simulator thứ hai cho fresh install. Giữ artifacts tạm và đưa các số liệu/trích yếu đã lọc vào báo cáo 3.8.

## Rủi ro và quyết định

| Mức, trạng thái | Chứng cứ baseline | Pha / gate đề xuất |
| --- | --- | --- |
| P0 · thứ tự cleanup hiện hữu | `services/auth/session.ts:341–368` gọi clear trước Firebase signOut với owner đã xác minh; `database/index.ts` bao gồm SYNC_QUEUE. | 3.6 kiểm tra mô phỏng pending queue và failures. Owner duyệt thay chính sách nếu có scope sau. |
| P0 · khả năng kẹt recovery sau xóa lỗi | `session.ts:92,226–233,350–363` chặn cleanupPending, chỉ clear marker pre-auth nếu `dataCleared` đúng và UID phù hợp. Khi xóa ném giữa chừng cần xác định retry UX. | 3.6 characterization với cleanup partial và signOut thất bại, không sửa lồng trong move. Cần owner review. |
| P0 · ghi đa bước thiếu transaction chung | `services/api/accounts/index.ts:91–139` và `services/api/transactions/index.ts:35–92,140–225` tách local write, Firebase/queue và tính balance. | 3.4 mô phỏng fail ở từng bước, so mutation order/rollback thực tế. Giữ nguyên nếu structural-only. |
| P1 · payload account gắn nhãn transaction | `services/api/accounts/index.ts:152–173` fallback status update xếp payload account vào `TRANSACTIONS`. Khả năng sai routing cần xác minh downstream. | 3.4 capture baseline queue action, owner duyệt riêng nếu điều chỉnh routing. |
| P1 · lỗi signup giữa các bước | `services/firebase/services/auth.ts:140–170` tạo Auth user trước profile/settings, có thể thất bại sau bước đầu. | 3.6 test từng thất bại, giữ retry/error handling. Cần owner review nếu đổi provisioning. |
| P1 · báo cáo trùng mục đích | `database/querying/report.ts` và `report.query.ts` có caller và SQL riêng. | 3.5 parity theo từng caller; giữ cả hai. |
| P1 · decorator/path và ORM coupling | Babel match models cũ; repository trả model và downstream đôi lúc dùng raw. | 3.2 giữ transform, JSI; 3.4–3.5 giữ result shapes. |
| P2 · notification wrappers/sample sync | `share/notifee/index.ts`, `services/notifications/notifee.ts` khác API; `database/sync/index.ts:4–5` là sample synchronize. | 3.2 giữ hành vi. Chỉ kiểm tra callsites và permission, không dùng sample để sync dữ liệu. |
| P2 · TS/lint/import debt | 164 diagnostics, 2 local TS2307, lint thiếu plugin ở baseline. | So theo file map, code/location/message. Không nới cấu hình hoặc nâng deps để làm gate xanh. |

Các mục về kẹt cleanup, routing queue và partial provisioning là rủi ro suy ra từ mã. Audit xác nhận đường gọi/thứ tự, không tái tạo lỗi với dữ liệu thật. Chi tiết path-sensitive ở [configuration inventory](configuration-inventory.md) và các SCC ở [dependency audit](dependency-audit.md).
