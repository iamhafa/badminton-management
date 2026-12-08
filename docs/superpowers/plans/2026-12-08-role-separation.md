# Role Separation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Separate system administration from group operations: Admin holds only system-wide keys, group operations (sessions, payments, members) come only from member titles inside a group, and every right maps to one explicit key.

**Architecture:** One new Supabase migration changes the permission functions, four RLS policies, two guard triggers, the `role_permissions` check constraint, and strips group keys from roles. The CASL ability drops `manage all` and translates keys only: system keys from the role (Admin = all system keys), group keys only from memberships. The settings screens follow the new ability (role form shows only system keys, group delete only for `group:admin`).

**Tech Stack:** Supabase Postgres (plpgsql, RLS), Next.js 16, TypeScript, CASL 7, `node:test`, oxlint, oxfmt.

**Spec:** `docs/superpowers/specs/2026-12-08-role-separation-design.md` (Vietnamese). Read sections 4, 5 and 6 before any task.

## Global Constraints

- System keys (roles only): `group:admin`, `court:manage`, `shuttlecock:manage`, `title:manage`, `role:manage`. Group keys (titles only): `group:manage`, `session:write`, `payment:mark`. No other keys.
- "Link right" = holding both `group:admin` and `role:manage`. It is not a separate key.
- Admin (`roles.is_admin = true`) holds exactly the five system keys, derived from the flag. Never write `role_permissions` rows for the Admin role.
- Read access does not change: no `SELECT` policy is touched.
- Do not edit existing migrations. Create exactly one new migration with `npx supabase migration new role_separation`.
- Keep every existing trigger hint string unchanged (`member_link_admin_only`, `self_title_change`, `self_title_permissions_locked`, `system_role_locked`, `self_role_locked`, `role_in_use_by_self`, `self_role_permissions_locked`, `cannot_grant_unheld_permission`, `self_role_change`, `admin_role_forbidden`).
- Do not edit `src/components/ui/`. Never hand-edit `src/libs/supabase/types/database.type.ts`; regenerate it with `pnpm db:types:local`.
- `src/auth/casl/ability.ts` may only use `import type` from `@/…` paths, because `node --test` cannot resolve the alias at runtime.
- No new npm dependencies.
- UI copy is Vietnamese. Code comments follow the existing Vietnamese style.
- Commands: CASL tests `node --test src/auth/casl/ability.test.ts` (in Git Bash on this machine use `node.exe`, because `node` is aliased to `winpty`). SQL tests `docker exec -i supabase_db_badminton-management psql -U postgres -d postgres -v ON_ERROR_STOP=1 < <file>`. Typecheck `npx next typegen && npx tsc --noEmit -p .`. Lint `pnpm lint`. Format `pnpm format`.

## Review Focus

1. **Admin opens `/calculator` by URL without any link.** They should see the PermissionGuard denial, not a page with an empty group list. Pinned in Task 2 (`ability.can('create', 'Session') === false` for Admin).
2. **A `group:admin`-only user deletes a group that still has linked members.** The cascade delete must be blocked with hint `member_link_admin_only`, and the group must survive. Pinned in Task 1 (case C7).
3. **Admin is also linked as leader in one group.** They get session rights in that group only, never in others. Pinned in Task 1 (A6, A2) and Task 2 (`admin linked as leader…`).
4. **Sessions of deleted groups (`group_id = null`).** Nobody, including Admin, can mark paid or delete them. Pinned in Task 1 (O1) and Task 2 (orphan asserts).
5. **Migration on a database where roles hold group keys, or where the Admin role has hand-seeded rows.** The migration must succeed, strip group keys, and give `title:manage` to every `role:manage` role. Pinned in Task 1 (data-step verification, steps 3 and 5).

---

### Task 1: Database migration and SQL tests

**Files:**

- Create: `supabase/tests/role-separation.test.sql`
- Create: `supabase/migrations/<timestamp>_role_separation.sql` (via `npx supabase migration new role_separation`)
- Modify: `supabase/tests/permissions.test.sql` (case 8b, about line 752)
- Modify (generated): `src/libs/supabase/types/database.type.ts`
- Modify: `.agents/ARCHITECTURE.md` §6.1–6.3

**Interfaces:**

- Produces: SQL function `public.can_link_members() returns boolean`, true when `has_permission('group:admin') and has_permission('role:manage')`. It is `stable`, `security definer`, `set search_path = ''`, executable by `authenticated` and `service_role` only.
- Produces: new behavior for `public.has_permission(text)` and `public.has_group_permission(text, text)` (step 4).

- [ ] **Step 1: Write the failing SQL test `supabase/tests/role-separation.test.sql`**

Follow the structure of `supabase/tests/permissions.test.sql`: `BEGIN; DO $$ … $$; ROLLBACK;`, seed as `postgres`, switch callers with `SET LOCAL ROLE authenticated` + `set_config('request.jwt.claims', …)`, and catch expected errors with `BEGIN … EXCEPTION WHEN … END`. Use the uuid prefix `00000000-0000-4000-b000-` and the id prefix `rs-` so fixtures do not collide with the other file. Reuse the existing Admin role if one exists, as the other file does. Copy the session columns from the `sessions` fixture in `permissions.test.sql` (about line 118). End with `RAISE NOTICE 'ALL ROLE SEPARATION TESTS PASSED';`.

Fixtures:

- **Users:** `admin` (Admin role), `coordinator` (role `rs-coordinator`: `group:admin`), `title_mgr` (role `rs-title-mgr`: `title:manage`), `role_mgr` (role `rs-role-mgr`: `role:manage`), `leader` (no role), `newbie` (no role, never linked).
- **Titles:** `rs-leader` (`group:manage`, `session:write`, `payment:mark`), `rs-treasurer` (`payment:mark`), `rs-plain` (none).
- **Groups `rs-g1` and `rs-g2`.** In `rs-g1`: `leader` linked as `rs-leader`, `coordinator` linked as `rs-plain`, `title_mgr` linked as `rs-plain`, one unlinked `rs-plain` member `rs-m-g1-free`. In `rs-g2`: `admin` linked as `rs-leader`, one unlinked member.
- **Sessions:** `rs-s-g1` (group `rs-g1`, one unpaid `session_players` row), and `rs-s-orphan` (`group_id = null`, one unpaid row).

Cases, in this order. "0 rows" means `GET DIAGNOSTICS v_count = ROW_COUNT` must be 0. "denied" means `WHEN insufficient_privilege`. "hint X" means `WHEN raise_exception` with `PG_EXCEPTION_HINT = X`.

| Id  | Caller                                | Statement                                                                                                                                                                | Expected                                            |
| --- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------- |
| A1  | admin                                 | `has_permission('session:write')`, `has_permission('group:manage')`; `has_permission('court:manage')`, `has_permission('title:manage')`, `has_permission('group:admin')` | first two false, last three true                    |
| A2  | admin                                 | `save_session` for `rs-g1`                                                                                                                                               | denied                                              |
| A3  | admin                                 | `UPDATE session_players SET paid_method='TRANSFER', paid_at=now()` on `rs-s-g1`                                                                                          | 0 rows                                              |
| A4  | admin                                 | `DELETE FROM sessions WHERE id='rs-s-g1'`                                                                                                                                | 0 rows                                              |
| A5  | admin                                 | `save_group` renaming `rs-g1` (all members kept); insert group `rs-g-new` then delete it                                                                                 | succeeds; delete removes 1 row                      |
| A6  | admin                                 | `save_session` for `rs-g2`                                                                                                                                               | succeeds                                            |
| A7  | admin                                 | link `rs-m-g1-free` to `newbie` (`UPDATE members SET profile_id`), then unlink; change own title in `rs-g2` to `rs-plain` and back                                       | succeeds                                            |
| L1  | leader                                | `save_group` renaming `rs-g1`                                                                                                                                            | succeeds                                            |
| L2  | leader                                | `DELETE FROM groups WHERE id='rs-g1'`                                                                                                                                    | 0 rows                                              |
| L3  | leader                                | `INSERT INTO groups`                                                                                                                                                     | denied                                              |
| L4  | leader                                | `save_session` for `rs-g1`; then for `rs-g2`                                                                                                                             | first succeeds; second denied                       |
| C1  | coordinator                           | `save_group` renaming `rs-g2` (members kept)                                                                                                                             | succeeds                                            |
| C2  | coordinator                           | insert group `rs-g-c`, then delete it                                                                                                                                    | succeeds; 1 row                                     |
| C3  | coordinator                           | change own `title_id` in `rs-g1`                                                                                                                                         | hint `self_title_change`                            |
| C4  | coordinator                           | link `rs-m-g1-free` to `newbie`                                                                                                                                          | hint `member_link_admin_only`                       |
| C5  | coordinator                           | `DELETE FROM members` for `title_mgr`'s linked row                                                                                                                       | hint `member_link_admin_only`                       |
| C6  | coordinator                           | `save_session` for `rs-g1`                                                                                                                                               | denied                                              |
| C7  | coordinator                           | `DELETE FROM groups WHERE id='rs-g1'` (has linked members)                                                                                                               | hint `member_link_admin_only`; `rs-g1` still exists |
| T1  | title_mgr                             | `INSERT INTO title_permissions ('rs-treasurer','session:write')`, then delete it                                                                                         | succeeds                                            |
| T2  | title_mgr                             | `INSERT INTO title_permissions ('rs-plain','payment:mark')` (own title)                                                                                                  | hint `self_title_permissions_locked`                |
| T3  | title_mgr                             | `save_member_title` creating `rs-new-title` with `{'payment:mark'}`                                                                                                      | succeeds                                            |
| R1  | role_mgr                              | `INSERT INTO title_permissions ('rs-treasurer','session:write')`                                                                                                         | denied                                              |
| R2  | role_mgr                              | `save_member_title` creating a title                                                                                                                                     | denied                                              |
| K1  | postgres (`RESET ROLE`, empty claims) | `INSERT INTO role_permissions ('rs-coordinator','session:write')`                                                                                                        | `WHEN check_violation`                              |
| K2  | postgres                              | `INSERT INTO title_permissions ('rs-plain','group:admin')`                                                                                                               | `WHEN check_violation`                              |
| O1  | leader, then admin                    | `UPDATE session_players SET paid_method…` on `rs-s-orphan`; `DELETE FROM sessions WHERE id='rs-s-orphan'`                                                                | 0 rows each                                         |

- [ ] **Step 2: Run it and confirm it fails**

Run: `docker exec -i supabase_db_badminton-management psql -U postgres -d postgres -v ON_ERROR_STOP=1 < supabase/tests/role-separation.test.sql`
Expected: `ERROR` from a check-constraint violation while seeding `rs-coordinator` with `group:admin`, because the key does not exist yet.

- [ ] **Step 3: Seed a legacy role to verify the data step**

Run in psql as `postgres` on the local DB (outside any transaction):

```sql
insert into public.roles (id, name, color, position) values ('tmp-legacy', 'Tmp Legacy', 'slate', 99);
insert into public.role_permissions (role_id, permission_key)
values ('tmp-legacy', 'role:manage'), ('tmp-legacy', 'group:manage'), ('tmp-legacy', 'session:write');
```

- [ ] **Step 4: Write the migration**

Run `npx supabase migration new role_separation`, then fill the file in this order:

1. `alter table public.role_permissions drop constraint role_permissions_permission_key_check;`
2. Give `title:manage` to every role that has `role:manage` (`insert … select … on conflict do nothing`).
3. Delete `role_permissions` rows whose key is `group:manage`, `session:write` or `payment:mark`.
4. Re-add `role_permissions_permission_key_check` allowing only the five system keys. Add a comment that the same list appears in `has_permission` and in `PERMISSION_CATALOG`.
5. `create or replace function public.has_permission(p_permission text)` with the same attributes as today (`language sql stable security definer set search_path = ''`). The new condition for the caller's role `r`:
   ```sql
   (r.is_admin and p_permission in ('group:admin', 'court:manage', 'shuttlecock:manage', 'title:manage', 'role:manage'))
   or exists (select 1 from public.role_permissions rp where rp.role_id = r.id and rp.permission_key = p_permission)
   ```
6. `create or replace function public.has_group_permission(p_permission text, p_group_id text)` with the same attributes:
   ```sql
   (p_permission = 'group:manage' and public.has_permission('group:admin'))
   or exists (
     select 1 from public.members m
     join public.title_permissions tp on tp.title_id = m.title_id
     where m.profile_id = (select auth.uid()) and m.group_id = p_group_id and tp.permission_key = p_permission
   )
   ```
7. Create `public.can_link_members()` (Interfaces above). `revoke execute … from public, anon; grant execute … to authenticated, service_role;`.
8. Policies: drop `"groups insert by admin"` and create `"groups insert by group admin"` (`with check (public.has_permission('group:admin'))`). Drop `"groups delete by group permission"` and create `"groups delete by group admin"` (`using (public.has_permission('group:admin'))`). Drop and recreate `"member_titles write by permission"` and `"title_permissions write by permission"` with `title:manage` instead of `role:manage`, keeping `for all to authenticated` and both `using` and `with check`.
9. `create or replace function public.guard_member_profile_link()`: copy the version from `20261205043131_permission_hardening.sql` and replace every `public.is_admin()` with `public.can_link_members()`. Messages may be reworded; hints stay.
10. `create or replace function public.guard_title_permissions_change()`: copy from the same migration, delete the `cannot_grant_unheld_permission` block, and replace `public.is_admin()` in the self-title check with `public.can_link_members()`.

Do not touch any other function, trigger or policy.

- [ ] **Step 5: Apply it and verify the data step**

Run: `pnpm db:push:local`
Then: `select permission_key from public.role_permissions where role_id = 'tmp-legacy' order by 1;`
Expected: exactly `role:manage` and `title:manage`.
Clean up: `delete from public.roles where id = 'tmp-legacy';`

- [ ] **Step 6: Run the new SQL test**

Run: the Step 2 command.
Expected: `NOTICE: ALL ROLE SEPARATION TESTS PASSED`, then `ROLLBACK`.

- [ ] **Step 7: Update case 8b in `supabase/tests/permissions.test.sql` and run that file**

Change 8b's comment to `-- 8b. role:manage-only user CANNOT write title_permissions (no title:manage)` and its handler to `WHEN insufficient_privilege THEN NULL;`. The `RAISE EXCEPTION` message inside the block should say the insert was not denied. Leave every other case unchanged.
Run: `docker exec -i supabase_db_badminton-management psql -U postgres -d postgres -v ON_ERROR_STOP=1 < supabase/tests/permissions.test.sql`
Expected: `NOTICE: ALL PERMISSION TESTS PASSED`.

- [ ] **Step 8: Regenerate DB types**

Run: `pnpm db:types:local`
Expected: `git diff src/libs/supabase/types/database.type.ts` only adds `can_link_members` under `Functions`.

- [ ] **Step 9: Update `.agents/ARCHITECTURE.md` §6.1–6.3**

In §6.1, roles take "any of the five system keys". In §6.2, list the new key table from spec §4, and define "link right". In §6.3, describe the new `has_permission` / `has_group_permission` / `can_link_members`, the four changed policies, the two changed triggers, and note that the role-separation migration contains a data step (exception to "migrations contain structure only").

- [ ] **Step 10: Commit**

```bash
git add supabase/migrations/*_role_separation.sql supabase/tests/role-separation.test.sql supabase/tests/permissions.test.sql src/libs/supabase/types/database.type.ts .agents/ARCHITECTURE.md
git commit -m "feat(db): separate admin system keys from group title permissions"
```

---

### Task 2: Permission catalog and CASL ability

**Files:**

- Modify: `src/types/permission.type.ts`
- Modify: `src/auth/casl/ability.ts`
- Test: `src/auth/casl/ability.test.ts`
- Modify: `src/auth/provider/AuthProvider.tsx:66-110`
- Modify: `.agents/ARCHITECTURE.md` §6.4, `AGENTS.md` §2 rules 4 and 10

**Interfaces:**

- Consumes: Task 1's DB behavior (the CASL rules must match it).
- Produces: `GLOBAL_PERMISSION_KEYS: PermissionKey[]` exported from `src/types/permission.type.ts` (keys with `scope === 'global'`, catalog order).
- Produces: `defineAbilityFor(input: AbilityInput): AppAbility` with the same `AbilityInput` shape. New meaning: `rolePermissionKeys` must already contain Admin's keys (the caller passes `GLOBAL_PERMISSION_KEYS` for Admin). Group-scope keys in it are ignored. `isAdmin` is used only for the role-lock `cannot` rules.

- [ ] **Step 1: Rewrite `src/auth/casl/ability.test.ts`**

Keep `denies anonymous users…`, the `role:manage` test and the title-scoping test. Change or add the following. `ADMIN_KEYS` is the literal five system keys, written inline because the test cannot import `@/`.

- `grants admin only system rights and no session rights` (`isAdmin: true`, `rolePermissionKeys: ADMIN_KEYS`, no memberships):
  - `can('manage','all')` false.
  - `can('create','Group')`, `can('delete', asGroup({id:'g1'}))`, `can('update','Member','profile_id')` true.
  - `can('update','Court')`, `can('update','Shuttlecock')`, `can('update','MemberTitle')`, `can('update', asRole({id:'r-mod', is_admin:false}))`, `can('assign', asRole({id:'r-admin', is_admin:true}))` true.
  - `can('create','Session')`, `can('create', asSession({group_id:'g1'}))`, `can('markPaid', asSession({group_id:'g1'}))`, `can('update', asSession({group_id:null}))` false.
  - Keep the existing self-role-change and admin-role-lock asserts and reasons.
- `admin linked as leader gets session rights only in that group` (Admin as above plus membership `{ groupId:'g2', titlePermissionKeys:['group:manage','session:write','payment:mark'] }`): `can('create', asSession({group_id:'g2'}))` true, `can('create', asSession({group_id:'g1'}))` false.
- `role:manage test`: add `can('update','MemberTitle')` false.
- `title:manage manages titles only` (`rolePermissionKeys: ['title:manage']`): `can('update','MemberTitle')` true; `can('update','Role')`, `can('update','Account','role_id')` false.
- `group:admin alone manages every group but cannot link or operate sessions` (`['group:admin']`): `can('create','Group')`, `can('update', asGroup({id:'g9'}))`, `can('delete', asGroup({id:'g9'}))` true; `can('update','Member','profile_id')`, `can('create', asSession({group_id:'g9'}))` false.
- `group:admin with role:manage grants the link right` (`['group:admin','role:manage']`, `isAdmin:false`): `can('update','Member','profile_id')` true.
- Title-scoping test: add `can('delete', asGroup({id:'g1'}))` false.
- Replace `grants system-role group permissions across all groups…` with `ignores group-scope keys held by a system role` (`rolePermissionKeys: ['group:manage','session:write','payment:mark']`, no memberships): `can('update', asGroup({id:'g1'}))`, `can('create', asSession({group_id:'g1'}))`, `can('markPaid', asSession({group_id:null}))` all false.

- [ ] **Step 2: Run it and confirm it fails**

Run: `node --test src/auth/casl/ability.test.ts`
Expected: FAIL in `grants admin only system rights…` (`manage all` is still true).

- [ ] **Step 3: Update `src/types/permission.type.ts`**

Add the two catalog entries with `scope: 'global'`, and edit two descriptions. Fix the header comment to say `group` keys go to titles only and `global` keys to roles only. Add `GLOBAL_PERMISSION_KEYS`, built like `GROUP_PERMISSION_KEYS`.

| key                  | label                | description                                                                                                    |
| -------------------- | -------------------- | -------------------------------------------------------------------------------------------------------------- |
| `group:admin` (new)  | `Quản trị nhóm chơi` | `Tạo, xóa, sửa mọi nhóm và thành viên. Đi kèm "Quản lý phân quyền" thì liên kết được tài khoản với thành viên` |
| `title:manage` (new) | `Quản lý chức danh`  | `Thêm, sửa, xóa chức danh và quyền trong nhóm của chức danh`                                                   |
| `role:manage`        | unchanged            | `Quản lý vai trò, quyền của vai trò và vai trò của tài khoản`                                                  |
| `group:manage`       | unchanged            | `Sửa thông tin nhóm, thêm/sửa/xóa thành viên và gán chức danh trong nhóm (không xóa nhóm)`                     |

Order: the three group keys, then `group:admin`, `court:manage`, `shuttlecock:manage`, `title:manage`, `role:manage`.

- [ ] **Step 4: Rewrite the rules in `src/auth/casl/ability.ts`**

Remove the `isAdmin → can('manage','all')` branch and `defineNonAdminRules`. Build the rules from keys only:

- Role keys: use the table in spec §7. `group:admin` → `can(['create','update','delete'],'Group')`. `group:admin` and `role:manage` together → `can('update','Member','profile_id')`. `title:manage` → `can('manage','MemberTitle')`. `role:manage` → `can('manage','Role')` and `can('update','Account',['role_id'])`. `court:manage` and `shuttlecock:manage` as today.
- When `!isAdmin` and `role:manage` is held, keep the two `cannot` rules about the Admin role with their current reasons.
- Membership keys: `group:manage` → `can('update','Group',{ id: { $in } })` (no `delete`). `session:write` → `can('manage','Session',{ group_id: { $in } })`. `payment:mark` → `can('markPaid','Session',{ group_id: { $in } })`. Never read group keys from `rolePermissionKeys`.
- Keep the trailing `cannot` rules (Admin role lock, own role lock for non-admin, no self role change) unchanged and last.

Update the JSDoc of `AbilityInput.rolePermissionKeys` and `isAdmin` to the meaning given in Interfaces.

- [ ] **Step 5: Pass Admin's keys in `src/auth/provider/AuthProvider.tsx`**

In the `defineAbilityFor` call: `rolePermissionKeys: isAdmin ? GLOBAL_PERMISSION_KEYS : (role?.role_permissions ?? []).map(…)`.

- [ ] **Step 6: Run tests and typecheck**

Run: `node --test src/auth/casl/ability.test.ts && npx next typegen && npx tsc --noEmit -p .`
Expected: all tests pass, 0 type errors.

- [ ] **Step 7: Update docs**

`.agents/ARCHITECTURE.md` §6.4: replace the key-to-rule table with spec §7's table. Remove "a key held by the system role gives the rule with no condition". State that Admin = all system keys, passed by `AuthProvider`. `AGENTS.md` rule 4: `has_group_permission` = linked member's title in that group, plus `group:manage` for `group:admin` holders. Roles take only system keys. `AGENTS.md` rule 10: remove the "manage all" wording and add `group:admin` / `title:manage`.

- [ ] **Step 8: Commit**

```bash
git add src/types/permission.type.ts src/auth/casl/ability.ts src/auth/casl/ability.test.ts src/auth/provider/AuthProvider.tsx .agents/ARCHITECTURE.md AGENTS.md
git commit -m "feat(auth): derive CASL rules from explicit keys, drop admin manage-all"
```

---

### Task 3: Settings screens follow the new rules

**Files:**

- Modify: `src/app/settings/role/schema/role.schema.ts`
- Modify: `src/app/settings/role/components/SettingsRoleForm.tsx`
- Modify: `src/app/settings/role/components/SettingsRoleRow.tsx:60-64`
- Modify: `src/app/settings/account/components/SettingsAccountRoleForm.tsx:82-83`
- Modify: `src/app/settings/group/hook/use-group-page.ts`, `src/app/settings/group/page.tsx`, `src/app/settings/group/components/SettingsGroupRow.tsx`
- Modify: `src/app/settings/group/hook/use-group-detail-page.ts`, `src/app/settings/group/[id]/page.tsx`, `src/app/settings/group/components/SettingsGroupDetailHeader.tsx`
- Modify (comments only): `src/app/calculator/page.tsx:38`, `src/app/settings/account/hook/use-account-page.ts:22,85,101`, `src/app/settings/account/components/SettingsAccountRow.tsx:20`, `src/app/settings/account/components/SettingsAccountLinkForm.tsx:24`
- Modify: `AGENTS.md` §1 directory tree (route folders are singular: `account`, `court`, `group`, `role`, `shuttlecock`, `title`)

**Interfaces:**

- Consumes: `GLOBAL_PERMISSION_KEYS` (Task 2). Ability rules: `delete Group` only from `group:admin` (Task 2).
- Produces: `canDeleteGroup(groupId: string): boolean` returned by `useGroupsPage`. `canDelete: boolean` returned by `useGroupDetailPage`. New prop `canDelete: boolean` on `SettingsGroupRow` and `SettingsGroupDetailHeader`.

- [ ] **Step 1: Role schema and form show only system keys**

`role.schema.ts`: `permissions: z.array(z.enum(GLOBAL_PERMISSION_KEYS as [PermissionKey, ...PermissionKey[]]))`, the same pattern as `title.schema.ts`. `SettingsRoleForm.tsx`: render only catalog items with `scope === 'global'` as one flat list (drop the scope headers, `SCOPE_LABELS` and `PermissionScope`). The count and "Chọn tất cả" use `GLOBAL_PERMISSION_KEYS`.

- [ ] **Step 2: Admin copy**

`SettingsRoleRow.tsx` Admin footer: `Giữ mọi quyền toàn hệ thống. Không tính tiền hay đánh dấu thanh toán: muốn làm thì liên kết với thành viên có chức danh phù hợp. Không chỉnh sửa hay xóa được.`
`SettingsAccountRoleForm.tsx` Admin text: `Mọi quyền toàn hệ thống (nhóm, sân, cầu, chức danh, phân quyền). Không gồm tính tiền và thu tiền của nhóm.`

- [ ] **Step 3: Group delete only for `group:admin`**

- In `use-group-page.ts`, add `canDeleteGroup(groupId)` = `ability.can('delete', asGroup({ id: groupId }))` and use it in `handleDelete`'s guard. `page.tsx` passes `canDelete={canDeleteGroup(group.id)}`, and `SettingsGroupRow` shows "Xóa nhóm" only when `canDelete`.
- In `use-group-detail-page.ts`, add `canDelete` the same way and use it in `handleDelete`. `[id]/page.tsx` passes it.
- In `SettingsGroupDetailHeader`, show the menu when `canManage || canDelete`. "Sửa thông tin nhóm" needs `canManage`. "Xóa nhóm" and its separator need `canDelete`.
- Fix the JSDoc comments that say `group:manage` allows delete. The `canCreateGroup` comment and the `handleCreate` message become `Chỉ người có quyền quản trị nhóm mới được tạo nhóm.`
- Comments that say "chỉ Admin" or "Admin thấy mọi nhóm" (files listed above) must describe the new rule: linking needs `group:admin` + `role:manage`, and the calculator lists only groups where the account's title has `session:write`.

- [ ] **Step 4: AGENTS.md directory tree**

Rename the settings route folders in the §1 tree and in rule 2 to the singular names that exist on disk.

- [ ] **Step 5: Verify**

Run: `npx next typegen && npx tsc --noEmit -p . && pnpm lint && pnpm format && node --test src/auth/casl/ability.test.ts`
Expected: 0 type errors, 0 lint errors, tests pass. `git diff --stat` after `pnpm format` shows only files from this task.

- [ ] **Step 6: Commit**

```bash
git add src/app/settings AGENTS.md
git commit -m "feat(settings): role form takes system keys only, group delete needs group:admin"
```

---

### Task 4: Manual check against the matrix

**Files:** none (no commit).

- [ ] **Step 1: Prepare local accounts**

`pnpm dev`. In local Studio (`http://127.0.0.1:54323` › Authentication), create four users: Admin, a leader, a treasurer, and a coordinator (role with `group:admin` only). Assign roles at `/settings/account` as Admin. At `/settings/title` give "Trưởng nhóm" all three group keys and "Thủ quỹ" `payment:mark`. Link the leader and treasurer to members of one group with those titles.

- [ ] **Step 2: Walk spec §5.1 row by row**

For each account, confirm each row of spec §5.1. In particular:

- Admin without a link: no "Tính tiền" in the sidebar, `/calculator` shows the denial screen, History shows no payment toggles or delete.
- Leader: can calculate and mark paid in their group, cannot delete the group, cannot edit their own title.
- Treasurer: can only mark paid.
- Coordinator: can create and delete groups, sees no link buttons, has no "Tài khoản" entry.
- Role form shows five keys. Title form shows three.

Expected: every row matches. Any mismatch goes back to the owning task.
