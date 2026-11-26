# Thiết kế hệ thống quản lý Role & Phân quyền (RBAC)

**Ngày:** 2026-11-26  
**Trạng thái:** Chờ phê duyệt

---

## 1. Mục tiêu & Bối cảnh

Hiện tại vai trò (`role`) trong ứng dụng đang bị hardcode 2 giá trị cố định (`'LEADER'` – Trưởng nhóm, `'VICE_LEADER'` – Phó nhóm) bằng `CHECK constraint` trực tiếp trên từng dòng của `members` và `session_players`, chỉ dùng để hiển thị huy hiệu `RoleBadge`.

Hiện tại chỉ có duy nhất một người dùng (Admin) vận hành toàn bộ hệ thống nên **chưa cần hệ thống đăng nhập (Auth)**. Tuy nhiên, cần chuẩn hóa và xây dựng sẵn hệ thống quản lý Role linh hoạt và gán Role/Quyền hạn cho từng thành viên ngay từ bây giờ, để:
1. Admin tự do tạo, chỉnh sửa, xóa các vai trò trong CLB (tên, mô tả, màu badge, bộ quyền hạn đi kèm).
2. Gán 1 vai trò động cho mỗi thành viên trong nhóm thay vì bị bó buộc ở 2 vai trò cứng.
3. Sẵn sàng nền tảng RBAC chuẩn để sau này bật Supabase Auth + RLS mà không phải thiết kế lại dữ liệu.

---

## 2. Phạm vi, Ngoài phạm vi & Ràng buộc

### Mục tiêu (Goals)
- **Role dùng chung toàn hệ thống (Global)**: Quản lý tập trung tại `/settings/roles` trong mục Cài đặt.
- **Mỗi thành viên giữ tối đa 1 Role**: Chọn từ danh sách Role hiện có (hoặc để trống = Thành viên thường).
- **Bộ quyền hạn (Permissions) gắn theo Role**: Admin tick chọn các quyền chức năng cho từng Role (lưu trữ chuẩn hóa, sẵn sàng kiểm tra quyền sau này).
- **Bảo toàn dữ liệu lịch sử**: Không làm mất hay gãy dữ liệu `LEADER` / `VICE_LEADER` hiện có trong `members` và các buổi chơi cũ trong `session_players`.

### Ngoài phạm vi (Non-goals)
- Chưa làm màn hình Đăng nhập / Đăng ký / Supabase Auth / RLS theo user ở giai đoạn này.
- Chưa làm gán nhiều Role cho một thành viên.
- Chưa khóa cứng thao tác UI theo user đang dùng (Admin mặc định có toàn quyền).

### Ràng buộc kỹ thuật
- Tuân thủ kiến trúc `AGENTS.md`: bảng có `created_at` / `updated_at` kèm trigger `set_updated_at` (`moddatetime`), xóa cứng (không `deleted_at`), không dùng mapper đổi tên field giữa DB và app, không sửa trực tiếp file trong `src/components/ui/`.
- Thay đổi DB thông qua Supabase migration mới và sinh lại `src/libs/supabase/types/database.type.ts`.

---

## 3. Các phương án đã cân nhắc (Approaches)

1. **Phương án 1: Chuẩn hóa bảng `roles` + khóa ngoại `members.role_id` (Đã chọn)**
   - Tạo bảng `roles` có khóa chính `id` (`text`), liên kết `members.role_id REFERENCES roles(id) ON DELETE SET NULL`.
   - *Ưu điểm*: Đồng bộ hoàn toàn với kiểu `id` của các bảng `groups`, `courts`, `shuttlecocks` hiện tại; đổi tên/màu Role tự động phản ánh cho mọi thành viên; xóa Role an toàn tuyệt đối (thành viên tự về `null`).
   - *Đánh đổi*: Cần migration chuyển đổi cột `members.role` → `members.role_id` và cập nhật RPC `save_group`.

2. **Phương án 2: Giữ nguyên `members.role` dạng `text` trỏ `roles(code)`**
   - *Lý do không chọn*: Khó quản lý mã `code` không dấu duy nhất khi Admin tạo/đổi tên Role tiếng Việt, và lệch chuẩn thiết kế khóa ngoại bằng `id` của dự án.

---

## 4. Kiến trúc dữ liệu & Database (Supabase Migration)

### 4.1. Bảng `public.roles`
| Cột | Kiểu | Ràng buộc / Ghi chú |
|---|---|---|
| `id` | `text` | `PRIMARY KEY DEFAULT gen_random_uuid()::text` |
| `name` | `text` | `NOT NULL` (VD: *Trưởng nhóm*, *Phó nhóm*, *Thủ quỹ*) |
| `description` | `text` | `NULL` (mô tả ngắn trách nhiệm của vai trò) |
| `color` | `text` | `NOT NULL DEFAULT 'slate'` (preset màu badge: `amber`, `violet`, `emerald`, `sky`, `rose`, `slate`) |
| `permissions` | `text[]` | `NOT NULL DEFAULT '{}'` (mảng mã quyền, VD: `session:write`, `payment:mark`, `settings:manage`, `role:manage`) |
| `position` | `integer` | `NOT NULL DEFAULT 0` |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` (trigger `set_updated_at`) |

- RLS tạm thời đồng nhất với các bảng hiện có (`public read`, `public write`).
- Seed sẵn 2 role mặc định giữ nguyên ý nghĩa cũ:
  - **Trưởng nhóm** (`color: 'amber'`, full permissions)
  - **Phó nhóm** (`color: 'violet'`, permissions quản lý buổi chơi & thu tiền)

### 4.2. Cập nhật `public.members` & `public.session_players`
- **`members`**:
  - Bỏ `members_role_check`.
  - Thêm cột `role_id text REFERENCES public.roles(id) ON DELETE SET NULL`.
  - Migrate dữ liệu cũ: `LEADER` → id của *Trưởng nhóm*, `VICE_LEADER` → id của *Phó nhóm*.
  - Xóa cột `members.role` cũ sau khi migrate.
- **`session_players`**:
  - Bỏ `session_players_role_check` (giữ `role text` làm snapshot tên role tại thời điểm chơi, hoặc migrate `'LEADER'` → `'Trưởng nhóm'`, `'VICE_LEADER'` → `'Phó nhóm'` để hiển thị nhất quán trên lịch sử cũ).
  - Thêm cột tùy chọn `role_color text` (hoặc lưu snapshot nhẹ `role` + `role_color`) để `HistorySessionCard` hiển thị đúng badge lịch sử kể cả khi Role gốc bị đổi tên/xóa về sau.

### 4.3. Cập nhật RPC `save_group`
- Cập nhật `save_group(p_group jsonb, p_members jsonb)` để đọc và upsert `role_id` thay cho `role`, giữ nguyên điều kiện `is distinct from` để không làm nhảy `updated_at` vô ích.

---

## 5. Kiến trúc Frontend & Giao diện

### 5.1. Data Layer & Types
- **`src/types/role.type.ts`**: Định nghĩa `TRole = Omit<Tables<'roles'>, 'color' | 'permissions'> & { color: RoleColor; permissions: PermissionKey[] }`, danh sách hằng `ROLE_COLORS` và `PERMISSION_CATALOG` (mã quyền + nhãn tiếng Việt + nhóm chức năng).
- **`src/types/player.type.ts`**: `TMember` dùng `role_id: string | null` (và `roles?: TRole | null` khi join từ `GroupApi.fetchAll()` nếu cần).
- **`src/libs/supabase/api/role.api.ts`**: `RoleApi` với `fetchAll()`, `save()`, `delete()`.
- **`src/hooks/use-query-roles.ts`** + `EQueryKey.ROLES`: TanStack Query hooks cho CRUD Role, đồng thời invalidate `EQueryKey.GROUPS` khi sửa/xóa Role để danh sách thành viên cập nhật ngay.

### 5.2. Màn hình quản lý `/settings/roles`
- Cập nhật `AppSidebar.tsx`: thêm mục **Vai trò** (`/settings/roles`) trong nhóm collapsible Cài đặt.
- Cấu trúc route theo `AGENTS.md`:
  - `src/app/settings/roles/page.tsx`: UI danh sách Role + form thêm mới.
  - `src/app/settings/roles/hooks/use-roles-page.ts`: state & handlers.
  - `src/app/settings/roles/schemas/role.schema.ts`: Zod schema (`name`, `description`, `color`, `permissions`).
  - `src/app/settings/roles/components/SettingsRoleForm.tsx` & `SettingsRoleCard.tsx`: Form tạo/sửa Role với bộ chọn màu trực quan và nhóm checkbox phân quyền (Buổi chơi & Tính tiền, Thu chi, Cài đặt hệ thống).

### 5.3. Cập nhật các màn hình đang dùng Role
- **`src/components/common/RoleBadge.tsx`**: Nhận thông tin động (`name`, `color` hoặc fallback chuỗi cũ) để render badge theo preset màu Tailwind.
- **`SettingsGroupMemberForm` & `SettingsGroupRosterManager`**: Dropdown chọn vai trò lấy động từ `useQueryRoles()`, hiển thị badge động; bỏ phần thống kê cứng chỉ tìm `LEADER`/`VICE_LEADER` hoặc hiển thị linh hoạt các thành viên có vai trò nổi bật.
- **`Calculator` & `History`**: Truyền `role` (tên role) và `role_color` snapshot khi lưu buổi chơi, hiển thị `RoleBadge` động ở bảng tính tiền và lịch sử.

---

## 6. Bước tiếp theo
Sau khi bạn duyệt bản thiết kế này, mình sẽ lập kế hoạch triển khai chi tiết từng bước (`writing-plans`) và bắt đầu thực hiện từ migration database cho tới giao diện.
