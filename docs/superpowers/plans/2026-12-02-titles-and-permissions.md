# Titles, System Roles & Group-Scoped Permissions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tách bảng `roles` thành **Chức danh (`member_titles`)** và **Phân quyền hệ thống (`roles`)**, bổ sung liên kết `members.profile_id`, phân quyền theo từng nhóm ở cả Postgres RLS và CASL (`'App'` & `'Group'`), cùng các màn hình `/settings/titles`, `/settings/roles`, `/settings/accounts`.

**Architecture:** Áp dụng chiến lược **Expand / Contract** ở tầng Supabase Postgres (`member_titles`, `title_permissions`, `role_permissions`, `members.title_id`, `members.profile_id`, `has_permission`, `has_group_permission`) kết hợp script chuyển dữ liệu thủ công ở giữa để không gián đoạn dữ liệu đang chạy. Phía frontend dùng `PERMISSION_CATALOG` trong TypeScript (không tạo bảng `permissions`), Supabase class APIs + TanStack Query hooks, và CASL `MongoAbility` với 2 subject `'App'` và `'Group'`.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, shadcn/ui, Supabase Postgres + Auth + RLS, TanStack Query, `@casl/ability`, `@casl/react`, React Hook Form + Zod, Lodash.

**Spec:** [docs/superpowers/specs/2026-12-02-titles-and-permissions-design.md](../specs/2026-12-02-titles-and-permissions-design.md)

## Global Constraints

- Migration SQL chỉ chứa DDL (tạo bảng, cột, index, trigger, function, RLS policy); không nhúng `INSERT`/`UPDATE`/`DELETE` dữ liệu nghiệp vụ.
- Không tạo bảng `permissions` trong DB; 6 khóa quyền sống tại `PERMISSION_CATALOG` (`src/types/permission.type.ts`) và 2 `CHECK` constraint (`title_permissions_permission_key_check`, `role_permissions_permission_key_check`).
- Không sửa thủ công `src/libs/supabase/types/database.type.ts`; luôn generate bằng `pnpm db:types:local` hoặc `pnpm db:types:prod`.
- Không sửa trực tiếp các file trong `src/components/ui/`.
- Tuân thủ quy ước colocation & naming trong `AGENTS.md`: route không import chéo route, pure helpers đặt trong `utils/` (`*.util.ts`), ưu tiên `lodash` named imports (`isNull`, `isEmpty`, ...).
- Kiểm tra tĩnh cuối cùng: `npx next typegen && npx tsc --noEmit -p .`, `pnpm lint`, `npx oxfmt --check "src/**/*.{ts,tsx,json}"`.

## Review Focus

- `title_permissions` chỉ chấp nhận 3 quyền phạm vi nhóm (`group:manage`, `session:write`, `payment:mark`) — mọi quyền hệ thống (`court:manage`, `shuttlecock:manage`, `role:manage`) phải bị `CHECK` constraint từ chối (`23514`).
- Cô lập quyền theo nhóm: tài khoản có `group:manage` hoặc `session:write` ở Nhóm A tuyệt đối không sửa được Nhóm B hay tạo nhóm mới; chỉ `is_admin` mới tạo được nhóm mới và sửa `members.profile_id`.
- Ràng buộc 1 tài khoản tối đa 1 thành viên trong mỗi nhóm (`members_one_profile_per_group_idx`, mã lỗi `23505`) và trigger `guard_member_profile_link` chặn user thường tự gán `profile_id`.
- Khách chưa đăng nhập (`anon`) vẫn đọc (`SELECT`) được dữ liệu công khai trên `/statistic` và `/history`, và `has_permission` / `has_group_permission` trả `false` khi `auth.uid()` là `null`.
- Toàn bộ giao diện `/settings/titles`, `/settings/roles`, `/settings/accounts`, `/settings/groups`, `/calculator`, `/history` hiển thị chuẩn không tràn ngang ở `375px` và `1280px`, không có lỗi console.

---

### Task 1: Migration Expand (`member_titles`, `title_permissions`, `role_permissions`, `members` & RLS)

**Files:**
- Modify: `supabase/migrations/20261202080032_admin_role_and_account_guards.sql` (gỡ seed data `INSERT` nếu có)
- Create: `supabase/migrations/<timestamp>_titles_and_permissions_expand.sql`
- Sync: `src/libs/supabase/types/database.type.ts`

**Interfaces:**
- Produces:
  - Tables: `member_titles`, `title_permissions`, `role_permissions`
  - Columns on `members`: `title_id text`, `profile_id uuid` + `members_one_profile_per_group_idx`
  - Functions: `has_permission(text)`, `has_group_permission(text, text)`, `guard_member_profile_link()`, updated `save_group(jsonb, jsonb)`

- [x] **Step 1: Tạo migration Expand**
  Tạo file migration mới với `npx supabase migration new titles_and_permissions_expand`.
- [x] **Step 2: Viết DDL bảng, cột, constraints, functions, triggers và RLS**
  1. Tạo `member_titles`, `title_permissions` (check 3 quyền nhóm), `role_permissions` (check 6 quyền), bật RLS (`SELECT` công khai, ghi theo `has_permission('role:manage')`), grant quyền.
  2. Thêm `members.title_id` và `members.profile_id` + index `members_title_id_idx` và `members_one_profile_per_group_idx`.
  3. Cập nhật `has_permission` (hỗ trợ cả `role_permissions` mới và `roles.permissions` cũ) và tạo `has_group_permission` (hỗ trợ cả `title_permissions` mới và `members.role_id` cũ).
  4. Cập nhật RLS trên `groups`, `members`, `sessions`, `session_players`, `roles` dùng `has_group_permission` / `is_admin`.
  5. Thêm trigger `guard_member_profile_link` trên `members` và cập nhật RPC `save_group` dùng `title_id`.
- [x] **Step 3: Áp dụng migration local & generate types**
  Run: `pnpm db:sync:local`
  Expected: Migration thành công và `database.type.ts` cập nhật đầy đủ bảng/hàm mới.

---

### Task 2: Script chuyển dữ liệu thủ công & Migration Contract

**Files:**
- Create: Script SQL chuyển dữ liệu thủ công (idempotent, chạy trên SQL Editor giữa Expand và Contract)
- Create: `supabase/migrations/<timestamp>_titles_and_permissions_contract.sql`
- Sync: `src/libs/supabase/types/database.type.ts`

**Interfaces:**
- Produces:
  - Dữ liệu `member_titles`, `title_permissions`, `members.title_id`, `roles` (`admin`, `manager`) đồng bộ sạch sẽ
  - Migration Contract gỡ bỏ cột chuyển tiếp `members.role_id` và `roles.permissions`

- [x] **Step 1: Chuẩn bị & chạy kiểm thử script chuyển dữ liệu trên local**
  Copy `roles` (`is_admin = false`) sang `member_titles` và `title_permissions`, backfill `members.title_id`, seed `admin` / `manager`, xóa các dòng chức danh cũ khỏi `roles`, chạy truy vấn kiểm tra (`members_missing_title = 0`, `profiles_dangling_role = 0`).
- [x] **Step 2: Viết migration Contract**
  Tạo migration `titles_and_permissions_contract`: cập nhật `has_permission` & `has_group_permission` bỏ nhánh cột cũ, rồi `ALTER TABLE members DROP COLUMN role_id` và `ALTER TABLE roles DROP COLUMN permissions`.
- [x] **Step 3: Áp dụng Contract & đồng bộ types**
  Run: `pnpm db:sync:local`
  Expected: Không còn cột `members.role_id` và `roles.permissions` trong `database.type.ts`.

---

### Task 3: Domain Types, Permission Catalog, Query Keys & Supabase APIs

**Files:**
- Modify: `src/types/permission.type.ts`, `src/types/role.type.ts`, `src/types/player.type.ts`, `src/types/profile.type.ts`
- Create: `src/types/member-title.type.ts`
- Modify: `src/enum/query-key.enum.ts`
- Create: `src/libs/supabase/api/member-title.api.ts`
- Modify: `src/libs/supabase/api/role.api.ts`, `src/libs/supabase/api/profile.api.ts`, `src/libs/supabase/api/group.api.ts`

**Interfaces:**
- Produces:
  - `PERMISSION_CATALOG`, `PermissionKey`, `PermissionScope`, `ALL_PERMISSION_KEYS`, `GROUP_PERMISSION_KEYS`, `TMembership` (`src/types/permission.type.ts`)
  - `TMemberTitle`, `TMemberTitleSave` (`src/types/member-title.type.ts`)
  - `MemberTitleApi`, updated `RoleApi`, `ProfileApi`, `GroupApi`
  - `EQueryKey.MEMBER_TITLES`, `EQueryKey.MEMBERSHIPS`

- [x] **Step 1: Cập nhật types & `PERMISSION_CATALOG`**
  Định nghĩa `PERMISSION_CATALOG` (3 `group`, 3 `global`), tạo `member-title.type.ts`, cập nhật `role.type.ts`, `player.type.ts`, `profile.type.ts`, `query-key.enum.ts`.
- [x] **Step 2: Viết `MemberTitleApi` và cập nhật `RoleApi`, `ProfileApi`, `GroupApi`**
  Join `title_permissions` / `role_permissions` ở `fetchAll` / `fetchByUserId`, thêm `savePermissions`, `fetchMemberships`, `linkMember`, và chuyển `GroupApi` sang `title_id` + `profile_id`.
- [x] **Step 3: Kiểm tra TypeScript**
  Run: `npx tsc --noEmit -p .`
  Expected: Không còn lỗi type ở tầng types & API.

---

### Task 4: TanStack Query Hooks & CASL Group-Scoped Auth

**Files:**
- Create: `src/hook/use-query-member-title.ts`
- Modify: `src/hook/use-query-role.ts`, `src/hook/use-query-profile.ts`, `src/hook/use-query-group.ts`
- Modify: `src/auth/casl/ability.ts`, `src/auth/provider/AuthProvider.tsx`, `src/auth/hook/use-auth.ts`, `src/auth/guard/PermissionGuard.tsx`, `src/auth/index.ts`

**Interfaces:**
- Consumes: `MemberTitleApi`, `RoleApi`, `ProfileApi`, `GroupApi`, `PERMISSION_CATALOG`
- Produces:
  - `useQueryMemberTitles`, `useMutateSaveMemberTitle`, `useMutateSaveTitlePermissions`, `useMutateDeleteMemberTitle`
  - `useMutateSaveRolePermissions`, `useQueryMemberships`, `useMutateLinkMember`
  - `AppAbility` (subjects `'App'` & `'Group'`), `buildAbility(input: AbilityInput)`, `PermissionGuard` (`scope?: 'app' | 'anyGroup'`)

- [x] **Step 1: Cài đặt hooks TanStack Query cho `member_titles`, `roles`, `profiles`**
  Đảm bảo invalidate đúng `EQueryKey` khi lưu/xóa chức danh, phân quyền hoặc liên kết thành viên.
- [x] **Step 2: Nâng cấp `src/auth/` hỗ trợ CASL `'App'` và `'Group'`**
  Cập nhật `buildAbility` xử lý `isAdmin`, `rolePermissionKeys`, và `memberships`; cập nhật `AuthProvider` tải `memberships` theo `user.id`; hỗ trợ `scope="anyGroup"` trong `PermissionGuard`.
- [x] **Step 3: Kiểm tra TypeScript**
  Run: `npx tsc --noEmit -p .`

---

### Task 5: Shared Picker, Sidebar & Màn hình `/settings/titles` ("Chức danh")

**Files:**
- Create: `src/components/settings/SettingsColorIconPicker.tsx`
- Modify: `src/components/layout/AppSidebar.tsx`
- Create: `src/app/settings/titles/layout.tsx`, `page.tsx`, `schema/title.schema.ts`, `utils/draft.util.ts`, `hook/use-titles-page.ts`, `components/SettingsTitleForm.tsx`, `components/SettingsTitleRow.tsx`

**Interfaces:**
- Consumes: `useQueryMemberTitles`, `useQueryGroups`, `PERMISSION_CATALOG`, `SettingsColorIconPicker`, `SettingsList*`
- Produces: Route `/settings/titles` được bảo vệ bởi `role:manage`

- [x] **Step 1: Tách `SettingsColorIconPicker.tsx` và cập nhật `AppSidebar.tsx`**
  Thêm mục `/settings/titles` ("Chức danh") và đổi nhãn `/settings/roles` thành "Phân quyền".
- [x] **Step 2: Xây dựng route `/settings/titles`**
  Tạo schema, pure utils (`draft.util.ts`), hook `use-titles-page.ts`, `SettingsTitleForm` (chỉ hiển thị checkbox quyền `scope === 'group'`), `SettingsTitleRow`, `layout.tsx` và `page.tsx`. Khi xóa chức danh, cảnh báo số thành viên đang gắn.

---

### Task 6: Cập nhật `/settings/roles` ("Phân quyền") & `/settings/accounts` (Liên kết thành viên)

**Files:**
- Modify: `src/app/settings/roles/` (`page.tsx`, `hook/use-role-page.ts`, `schema/role.schema.ts`, `utils/draft.util.ts`, `components/SettingsRoleForm.tsx`, `components/SettingsRoleRow.tsx`)
- Modify: `src/app/settings/accounts/` (`page.tsx`, `hook/use-account-page.ts`, `components/SettingsAccountRow.tsx`)
- Create: `src/app/settings/accounts/utils/link.util.ts`, `src/app/settings/accounts/components/SettingsAccountLinkForm.tsx`

**Interfaces:**
- Consumes: `useQueryRoles`, `useMutateSaveRolePermissions`, `useQueryMemberships`, `useMutateLinkMember`, `SettingsColorIconPicker`
- Produces: Màn hình Phân quyền hoàn chỉnh + tính năng Admin liên kết tài khoản với thành viên theo nhóm

- [x] **Step 1: Cập nhật `/settings/roles`**
  Dùng `SettingsColorIconPicker`, gom checkbox quyền theo 2 nhóm (*Phạm vi nhóm* & *Phạm vi toàn hệ thống*), đếm số tài khoản đang gắn vai trò, khóa thẻ `is_admin = true`.
- [x] **Step 2: Cập nhật `/settings/accounts`**
  Thêm `link.util.ts` (`hasDuplicateLink`, lọc thành viên chưa liên kết), `SettingsAccountLinkForm.tsx` (dùng `SettingsInlineForm`), và hiển thị danh sách liên kết + nút `+ Liên kết` / `Gỡ` (chỉ hiện với `isAdmin`) trong `SettingsAccountRow.tsx`.

---

### Task 7: Cập nhật `/settings/groups`, `/calculator`, `/history` & Tài liệu

**Files:**
- Modify: `src/app/settings/groups/` (`layout.tsx`, `page.tsx`, `[id]/page.tsx`, `hook/use-groups-page.ts`, `hook/use-group-detail-page.ts`, `schema/member.schema.ts`, `utils/draft.util.ts`, `utils/delete-group.util.ts`, `components/SettingsGroupRow.tsx`, `components/SettingsGroupDetailHeader.tsx`, `components/SettingsGroupMemberForm.tsx`, `components/SettingsGroupMemberRow.tsx`)
- Modify: `src/app/calculator/` (`layout.tsx`, `page.tsx`, `hook/use-calculator.ts`, `utils/prepayer.util.ts`, `components/CalculatorParticipantSelector.tsx`, `components/CalculatorPrepayerPicker.tsx`)
- Modify: `src/app/history/` (`page.tsx`, `hook/use-history-page.ts`, `components/HistorySessionCard.tsx`, `components/HistoryPaymentControl.tsx`, `components/HistoryPrepayerEditor.tsx`)
- Modify: `AGENTS.md`, `.agents/ARCHITECTURE.md`

- [x] **Step 1: Cập nhật `/settings/groups` & `[id]`**
  Chuyển `role_id` → `title_id`, hiển thị email liên kết (chỉ đọc), ẩn nút "Tạo nhóm" với non-admin, và kiểm tra `ability.can('group:manage', subject('Group', { id }))`.
- [x] **Step 2: Cập nhật `/calculator` & `/history`**
  Calculator lọc nhóm theo `ability.can('session:write', subject('Group', { id }))`, lấy badge từ `member_titles` và snapshot vào `session_players`. History kiểm tra quyền `payment:mark` / `session:write` trên `subject('Group', { id: session.group_id })`.
- [x] **Step 3: Cập nhật `AGENTS.md` và `.agents/ARCHITECTURE.md`**
  Ghi nhận mô hình bảng mới, `PERMISSION_CATALOG` + SQL `CHECK`, `has_group_permission`, CASL `'App'`/`'Group'`, và route `/settings/titles` & `/settings/roles`.

---

### Task 8: Kiểm tra toàn diện (Static, SQL RLS & Playwright E2E)

- [x] **Step 1: Chạy kiểm tra tĩnh**
  Run: `npx next typegen && npx tsc --noEmit -p . && pnpm lint && npx oxfmt --check "src/**/*.{ts,tsx,json}"`
  Expected: 0 errors, 0 warnings.
- [x] **Step 2: Kiểm tra SQL RLS & Constraints trên Local DB**
  Chạy test transaction (`begin; ... rollback;`) qua `psql` xác nhận `title_permissions` check (`23514`), `has_permission`/`has_group_permission`, cô lập quyền giữa nhóm A & nhóm B, `guard_member_profile_link`, và `members_one_profile_per_group_idx` (`23505`).
- [x] **Step 3: Kiểm tra UI & Responsive qua Playwright MCP**
  Kiểm tra các luồng chính tại `375px` và `1280px` (CRUD chức danh, khóa Admin role, liên kết tài khoản, phân quyền theo nhóm ở `/calculator` và `/history`), xác nhận không có lỗi console và không tràn ngang.
