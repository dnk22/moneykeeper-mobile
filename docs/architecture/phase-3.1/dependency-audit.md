# Phase 3.1 · Kiểm chứng phụ thuộc

So với Phase 3.0 (`7b5d4db0906e0225db30872dbf0512d8f2792d1f`), graph tĩnh có 2.408 cạnh trên 433 tệp được phân tích, từ 2.396 cạnh trên 424 tệp. Phân loại hiện tại gồm 1.499 local, 184 asset, 724 package và 1 đích local thiếu. Không phát hiện case mismatch hoặc đích dynamic không literal trên phạm vi scanner.

## Snapshot và cách tái lập

```sh
git diff --exit-code -- src index.js tsconfig.json babel.config.js metro.config.js jest.config.js jest.setup.js declarations.d.ts scripts
OUT=$(mktemp -d /tmp/moneykeeper-phase31-graph.XXXXXX)
node docs/architecture/phase-3.1/scan-imports.cjs "$OUT"
cmp "$OUT/import-edges.tsv" docs/architecture/phase-3.1/import-edges.tsv
cmp "$OUT/strong-components.tsv" docs/architecture/phase-3.1/strong-components.tsv
```

Scanner 3.1 lấy path từ Git index và bắt buộc source/config đã theo dõi khớp index trước khi đọc worktree. Tập đo ban đầu gồm source 3.1 đã stage, baseline docs và config. Tệp audit mới ở docs không thuộc phạm vi AST, nên có thể chạy lại từ checkout của commit cuối. Scanner 3.0 và TSV baseline được giữ nguyên. Resolver đọc alias hiện hành từ tsconfig, xác minh exact case, variant iOS/native, relative/index và package. AST phân loại import/export, require, dynamic import literal, type syntax và Jest mocks. Dùng TypeScript emit để nhận diện import type hoặc unused bị elide. Với mixed imports và re-exports, scanner ưu tiên giữ cạnh runtime có thể còn. TypeScript emit là ước lượng; Metro iOS chạy riêng để xác nhận entry runtime thực. Không suy ra execution order, package internals hay conditional loading từ graph.

[Toàn bộ cạnh](import-edges.tsv) · [SCC](strong-components.tsv) · [Bản đồ đổi đường dẫn](migration-delta.tsv)

## Kết quả kiểm tra

| Kiểm tra | Kết quả |
| --- | --- |
| SCC runtime R1 | Bốn tệp CategoryContext và navigator giữ nguyên, toàn bộ cạnh nội bộ khớp baseline. Tách context theo kế hoạch pha 3.3. |
| SCC runtime R2 | Bốn tệp Firebase Auth, profile, settings và DB giữ nguyên. Biên Firebase client/provisioning thuộc pha 3.6. |
| SCC T1 | `database/types.ts` ↔ `utils/constants/account.ts` qua kiểu, giữ đến 3.3–3.4. |
| Local thiếu | `src/navigation/stacks/SettingsStack.tsx:7` → `./CommonStack` vẫn là TS2307 baseline và bị emit loại. Dự kiến xử lý 3.6. `components/SvgIcon/const` đã biến mất vì Settings nhập type từ SvgIcon thật, với sáu key có trong registry nguyên trạng. |
| UI và Core | Không có cạnh runtime local từ `ui/` sang business features/modules, App, database, services hoặc navigator cũ. Core generic utils/types không nhập UI/App/business. `core/utils/string` giữ React Native `processColor` như cũ, kể cả khi static scan chưa thấy caller trực tiếp của helper này. |
| UI → hạ tầng hiển thị | UI dùng resources/theme, assets, core date/math và hàm generic. `resources/animations/DynamicIsland` → `ui/utils/dimensions` là cạnh được duyệt, không vòng. Legacy `share/dimensions` nhập cùng hàm normalize để giữ `DIMENSIONS.home`. |
| Legacy → UI | App, Auth, screens và một số service retarget UI/keyboard/toast. Các lời gọi toast trong service là baseline coupling, giữ lỗi/tham số và nơi gọi cho tới pha owner. |

Tập runtime SCC hậu thay đổi được đối chiếu bằng file-level edges và bảng rename; cả 13 cạnh nội bộ runtime/type trùng byte-for-byte với artifact Phase 3.0. Không còn executable import qua hai alias đã bỏ là `components/*`, `libs/*`, hoặc đường dẫn của các utilities đã dời hoàn toàn. Các đường dẫn còn legacy như `utils/algorithm`, `utils/constants`, `utils/types` và `share/dimensions` vẫn có code thực.
