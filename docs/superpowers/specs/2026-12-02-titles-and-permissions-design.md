# Thiết kế Tách Chức danh (`member_titles`), Phân quyền (`roles`) & Quyền theo Nhóm

**Ngày:** 2026-12-02  
**Trạng thái:** Đã triển khai xong

---

## 1. Mục tiêu & Phạm vi

Tách bảng `roles` đang bị quá tải thành 2 khái niệm độc lập và bổ sung phân quyền theo từng nhóm chơi:

- **Chức danh (`member_titles`)**: Huy hiệu thành viên dùng chung cho mọi nhóm (VD: *Trưởng nhóm*, *Phó nhóm*, *Thủ quỹ*). Có thể mang quyền **phạm vi nhóm** (`group:manage`, `session:write`, `payment:mark`).
- **Phân quyền hệ thống (`roles`)**: Vai trò gắn cho tài khoản đăng nhập (VD: *Quản trị viên* `is_admin = true`, *Quản lý*). Mang quyền **phạm vi toàn hệ thống** và/hoặc **phạm vi nhóm** (áp dụng cho mọi nhóm).
- **Liên kết tài khoản ↔ thành viên (`members.profile_id`)**: Gắn 1 tài khoản (`profiles.id`) với 1 thành viên trong 1 nhóm cụ thể (tối đa 1 thành viên/tài khoản/nhóm; 1 tài khoản có thể liên kết ở nhiều nhóm). Quyền từ chức danh chỉ có hiệu lực trên đúng `group_id` được liên kết.
- **Danh mục quyền (`PERMISSION_CATALOG`)**: Quản lý trực tiếp trong TypeScript (`src/types/permission.type.ts`), **không tạo bảng `permissions`** trong DB. Hai bảng nối `title_permissions` và `role_permissions` lưu `permission_key text` với `CHECK` constraint tương ứng.

**Ngoài phạm vi:** Tạo/mời/khóa tài khoản Auth trong app (vẫn thực hiện trên Supabase Dashboard), tùy biến chức danh riêng cho từng nhóm, thay đổi logic `leaderIdOf` dựa theo tên `"Trưởng nhóm"` ở Calculator.

---

## 2. Kiến trúc Database (Expand / Contract)

Migration SQL chỉ chứa DDL (không nhúng `INSERT`/`UPDATE`/`DELETE` dữ liệu nghiệp vụ).

### 2.1. Bảng mới & Mở rộng schema (Migration Expand)
- **`public.member_titles`**: `id text PK`, `name text not null`, `color text not null default 'slate'`, `icon text`, `position integer not null default 0`, `created_at`, `updated_at` (trigger `set_updated_at`, index `(position, created_at)`). RLS: `SELECT` công khai (`true`), ghi/sửa/xóa yêu cầu `has_permission('role:manage')`.
- **`public.title_permissions`**: `(title_id, permission_key)` PK, `title_id -> member_titles(id) on delete cascade`, `CHECK (permission_key in ('group:manage', 'session:write', 'payment:mark'))`. RLS: `SELECT` công khai, ghi yêu cầu `has_permission('role:manage')`.
- **`public.role_permissions`**: `(role_id, permission_key)` PK, `role_id -> roles(id) on delete cascade`, `CHECK (permission_key in ('group:manage', 'session:write', 'payment:mark', 'court:manage', 'shuttlecock:manage', 'role:manage'))`. RLS: `SELECT` công khai, ghi yêu cầu `has_permission('role:manage')`.
- **`public.members`**: Thêm `title_id text -> member_titles(id) on delete set null` (index `members_title_id_idx`) và `profile_id uuid -> profiles(id) on delete set null` (partial unique index `members_one_profile_per_group_idx` trên `(group_id, profile_id) where profile_id is not null`). Giữ `members.role_id` và `roles.permissions` trong giai đoạn chuyển tiếp.

### 2.2. Hàm kiểm tra quyền, RLS & Guards
- **`public.has_permission(p_permission text)`**: Trả `true` nếu `auth.uid()` có `roles.is_admin = true`, hoặc có trong `role_permissions`, hoặc (chuyển tiếp) có trong `roles.permissions`.
- **`public.has_group_permission(p_permission text, p_group_id text)`**: Trả `true` nếu `has_permission(p_permission)` đúng, hoặc user có dòng `members` (`profile_id = auth.uid()`, `group_id = p_group_id`) mà `title_id` → `title_permissions` chứa `p_permission` (hoặc chuyển tiếp qua `members.role_id`).
- **RLS theo nhóm**:
  - `groups`: Tạo mới chỉ cho `is_admin()`; sửa/xóa theo `has_group_permission('group:manage', id)`.
  - `members`: Ghi theo `has_group_permission('group:manage', group_id)` và không tự ý đổi `profile_id` nếu không phải admin.
  - `sessions` & `session_players`: Ghi buổi chơi theo `has_group_permission('session:write', group_id)`; đánh dấu thu tiền theo `has_group_permission('payment:mark', group_id)` hoặc `session:write`.
  - `courts`, `shuttlecocks`: Theo quyền toàn hệ thống (`court:manage`, `shuttlecock:manage`).
  - Đọc (`SELECT`) giữ công khai trên toàn bộ bảng CLB.
- **Trigger `guard_member_profile_link`**: Chặn user không phải admin thay đổi `members.profile_id` (`hint = 'member_link_admin_only'`).
- **RPC `save_group(p_group, p_members)`**: Upsert `members` theo `title_id` thay cho `role_id`.

### 2.3. Chuyển dữ liệu & Thu gọn schema (Contract)
- Thực thi script chuyển dữ liệu thủ công (idempotent) giữa Expand và Contract: copy `roles` (`is_admin = false`) sang `member_titles` + `title_permissions`, backfill `members.title_id = members.role_id`, gán lại `profiles.role_id`, xóa các bản ghi chức danh cũ khỏi `roles`.
- **Migration Contract**: Cập nhật `has_permission` / `has_group_permission` bỏ nhánh cột cũ, rồi `DROP COLUMN members.role_id` và `DROP COLUMN roles.permissions`.

---

## 3. Kiến trúc Frontend (Types, APIs, Hooks & CASL)

- **Permission Catalog (`src/types/permission.type.ts`)**: Định nghĩa `PERMISSION_CATALOG` (6 quyền: 3 quyền `group`, 3 quyền `global`), xuất `PermissionKey`, `PermissionScope`, `ALL_PERMISSION_KEYS`, `GROUP_PERMISSION_KEYS`, `TMembership`.
- **Types & Query Keys**: Thêm `src/types/member-title.type.ts`, cập nhật `role.type.ts`, `player.type.ts`, `profile.type.ts`, bổ sung `EQueryKey.MEMBER_TITLES` và `EQueryKey.MEMBERSHIPS`.
- **Supabase APIs & Hooks**:
  - `MemberTitleApi` + `use-query-member-title.ts`
  - `RoleApi` + `use-query-role.ts` (join `role_permissions`)
  - `ProfileApi` + `use-query-profile.ts` (`fetchMemberships`, `linkMember`)
  - `GroupApi` + `use-query-group.ts` (dùng `title_id`, `profile_id`)
- **CASL (`src/auth/casl/ability.ts`)**:
  - Hỗ trợ 2 subject: `'App'` (toàn hệ thống) và `'Group'` (`subject('Group', { id })` theo từng nhóm).
  - `isAdmin` → toàn quyền trên `'App'` và `'Group'`.
  - `rolePermissionKeys` → cấp quyền trên cả `'App'` và mọi `'Group'`.
  - `memberships` → cấp `titlePermissionKeys` trên `'Group'` có `{ id: groupId }`.
  - `PermissionGuard` hỗ trợ thêm `scope="anyGroup"` cho các route dùng chung như `/calculator` và `/settings/groups`.

---

## 4. Giao diện & Routes (`/settings/*`, `/calculator`, `/history`)

- **Sidebar (`AppSidebar.tsx`)**: Thêm mục **Chức danh** (`/settings/titles`) và đổi nhãn `/settings/roles` thành **Phân quyền** (cùng khóa bởi `role:manage`).
- **Shared Settings UI**: Tách `SettingsColorIconPicker.tsx` dùng chung cho form Chức danh và Phân quyền.
- **`/settings/titles`**: CRUD chức danh (`SettingsTitleForm`, `SettingsTitleRow`, `use-titles-page.ts`, `title.schema.ts`), chỉ cho chọn các quyền `scope === 'group'`, cảnh báo số thành viên đang gắn chức danh khi xóa.
- **`/settings/roles` ("Phân quyền")**: CRUD vai trò hệ thống (`SettingsRoleForm`, `SettingsRoleRow`), gom nhóm checkbox theo phạm vi nhóm / toàn hệ thống, khóa card `is_admin = true`, hiển thị số tài khoản đang dùng vai trò.
- **`/settings/accounts`**: Hiển thị danh sách liên kết nhóm/thành viên trên từng tài khoản; Admin có thể thêm/gỡ liên kết qua `SettingsAccountLinkForm` (chặn trùng 1 tài khoản ↔ 1 nhóm).
- **`/settings/groups` & `/settings/groups/[id]`**: Nút tạo nhóm chỉ hiện với `isAdmin`; sửa/xóa nhóm và quản lý thành viên kiểm tra `ability.can('group:manage', subject('Group', { id }))`; thành viên chọn `title_id` và hiển thị email tài khoản liên kết (chỉ đọc).
- **`/calculator` & `/history`**:
  - Calculator lọc danh sách nhóm theo `ability.can('session:write', subject('Group', { id }))`, lấy badge từ `member_titles` và snapshot vào `session_players`.
  - History kiểm tra quyền `payment:mark` / `session:write` trên `subject('Group', { id: session.group_id })`.
