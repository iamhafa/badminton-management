<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Project Architecture & Conventions

> **Comprehensive Architecture Guide:**
> Detailed architecture, data flow and layer responsibilities are documented in [.agents/ARCHITECTURE.md](.agents/ARCHITECTURE.md). Consult it before adding features, changing stores, or touching the data layer.

## 1. Directory Structure & Colocation

Code is colocated per route under `src/app/<route>/`. Shared code lives in the top-level `src/` folders.

```text
src/
├── app/                                    # Next.js App Router
│   ├── layout.tsx                          # Root layout (QueryProvider, AuthProvider, AppShell, ConfirmDialog, Toaster)
│   ├── loading.tsx, error.tsx, global-error.tsx, not-found.tsx
│   ├── calculator/                         # /calculator: components/, hook/, schema/, utils/, layout.tsx, page.tsx
│   ├── history/                            # /history: components/, hook/, utils/, page.tsx
│   ├── login/                              # /login: components/, hook/, schema/, page.tsx
│   ├── statistic/                          # /statistic: components/, hook/, utils/, page.tsx
│   └── settings/                           # /settings/*
│       ├── layout.tsx                      # Settings container layout
│       ├── account/                        # components/, hook/, utils/, layout.tsx, page.tsx (accounts, system role, member links)
│       ├── court/                          # components/, hook/, schema/, layout.tsx, page.tsx
│       ├── group/                          # components/, hook/, schema/, utils/, layout.tsx, page.tsx, [id]/page.tsx
│       ├── role/                           # "Phân quyền" (system roles): components/, hook/, schema/, utils/, layout.tsx, page.tsx
│       ├── shuttlecock/                    # components/, hook/, schema/, layout.tsx, page.tsx
│       └── title/                          # "Chức danh" (member titles): components/, hook/, schema/, utils/, layout.tsx, page.tsx
│
├── auth/                                   # Auth & CASL RBAC module (casl/, guard/, hook/, provider/, index.ts); CASL actions are verbs, subjects are entities (Group, Session, Court...)
│
├── components/                             # Cross-route shared UI
│   ├── common/                             # ConfirmDialog, LoadingState, ReloadButton, RoleBadge (+ GenderTag, GuestBadge: who the player is), PlayerTag (status under the name: prepaid, water)
│   ├── form/                               # MoneyInput, FieldError
│   ├── layout/                             # AppShell, AppSidebar, HeaderLayout
│   ├── provider/                           # QueryProvider (QueryClient + online/offline listener)
│   ├── settings/                           # Settings list building blocks: SettingsPageHeader, SettingsListCard, SettingsListItem, SettingsInlineForm, SettingsColorIconPicker
│   └── ui/                                 # shadcn/ui primitives (@base-ui/react) — DO NOT EDIT DIRECTLY
│
├── enum/                                   # Shared enums: query-key.enum.ts (EQueryKey)
├── hook/                                   # Shared hooks: TanStack Query (use-query-*), use-mobile
├── libs/supabase/                          # Data access layer only: client/supabase.client.ts, types/database.type.ts, api/
├── store/                                  # Zustand UI stores: confirm.store, connection.store
├── style/                                  # globals.css (Tailwind CSS v4)
├── types/                                  # Domain types (*.type.ts); permission.type.ts holds PERMISSION_CATALOG
└── utils/                                  # Pure helpers: date.util.ts, error.util.ts, format.util.ts, session.util.ts
```

## 2. Core Architectural Rules

1. **Colocation & boundaries**:
   - Code used by only one route lives in that route's folder (`components/`, `hook/`, `schema/`, `utils/`).
   - Move it to the shared `src/` folders only when a second route needs it.
   - Routes must not import from each other (e.g. `app/calculator` must not import from `app/settings`). Shared code must not import from `src/app/`.

2. **`page.tsx` is UI only**:
   - `page.tsx` holds the screen's main layout and JSX. Do not wrap the whole screen in one big component (e.g. a `HistoryList` rendered alone by the page); `components/` only holds smaller pieces (cards, forms, headers, empty states).
   - Page state and handlers live in a route hook: `app/calculator/hook/use-calculator.ts`, `app/settings/<tab>/hook/use-<tab>-page.ts` (`use-courts-page.ts`, `use-shuttlecock-page.ts`, `use-group-page.ts`, `use-group-detail-page.ts`, `use-role-page.ts`, `use-titles-page.ts`, `use-account-page.ts`), `app/history/hook/use-history-page.ts`, `app/statistic/hook/use-statistic-page.ts`, `app/login/hook/use-login-page.ts`.
   - Pure calculations live in the route's `utils/` (e.g. `app/calculator/utils/calculate-bill.util.ts` for `calculateBill`). No React there.
   - The settings list screens (`court`, `shuttlecock`, `role`, `title`, `group`, `account`) are built from the shared pieces in `src/components/settings/`: `SettingsPageHeader` (title, count, one-line description, add button), `SettingsListCard` (loading / offline / error / empty states + the list), `SettingsListItem` (row frame with a "⋯" action menu; optional `href` makes the content a link, other links then go in `footer`), `SettingsInlineForm` (form frame with title, helper text, Hủy/submit, Esc and Ctrl/Cmd+Enter). Entity-specific row content, form fields and save/delete logic stay in the route (`SettingsCourtRow`, `SettingsCourtForm`, `use-courts-page.ts`, ...). The form-open state (one inline form at a time: `'new'` | row id | `null`, or a boolean when the screen only creates) lives in each screen's own hook. New settings list screens must reuse these pieces.

3. **Component naming**:
   - Every component file under `src/app/` is prefixed with its top-level screen name, so it is easy to find and never collides with shared components:
     - `/calculator` -> `Calculator*` (`CalculatorBillSummaryCard`, `CalculatorSessionCostForm`, ...)
     - `/history` -> `History*` (`HistorySessionCard`, `HistoryPaymentControl`, ...)
     - `/login` -> `Login*` (`LoginCourtPanel`)
     - `/statistic` -> `Statistics*` (`StatisticsLeaderboard`, `StatisticsAttendanceTier`, ...)
     - `/settings/*` -> `Settings<Entity>*` (`SettingsCourtForm`, `SettingsCourtRow`, `SettingsGroupForm`, `SettingsGroupRow`, `SettingsGroupDetailHeader`, `SettingsGroupMemberForm`, `SettingsGroupMemberRow`, `SettingsRoleForm`, `SettingsRoleRow`, `SettingsTitleForm`, `SettingsTitleRow`, `SettingsAccountRow`, `SettingsAccountRoleForm`, `SettingsAccountLinkForm`, `SettingsShuttlecockForm`, `SettingsShuttlecockRow`). The shared, entity-agnostic `src/components/settings/` pieces use `Settings*` without an entity (`SettingsListItem`, ...).
   - Named exports follow the same prefix (`SettingsCourtAddForm`, `SettingsCourtEditForm`, ...).
   - New route components must follow this prefix rule.

4. **Data model = database (no mapper)**:
   - The database is **Supabase (Postgres)**. The schema (tables, check constraints, rpc functions, triggers, RLS policies) lives in SQL migrations under `supabase/migrations/`. Develop against the local stack (`npx supabase start`, Docker) or linked remote (`pnpm db:sync:prod`). Do not change the schema in a Dashboard by hand: add a migration with `npx supabase migration new <name>` and apply it with `pnpm db:sync:local` / `pnpm db:sync:prod`. Read `src/libs/supabase/types/database.type.ts` to see the current tables and functions.
   - Every table has `created_at` and `updated_at`; a `set_updated_at` trigger (moddatetime) maintains `updated_at`, so the app never sets it on updates. There is no soft delete (`deleted_at`): deleting always removes the row, and foreign keys (`on delete set null` / `cascade`) handle related rows.
   - App types use the database rows directly (snake_case, `null` for empty): `src/types/*.type.ts` only alias `Tables<'...'>` from `src/libs/supabase/types/database.type.ts` and narrow enum columns (`gender`, `role_color`, `paid_method`...). Do not add mapper functions that rename fields.
   - Form schemas in `src/app/<route>/schema/` use column names too (`female_cap`, `tube_price`). Form-only quirks (a `<select>` uses `''` for "none") are converted to `null` right where the row is built.
   - Titles and permissions: `member_titles` ("Chức danh", badge shared by all groups) and `roles` ("Phân quyền", system role of a login account, `is_admin` = holds every system key). Permissions are granted through `title_permissions` (group-scope keys only) and `role_permissions` (system keys only); `permission_key` is `text` with a `check` constraint, not a foreign key. `members.title_id` is the member's title; `members.profile_id` links a member to a login account (one account per member per group, editing it needs both `group:admin` and `role:manage`). RLS uses `has_permission(perm)` (system-wide; Admin has only the system keys) and `has_group_permission(perm, group_id)` (the linked member's title in that group, plus `group:manage` for `group:admin` holders).
   - The permission keys live in two places: `PERMISSION_CATALOG` (TS) and the two `check` constraints (SQL). When adding a permission, change both. Adding a key needs both a migration and a catalog edit; there is no automated check, the duplication is accepted.
   - `database.type.ts` is generated: after adding a migration, run `pnpm db:types:local` (or `pnpm db:types:prod`). Never edit it by hand.

5. **`src/libs/`**:
   - Only external service integrations: the Supabase client and the class APIs `CourtApi`, `GroupApi`, `MemberTitleApi`, `ProfileApi`, `RoleApi`, `SessionApi`, `ShuttlecockApi` (`src/libs/supabase/`).
   - There is no `permissions` table and no `PermissionApi`: the permission list is the `PERMISSION_CATALOG` constant in `src/types/permission.type.ts` (key, label, description, scope `group` | `global`). `PermissionKey`, `ALL_PERMISSION_KEYS`, `GROUP_PERMISSION_KEYS` and `GLOBAL_PERMISSION_KEYS` derive from it.
   - Writes that touch several tables go through Postgres functions called with `rpc` (`save_session`, `save_group`, `set_default_shuttlecock`), so they run in one transaction.
   - `src/enum/` holds shared enums; TanStack query / mutation keys always come from `EQueryKey` (`query-key.enum.ts`).
   - Never put UI form schemas, React hooks or calculation helpers in `src/libs/`.

6. **`src/components/ui/`**:
   - Managed by **shadcn/ui**. **DO NOT MODIFY** these files. Customize from parent components with Tailwind classes or wrapper components.
   - Add new primitives with `pnpm dlx shadcn@latest add <name>` (on this machine prefix with `NODE_OPTIONS=--use-system-ca` if the registry certificate check fails).

7. **Server data vs UI state**:
   - Server data goes through **TanStack Query** hooks in `src/hook/use-query-*.ts` only. Save mutations invalidate the matching query key; deleting a session and updating payment marks are optimistic (see ARCHITECTURE.md).
   - `src/store/` (Zustand) holds only small global UI state (`confirm.store.ts`, `connection.store.ts`). No large "God" stores or contexts.

8. **`src/utils/`**:
   - Pure, stateless functions without React or SDK dependencies. Every `.ts` file in a `utils/` folder (shared or route) is named `<name>.util.ts` (`format.util.ts`, `calculate-bill.util.ts`).

9. **Imports**:
   - Inside the same route folder use relative paths (`./components/...`, `../schema/...`). Everything else uses the `@/` alias.

10. **Routing & redirects** (in `next.config.ts`):
    - `/` -> `/statistic` (permanent 308), `/settings` -> `/settings/groups` (temporary 307).
    - Routes: `/statistic` (default page), `/calculator`, `/history`, `/login`, `/settings/group`, `/settings/group/[id]`, `/settings/title` (Chức danh), `/settings/role` (Phân quyền), `/settings/account`, `/settings/court`, `/settings/shuttlecock`.
    - Permissions follow the CASL guide: actions are verbs (`manage`, `create`, `update`, `delete`, `markPaid`, `assign`), subjects are entities (`Group`, `Session`, `Court`, `Shuttlecock`, `Role`, `MemberTitle`, `Account`, `Member`, `all`), and `AppAbilities` lists the valid pairs. Permission keys are translated to rules only in `defineAbilityFor` (`src/auth/casl/ability.ts`); keep it in line with RLS and the guard triggers. There is no `manage all` rule, not even for Admin: Admin's role counts as holding every system key (`group:admin` creates/deletes groups, `title:manage` manages titles, plus `court:manage`, `shuttlecock:manage`, `role:manage`), and group rights come only from the linked member's title. Do not check `isAdmin` in screens: express it as a rule.
    - Route access uses `PermissionGuard` in each `layout.tsx` with a subject type, e.g. `<PermissionGuard I="update" a="Group">` ("on at least one group"). Checks on one record use `ability.can('update', asGroup(group))` / `ability.can('markPaid', asSession(bill))`; never pass a plain object. Read the ability with `useAppAbility()` and use the typed `Can` from `@/auth` in JSX.
    - `typedRoutes` is on: `href` and `router.push()` only accept existing routes.

## 3. Code Standards & Verification

- Follow [.agents/rules/coding-conventions.md](.agents/rules/coding-conventions.md) (prefer `lodash` named imports like `import { isNull, isNil } from 'lodash'` for type and null/empty checks).

Before finalizing any task, run:

- Route types + TypeScript: `npx next typegen && npx tsc --noEmit -p .`
  - `next typegen` refreshes route types when the dev server is not running. If `tsc` reports errors only inside `.next/dev/types/` after moving routes, the dev-server cache is stale: restart `pnpm dev` (or delete `.next/dev`).
- Linting: `pnpm lint`
- Formatting: `pnpm format`
