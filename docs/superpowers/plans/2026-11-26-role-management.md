# Role Management & RBAC Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Chuyển hệ thống vai trò (`role`) từ check constraint cứng trên `members` sang bảng danh mục `roles` dùng chung toàn hệ thống kèm bộ quyền hạn (`permissions`), màn hình quản trị `/settings/roles`, và cập nhật toàn bộ màn hình liên quan (Thành viên nhóm, Tính tiền, Lịch sử).

**Architecture:** Chuẩn hóa bảng `public.roles` trong Postgres với `role_id` khóa ngoại (`ON DELETE SET NULL`) trên `public.members`, giữ `session_players.role` + `role_color` dạng snapshot để bảo toàn lịch sử buổi chơi. Tầng app dùng `RoleApi` + `useQueryRoles` (TanStack Query), render badge động qua `RoleBadge`, và quản trị tại `/settings/roles`.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, shadcn/ui (`@base-ui/react`), Supabase (Postgres + RPC + RLS), TanStack Query v5, React Hook Form + Zod.

**Spec:** [docs/superpowers/specs/2026-11-26-role-management-design.md](../specs/2026-11-26-role-management-design.md)

## Global Constraints

- Role dùng chung toàn hệ thống (Global), mỗi thành viên giữ tối đa 1 Role (`role_id` nullable).
- Chưa làm Auth/Login ở giai đoạn này; Admin mặc định có toàn quyền thao tác.
- Mọi bảng DB đều có `created_at` và `updated_at` kèm trigger `set_updated_at` (`moddatetime`); xóa cứng (không `deleted_at`).
- App types dùng trực tiếp row database (`snake_case`, `null` cho rỗng); không viết mapper đổi tên field.
- Không sửa trực tiếp các file trong `src/components/ui/`.
- Component trong `src/app/` đặt prefix theo màn hình (`SettingsRole*`); file hook dùng `kebab-case`.
- Kiểm tra cuối cùng bắt buộc: `pnpm format && pnpm lint && npx next typegen && npx tsc --noEmit -p .`.

## Review Focus

- Xóa một Role đang được gán cho thành viên: `members.role_id` tự động về `null` (`ON DELETE SET NULL`), UI invalidate cả `EQueryKey.GROUPS` để thành viên không còn hiển thị badge lỗi.
- Lưu nhóm (`save_group`) khi thành viên có `role_id = null` (hoặc `''` từ `<select>`): chuyển `''` → `null` trước khi gọi RPC, không làm gãy `is distinct from` trong Postgres.
- Buổi chơi lịch sử cũ (`session_players.role` chứa `'LEADER'` / `'VICE_LEADER'` hoặc tên Role đã bị xóa/đổi tên): `RoleBadge` hiển thị được cả dữ liệu snapshot tên/màu mới lẫn dữ liệu cũ.
- Trùng tên Role (không phân biệt hoa thường/khoảng trắng): form báo lỗi rõ ràng thay vì tạo 2 role trùng tên.
- Role không chọn quyền nào (`permissions = []`): lưu và hiển thị hợp lệ, không lỗi Zod hoặc Postgres `text[]`.

---

### Task 1: Supabase Migration & Database Types

**Files:**
- Create: `supabase/migrations/<timestamp>_roles_management.sql`
- Regenerate: `src/libs/supabase/types/database.type.ts`

**Interfaces:**
- Produces:
  - Table `public.roles` (`id`, `name`, `description`, `color`, `permissions`, `position`, `created_at`, `updated_at`)
  - Column `public.members.role_id` (`text null references public.roles(id) on delete set null`)
  - Column `public.session_players.role_color` (`text null`), dropped `members_role_check` and `session_players_role_check`
  - Updated RPC `public.save_group(p_group jsonb, p_members jsonb)` reading `role_id`

- [ ] **Step 1: Tạo file migration mới bằng Supabase CLI**
  Run: `npx supabase migration new roles_management`
- [ ] **Step 2: Viết SQL migration**
  Nội dung SQL thực hiện theo đúng thứ tự:
  1. Tạo bảng `public.roles` (`id text primary key default gen_random_uuid()::text`, `name text not null`, `description text`, `color text not null default 'slate'`, `permissions text[] not null default '{}'::text[]`, `position integer not null default 0`, `created_at`, `updated_at`), bật RLS + policy `public read` / `public write`, gắn trigger `set_updated_at`, grant quyền cho `anon` / `authenticated` / `service_role`.
  2. Seed 2 role mặc định (`Trưởng nhóm`, `Phó nhóm`) với ID cố định hoặc UUID sinh sẵn, màu `amber` và `violet`, kèm danh sách quyền phù hợp.
  3. Thêm `members.role_id text references public.roles(id) on delete set null`, tạo index `members_role_id_idx` trên `members(role_id)`, migrate dữ liệu `LEADER` / `VICE_LEADER` sang `role_id`, xóa constraint `members_role_check` và cột `members.role`.
  4. Bỏ `session_players_role_check`, thêm `session_players.role_color text`, migrate `'LEADER'` → `'Trưởng nhóm'` (`role_color = 'amber'`), `'VICE_LEADER'` → `'Phó nhóm'` (`role_color = 'violet'`).
  5. Cập nhật `public.save_group(p_group jsonb, p_members jsonb)` để đọc/upsert `nullif(e ->> 'role_id', '')` vào `members.role_id`.
- [ ] **Step 3: Áp dụng migration & sinh lại TypeScript types**
  Run: `npx supabase migration up && pnpm db:types:local`
  Expected: Migration áp dụng thành công, `src/libs/supabase/types/database.type.ts` có bảng `roles`, `members.role_id`, `session_players.role_color`.

---

### Task 2: Domain Types, API & TanStack Query Hooks

**Files:**
- Create: `src/types/role.type.ts`
- Modify: `src/types/player.type.ts`
- Modify: `src/types/session.type.ts`
- Modify: `src/enums/query-key.enum.ts`
- Create: `src/libs/supabase/api/role.api.ts`
- Modify: `src/libs/supabase/api/group.api.ts`
- Create: `src/hooks/use-query-roles.ts`

**Interfaces:**
- Produces:
  - `RoleColor`, `PermissionKey`, `TRole`, `TRoleSave`, `ROLE_COLORS`, `PERMISSION_CATALOG` in `src/types/role.type.ts`
  - `TMember` with `role_id: string | null`, `TParticipant` with `role: string | null` & `role_color: RoleColor | null`
  - `EQueryKey.ROLES`
  - `RoleApi.fetchAll()`, `RoleApi.save(role: TRoleSave)`, `RoleApi.delete(id: string)`
  - `useQueryRoles()`, `useSaveRoleMutation()`, `useDeleteRoleMutation()`

- [ ] **Step 1: Tạo `src/types/role.type.ts`**
  Định nghĩa `RoleColor` (`'amber' | 'violet' | 'emerald' | 'sky' | 'rose' | 'slate'`), `PermissionKey` (`'session:write' | 'payment:mark' | 'group:manage' | 'court:manage' | 'shuttlecock:manage' | 'role:manage'`), hằng `ROLE_COLORS` (nhãn + class badge Tailwind), hằng `PERMISSION_CATALOG` (mã quyền + nhãn + mô tả), `TRole`, `TRoleSave`.
- [ ] **Step 2: Cập nhật `src/types/player.type.ts` & `src/types/session.type.ts`**
  - `TMember`: bỏ `MemberRole`, dùng `role_id: string | null`.
  - `TMemberDraft`: `Pick<TMember, 'id' | 'name' | 'gender' | 'role_id'>`.
  - `TParticipant` & `TSessionPlayer`: `role: string | null` (snapshot tên role), `role_color: RoleColor | null`.
- [ ] **Step 3: Thêm `EQueryKey.ROLES`, tạo `RoleApi` & `use-query-roles.ts`**
  - `RoleApi` kế thừa `SupabaseClientApi`, sắp theo `position` asc, `created_at` asc.
  - `useSaveRoleMutation` & `useDeleteRoleMutation` invalidate `[EQueryKey.ROLES]` và `[EQueryKey.GROUPS]`.
- [ ] **Step 4: Kiểm tra typecheck phần data layer**
  Run: `npx tsc --noEmit -p .` (kiểm tra lỗi còn lại chỉ là ở UI cũ đang dùng `member.role`).

---

### Task 3: Dynamic `RoleBadge` Component

**Files:**
- Modify: `src/components/common/RoleBadge.tsx`

**Interfaces:**
- Produces: `RoleBadge({ name, color, role, className })` hỗ trợ truyền `name` + `color` (ưu tiên) và fallback tương thích ngược nếu `role` là chuỗi `'LEADER'` / `'VICE_LEADER'` hoặc tên role cũ.

- [ ] **Step 1: Cập nhật `src/components/common/RoleBadge.tsx`**
  - Dùng bảng màu `ROLE_COLORS` từ `src/types/role.type.ts` để render badge theo `color`.
  - Nếu `name` / `role` rỗng → return `null`.
  - Xóa `ROLE_LABELS` cứng sau khi các caller đã chuyển sang dùng `roles` động.

---

### Task 4: Màn hình `/settings/roles` & Điều hướng Sidebar

**Files:**
- Create: `src/app/settings/roles/schemas/role.schema.ts`
- Create: `src/app/settings/roles/hooks/use-roles-page.ts`
- Create: `src/app/settings/roles/components/SettingsRoleForm.tsx`
- Create: `src/app/settings/roles/components/SettingsRoleCard.tsx`
- Create: `src/app/settings/roles/page.tsx`
- Modify: `src/components/layout/AppSidebar.tsx`

**Interfaces:**
- Consumes: `useQueryRoles`, `useSaveRoleMutation`, `useDeleteRoleMutation`, `ROLE_COLORS`, `PERMISSION_CATALOG`
- Produces: Route `/settings/roles` hoàn chỉnh CRUD Role + cấu hình màu & quyền hạn.

- [ ] **Step 1: Tạo `role.schema.ts` (`roleFormSchema`, `RoleFormValues`)**
  Validate `name` không rỗng, `description` optional, `color` enum `ROLE_COLORS`, `permissions` array `PermissionKey[]` (mặc định `[]`).
- [ ] **Step 2: Tạo `use-roles-page.ts`**
  Quản lý danh sách roles, kiểm tra trùng tên (case-insensitive), state sửa inline, confirm dialog khi xóa Role (cảnh báo thành viên đang giữ Role sẽ trở thành Thành viên thường), toast thông báo thành công/lỗi.
- [ ] **Step 3: Tạo `SettingsRoleForm.tsx` & `SettingsRoleCard.tsx`**
  - `SettingsRoleForm`: input Tên vai trò, Mô tả ngắn, bộ chọn màu trực quan (các nút tròn/pill xem trước badge), danh sách checkbox các quyền theo `PERMISSION_CATALOG`.
  - `SettingsRoleCard`: hiển thị badge màu của Role, mô tả, danh sách badge quyền hạn đã chọn, nút Sửa / Xóa.
- [ ] **Step 4: Tạo `src/app/settings/roles/page.tsx` & thêm link vào `AppSidebar.tsx`**
  - `AppSidebar.tsx`: thêm `SidebarMenuSubItem` **Vai trò** (`/settings/roles`) trong nhóm Cài đặt.

---

### Task 5: Cập nhật Group Roster, Calculator & History + Kiểm tra toàn bộ

**Files:**
- Modify: `src/app/settings/groups/schemas/member.schema.ts`
- Modify: `src/app/settings/groups/components/SettingsGroupMemberForm.tsx`
- Modify: `src/app/settings/groups/components/SettingsGroupRosterManager.tsx`
- Modify: `src/app/settings/groups/hooks/use-group-detail-page.ts`
- Modify: `src/app/calculator/hooks/use-calculator.ts`
- Modify: `src/app/calculator/components/CalculatorParticipantSelector.tsx`
- Modify: `src/app/calculator/components/CalculatorBillSummaryCard.tsx`
- Modify: `src/app/history/components/HistorySessionCard.tsx`

- [ ] **Step 1: Cập nhật Group Member Form & Roster Manager**
  - `memberFormSchema`: đổi `role` sang `role_id: z.string()` ('' đại diện không có role, chuyển thành `null` khi lưu).
  - `SettingsGroupMemberEditForm` (và AddForm nếu cần): dropdown vai trò lấy động từ `useQueryRoles()`.
  - `SettingsGroupRosterManager`: tóm tắt thành viên có vai trò động theo `roles` thay vì hardcode tìm 2 người `'LEADER'` / `'VICE_LEADER'`; truyền `role` name & color vào `RoleBadge`.
- [ ] **Step 2: Cập nhật Calculator & History**
  - `use-calculator.ts`: map `member.role_id` với danh sách `roles` để điền `role: role?.name ?? null` và `role_color: role?.color ?? null` vào `TParticipant` và lưu xuống `session_players`.
  - `CalculatorParticipantSelector`, `CalculatorBillSummaryCard`, `HistorySessionCard`: render `<RoleBadge name={...} color={...} />`.
- [ ] **Step 3: Kiểm tra tổng thể cuối cùng**
  Run: `pnpm format && pnpm lint && npx next typegen && npx tsc --noEmit -p .`
  Expected: 0 errors, 0 warnings, Next.js route types & TypeScript pass sạch.
