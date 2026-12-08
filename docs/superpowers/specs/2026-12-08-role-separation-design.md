# Thiết kế Tách quyền Quản trị viên và quyền trong Nhóm

**Ngày:** 2026-12-08
**Trạng thái:** Bản nháp, chờ duyệt

---

## 1. Bối cảnh và lý do

Hiện quyền của Quản trị viên (Admin) và quyền vận hành từng nhóm chồng lên nhau và áp sai đối tượng:

1. Admin có `manage all` (CASL) và `has_permission()` luôn trả `true` (DB). Admin tính tiền, đánh dấu thanh toán, sửa thành viên ở mọi nhóm.
2. Vai trò hệ thống thường gán được 3 quyền nhóm (`group:manage`, `session:write`, `payment:mark`). Các quyền này áp dụng cho **mọi** nhóm, nên người giữ vai trò đó như trưởng nhóm của tất cả nhóm.
3. `group:manage` cho phép xóa nhóm, nên trưởng nhóm xóa được nhóm của mình.
4. Quản lý chức danh và quản lý vai trò dùng chung một khóa `role:manage`.

Chủ dự án muốn tách rõ hai tầng:

- **Admin** chỉ quản trị hệ thống: xem thống kê và lịch sử mọi nhóm, quản lý chức danh, nhóm, quả cầu, sân, phân quyền.
- **Trưởng nhóm** và các chức danh khác trong một nhóm chỉ làm việc của nhóm đó: tính tiền buổi chơi, đánh dấu thanh toán, quản lý thành viên.

Yêu cầu là làm "chuẩn chỉ": mỗi vai trò và chức danh có một bộ quyền ghi rõ, không còn chỗ nào kiểu "admin thì cái gì cũng được".

## 2. Mục tiêu, không làm, chống mục tiêu

**Mục tiêu**

- Admin không còn quyền vận hành nhóm (tính tiền, lưu hoặc xóa buổi, đánh dấu thanh toán).
- Quyền vận hành nhóm chỉ đến từ chức danh của thành viên đã liên kết tài khoản, và chỉ trong nhóm đó.
- Vai trò hệ thống chỉ mang quyền toàn hệ thống. Chức danh chỉ mang quyền trong nhóm. Database chặn việc gán lẫn.
- RLS, trigger trong DB và quy tắc CASL ở app khớp nhau theo ma trận ở mục 5.

**Không làm**

- Quyền chức danh riêng cho từng nhóm (mỗi nhóm tự đặt quyền cho chức danh). Chức danh và quyền của nó vẫn dùng chung cho mọi nhóm.
- Đổi quyền xem. Thống kê và lịch sử vẫn công khai, không cần đăng nhập.
- Cố định bộ vai trò và chức danh trong code. Chủ dự án chọn giữ như hiện nay: Admin tự tạo vai trò, chức danh và tick quyền trên app (mục 3.3).
- Tạo, mời, khóa tài khoản trong app (vẫn làm trên Supabase Dashboard).
- Tự động liên kết tài khoản hiện có với thành viên.

**Chống mục tiêu** (dù chạy được cũng coi là hỏng)

- Admin không thể dựng một nhóm mới đến lúc có trưởng nhóm vận hành.
- Một người tự nâng quyền của chính mình (tự đổi chức danh, tự thêm quyền cho chức danh hay vai trò mình giữ).
- Giao diện cho bấm một việc mà DB từ chối, hoặc ngược lại.
- Lịch sử buổi chơi cũ bị đổi (snapshot `role`, `role_color`, `role_icon` của `session_players` giữ nguyên).

## 3. Các cách đã cân nhắc

### 3.1. Ai đặt quyền cho chức danh

| Cách            | Mô tả                                                                                                                              | Đánh đổi                                                                           |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| **A (đã chọn)** | Người có quyền quản lý chức danh đặt quyền cho chức danh, dùng chung mọi nhóm. Trưởng nhóm gán chức danh cho thành viên nhóm mình. | Ít thay đổi, không cần bảng mới. Mọi nhóm theo cùng một bảng quyền.                |
| B               | Mỗi nhóm tự đặt quyền cho chức danh, trưởng nhóm cấu hình.                                                                         | Linh hoạt, nhưng cần bảng quyền theo nhóm × chức danh, màn hình mới, viết lại RLS. |

Chủ dự án chọn A.

### 3.2. Cách hiện thực

| Cách            | Mô tả                                                                                                                     | Đánh đổi                                                                     |
| --------------- | ------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| 1               | Giữ khóa hiện tại, chỉ cắt đường vượt quyền của admin ở các quyền nhóm.                                                   | Ít sửa, nhưng admin vẫn là trường hợp đặc biệt rải ở nhiều chỗ.              |
| **2 (đã chọn)** | Thêm khóa `group:admin` và `title:manage`. Mỗi việc ứng với một khóa. Admin chỉ là vai trò giữ đủ các khóa toàn hệ thống. | Rõ ràng, đọc danh mục là biết ai làm gì. Phải sửa thêm RLS, trigger và test. |

Chủ dự án chọn 2 ("làm chuẩn chỉ về việc chia rõ quyền").

### 3.3. Vai trò và chức danh tự tạo hay cố định

| Cách                 | Mô tả                                                                                        | Đánh đổi                                                                                                     |
| -------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| **Tự tạo (đã chọn)** | Như hiện nay: Admin bấm "Thêm", đặt tên, tick quyền ở `/settings/role` và `/settings/title`. | Đổi cách chia việc không cần sửa code. Admin có thể tick nhầm, nhưng DB vẫn chặn gán sai loại quyền (mục 4). |
| Cố định trong code   | Bộ vai trò, chức danh và quyền viết sẵn trong code và migration. Màn hình chỉ để xem.        | Không gán nhầm được, nhưng mỗi lần đổi phải sửa code và deploy. Lần này tốn việc hơn.                        |

Chủ dự án chọn tự tạo.

### 3.4. Ai liên kết tài khoản với thành viên

Tình huống mẫu: vai trò tự tạo "Điều phối CLB" chỉ có `group:admin`, giao cho một người không phải Admin.

| Cách            | Mô tả                                                                  | Đánh đổi                                                                                                         |
| --------------- | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| 1               | Có `group:admin` là đủ để liên kết.                                    | Phải cho người có `group:admin` đọc danh sách email mọi tài khoản và mở trang Tài khoản theo quyền này.          |
| **2 (đã chọn)** | Liên kết cần cả `group:admin` và `role:manage`. Trên thực tế là Admin. | Ít code: trang Tài khoản và quyền đọc `profiles` giữ nguyên. Người chỉ có `group:admin` phải nhờ Admin liên kết. |
| 3               | Chỉ vai trò Admin được giữ `group:admin`.                              | Mọi việc nhóm đều qua Admin, không giao bớt được.                                                                |

Chủ dự án chọn 2.

## 4. Danh mục quyền

| Khóa                                        | Phạm vi       | Gán cho   | Cho phép                                                                                                               |
| ------------------------------------------- | ------------- | --------- | ---------------------------------------------------------------------------------------------------------------------- |
| `group:admin` (mới)                         | Toàn hệ thống | Vai trò   | Tạo, xóa nhóm. Sửa mọi nhóm, thành viên và chức danh của thành viên. Không tự liên kết tài khoản được (xem dưới bảng). |
| `court:manage`                              | Toàn hệ thống | Vai trò   | Thêm, sửa, xóa sân.                                                                                                    |
| `shuttlecock:manage`                        | Toàn hệ thống | Vai trò   | Thêm, sửa, xóa loại cầu, đặt loại mặc định.                                                                            |
| `title:manage` (mới, tách từ `role:manage`) | Toàn hệ thống | Vai trò   | Thêm, sửa, xóa chức danh và quyền của chức danh.                                                                       |
| `role:manage`                               | Toàn hệ thống | Vai trò   | Thêm, sửa, xóa vai trò và quyền của vai trò. Gán vai trò cho tài khoản. Không còn bao gồm chức danh.                   |
| `group:manage`                              | Trong nhóm    | Chức danh | Sửa tên nhóm, mức trần nữ, sân mặc định. Thêm, sửa, xóa thành viên, gán chức danh trong nhóm mình. **Không** xóa nhóm. |
| `session:write`                             | Trong nhóm    | Chức danh | Tính tiền, lưu buổi mới, xóa buổi, sửa người ứng trước, đánh dấu thanh toán.                                           |
| `payment:mark`                              | Trong nhóm    | Chức danh | Đánh dấu hoặc bỏ đánh dấu thanh toán.                                                                                  |

- Vai trò chỉ nhận 5 khóa toàn hệ thống. Chức danh chỉ nhận 3 khóa trong nhóm. DB chặn bằng `check`.
- **Quyền liên kết**: liên kết hoặc gỡ liên kết tài khoản với thành viên cần **cả** `group:admin` **và** `role:manage` (mục 3.4). Không có khóa riêng. Tài liệu này gọi tắt hai khóa đó là "quyền liên kết".
- **Vai trò Admin** (`roles.is_admin = true`) giữ đúng 5 khóa toàn hệ thống, không giữ khóa nhóm nào. Vai trò này vẫn bị khóa, không ai sửa hay xóa được.

## 5. Ma trận phân quyền

Trưởng nhóm và Thủ quỹ là ví dụ chức danh với bộ quyền minh họa. Chức danh do người có `title:manage` tạo và đặt quyền.

### 5.1. Ai làm được gì

| Việc                                               | Khóa quyền                            | Chưa đăng nhập / không quyền | Admin                          | Trưởng nhóm                               | Thủ quỹ     |
| -------------------------------------------------- | ------------------------------------- | ---------------------------- | ------------------------------ | ----------------------------------------- | ----------- |
| **Xem**                                            |                                       |                              |                                |                                           |             |
| Xem thống kê mọi nhóm                              | không cần                             | ✓                            | ✓                              | ✓                                         | ✓           |
| Xem lịch sử mọi nhóm                               | không cần                             | ✓                            | ✓                              | ✓                                         | ✓           |
| **Nhóm và thành viên**                             |                                       |                              |                                |                                           |             |
| Tạo nhóm                                           | `group:admin`                         | ✗                            | ✓                              | ✗                                         | ✗           |
| Xóa nhóm                                           | `group:admin`                         | ✗                            | ✓                              | ✗                                         | ✗           |
| Sửa tên nhóm, mức trần nữ, sân mặc định            | `group:admin` hoặc `group:manage`     | ✗                            | ✓ mọi nhóm                     | ✓ nhóm mình                               | ✗           |
| Thêm, sửa, xóa thành viên                          | `group:admin` hoặc `group:manage`     | ✗                            | ✓ mọi nhóm                     | ✓ nhóm mình                               | ✗           |
| Gán chức danh cho thành viên                       | `group:admin` hoặc `group:manage`     | ✗                            | ✓ mọi nhóm                     | ✓ nhóm mình, trừ chức danh của chính mình | ✗           |
| Xóa thành viên đã liên kết tài khoản               | `group:admin` + `role:manage`         | ✗                            | ✓                              | ✗                                         | ✗           |
| Liên kết hoặc gỡ liên kết tài khoản với thành viên | `group:admin` + `role:manage`         | ✗                            | ✓                              | ✗                                         | ✗           |
| **Buổi chơi**                                      |                                       |                              |                                |                                           |             |
| Tính tiền, lưu buổi mới                            | `session:write`                       | ✗                            | ✗                              | ✓ nhóm mình                               | ✗           |
| Xóa buổi, sửa người ứng trước                      | `session:write`                       | ✗                            | ✗                              | ✓ nhóm mình                               | ✗           |
| Đánh dấu hoặc bỏ đánh dấu thanh toán               | `payment:mark` (hoặc `session:write`) | ✗                            | ✗                              | ✓ nhóm mình                               | ✓ nhóm mình |
| Sửa buổi của nhóm đã xóa (`group_id = null`)       | không ai                              | ✗                            | ✗                              | ✗                                         | ✗           |
| **Danh mục chung**                                 |                                       |                              |                                |                                           |             |
| Sân                                                | `court:manage`                        | ✗                            | ✓                              | ✗                                         | ✗           |
| Loại cầu, đặt loại mặc định                        | `shuttlecock:manage`                  | ✗                            | ✓                              | ✗                                         | ✗           |
| Chức danh và quyền của chức danh                   | `title:manage`                        | ✗                            | ✓                              | ✗                                         | ✗           |
| Vai trò và quyền của vai trò                       | `role:manage`                         | ✗                            | ✓, trừ vai trò Admin (bị khóa) | ✗                                         | ✗           |
| Gán vai trò cho tài khoản                          | `role:manage`                         | ✗                            | ✓, trừ chính mình              | ✗                                         | ✗           |

Admin cũng là một người chơi. Khi được liên kết với một thành viên, Admin có thêm quyền của chức danh thành viên đó, chỉ trong nhóm ấy. Muốn tính tiền thay, Admin tự liên kết mình với một thành viên có chức danh mang `session:write`.

### 5.2. Bộ quyền của từng vai trò và chức danh

"–" nghĩa là DB không cho gán.

|                                   | `group:admin` | `court:manage` | `shuttlecock:manage` | `title:manage` | `role:manage` | `group:manage` | `session:write` | `payment:mark` |
| --------------------------------- | ------------- | -------------- | -------------------- | -------------- | ------------- | -------------- | --------------- | -------------- |
| Admin (vai trò, khóa)             | ✓             | ✓              | ✓                    | ✓              | ✓             | –              | –               | –              |
| Vai trò tự tạo (vd "Quản lý sân") | tùy           | ✓              | tùy                  | tùy            | tùy           | –              | –               | –              |
| Trưởng nhóm (chức danh)           | –             | –              | –                    | –              | –             | ✓              | ✓               | ✓              |
| Thủ quỹ (chức danh)               | –             | –              | –                    | –              | –             | ✗              | ✗               | ✓              |
| Thành viên (chức danh)            | –             | –              | –                    | –              | –             | ✗              | ✗               | ✗              |

### 5.3. Quy tắc chặn tự nâng quyền

1. Không ai tự đổi vai trò của chính mình, kể cả Admin. (Giữ nguyên `guard_profile_role_change`.)
2. Chỉ người đang giữ vai trò Admin mới gán hoặc gỡ vai trò Admin. (Giữ nguyên.)
3. Người không phải Admin chỉ gán cho vai trò những khóa mình đang có, và không sửa được vai trò mình đang giữ. (Giữ nguyên `guard_role_permissions_change`, `guard_roles_change`.)
4. Không ai tự đổi chức danh của chính mình, trừ người có quyền liên kết.
5. Không ai sửa quyền của chức danh mà chính mình đang giữ ở bất kỳ nhóm nào, trừ người có quyền liên kết.
6. Không ai xóa thành viên đã liên kết tài khoản, hay chuyển thành viên đó sang nhóm khác, trừ người có quyền liên kết.

Lý do miễn trừ ở 4 và 5: người có quyền liên kết vốn đã tự liên kết được với bất kỳ thành viên nào, nên miễn trừ không mở thêm đường nâng quyền. Người chỉ có `group:admin` thì **không** được miễn trừ. Nếu được Admin liên kết vào một nhóm, người đó vẫn không tự đổi chức danh của mình để lấy `session:write`.

Quy tắc cũ "chỉ gán cho chức danh những khóa mình đang có" bị bỏ. Theo mô hình mới không ai giữ khóa nhóm qua vai trò, nên quy tắc đó sẽ chặn mọi người. Thay bằng: gán quyền cho chức danh chỉ cần `title:manage`, cộng quy tắc 5.

## 6. Thay đổi database

Không thêm, xóa hay đổi bảng, cột nào. Tất cả nằm trong **một migration mới**, không sửa các migration cũ.

### 6.1. Ràng buộc

- `role_permissions_permission_key_check`: chỉ còn 5 khóa toàn hệ thống (`group:admin`, `court:manage`, `shuttlecock:manage`, `title:manage`, `role:manage`).
- `title_permissions_permission_key_check`: giữ 3 khóa nhóm (không đổi nội dung).

### 6.2. Hàm kiểm tra quyền

- `has_permission(p)`: đúng khi vai trò của người gọi có dòng `p` trong `role_permissions`, **hoặc** vai trò đó là Admin **và** `p` là khóa toàn hệ thống. Admin không còn qua được với khóa nhóm.
- `has_group_permission(p, group_id)`: đúng khi người gọi được liên kết với một thành viên của `group_id` có chức danh mang `p`. Riêng `p = 'group:manage'` còn đúng khi `has_permission('group:admin')`. Hàm không còn gọi `has_permission(p)` cho các khóa nhóm khác.
- `is_admin()`: giữ, chỉ dùng để nhận diện vai trò Admin (quy tắc 5.3.2 và khóa vai trò Admin).

### 6.3. RLS

| Bảng                | Thao tác | Hiện tại                                   | Mới                              |
| ------------------- | -------- | ------------------------------------------ | -------------------------------- |
| `groups`            | insert   | `is_admin()`                               | `has_permission('group:admin')`  |
| `groups`            | delete   | `has_group_permission('group:manage', id)` | `has_permission('group:admin')`  |
| `member_titles`     | ghi      | `has_permission('role:manage')`            | `has_permission('title:manage')` |
| `title_permissions` | ghi      | `has_permission('role:manage')`            | `has_permission('title:manage')` |

Các policy khác giữ nguyên chữ nhưng đổi hành vi theo hàm ở 6.2. Ví dụ `sessions` vẫn gọi `has_group_permission('session:write', group_id)`, nhưng Admin không còn qua.

### 6.4. Trigger

- `guard_member_profile_link`: các chỗ `is_admin()` (liên kết, gỡ liên kết, xóa thành viên đã liên kết, chuyển nhóm thành viên đã liên kết, tự đổi chức danh) đổi thành "có quyền liên kết": `has_permission('group:admin') and has_permission('role:manage')`.
- `guard_title_permissions_change`: bỏ kiểm tra "chỉ gán khóa mình có". Giữ chặn sửa quyền của chức danh mình đang giữ, miễn trừ đổi từ `is_admin()` sang "có quyền liên kết".
- Nên gom điều kiện "có quyền liên kết" thành một hàm SQL dùng chung cho hai trigger (tên do người làm đặt).
- `guard_role_permissions_change`, `guard_roles_change`, `guard_profile_role_change`: giữ nguyên.

### 6.5. RPC

Không đổi `save_group`, `save_session`, `update_session_prepayer`, `save_role`, `save_member_title`, `set_default_shuttlecock`. Các hàm này đều chạy với quyền người gọi (security invoker), nên hưởng thay đổi của 6.2 và 6.3.

### 6.6. Dữ liệu hiện có (trong cùng migration)

Quy ước của dự án là migration chỉ chứa DDL. Ở đây buộc phải có bước dữ liệu: ràng buộc mới ở 6.1 sẽ thất bại nếu còn dòng vi phạm. Thứ tự:

1. Mỗi vai trò đang có `role:manage` được thêm `title:manage`, để không ai mất quyền quản lý chức danh đang có.
2. Xóa các dòng `role_permissions` mang khóa nhóm (`group:manage`, `session:write`, `payment:mark`).
3. Thay ràng buộc `check` của `role_permissions`.

Bước 2 làm người đang tính tiền nhờ vai trò hệ thống mất quyền đó. Không tự chuyển đổi được, vì vai trò không cho biết người đó thuộc nhóm nào. Việc thủ công sau khi deploy được ghi ở mục 8.

`group:manage` của vai trò cũng bị xóa, **không** tự đổi thành `group:admin` (G5). `group:admin` còn cho tạo và xóa nhóm, nên tự đổi sẽ cấp thêm quyền mà chưa ai duyệt.

## 7. Thay đổi phía app

- **`src/types/permission.type.ts`**: thêm `group:admin`, `title:manage` vào `PERMISSION_CATALOG` (scope `global`). Sửa mô tả `role:manage` và `group:manage`. Thêm hằng `GLOBAL_PERMISSION_KEYS`.
- **`src/auth/casl/ability.ts`**: bỏ nhánh `can('manage', 'all')`. Mọi quy tắc dịch từ khóa:

  | Nguồn                                 | Quy tắc                                                                                    |
  | ------------------------------------- | ------------------------------------------------------------------------------------------ |
  | `group:admin` (vai trò)               | `can(['create', 'update', 'delete'], 'Group')`                                             |
  | `group:admin` **và** `role:manage`    | `can('update', 'Member', 'profile_id')` (quyền liên kết)                                   |
  | `court:manage` / `shuttlecock:manage` | `can('manage', 'Court')` / `can('manage', 'Shuttlecock')`                                  |
  | `title:manage`                        | `can('manage', 'MemberTitle')`                                                             |
  | `role:manage`                         | `can('manage', 'Role')`, `can('update', 'Account', ['role_id'])` cùng các `cannot` hiện có |
  | `group:manage` (chức danh)            | `can('update', 'Group', { id: { $in: groupIds } })` (không còn `delete`)                   |
  | `session:write` (chức danh)           | `can('manage', 'Session', { group_id: { $in: groupIds } })`                                |
  | `payment:mark` (chức danh)            | `can('markPaid', 'Session', { group_id: { $in: groupIds } })`                              |

  Vai trò Admin được coi như giữ đủ `GLOBAL_PERMISSION_KEYS`. Khóa nhóm chỉ đọc từ `memberships`, không đọc từ vai trò. Các `cannot` về khóa vai trò Admin và không tự đổi vai trò giữ nguyên.

- **`src/auth/provider/AuthProvider.tsx`**: truyền khóa của Admin theo quy tắc trên. `isAdmin` vẫn dùng cho các `cannot` liên quan vai trò Admin.
- **Form vai trò** (`/settings/role`): chỉ hiện và chỉ cho lưu khóa toàn hệ thống. Bỏ nhóm "Phạm vi nhóm". Schema `role.schema.ts` chỉ nhận khóa toàn hệ thống. Vai trò Admin hiện đủ 5 khóa, khóa không sửa.
- **Form chức danh** (`/settings/title`): giữ 3 khóa nhóm. Màn hình dùng `title:manage` thay vì `role:manage` (guard `update MemberTitle` không đổi chữ).
- **Nhóm** (`/settings/group`, `/settings/group/[id]`): nút xóa nhóm theo `ability.can('delete', asGroup(group))`, giờ chỉ người có `group:admin` mới thấy. Tạo nhóm theo `ability.can('create', 'Group')`.
- **Tài khoản** (`/settings/account`): guard `update Account` (`role:manage`) và quyền đọc `profiles` giữ nguyên. Nút liên kết và gỡ liên kết vẫn theo `ability.can('update', 'Member', 'profile_id')`, giờ cần cả hai khóa. Người chỉ có `role:manage` thấy trang nhưng không thấy nút liên kết.
- **Calculator, History, Sidebar**: không đổi code kiểm tra. Hành vi đổi theo ability. Admin không có liên kết sẽ không thấy mục Tính tiền, không thấy nút đánh dấu thanh toán hay xóa buổi.
- **Chữ hiển thị**: sửa các mô tả đang nói Admin toàn quyền (trang Tài khoản, form vai trò, chú thích trong code).

## 8. Triển khai

Trước khi deploy, chạy trên DB thật để biết ai bị ảnh hưởng:

```sql
select r.name as role, rp.permission_key, p.email
from public.role_permissions rp
join public.roles r on r.id = rp.role_id
left join public.profiles p on p.role_id = r.id
where rp.permission_key in ('group:manage', 'session:write', 'payment:mark')
order by r.name, p.email;
```

Sau khi deploy, Admin:

1. Đặt quyền cho các chức danh ở `/settings/title` (vd Trưởng nhóm có đủ 3 khóa nhóm).
2. Liên kết tài khoản của người vận hành từng nhóm với thành viên tương ứng ở `/settings/account`, và gán chức danh phù hợp.
3. Xem lại các vai trò vừa mất `group:manage` (theo kết quả truy vấn ở trên). Vai trò nào thật sự cần quản lý mọi nhóm thì gán thêm `group:admin` ở `/settings/role`.

## 9. Giả định và quyết định của người viết

Các điểm dưới đây là đề xuất của người viết, chủ dự án chưa xác nhận riêng:

- **G1.** Admin giữ quyền quản lý thành viên ở mọi nhóm (`group:admin`), để dựng được nhóm mới và chỉ định trưởng nhóm.
- **G2.** Quyền của Admin được suy ra từ cờ `is_admin`: giữ đúng các khóa toàn hệ thống, không ghi thành dòng trong `role_permissions`. Lý do: vai trò Admin được tạo thủ công, không qua seed hay migration. Ghi dòng thì mỗi lần thêm khóa toàn hệ thống phải thêm bước dữ liệu, và DB mới dựng lại sẽ thiếu quyền của Admin.
- **G3.** Buổi chơi của nhóm đã xóa chỉ còn xem được. Ai còn nợ ở nhóm đã xóa thì không đánh dấu thanh toán được nữa.
- **G4.** Bước dữ liệu ở 6.6 nằm trong migration, ngoại lệ với quy ước "migration chỉ chứa DDL".
- **G5.** `group:manage` đang gán cho vai trò bị xóa, không đổi thành `group:admin`. Admin tự gán lại sau khi deploy nếu cần (mục 8, bước 3).

## 10. Kiểm thử

- `supabase/tests/permissions.test.sql`: cập nhật theo ma trận 5.1. Tối thiểu cần các ca: Admin không lưu được buổi, không đánh dấu thanh toán. Admin tạo và xóa nhóm được. Chức danh có `group:manage` sửa được nhóm nhưng không xóa được. Vai trò không nhận khóa nhóm (ràng buộc). Người có `title:manage` gán khóa nhóm cho chức danh được. Quy tắc 5.3.4 đến 5.3.6 với ba trường hợp: có quyền liên kết, chỉ có `group:admin`, không có gì. Người chỉ có `group:admin` không liên kết được. Buổi có `group_id = null` không ai sửa được.
- `src/auth/casl/ability.test.ts`: cập nhật ca Admin (không còn `manage all`). Bỏ ca "vai trò hệ thống có quyền nhóm trên mọi nhóm". Thêm ca cho `group:admin`, `title:manage`.
- Kiểm tra tay trên DB local: đăng nhập Admin không liên kết, Admin có liên kết làm trưởng nhóm, trưởng nhóm, thủ quỹ, rồi đi qua các dòng của ma trận 5.1.

## 11. Tài liệu cần cập nhật

- `.agents/ARCHITECTURE.md`: mục 6.1 đến 6.4 (danh mục khóa, hàm quyền, RLS, bảng CASL).
- `AGENTS.md`: mục 2.4 (titles and permissions) và 2.10 (CASL), cùng tên thư mục route đang lệch (`settings/account`, `settings/court`... là số ít).

## 12. Để người làm quyết định

- Cách gom danh sách khóa toàn hệ thống trong SQL (hằng trong hàm, hay một hàm `immutable` dùng chung cho `check` và `has_permission`).
- Chữ hiển thị cụ thể của các mô tả quyền và thông báo lỗi trigger.
- Tên file migration.
