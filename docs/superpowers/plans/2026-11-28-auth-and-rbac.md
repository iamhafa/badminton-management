# Auth (Email/Mật khẩu), Hybrid RLS & CASL RBAC Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Triển khai đăng nhập Email/Mật khẩu qua Supabase Auth, bảng `public.profiles` ánh xạ 1-1 `auth.users`, Hybrid RLS (xem công khai, ghi/sửa theo `roles.permissions`), phân quyền UI bằng CASL (`<Can />`), và trang `/login` theo thiết kế Split Court.

**Architecture:** Supabase Auth (`persistSession: true`) đồng bộ session vào `AuthProvider` + `AbilityContext` (`@casl/ability`, `@casl/react`). Tầng Postgres giữ `SELECT` công khai cho dữ liệu CLB, còn toàn bộ thao tác ghi/sửa/xóa kiểm tra qua hàm `public.has_permission(text)`. Trang `/login` chạy độc lập (ẩn Sidebar/Header) theo thiết kế Split Court.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, shadcn/ui, Supabase Auth + Postgres RLS, `@casl/ability`, `@casl/react`, React Hook Form + Zod.

**Spec:** [docs/superpowers/specs/2026-11-28-auth-and-rbac-design.md](../specs/2026-11-28-auth-and-rbac-design.md)

## Global Constraints

- Mô hình Hybrid: khách chưa đăng nhập vẫn xem được `/statistics` và `/history` (`SELECT` công khai); mọi thao tác ghi/sửa/xóa yêu cầu đăng nhập và đủ quyền trong `roles.permissions`.
- Sử dụng `@casl/ability` và `@casl/react` (`<Can />`, `AbilityContext`) để phân quyền UI.
- Không chỉnh sửa thủ công `src/libs/supabase/types/database.type.ts`; đồng bộ qua `pnpm db:sync:prod`.
- Không sửa trực tiếp các file trong `src/components/ui/`.
- File hook dùng `kebab-case`; component trong `src/app/` đặt prefix theo màn hình (`Login*`).
- Kiểm tra cuối cùng bắt buộc: `pnpm format && pnpm lint && npx next typegen && npx tsc --noEmit -p .`.

## Review Focus

- Khách chưa đăng nhập (anon): vào `/statistics`, `/history` không lỗi RLS; không thấy nút Xóa hay Đánh dấu trả tiền trên `HistorySessionCard`, không thấy menu Tính tiền/Cài đặt trên `AppSidebar`.
- Khách truy cập trực tiếp `/calculator` hoặc `/settings/*`: hiện thẻ thông báo yêu cầu đăng nhập/không đủ quyền kèm nút chuyển sang `/login` hoặc `/statistics`.
- Bảo mật cột `profiles.role_id`: user thường không thể tự `UPDATE` `role_id` của chính mình qua PostgREST; chỉ `has_permission('role:manage')` mới cập nhật được `role_id`.
- Trang `/login`: ẩn `AppSidebar` & `HeaderLayout`, form báo lỗi rõ tiếng Việt khi sai email/mật khẩu, tự redirect về `/statistics` sau khi đăng nhập thành công.
- Session hết hạn hoặc đăng xuất: `ability` reset về rỗng ngay lập tức, các nút ghi/menu quản trị biến mất theo thời gian thực.

---

### Task 1: Supabase Migration (`profiles`, `has_permission`, Hybrid RLS) & Sync Types

**Files:**
- Create: `supabase/migrations/20261128161500_auth_profiles_and_rls.sql`
- Sync: `src/libs/supabase/types/database.type.ts` (via `pnpm db:sync:prod`)

**Interfaces:**
- Produces:
  - Table `public.profiles` (`id uuid primary key references auth.users(id) on delete cascade`, `email text not null`, `display_name text`, `role_id text references public.roles(id) on delete set null`, `created_at`, `updated_at`)
  - Trigger `on_auth_user_created` (`public.handle_new_user()`)
  - Function `public.has_permission(p_permission text) returns boolean`
  - Hybrid RLS policies across `courts`, `groups`, `members`, `roles`, `sessions`, `session_players`, `shuttlecocks`, `profiles`

- [ ] **Step 1: Viết migration `supabase/migrations/20261128161500_auth_profiles_and_rls.sql`**
  Bao gồm:
  1. Tạo bảng `public.profiles`, index `profiles_role_id_idx`, trigger `set_updated_at`, bật RLS, grant `select, update` cho `authenticated` (và `all` cho `service_role`).
  2. Tạo function `public.handle_new_user()` (`security definer set search_path = ''`) + trigger `on_auth_user_created` trên `auth.users`.
  3. Tạo function `public.has_permission(p_permission text)` (`stable security definer set search_path = ''`) kiểm tra `auth.uid()` có `p_permission = any(r.permissions)` qua `public.profiles` join `public.roles`.
  4. Xóa các policy `"public write"` cũ và thay bằng policy phân quyền theo từng thao tác (`INSERT`/`UPDATE`/`DELETE`) dùng `public.has_permission(...)` cho `courts`, `groups`, `members`, `roles`, `sessions`, `session_players`, `shuttlecocks`. Giữ nguyên `"public read"` (`SELECT USING (true)`).
  5. Policy cho `public.profiles`: `SELECT` cho chính chủ (`auth.uid() = id`) hoặc `has_permission('role:manage')`; `UPDATE` chỉ cho `has_permission('role:manage')`.
- [ ] **Step 2: Đẩy migration lên Supabase Production & đồng bộ types**
  Run: `pnpm db:sync:prod` (hoặc thông báo user chạy nếu cần xác nhận production).
  Expected: `database.type.ts` có bảng `profiles` và function `has_permission`.

---

### Task 2: Cài đặt CASL, Kích hoạt Auth Client & Xây dựng module `src/auth/`

**Files:**
- Modify: `package.json` (`@casl/ability`, `@casl/react`)
- Modify: `src/libs/supabase/client/supabase.client.ts`
- Create: `src/types/profile.type.ts`
- Create: `src/libs/supabase/api/profile.api.ts`
- Create: `src/auth/casl/ability.ts`
- Create: `src/auth/provider/AuthProvider.tsx`
- Create: `src/auth/hooks/use-auth.ts`
- Create: `src/auth/index.ts`
- Modify: `src/app/layout.tsx`

**Interfaces:**
- Consumes: `PermissionKey`, `TRole` (`src/types/role.type.ts`), `Tables<'profiles'>`
- Produces:
  - `TProfile`, `TProfileWithRole` (`src/types/profile.type.ts`)
  - `ProfileApi` (`src/libs/supabase/api/profile.api.ts`)
  - `AppAbility`, `buildAbilityForPermissions(permissions: PermissionKey[])`, `AbilityContext`, `Can` (`src/auth/casl/ability.ts`)
  - `AuthProvider` (`src/auth/provider/AuthProvider.tsx`)
  - `useAuth()` (`src/auth/hooks/use-auth.ts`) trả về `{ user, profile, role, ability, isAuthenticated, isLoading, signIn, signOut }`

- [ ] **Step 1: Cài đặt `@casl/ability` và `@casl/react`**
  Run: `pnpm add @casl/ability @casl/react`
- [ ] **Step 2: Cập nhật `src/libs/supabase/client/supabase.client.ts`**
  Bật `persistSession: true`, `autoRefreshToken: true`, `detectSessionInUrl: true`, và thêm `public static get auth()` cho `AuthProvider` dùng mà không phá vỡ tính đóng gói `protected static get database()`.
- [ ] **Step 3: Tạo `src/types/profile.type.ts`, `src/libs/supabase/api/profile.api.ts` & `src/auth/casl/ability.ts`**
  - `buildAbilityForPermissions(permissions)` dùng `AbilityBuilder<AppAbility>(createMongoAbility)` đăng ký `can(perm, 'App')` cho mỗi permission.
  - Export `AbilityContext` và `Can = createContextualCan(AbilityContext.Consumer)`.
- [ ] **Step 4: Tạo `src/auth/provider/AuthProvider.tsx`, `src/auth/hooks/use-auth.ts`, `src/auth/index.ts` & gắn vào `src/app/layout.tsx`**
  - Lắng nghe `onAuthStateChange`, fetch `profiles` kèm `roles(*)` qua `ProfileApi`, cung cấp `signIn(email, password)` và `signOut()` kèm invalidate query cache khi đổi user.

---

### Task 3: Giao diện `/login` (Split Court Design) & Layout Shell

**Files:**
- Create: `src/app/login/schemas/login.schema.ts`
- Create: `src/app/login/hooks/use-login-page.ts`
- Create: `src/app/login/components/LoginCourtPanel.tsx`
- Create: `src/app/login/page.tsx`
- Create: `src/components/layout/AppShell.tsx` (hoặc cập nhật `layout.tsx` / `AppSidebar.tsx` / `HeaderLayout.tsx` để ẩn shell khi `pathname === '/login'`)

**Interfaces:**
- Consumes: `useAuth()` (`signIn`, `isAuthenticated`, `isLoading`)
- Produces: Route `/login` độc lập không hiện Sidebar/Header, thiết kế Split Court với vạch sân SVG `#0a6c44`, form Email + Mật khẩu (có nút hiện/ẩn mật khẩu), link quay về `/statistics`.

- [ ] **Step 1: Tạo `login.schema.ts` & `use-login-page.ts`**
  Validate `email` (định dạng email hợp lệ), `password` (không rỗng), gọi `signIn`, chuyển hướng `/statistics` khi thành công, map lỗi Supabase sang thông báo tiếng Việt thân thiện (*"Email hoặc mật khẩu không đúng"*).
- [ ] **Step 2: Tạo `LoginCourtPanel.tsx` & `src/app/login/page.tsx`**
  Thiết kế Split Court 2 cột trên desktop + banner gọn trên mobile theo đúng bảng màu `#0a6c44` / `#075334` / `#f6c343` / `#f0f4f8` trong spec.
- [ ] **Step 3: Ẩn `AppSidebar` & `HeaderLayout` tại `/login`**
  Tạo `AppShell.tsx` (Client Component kiểm tra `usePathname() === '/login'`) để render trực tiếp `{children}` ở `/login` và bọc `SidebarProvider + AppSidebar + HeaderLayout` ở các route còn lại.

---

### Task 4: Phân quyền UI bằng CASL `<Can />`, Sidebar Account & Route Guards

**Files:**
- Create: `src/auth/components/PermissionGuard.tsx`
- Modify: `src/auth/index.ts`
- Modify: `src/components/layout/AppSidebar.tsx`
- Modify: `src/app/history/components/HistorySessionCard.tsx`
- Modify: `src/app/calculator/page.tsx`
- Modify: `src/app/settings/groups/page.tsx`, `src/app/settings/groups/[id]/page.tsx`
- Modify: `src/app/settings/courts/page.tsx`
- Modify: `src/app/settings/shuttlecocks/page.tsx`
- Modify: `src/app/settings/roles/page.tsx`

**Interfaces:**
- Consumes: `Can`, `useAuth()`, `PermissionGuard` (`@/auth`), `RoleBadge`
- Produces: Sidebar ẩn/hiện menu theo quyền + khối Tài khoản ở footer; `HistorySessionCard` dùng `<Can />` ẩn nút Xóa & khóa nút thanh toán; các trang ghi/cài đặt dùng `<PermissionGuard permission="...">` chặn truy cập trực tiếp.

- [ ] **Step 1: Tạo `src/auth/components/PermissionGuard.tsx`**
  Hiển thị trạng thái chờ khi `isLoading`, render `children` nếu `ability.can(permission, 'App')`, ngược lại hiển thị thẻ thông báo rõ ràng kèm nút *Đăng nhập* (`/login`) hoặc *Về trang Thống kê* (`/statistics`).
- [ ] **Step 2: Cập nhật `AppSidebar.tsx`**
  - Dùng `<Can I="session:write" a="App">` bọc mục *Tính tiền buổi chơi*.
  - Dùng `<Can I="..." a="App">` bọc từng mục trong nhóm *Cài đặt* (ẩn luôn cả nhóm *Cài đặt* nếu user không có quyền cài đặt nào).
  - Bổ sung khối **Tài khoản** ở `SidebarFooter`: hiện nút *Đăng nhập quản trị* (`/login`) khi chưa đăng nhập, hoặc tên/email + `<RoleBadge>` + nút *Đăng xuất* khi đã đăng nhập.
- [ ] **Step 3: Gắn `<Can />` vào `HistorySessionCard.tsx` & `<PermissionGuard />` vào các route ghi/cài đặt**
  - `HistorySessionCard`: bọc nút xóa bằng `<Can I="session:write" a="App">`; truyền `disabled` / chế độ chỉ đọc cho `HistoryPaymentControl` khi `!ability.can('payment:mark', 'App')`.
  - Bọc `/calculator`, `/settings/groups`, `/settings/groups/[id]`, `/settings/courts`, `/settings/shuttlecocks`, `/settings/roles` bằng `<PermissionGuard>`.
- [ ] **Step 4: Kiểm tra toàn bộ dự án**
  Run: `pnpm format && pnpm lint && npx next typegen && npx tsc --noEmit -p .`
  Expected: 0 errors, 0 warnings.
