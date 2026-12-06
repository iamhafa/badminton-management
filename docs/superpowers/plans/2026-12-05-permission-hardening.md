# Permission System Hardening Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix all 12 security, correctness, sync, and test gaps found in the authorization audit across Postgres RLS/triggers/RPCs, Supabase APIs, CASL ability rules, `AuthProvider`, and Settings UI.

**Architecture:** Enforce every permission boundary at the database layer first (column grants, guard triggers, least-privilege `anon` grants, and atomic `SECURITY INVOKER` RPCs), then mirror the exact same rules in CASL `defineAbilityFor` and move `AuthProvider`'s profile/membership state into TanStack Query so UI abilities stay synchronized with mutations and surface network errors instead of silently stripping permissions.

**Tech Stack:** PostgreSQL / Supabase (migrations, RLS, PL/pgSQL triggers & RPCs), Next.js 16 App Router, TypeScript 5.9, `@casl/ability` 7 + `@casl/react` 7, `@tanstack/react-query` 5, Node 25 built-in `node:test` + `node:assert/strict` (zero new dependencies).

**Spec:** Findings #1–#12 from the `/ponytail-audit` authorization audit in this session:
- **#1** `save_group` fails for all non-admin `group:manage` users due to Postgres evaluating `FOR INSERT` RLS on `INSERT ... ON CONFLICT DO UPDATE`.
- **#2** `payment:mark` users can update money/all columns of `session_players` (missing column-level `UPDATE` restriction).
- **#3** Non-admin `role:manage` users can self-escalate or self-lock via `role_permissions` (missing guard trigger & self-role lock).
- **#4** Non-admin `group:manage` users can bypass `guard_member_profile_link` via `DELETE` or `UPDATE OF group_id`, and self-promote via `members.title_id`.
- **#5** Saving roles / member titles + permissions runs multiple non-atomic HTTP calls (partial failures wipe permissions).
- **#6** `AuthProvider` swallows profile fetch errors (making logged-in admins appear permissionless), never refreshes `ability` after query invalidations, and double-fetches on `signIn`.
- **#7** `SessionApi.updatePayments`, `set_default_shuttlecock`, and `*.delete()` ignore RLS 0-row filtering, causing false success toasts.
- **#8** Zero automated tests for CASL or Postgres RLS/triggers.
- **#9** `signOut` uses `invalidateQueries()` instead of clearing private cached `PROFILES` / `MEMBERSHIPS`.
- **#10** Overly broad `GRANT ALL` and `ALTER DEFAULT PRIVILEGES` for `anon`, plus `public read` on internal permission tables (`roles`, `role_permissions`, `member_titles`, `title_permissions`).
- **#11** CASL misses `guard_roles_change` rules (`is_admin` role immutable; own role locked), duplicating 4 manual `role.is_admin` checks in UI.
- **#12** Unused `isAdmin` and `memberships` exposed on `AuthContextValue`.

## Global Constraints

- Follow `AGENTS.md` and `.agents/rules/coding-conventions.md`: prefer named imports from `'lodash'` (`isNil`, `isEmpty`, etc.) for null/empty/type checks.
- Do not edit `src/components/ui/*` or hand-edit `src/libs/supabase/types/database.type.ts` (regenerate via `pnpm db:sync:local`).
- Do not add any new npm dependencies (use Node 25 native `node --test` for TS unit tests and `psql` against local Supabase for SQL RLS tests).
- Never check `isAdmin` directly in route screens; express rules in `defineAbilityFor` (`src/auth/casl/ability.ts`) and read via `useAppAbility()` / `<Can>`.
- Verification gate before completing: `node --test src/auth/casl/ability.test.ts`, SQL RLS test suite, `npx next typegen && npx tsc --noEmit -p .`, `pnpm lint`, `pnpm format:check`.

## Review Focus

1. **Unchanged group fields during member edit (`save_group`):** A non-admin with `group:manage` adds a member without changing `groups.name`, `female_cap`, or `default_court_id` — `save_group` must succeed without triggering `FOR INSERT` RLS or falsely raising `NOT FOUND`. *(Pinned in Task 1 SQL test)*
2. **Deleting a linked member through `save_group`:** A non-admin with `group:manage` omits a member who has `profile_id IS NOT NULL` from `p_members` — `guard_member_profile_link` must reject the `DELETE` and roll back the entire `save_group` transaction. *(Pinned in Task 1 SQL test)*
3. **Empty or duplicate permissions in `save_role` / `save_member_title`:** Passing `'{}'::text[]` clears all permissions; passing duplicate keys succeeds cleanly without PK violation. *(Pinned in Task 1 SQL test)*
4. **Idempotent `set_default_shuttlecock`:** An authorized user setting an already-default shuttlecock as default must succeed, whereas an unauthorized user or missing id must raise an exception. *(Pinned in Task 1 SQL test)*
5. **Cross-session cache & auth race on `signOut` -> `signIn`:** Signing out clears cached `PROFILES`/`MEMBERSHIPS` immediately, and `AuthProvider` never lets a stale fetch overwrite a newly signed-in user or leave a failed profile fetch indistinguishable from "no permissions". *(Pinned in Task 4)*

---

## File Structure

- **Database & SQL tests (Task 1)**
  - Create: `supabase/migrations/<timestamp>_permission_hardening.sql` — All RLS, trigger, grant, and RPC fixes in one migration.
  - Create: `supabase/tests/permissions.test.sql` — Transactional (`BEGIN; ... ROLLBACK;`) Postgres test script asserting every RLS policy, column grant, trigger, and RPC branch across `anon`, non-admin group manager, treasurer, role manager, and admin.
  - Regenerate: `src/libs/supabase/types/database.type.ts` — Generated by `pnpm db:sync:local`.
- **Supabase API & Query Hooks (Task 2)**
  - Modify: `src/libs/supabase/api/role.api.ts`, `member-title.api.ts`, `session.api.ts`, `group.api.ts`, `court.api.ts`, `shuttlecock.api.ts` — Transactional RPC calls + 0-row RLS rejection checks.
  - Modify: `src/hook/use-query-role.ts`, `src/hook/use-query-member-title.ts`, `src/enum/query-key.enum.ts` — Single-mutation atomic saves; remove dead `PERMISSIONS_SAVE` key.
  - Modify: `src/app/settings/role/hook/use-role-page.ts`, `src/app/settings/title/hook/use-titles-page.ts` — Call single atomic save mutation.
- **CASL Ability & Unit Tests (Task 3)**
  - Modify: `src/auth/casl/ability.ts` — Add `roleId?: string` input and `cannot(['update', 'delete'], 'Role', ...)` rules matching `guard_roles_change`.
  - Create: `src/auth/casl/ability.test.ts` — Native `node:test` suite pinning every role/title/subject/guard rule.
- **AuthProvider & PermissionGuard (Task 4)**
  - Modify: `src/auth/provider/AuthProvider.tsx` — TanStack `useQuery` for current user profile & memberships, `profileError`/`retryProfile`, remove private `PROFILES`/`MEMBERSHIPS` cache on `signOut`, drop unused `isAdmin`/`memberships` from context.
  - Modify: `src/auth/guard/PermissionGuard.tsx` — Render network error + retry card when `isAuthenticated && profileError`.
- **Role & Group Member UI Alignment (Task 5)**
  - Modify: `src/app/settings/role/hook/use-role-page.ts`, `src/app/settings/role/page.tsx`, `src/app/settings/role/components/SettingsRoleRow.tsx` — Drive edit/delete locks from CASL (`ability.can` + `relevantRuleFor`) instead of manual `role.is_admin`.
  - Modify: `src/app/settings/group/hook/use-group-detail-page.ts`, `src/app/settings/group/[id]/page.tsx`, `src/app/settings/group/components/SettingsGroupMemberRow.tsx`, `src/app/settings/group/components/SettingsGroupMemberForm.tsx` — Hide delete on linked members for non-admins and disable self `title_id` editing for non-admins.

---

### Task 1: Harden Postgres RLS, Guards, Column Grants & Transactional RPCs

**Files:**
- Create: `supabase/migrations/<timestamp>_permission_hardening.sql` (created with `npx supabase migration new permission_hardening`)
- Create: `supabase/tests/permissions.test.sql`
- Modify (generated): `src/libs/supabase/types/database.type.ts`

**Interfaces:**
- Consumes: Existing schema from `supabase/migrations/20261202155826_core_catalog.sql` .. `20261202155833_rls_policies.sql`.
- Produces:
  - `public.save_group(p_group jsonb, p_members jsonb) returns void` (fixed for non-admin `group:manage`)
  - `public.save_role(p_role jsonb, p_permissions text[]) returns void`
  - `public.save_member_title(p_title jsonb, p_permissions text[]) returns void`
  - `public.set_default_shuttlecock(p_id text) returns void` (raises on `NOT FOUND`)
  - Trigger `guard_role_permissions_change` on `public.role_permissions`
  - Extended triggers `guard_roles_change` on `public.roles` and `guard_member_profile_link` on `public.members`
  - Column-level `UPDATE (paid_method, paid_at)` grant on `public.session_players`
  - Least-privilege `anon` grants and `TO authenticated` read policies on `roles`, `role_permissions`, `member_titles`, `title_permissions`

- [ ] **Step 1: Write the failing SQL RLS & trigger test script (`supabase/tests/permissions.test.sql`)**

Create `supabase/tests/permissions.test.sql` wrapped in `BEGIN; ... ROLLBACK;` with a helper `DO $$ ... $$` block that seeds test fixtures (admin user, `role:manage` user, `group:manage` group-title user on Group 1 & Group 2, `payment:mark`-only treasurer on Group 1, two groups, members, one session + `session_players`, shuttlecocks) as `postgres`, then switches via `SET LOCAL ROLE anon` / `SET LOCAL ROLE authenticated` + `SELECT set_config('request.jwt.claims', json_build_object('sub', <uuid>, 'role', 'authenticated')::text, true)` and asserts every case (raising an exception if any expectation fails):
  1. **#1 (`save_group`):** Non-admin with `group:manage` on Group 1 calls `save_group` to update `groups.name` AND calls `save_group` with unchanged group columns while adding a new member — both MUST succeed; calling `save_group` for a brand-new group ID MUST fail; calling `save_group` for Group 2 (where they lack `group:manage`) MUST fail.
  2. **#2 (`session_players` columns):** Treasurer with only `payment:mark` on Group 1 CAN `UPDATE session_players SET paid_method = 'TRANSFER', paid_at = now()`; attempting `UPDATE session_players SET rounded_payable = 0` MUST fail with `insufficient_privilege`.
  3. **#3 (`role_permissions` & `roles` self-guard):** Non-admin with `role:manage` CAN create/edit/delete *another* non-admin role via `save_role` (including duplicate keys `ARRAY['court:manage','court:manage']` and clearing with `'{}'::text[]`), CANNOT `UPDATE` or `DELETE` their own role, CANNOT `INSERT`/`UPDATE`/`DELETE` `role_permissions` for their own `role_id`, and CANNOT modify `role_permissions` of the `is_admin` role.
  4. **#4 (`members` link & self-title guard):** Non-admin with `group:manage` on Group 1 and Group 2 CANNOT `UPDATE members SET group_id = group2` on a linked member, CANNOT `DELETE` a linked member (directly or by omitting them from `save_group`'s `p_members` — verify rollback preserves group), and CANNOT `UPDATE members SET title_id = <other_title>` on their own linked row (`profile_id = auth.uid()`). Admin CAN do all three.
  5. **#5 (`save_role` / `save_member_title` atomicity):** Calling `save_member_title` with an invalid permission key (e.g. `'role:manage'`) rolls back the entire call so neither `member_titles` nor `title_permissions` changes.
  6. **#7 (`set_default_shuttlecock`):** Authorized `shuttlecock:manage` user calling `set_default_shuttlecock` on an already-default shuttlecock succeeds; unauthorized user or nonexistent ID raises exception.
  7. **#10 (`anon` least privilege):** As `SET LOCAL ROLE anon`, `SELECT` on `roles`, `role_permissions`, `member_titles`, `title_permissions` fails with `insufficient_privilege`; `INSERT`/`UPDATE`/`DELETE` on `sessions` and `EXECUTE` on `save_group` / `save_session` / `set_default_shuttlecock` fail with `insufficient_privilege`; `SELECT` on `sessions`, `session_players`, `groups`, `members`, `courts`, `shuttlecocks` still succeeds.

- [ ] **Step 2: Run the SQL test against local Supabase to verify it fails before migration**

Run:
```bash
psql "$(npx supabase status -o env | awk -F= '/^DB_URL=/{gsub(/"/,"",$2); print $2}')" -v ON_ERROR_STOP=1 -f supabase/tests/permissions.test.sql
```
Expected: FAIL (at test 1: `new row violates row-level security policy for table "groups"`, plus missing `save_role` / `save_member_title`). *(If local Supabase isn't running yet, start it with `pnpm supabase:start` first.)*

- [ ] **Step 3: Create migration `npx supabase migration new permission_hardening`**

Run: `npx supabase migration new permission_hardening`
Implement the migration with these exact changes:
1. **`public.save_group(p_group jsonb, p_members jsonb) returns void`** (`SECURITY INVOKER`):
   - Check `if exists (select 1 from public.groups where id = v_group.id) then`:
     - Verify `if not public.has_group_permission('group:manage', v_group.id) then raise exception 'Không có quyền sửa nhóm này.'; end if;`
     - Run `update public.groups set name = v_group.name, female_cap = coalesce(v_group.female_cap, 50000), default_court_id = v_group.default_court_id where id = v_group.id and (name, female_cap, default_court_id) is distinct from (v_group.name, coalesce(v_group.female_cap, 50000), v_group.default_court_id);`
   - `else`: run `insert into public.groups (id, name, female_cap, default_court_id, created_at) values (...)` (enforces `FOR INSERT` `is_admin()` RLS).
   - Keep the existing `delete from public.members ...` and `insert into public.members ... on conflict (id) do update ...` statements unchanged.
2. **Column-level grants on `public.session_players`:**
   - `REVOKE UPDATE ON TABLE public.session_players FROM authenticated, anon;`
   - `GRANT UPDATE (paid_method, paid_at) ON TABLE public.session_players TO authenticated;`
3. **`public.guard_roles_change()`** (replace function):
   - Keep `auth.uid() is null` bypass and `is_admin` checks.
   - On `UPDATE` (in addition to `DELETE`): if `not public.is_admin()` and `exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role_id = old.id)` -> `raise exception 'Không thể sửa vai trò mà bạn đang giữ.' using hint = 'self_role_locked';`.
4. **`public.guard_role_permissions_change()`** + trigger `BEFORE INSERT OR UPDATE OR DELETE ON public.role_permissions` (`SECURITY DEFINER SET search_path = ''`):
   - If `(select auth.uid()) is null` -> return `old` (on `DELETE`) or `new`.
   - Let `v_role_id := coalesce(new.role_id, old.role_id);`.
   - If `exists (select 1 from public.roles r where r.id = v_role_id and r.is_admin)` -> `raise exception 'Không thể sửa quyền của vai trò hệ thống.' using hint = 'system_role_locked';`.
   - If `not public.is_admin()` and `exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role_id = v_role_id)` -> `raise exception 'Không thể sửa quyền của vai trò mà bạn đang giữ.' using hint = 'self_role_permissions_locked';`.
5. **`public.guard_member_profile_link()`** (replace function + recreate trigger as `BEFORE INSERT OR UPDATE OR DELETE ON public.members`):
   - If `(select auth.uid()) is null` -> return `old` (on `DELETE`) or `new`.
   - If `tg_op = 'DELETE'`: if `old.profile_id is not null and not public.is_admin()` -> `raise exception 'Chỉ quản trị viên mới được xóa thành viên đã liên kết tài khoản.' using hint = 'member_link_admin_only';`; return `old`.
   - If `tg_op = 'INSERT'`: if `new.profile_id is not null and not public.is_admin()` -> raise `member_link_admin_only`.
   - If `tg_op = 'UPDATE'`:
     - If `new.profile_id is distinct from old.profile_id and not public.is_admin()` -> raise `member_link_admin_only`.
     - If `new.group_id is distinct from old.group_id and (old.profile_id is not null or new.profile_id is not null) and not public.is_admin()` -> raise `member_link_admin_only`.
     - If `old.profile_id = (select auth.uid()) and new.title_id is distinct from old.title_id and not public.is_admin()` -> `raise exception 'Không thể tự đổi chức danh của chính mình.' using hint = 'self_title_change';`.
6. **Transactional RPCs `public.save_role(p_role jsonb, p_permissions text[]) returns void` and `public.save_member_title(p_title jsonb, p_permissions text[]) returns void`** (`LANGUAGE plpgsql`, `SECURITY INVOKER`):
   - `save_role`: populate `v_role public.roles := jsonb_populate_record(null::public.roles, p_role);`, upsert `public.roles (id, name, description, color, icon, position, created_at)` (never writes `is_admin`), then deduplicate `v_keys := coalesce(array(select distinct k from unnest(coalesce(p_permissions, '{}'::text[])) as k), '{}'::text[]);`, delete `role_permissions` where `role_id = v_role.id and not (permission_key = any(v_keys))`, and `insert into public.role_permissions (role_id, permission_key) select v_role.id, k from unnest(v_keys) as k on conflict do nothing`.
   - `save_member_title`: identical pattern on `public.member_titles (id, name, color, icon, position, created_at)` and `public.title_permissions (title_id, permission_key)`.
7. **`public.set_default_shuttlecock(p_id text) returns void`** (replace function):
   - Update `public.shuttlecocks set is_default = false where is_default and id <> p_id;`
   - Update `public.shuttlecocks set is_default = true where id = p_id;`
   - `if not found then raise exception 'Không có quyền đặt loại cầu mặc định hoặc loại cầu không tồn tại.'; end if;`
8. **Least-privilege grants & read policies for `anon`:**
   - Drop `"public read"` policies on `roles`, `role_permissions`, `member_titles`, `title_permissions` and replace with `CREATE POLICY "authenticated read" ON public.<table> FOR SELECT TO authenticated USING (true);`.
   - `REVOKE ALL ON TABLE public.roles, public.role_permissions, public.member_titles, public.title_permissions, public.profiles FROM anon;`
   - `REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.courts, public.shuttlecocks, public.groups, public.members, public.sessions, public.session_players FROM anon;`
   - `REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLE public.courts, public.shuttlecocks, public.groups, public.members, public.sessions, public.session_players, public.roles FROM authenticated;`
   - `REVOKE EXECUTE ON FUNCTION public.save_group(jsonb, jsonb), public.save_session(jsonb, jsonb), public.save_role(jsonb, text[]), public.save_member_title(jsonb, text[]), public.set_default_shuttlecock(text), public.update_session_prepayer(text, text) FROM anon, PUBLIC;`
   - `GRANT EXECUTE ON FUNCTION public.save_group(jsonb, jsonb), public.save_session(jsonb, jsonb), public.save_role(jsonb, text[]), public.save_member_title(jsonb, text[]), public.set_default_shuttlecock(text), public.update_session_prepayer(text, text) TO authenticated, service_role;`
   - `ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON TABLES FROM anon;`
   - `ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon;`
   - `ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon;`

- [ ] **Step 4: Apply migration locally, regenerate types, and run SQL tests**

Run:
```bash
pnpm db:sync:local
psql "$(npx supabase status -o env | awk -F= '/^DB_URL=/{gsub(/"/,"",$2); print $2}')" -v ON_ERROR_STOP=1 -f supabase/tests/permissions.test.sql
```
Expected: `pnpm db:sync:local` succeeds and updates `src/libs/supabase/types/database.type.ts` with `save_role` and `save_member_title`; `permissions.test.sql` exits `0` with `ROLLBACK`.

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations/*_permission_hardening.sql supabase/tests/permissions.test.sql src/libs/supabase/types/database.type.ts
git commit -m "fix(db): harden RLS, guards, column grants and add transactional role/title RPCs"
```

---

### Task 2: Transactional Role/Title Saves & Strict 0-Row RLS Checks in API Layer

**Files:**
- Modify: `src/libs/supabase/api/role.api.ts`
- Modify: `src/libs/supabase/api/member-title.api.ts`
- Modify: `src/libs/supabase/api/session.api.ts`
- Modify: `src/libs/supabase/api/group.api.ts`
- Modify: `src/libs/supabase/api/court.api.ts`
- Modify: `src/libs/supabase/api/shuttlecock.api.ts`
- Modify: `src/hook/use-query-role.ts`
- Modify: `src/hook/use-query-member-title.ts`
- Modify: `src/enum/query-key.enum.ts`
- Modify: `src/app/settings/role/hook/use-role-page.ts`
- Modify: `src/app/settings/title/hook/use-titles-page.ts`

**Interfaces:**
- Consumes: `save_role` and `save_member_title` RPCs from Task 1 (`database.type.ts`).
- Produces:
  - `RoleApi.save(role: TRoleSave, permissionKeys: PermissionKey[]): Promise<void>`
  - `MemberTitleApi.save(title: TMemberTitleSave, permissionKeys: PermissionKey[]): Promise<void>`
  - `useSaveRoleMutation()` accepting `{ role: TRoleSave; permissionKeys: PermissionKey[] }`
  - `useMutateSaveMemberTitle()` accepting `{ title: TMemberTitleSave; permissionKeys: PermissionKey[] }`
  - Strict 0-row error throws in `SessionApi.updatePayments`, `SessionApi.delete`, `GroupApi.delete`, `RoleApi.delete`, `MemberTitleApi.delete`, `CourtApi.delete`, `ShuttlecockApi.delete`.

- [ ] **Step 1: Update `RoleApi` and `MemberTitleApi` to call transactional RPCs and check 0-row deletes**

In `src/libs/supabase/api/role.api.ts`:
- Replace `save(role)` + `savePermissions(roleId, permissionKeys)` with `static async save(role: TRoleSave, permissionKeys: PermissionKey[]): Promise<void>` calling `this.database.rpc('save_role', { p_role: role, p_permissions: [...new Set(permissionKeys)] })`.
- In `delete(id)`: append `.select('id')` and `if (data.length === 0) throw new Error('Không xóa được vai trò: vai trò không tồn tại hoặc bạn không có quyền.');`.

In `src/libs/supabase/api/member-title.api.ts`:
- Replace `save(title)` + `savePermissions(titleId, keys)` with `static async save(title: TMemberTitleSave, permissionKeys: PermissionKey[]): Promise<void>` calling `this.database.rpc('save_member_title', { p_title: title, p_permissions: [...new Set(permissionKeys)] })`.
- In `delete(id)`: append `.select('id')` and `if (data.length === 0) throw new Error('Không xóa được chức danh: chức danh không tồn tại hoặc bạn không có quyền.');`.

- [ ] **Step 2: Add strict 0-row RLS checks to `SessionApi`, `GroupApi`, `CourtApi`, and `ShuttlecockApi`**

- In `src/libs/supabase/api/session.api.ts`:
  - `updatePayments(...)`: append `.select('player_id')` and `if (data.length === 0) throw new Error('Không cập nhật được trạng thái thanh toán: buổi chơi không tồn tại hoặc bạn không có quyền.');` (matches `ProfileApi.updateRole` so `useMutateUpdatePayments.onError` rolls back the optimistic UI change!).
  - `delete(id)`: append `.select('id')` and throw when `data.length === 0` (so `useMutateDeleteSession.onError` restores the deleted session!).
- In `src/libs/supabase/api/group.api.ts`, `court.api.ts`, `shuttlecock.api.ts`:
  - `delete(id)`: append `.select('id')` and throw a clear Vietnamese error when `data.length === 0`.

- [ ] **Step 3: Simplify query hooks and page hooks to use the single transactional save**

- In `src/hook/use-query-role.ts`:
  - Update `useSaveRoleMutation()` input to `TSaveRoleInput = { role: TRoleSave; permissionKeys: PermissionKey[] }`, calling `RoleApi.save(role, permissionKeys)` and invalidating `[EQueryKey.ROLES]`, `[EQueryKey.PROFILES]`, and `[EQueryKey.GROUPS]`.
  - Delete `TSaveRolePermissionsInput` and `useMutateSaveRolePermissions`.
- In `src/hook/use-query-member-title.ts`:
  - Update `useMutateSaveMemberTitle()` input to `TSaveMemberTitleInput = { title: TMemberTitleSave; permissionKeys: PermissionKey[] }`, calling `MemberTitleApi.save(title, permissionKeys)` and invalidating `[EQueryKey.MEMBER_TITLES]`, `[EQueryKey.GROUPS]`, and `[EQueryKey.MEMBERSHIPS]`.
  - Delete `TSaveTitlePermissionsInput` and `useMutateSaveTitlePermissions`.
- In `src/enum/query-key.enum.ts`: grep to confirm `EQueryKey.PERMISSIONS_SAVE` has zero remaining callers, then delete it.
- In `src/app/settings/role/hook/use-role-page.ts` and `src/app/settings/title/hook/use-titles-page.ts`:
  - Remove `saveRolePermissions` / `saveTitlePermissions`; call `await saveRole({ role: buildRoleSave(id, position, values), permissionKeys: values.permissions })` and `await saveTitle({ title: buildTitleSave(id, position, values), permissionKeys: values.permissions })` in one step.

- [ ] **Step 4: Type-check and lint**

Run: `npx next typegen && npx tsc --noEmit -p . && pnpm lint`
Expected: 0 errors, 0 warnings.

- [ ] **Step 5: Commit**

```bash
git add src/libs/supabase/api/ src/hook/use-query-role.ts src/hook/use-query-member-title.ts src/enum/query-key.enum.ts src/app/settings/role/hook/use-role-page.ts src/app/settings/title/hook/use-titles-page.ts
git commit -m "fix(api): use transactional role/title RPCs and reject 0-row RLS mutations"
```

---

### Task 3: Align CASL `defineAbilityFor` with DB Guards & Add Native Unit Tests

**Files:**
- Modify: `src/auth/casl/ability.ts`
- Test (Create): `src/auth/casl/ability.test.ts`

**Interfaces:**
- Consumes: `TRole`, `TGroup`, `TSession`, `TProfileWithRole`, `PermissionKey`.
- Produces:
  - Updated `AbilityInput` in `src/auth/casl/ability.ts` with `roleId?: string`.
  - `defineAbilityFor(input: AbilityInput): AppAbility` enforcing:
    - `cannot(['update', 'delete'], 'Role', { is_admin: true }).because('Vai trò Quản trị viên không thể chỉnh sửa hay xóa.')` (for all users, including Admin)
    - `cannot(['update', 'delete'], 'Role', { id: roleId }).because('Bạn không thể sửa hoặc xóa vai trò mà chính mình đang giữ.')` (for non-admin with `roleId`)

- [ ] **Step 1: Write the failing CASL unit test suite (`src/auth/casl/ability.test.ts`)**

Create `src/auth/casl/ability.test.ts` using `node:test` (`describe`, `it`) and `node:assert/strict` importing `{ asAccount, asGroup, asRole, asSession, defineAbilityFor }` from `./ability.ts`:
  - `anonymous user`: cannot create/update/delete any subject (`Group`, `Session`, `Court`, `Shuttlecock`, `Role`, `MemberTitle`, `Account`, `Member`).
  - `admin user`: `can('manage', 'all')`, `can('create', 'Group')`, `can('update', 'Member', 'profile_id')`, `can('assign', asRole({ id: 'r-admin', is_admin: true }))`, `can('update', asAccount({ id: 'u-other', roles: { is_admin: true } as never }), 'role_id')`, **AND** `cannot('update', asAccount({ id: 'u-admin', roles: undefined }), 'role_id')`, **AND** `cannot('update', asRole({ id: 'r-admin', is_admin: true }))` + `cannot('delete', asRole({ id: 'r-admin', is_admin: true }))` with expected `relevantRuleFor(...)?.reason`.
  - `non-admin with role:manage`: can create/update/delete another non-admin role, can assign non-admin role, can update non-admin account's `role_id`, **CANNOT** update/delete their own role (`id: roleId`), **CANNOT** update/delete/assign `is_admin` role, **CANNOT** update admin account's `role_id` or own `role_id`, **CANNOT** `update Member profile_id`.
  - `group-scoped titles`: user with `group:manage` + `session:write` on `g1` and `payment:mark` only on `g2`:
    - `can('update', asGroup({ id: 'g1' }))` === `true`, `can('create', 'Group')` === `false`, `can('update', asGroup({ id: 'g2' }))` === `false`.
    - `can('create', asSession({ group_id: 'g1' }))` === `true`, `can('markPaid', asSession({ group_id: 'g1' }))` === `true`.
    - `can('create', asSession({ group_id: 'g2' }))` === `false`, `can('markPaid', asSession({ group_id: 'g2' }))` === `true`.
    - Orphaned session `asSession({ group_id: null })`: `can('update', ...)` === `false`, `can('markPaid', ...)` === `false`.
  - `system-role group permissions`: user with `session:write` in `rolePermissionKeys` can manage sessions for any `group_id`, including `group_id: null`.

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --test src/auth/casl/ability.test.ts`
Expected: FAIL on admin `cannot('update', asRole({ is_admin: true }))` and non-admin `cannot('update'/'delete', asRole({ id: roleId }))`.

- [ ] **Step 3: Update `defineRulesFor` and `AbilityInput` in `src/auth/casl/ability.ts`**

- Add `roleId?: string;` to `AbilityInput`.
- In `defineRulesFor`:
  - After the `if (isAdmin) ... else ...` block, add:
    - `cannot(['update', 'delete'], 'Role', { is_admin: true }).because('Vai trò Quản trị viên không thể chỉnh sửa hay xóa.');`
    - `if (!isAdmin && roleId) cannot(['update', 'delete'], 'Role', { id: roleId }).because('Bạn không thể sửa hoặc xóa vai trò mà chính mình đang giữ.');`
    - Keep the existing `if (userId) cannot('update', 'Account', ['role_id'], { id: userId })...` rule.

- [ ] **Step 4: Run tests and TypeScript check**

Run: `node --test src/auth/casl/ability.test.ts && npx tsc --noEmit -p .`
Expected: All unit tests PASS, 0 TypeScript errors.

- [ ] **Step 5: Commit**

```bash
git add src/auth/casl/ability.ts src/auth/casl/ability.test.ts
git commit -m "feat(auth): mirror role lock guards in CASL ability with unit tests"
```

---

### Task 4: Refactor `AuthProvider` to TanStack Query, Surface Profile Errors & Clear Cache on Sign-Out

**Files:**
- Modify: `src/auth/provider/AuthProvider.tsx`
- Modify: `src/auth/guard/PermissionGuard.tsx`

**Interfaces:**
- Consumes: `defineAbilityFor` (with `roleId?: string`) from Task 3; `ProfileApi.fetchByUserId`, `ProfileApi.fetchMembershipsByUserId`; `EQueryKey.PROFILES`, `EQueryKey.MEMBERSHIPS`.
- Produces:
  - `AuthContextValue`: `{ user?: User; profile?: TProfile; role?: TRole; isAuthenticated: boolean; isLoading: boolean; profileError: Error | null; retryProfile: () => void; signIn: (email: string, password: string) => Promise<void>; signOut: () => Promise<void>; }` (`isAdmin` and `memberships` removed).

- [ ] **Step 1: Refactor `src/auth/provider/AuthProvider.tsx` to use TanStack Query**

- Keep `const [user, setUser] = useState<User | undefined>(undefined)` and `const [authReady, setAuthReady] = useState<boolean>(false)`.
- In `useEffect`, subscribe to `SupabaseClientApi.auth.onAuthStateChange((_event, session) => { setUser(session?.user); setAuthReady(true); })` — synchronous state update only (no `setTimeout(..., 0)` hack and no async race).
- Replace `loadUserProfile` + `useState` for `profile`/`role`/`memberships` with two `useQuery` calls:
  - `profileQuery`: `queryKey: [EQueryKey.PROFILES, 'me', user?.id]`, `queryFn: () => ProfileApi.fetchByUserId(user!.id)`, `enabled: !isNil(user?.id)`.
  - `membershipsQuery`: `queryKey: [EQueryKey.MEMBERSHIPS, 'me', user?.id]`, `queryFn: () => ProfileApi.fetchMembershipsByUserId(user!.id)`, `enabled: !isNil(user?.id)`.
- Derive:
  - `const profile = profileQuery.data ? omit(profileQuery.data, 'roles') : undefined` (or destructure `{ roles: linkedRole, ...profileRow }`).
  - `const role = profileQuery.data?.roles;`
  - `const isAdmin = Boolean(role?.is_admin);` (local only — NOT exported on `AuthContextValue`).
  - `const isLoading = !authReady || (!isNil(user) && (profileQuery.isPending || membershipsQuery.isPending));`
  - `const profileError = !isNil(user) ? (profileQuery.error ?? membershipsQuery.error) : null;`
  - `const retryProfile = useCallback(() => { void profileQuery.refetch(); void membershipsQuery.refetch(); }, [profileQuery, membershipsQuery]);`
- In `defineAbilityFor(...)`, pass `roleId: role?.id`.
- In `signIn`: only call `signInWithPassword` and throw on error (let `onAuthStateChange` update `user`, triggering the queries once — eliminates the double-fetch race).
- In `signOut`: call `SupabaseClientApi.auth.signOut()`, throw on error, set `setUser(undefined)`, then remove private cached queries (`queryClient.removeQueries({ queryKey: [EQueryKey.PROFILES] })` and `queryClient.removeQueries({ queryKey: [EQueryKey.MEMBERSHIPS] })`) and call `await queryClient.invalidateQueries()` (wipes private emails/roles from memory immediately without blanking active public pages like `/statistic`).

- [ ] **Step 2: Surface `profileError` with retry in `src/auth/guard/PermissionGuard.tsx`**

- Read `profileError` and `retryProfile` from `useAuth()`.
- After `if (isLoading) return <LoadingState />;`, check `if (isAuthenticated && profileError)`: render a Card titled `"Không tải được quyền tài khoản"` with `errorMessage(profileError)` and a `"Thử lại"` button calling `retryProfile` (plus the `"Về trang Thống kê"` link), instead of falling through to `"Không đủ quyền truy cập"`.

- [ ] **Step 3: Verify no remaining callers reference removed `isAdmin` or `memberships` from `useAuth()`**

Run: `npx next typegen && npx tsc --noEmit -p . && pnpm lint`
Expected: 0 errors.

- [ ] **Step 4: Commit**

```bash
git add src/auth/provider/AuthProvider.tsx src/auth/guard/PermissionGuard.tsx
git commit -m "fix(auth): load profile/memberships via TanStack Query, surface errors, clear cache on sign-out"
```

---

### Task 5: Wire Role & Group Member UI Screens to CASL Rules & Final Verification

**Files:**
- Modify: `src/app/settings/role/hook/use-role-page.ts`
- Modify: `src/app/settings/role/page.tsx`
- Modify: `src/app/settings/role/components/SettingsRoleRow.tsx`
- Modify: `src/app/settings/group/hook/use-group-detail-page.ts`
- Modify: `src/app/settings/group/[id]/page.tsx`
- Modify: `src/app/settings/group/components/SettingsGroupMemberRow.tsx`
- Modify: `src/app/settings/group/components/SettingsGroupMemberForm.tsx`

**Interfaces:**
- Consumes: Task 3 CASL rules (`asRole`, `ability.can`, `ability.relevantRuleFor`) and Task 4 `useAuth()`.
- Produces: UI screens that prevent locked role/member actions before hitting DB triggers, displaying the exact CASL reason.

- [ ] **Step 1: Replace manual `role.is_admin` checks on `/settings/role` with CASL**

- In `src/app/settings/role/hook/use-role-page.ts`:
  - Read `const ability = useAppAbility();` and remove `ADMIN_ROLE_LOCKED_MESSAGE`.
  - Add helper `roleLockReason(role: TRole): string | null` returning `ability.can('update', asRole(role)) && ability.can('delete', asRole(role)) ? null : (ability.relevantRuleFor('update', asRole(role))?.reason ?? ability.relevantRuleFor('delete', asRole(role))?.reason ?? 'Vai trò này không thể chỉnh sửa hay xóa.')`.
  - Replace the `role.is_admin` checks in `openEditing`, `handleSaveEdit`, and `handleDelete` with `ability.can('update', asRole(role))` / `ability.can('delete', asRole(role))`, returning/toasting the rule's `reason` if denied.
  - Export `canEditRole`, `canDeleteRole`, `roleLockReason` from `useRolesPage`.
- In `src/app/settings/role/components/SettingsRoleRow.tsx` and `page.tsx`:
  - Accept `canEdit: boolean`, `canDelete: boolean`, `lockReason: string | null` props instead of branching on `role.is_admin` for `actions`.
  - Build `actions` from `canEdit` and `canDelete`; render `lockReason` in the footer when `!role.is_admin && lockReason` (e.g. non-admin's own role), keeping the existing `"Hệ thống"` badge for `role.is_admin`.

- [ ] **Step 2: Mirror linked-member delete & self-title guards on `/settings/group/[id]`**

- In `src/app/settings/group/hook/use-group-detail-page.ts`:
  - Read `const { user } = useAuth();` and `const canLinkMembers: boolean = ability.can('update', 'Member', 'profile_id');`.
  - Add `canDeleteMember(member: TMember): boolean`: `return canManage && (isNil(member.profile_id) || canLinkMembers);`.
  - Add `canEditMemberTitle(member: TMember): boolean`: `return canManage && (canLinkMembers || member.profile_id !== user?.id);`.
  - Guard `handleDeleteMember` with `if (!canDeleteMember(member)) return;`.
- In `src/app/settings/group/components/SettingsGroupMemberRow.tsx` and `[id]/page.tsx`:
  - Pass `canDelete={canDeleteMember(member)}` and hide the `"Xóa khỏi nhóm"` action when `!canDelete`.
- In `src/app/settings/group/components/SettingsGroupMemberForm.tsx` and `[id]/page.tsx`:
  - Add optional prop `titleDisabled?: boolean` (passed as `!canEditMemberTitle(member)` on edit form) that sets `disabled={titleDisabled}` on the `<NativeSelect>` element (not via `register(..., { disabled })`, so Zod string validation still receives `defaultValues.title_id`) and displays `"Bạn không thể tự đổi chức danh của chính mình."` when disabled. In `handleSaveMember`, also keep `member.title_id` unchanged whenever `!canEditMemberTitle(member)`.

- [ ] **Step 3: Run full verification suite**

Run:
```bash
node --test src/auth/casl/ability.test.ts
psql "$(npx supabase status -o env | awk -F= '/^DB_URL=/{gsub(/"/,"",$2); print $2}')" -v ON_ERROR_STOP=1 -f supabase/tests/permissions.test.sql
npx next typegen && npx tsc --noEmit -p .
pnpm lint
pnpm format:check
```
Expected: All tests PASS, 0 TypeScript errors, 0 lint errors, formatting clean (run `pnpm format` if needed).

- [ ] **Step 4: Commit**

```bash
git add src/app/settings/role/ src/app/settings/group/
git commit -m "feat(ui): enforce CASL role lock and linked-member guards in settings screens"
```

---

### Task 6: Follow-Up Security Hardening for Non-Admin `role:manage` & Sign-Out Cache

**Files:**
- Modify: `supabase/migrations/20261205043131_permission_hardening.sql` *(not yet pushed to production — folded into the same migration)*
- Modify: `supabase/tests/permissions.test.sql`
- Modify: `src/auth/provider/AuthProvider.tsx`

**Interfaces:**
- Consumes: `public.is_admin()`, `public.has_permission(text)`, `public.guard_role_permissions_change()` from Task 1; `EQueryKey.ROLES`, `EQueryKey.MEMBER_TITLES` from `src/enum/query-key.enum.ts`.
- Produces:
  - `guard_role_permissions_change()` rejects non-admin `INSERT`/`UPDATE` of any `permission_key` the caller does not hold (`hint = 'cannot_grant_unheld_permission'`).
  - `guard_title_permissions_change()` trigger (`BEFORE INSERT OR UPDATE OR DELETE ON public.title_permissions`) rejects non-admin edits to any `title_id` held by `auth.uid()` (`hint = 'self_title_permissions_locked'`) and any `INSERT`/`UPDATE` of an unheld `permission_key` (`hint = 'cannot_grant_unheld_permission'`).
  - `AuthProvider.signOut` also removes `[EQueryKey.ROLES]` and `[EQueryKey.MEMBER_TITLES]` queries from TanStack Query cache before invalidation.

- [ ] **Step 1: Extend `guard_role_permissions_change()` and add `guard_title_permissions_change()` in `supabase/migrations/20261205043131_permission_hardening.sql`**
- [ ] **Step 2: Add SQL test assertions for unheld-permission grants and `title_permissions` self-title locks in `supabase/tests/permissions.test.sql`**
- [ ] **Step 3: Remove `[EQueryKey.ROLES]` and `[EQueryKey.MEMBER_TITLES]` on `signOut` in `src/auth/provider/AuthProvider.tsx`**
- [ ] **Step 4: Re-apply migration locally and run SQL tests, CASL tests, `next typegen`, `tsc`, `oxlint`, and `oxfmt`**
- [ ] **Step 5: Commit**
