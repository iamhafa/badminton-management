# Project Architecture & System Design

## 1. System Overview

Badminton Management is a Next.js (App Router) web app for a badminton club: it splits the cost of each session (court, shuttlecocks, optional drinking water) between players, applies a per-group female price cap, and stores session history in Supabase (Postgres).

Stack: Next.js 16 (Turbopack, `cacheComponents`, `typedRoutes`, React Compiler), React 19, TypeScript, Tailwind CSS v4, shadcn/ui on `@base-ui/react`, TanStack Query, Zustand, react-hook-form + zod, Supabase (Postgres) via `@supabase/supabase-js`.

All pages are Client Components that load data in the browser through TanStack Query.

---

## 2. Directory Structure & Colocation Strategy

The codebase uses **route-based feature colocation**: components, hooks, form schemas and pure helpers that only one route needs live inside that route's folder. Shared code lives in the top-level `src/` folders.

```text
src/
├── app/                                    # Next.js App Router
│   ├── layout.tsx                          # Root layout (QueryProvider, AuthProvider, AppShell, ConfirmDialog, Toaster)
│   ├── loading.tsx                         # Suspense fallback (uses LoadingState)
│   ├── error.tsx, global-error.tsx, not-found.tsx
│   │
│   ├── calculator/                         # /calculator (session cost calculation)
│   │   ├── components/                     # CalculatorBillSummaryCard, CalculatorParticipantSelector,
│   │   │                                   # CalculatorSessionCostForm, CalculatorGuestForm
│   │   ├── hook/use-calculator.ts          # Screen state: group/court/shuttlecock selection, players, guests, water toggle, reset
│   │   ├── utils/calculate-bill.util.ts         # Pure bill math: calculateBill, rounding, female cap split
│   │   ├── utils/title-snapshot.util.ts         # Chức danh -> snapshot role / role_color / role_icon của session_players
│   │   ├── schema/guest.schema.ts          # Guest form schema
│   │   ├── layout.tsx                      # PermissionGuard (create Session)
│   │   └── page.tsx
│   │
│   ├── history/                            # /history (saved sessions)
│   │   ├── components/                     # HistoryEmptyStates (loading / empty / all-settled),
│   │   │                                   # HistorySessionCard (expandable session, payment marks, delete),
│   │   │                                   # HistoryPaymentControl (per-player paid toggle, transfer only), HistoryMonthHeader
│   │   ├── hook/use-history-page.ts        # queries, filters, payment / delete handlers (page state)
│   │   ├── utils/filter.util.ts                 # ALL_GROUPS, buildGroupFilterOptions, filterSessionsByGroup
│   │   ├── utils/month.util.ts                  # groupSessionsByMonth (with month total / outstanding), sessionDateParts
│   │   ├── utils/payment.util.ts                # getPaymentSummary, unpaidPlayerIds, formatPaidAt
│   │   └── page.tsx
│   │
│   ├── login/                              # /login (email/password login, Split Court UI)
│   │   ├── components/LoginCourtPanel.tsx
│   │   ├── hook/use-login-page.ts
│   │   ├── schema/login.schema.ts
│   │   └── page.tsx
│   │
│   ├── statistic/                          # /statistic (monthly statistics)
│   │   ├── components/                     # StatisticsStatTile, StatisticsCalendarDay, StatisticsSessionItem,
│   │   │                                   # StatisticsLeaderboard, StatisticsAttendanceTier, StatisticsMedal,
│   │   │                                   # StatisticsSkeleton, StatisticsEmptyMonth
│   │   ├── hook/use-statistics-page.ts     # month / group / day state, wires queries to utils/stats.util.ts
│   │   ├── utils/stats.util.ts                  # buildStatisticsGroups, summarizeSessions, buildCalendar, buildSessionRows, buildLeaderboard
│   │   ├── utils/calendar.util.ts               # buildMonthGrid, WEEKDAY_HEADERS
│   │   ├── utils/color.util.ts                  # groupColor (group colors, never the app green)
│   │   └── page.tsx
│   │
│   └── settings/                           # /settings/*
│       ├── layout.tsx                      # Settings container layout
│       ├── group/                          # /settings/group and /settings/group/[id]
│       │   ├── layout.tsx                  # PermissionGuard (update Group)
│       │   ├── page.tsx                    # Group summary list + create group
│       │   ├── [id]/page.tsx               # Group detail: edit settings, delete, manage members
│       │   ├── hook/                       # use-groups-page, use-group-detail-page
│       │   ├── components/                 # SettingsGroupRow, SettingsGroupForm, SettingsGroupDetailHeader, SettingsGroupMemberForm, SettingsGroupMemberRow
│       │   ├── utils/                      # draft.util.ts, delete-group.util.ts
│       │   └── schema/                     # group.schema.ts, member.schema.ts (title_id)
│       ├── title/                          # /settings/title ("Chức danh": member_titles + title_permissions)
│       │   ├── layout.tsx                  # PermissionGuard (update MemberTitle)
│       │   ├── page.tsx
│       │   ├── hook/use-titles-page.ts
│       │   ├── components/                 # SettingsTitleRow, SettingsTitleForm
│       │   ├── utils/draft.util.ts
│       │   └── schema/title.schema.ts
│       ├── role/                           # /settings/role ("Phân quyền": vai trò hệ thống + role_permissions)
│       │   ├── layout.tsx                  # PermissionGuard (update Role)
│       │   ├── page.tsx
│       │   ├── hook/use-role-page.ts
│       │   ├── components/                 # SettingsRoleRow, SettingsRoleForm
│       │   ├── utils/draft.util.ts
│       │   └── schema/role.schema.ts
│       ├── account/                        # /settings/account (tài khoản: đổi vai trò hệ thống, liên kết thành viên)
│       │   ├── layout.tsx                  # PermissionGuard (update Account)
│       │   ├── page.tsx
│       │   ├── hook/use-account-page.ts
│       │   ├── components/                 # SettingsAccountRow, SettingsAccountRoleForm, SettingsAccountLinkForm
│       │   └── utils/link.util.ts          # hasDuplicateLink, lọc thành viên chưa liên kết
│       ├── court/                          # /settings/court
│       │   ├── layout.tsx                  # PermissionGuard (update Court)
│       │   ├── page.tsx
│       │   ├── hook/use-courts-page.ts
│       │   ├── components/                 # SettingsCourtRow, SettingsCourtForm
│       │   └── schema/court.schema.ts
│       └── shuttlecock/                    # /settings/shuttlecock
│           ├── layout.tsx                  # PermissionGuard (update Shuttlecock)
│           ├── page.tsx
│           ├── hook/use-shuttlecocks-page.ts
│           ├── components/                 # SettingsShuttlecockRow, SettingsShuttlecockForm
│           └── schema/shuttlecock.schema.ts
│
├── auth/                                   # Auth & CASL RBAC
│   ├── casl/ability.ts                     # AppAbilities, defineAbilityFor(...), asGroup / asSession / asRole / asAccount
│   ├── casl/react.ts                       # 'use client': typed <Can>, useAppAbility()
│   ├── guard/PermissionGuard.tsx           # Route/page permission guard (<PermissionGuard I="update" a="Court">)
│   ├── hook/use-auth.ts                    # useAuth(): login state, profile, role (no ability)
│   ├── provider/AuthProvider.tsx           # Supabase session + profile/role + memberships + CASL AbilityProvider
│   └── index.ts
│
├── components/                             # Cross-route reusable UI
│   ├── common/                             # ConfirmDialog, LoadingState, ReloadButton, RoleBadge (+ GenderTag, GuestBadge), PlayerTag
│   ├── form/                               # MoneyInput, FieldError
│   ├── layout/                             # AppShell, AppSidebar, HeaderLayout
│   ├── provider/QueryProvider.tsx          # QueryClient + browser online/offline listener
│   ├── settings/                           # Settings list building blocks (entity-agnostic)
│   │   ├── SettingsPageHeader.tsx          # Title, count pill, one-line description, add button
│   │   ├── SettingsListCard.tsx            # Loading / offline / error / empty states, create form slot, list card
│   │   ├── SettingsColorIconPicker.tsx     # Color + icon picker shared by title and role forms
│   │   ├── SettingsListItem.tsx            # Row frame + "⋯" action menu; optional href (content = link), footer, accent bar
│   │   └── SettingsInlineForm.tsx          # Form frame: title, helper text, Hủy/submit, Esc, Ctrl/Cmd+Enter
│   └── ui/                                 # shadcn/ui primitives — DO NOT EDIT DIRECTLY
│
├── enum/query-key.enum.ts                  # EQueryKey
├── hook/                                   # Shared TanStack Query hooks & UI hooks
│   ├── use-query-court.ts                  # useQueryCourts, useMutateSaveCourt, useMutateDeleteCourt
│   ├── use-query-group.ts                  # useQueryGroups, useMutateSaveGroup, useMutateDeleteGroup
│   ├── use-query-member-title.ts           # useQueryMemberTitles, useMutateSaveMemberTitle, useMutateSaveTitlePermissions, useMutateDeleteMemberTitle
│   ├── use-query-profile.ts                # useQueryProfiles, useQueryMemberships, role update + useMutateLinkMember
│   ├── use-query-role.ts                   # useQueryRoles, useSaveRoleMutation, useMutateSaveRolePermissions, useDeleteRoleMutation
│   ├── use-query-session.ts                # useQuerySessions, useQueryUnsettledSessions, useQueryMonthSessions, useMutateSaveSession,
│   │                                       # useMutateDeleteSession, useMutateUpdatePayments
│   ├── use-query-shuttlecock.ts            # useQueryShuttlecocks, useMutateShuttlecock, useMutateSetDefaultShuttlecock, useMutateDeleteShuttlecock
│   └── use-mobile.ts                       # useIsMobile hook for mobile breakpoint detection
│
├── libs/supabase/                          # Data access layer only
│   ├── client/supabase.client.ts           # SupabaseClientApi base class: lazy client (env validated with zod), auth, isNetworkError
│   ├── types/database.type.ts              # Generated by `pnpm db:types` — do not edit by hand
│   ├── api/                                # Static class APIs: CourtApi, GroupApi, MemberTitleApi, ProfileApi, RoleApi, SessionApi, ShuttlecockApi
│   └── index.ts
│
├── stores/                                 # Zustand UI stores
│   ├── confirm.store.ts                    # confirm(): promise-based confirmation dialog
│   └── connection.store.ts                 # cloudStatus: 'connecting' | 'online' | 'offline'
│
├── style/globals.css                       # Tailwind CSS v4
├── types/                                  # Domain types (*.type.ts); permission.type.ts holds PERMISSION_CATALOG
└── utils/                                  # Pure helpers
    ├── date.util.ts                        # Date parsing/formatting, weekday, nowIso, todayIso
    ├── error.util.ts                       # errorMessage
    ├── format.util.ts                      # formatVND, describePayable, SHUTTLES_PER_TUBE, presets
    └── session.util.ts                     # countPlayers, sumRoundedPayable
```

---

## 3. Layer Responsibilities & Boundaries

### 3.1. Routes (`src/app/<route>/`)

- `page.tsx` contains UI (JSX) only. It reads everything it needs from one route hook.
- Route hooks (`hook/use*.ts`) hold page state and handlers: loading/error flags, duplicate-name checks, create/update/delete handlers, toasts, confirm dialogs.
- Pure calculations go in the route's `utils/` (no React), so they can be tested and reused.
- A route never imports from another route. When a second route needs something, move it to the shared folders.

### 3.2. Component naming

- Every component file under `src/app/` is prefixed with its top-level screen name: `Calculator*` in `/calculator`, `History*` in `/history`, `Settings<Entity>*` in `/settings/*` (`SettingsCourtForm`, `SettingsGroupForm`, `SettingsGroupMemberForm`, `SettingsGroupMemberRow`, `SettingsShuttlecockForm`). Named exports use the same prefix. New route components follow the same rule.

### 3.3. `src/libs/` (data access layer)

- Only the Supabase client and the class APIs. All database reads and writes go through them.
- Multi-table writes call Postgres functions with `rpc` so they run in one transaction.
- Never put UI state, React hooks, calculation helpers or form schemas here.

### 3.4. `src/components/ui/` (design system primitives)

- Managed by **shadcn/ui** on `@base-ui/react`. **DO NOT MODIFY.** Customize via props, `className`, or wrapper components.

### 3.5. `src/hook/` vs `src/stores/`

- Server data (Supabase) goes only through TanStack Query hooks in `src/hook/`.
- Zustand stores hold only small global UI state (`src/stores/confirm.store.ts`, `connection.store.ts`). No large stores or contexts.

### 3.6. `src/utils/`

- Stateless, deterministic, no React / DOM / network dependencies. Concise file names (`date.util.ts`, not `date-utils.ts`).
- `session.util.ts` holds helpers shared by several routes: `countPlayers`, `sessionGroupKey` (group id, or `deleted:<group_name>` for sessions of a deleted group), `sessionGroupName`.

---

## 4. Data Flow

```
page.tsx (UI only)
   │ uses
   ▼
route hook (useCourtsPage, useCalculator, ...)
   │ uses
   ▼
TanStack Query hooks (useQuery*, useMutate*)  ──►  QueryCache onSuccess/onError ──► connection.store
   │ call
   ▼
Supabase class APIs (CourtApi, GroupApi, ...)
   │
   ▼
Supabase (Postgres, REST via PostgREST)
```

1. **Queries**
   - Query hooks use `initialData: []` with `initialDataUpdatedAt: 0`, so `data` is never `undefined` and a fetch runs on mount.
   - There is no soft delete. Groups, courts and shuttlecocks are hard-deleted (`GroupApi.delete`, `CourtApi.delete`, `ShuttlecockApi.delete`): `members.group_id` is `on delete cascade`; `sessions.group_id`, `sessions.court_id`, `sessions.shuttlecock_id` and `groups.default_court_id` are `on delete set null`, and sessions keep `group_name` / `court_name` / `shuttle_brand`, so history is unaffected. The history group filter keys sessions of deleted groups by their saved `group_name` (`sessionGroupKey`). The delete mutations also invalidate `['groups']` / `['sessions']`.
   - Defaults (set in `QueryProvider`): `staleTime` 60 s, `retry` 1.

2. **Mutations**
   - Save mutations invalidate their query key (`['courts']`, `['groups']`, ...) so the list is re-fetched from the database.
   - Exceptions (optimistic): `useMutateDeleteSession` removes the session from every `['sessions', ...]` cache immediately, and `useMutateUpdatePayments` applies payment marks immediately. Both restore the previous caches if the write fails. After a payment write, only `['sessions', 'sessions-unsettled']` is re-fetched (after the last of several quick writes), so a session that becomes settled leaves the "Chưa thu đủ" list.

   - `useQueryMonthSessions(month)` (key `['sessions', 'sessions-month', 'yyyy-MM']`, `SessionApi.fetchByMonth`) loads one month for `/statistic`. It uses `placeholderData: keepPreviousData` instead of `initialData: []`, so switching months keeps the previous month on screen instead of flashing the empty state. Being under the `['sessions']` prefix, it is refreshed / updated by every session mutation above.

3. **Connection status**
   - `QueryProvider` sets `connection.store` from two sources: every query success/error (`QueryCache` callbacks) and the browser `online`/`offline` events.
   - `HeaderLayout` shows the status. Pages disable edit actions while not online.
   - There is no offline persistence: without a connection, data cannot be loaded or saved.

---

## 5. Calculator Rules (summary)

- Shuttle cost = tube price / 12 × shuttles used.
- Court + shuttle cost is split evenly; if the even share is above the group's female cap and there are men, each woman pays the cap and the men split the rest.
- Water is optional (switch, off by default). When on, it is split only among players who drink; the water buyer's advance is subtracted from their amount.
- Each person's amount is rounded to the nearest 1,000đ (≥ 500đ rounds up), so the total collected can differ slightly from the total cost.
- The female cap comes from the group settings (read-only on the calculator). Saved sessions keep a copy of all values used.

### Payment tracking (History screen)

- Each `session_players` row has `paid_method` ('TRANSFER' | 'CASH' | null) and `paid_at`. `null` = not paid yet. A `check` keeps both null or both set. The UI only writes 'TRANSFER' (everyone pays by bank transfer); 'CASH' remains for old rows.
- Marking / unmarking one player shows a toast with "Hoàn tác" that restores the previous method and `paid_at`.
- Amounts come from `rounded_payable` on the same row: > 0 must pay, < 0 gets a refund (e.g. the water buyer), 0 needs nothing.
- `SessionApi.updatePayments(sessionId, playerIds, method, paidAt)` updates those two columns for the given players in one request.
- "Chưa thu đủ" filtering runs in the database: `SessionApi.fetchUnsettled()` embeds `session_players` a second time as an empty `unpaid:session_players!inner()` filtered by `paid_method is null` and `rounded_payable <> 0` (query key `['sessions', 'sessions-unsettled']`). The group filter is still applied in the browser on top of it. Per-session payment summaries and outstanding totals are computed in the browser (`app/history/utils/payment.util.ts`).

### Statistics screen

- One month at a time (default: the current month; "next" stops at the current month). Figures count every `session_players` row, guests included.
- Leaderboard per group, regular members only (`type = 'REGULAR'`, `player_id = members.id`): current members of the group (0 sessions shown too) plus people who played that month but have left the group (name / gender from their latest session). Deleted groups list only people who played.
- Dense ranking by session count: equal counts share a rank and the next count gets the next rank (6, 5, 5, 4 → 1, 2, 2, 3). Each rank is one attendance tier ("Đi đủ 7/7 buổi", "Đi 6/7 buổi"... "Chưa đi buổi nào"); the first 3 tiers with at least 1 session get a gold / silver / bronze medal, and the card header names the top tier.

## 6. Data Model, Forms & Schemas

- The database schema lives in `supabase/migrations/` and is developed against the local Supabase stack (`npx supabase start`); `src/libs/supabase/types/database.type.ts` is generated from it with `pnpm db:types:local`. Every table has `created_at` / `updated_at` (trigger `set_updated_at` keeps `updated_at` current). Tables: `courts`, `shuttlecocks`, `groups`, `members`, `sessions`, `session_players`, `profiles`, `roles`, `member_titles`, `title_permissions`, `role_permissions`; `check` constraints for enum columns; rpc functions `save_session`, `save_group`, `set_default_shuttlecock`. Every table is publicly readable; writes go through the RLS policies described in 6.2.

### 6.1. Titles, system roles and permissions

Two separate concepts, never mixed:

- **Chức danh (title)**: `member_titles` (name, color, icon, position). Shared by all groups, assigned to a group member through `members.title_id` (`on delete set null`). Its permissions are rows of `title_permissions (title_id, permission_key)`. Only the three group-scope keys are allowed. Managed at `/settings/title`.
- **Vai trò hệ thống (system role)**: `roles` (name, color, icon, position, `is_admin`), assigned to a login account through `profiles.role_id`. Its permissions are rows of `role_permissions (role_id, permission_key)`, any of the five system keys (never a group key). The row with `is_admin = true` (Quản trị viên) holds the five system keys implicitly and is locked in the UI and by trigger. Managed at `/settings/role` ("Phân quyền"); the account-to-role assignment is at `/settings/account`.
- `roles.permissions` and `members.role_id` no longer exist (dropped by migration `titles_and_permissions_contract`).
- **Account-to-member link**: `members.profile_id` (`profiles.id`, `on delete set null`, `null` = not linked). A partial unique index `members_one_profile_per_group_idx (group_id, profile_id) where profile_id is not null` allows one linked member per account per group, but the same account may be linked in several groups. Only a user with the link right (see 6.2) can change `profile_id` (trigger `guard_member_profile_link`).
- **Snapshots**: a saved session keeps `role` / `role_color` / `role_icon` on each `session_players` row, copied from the player's title at save time (`app/calculator/utils/title-snapshot.util.ts`). History and Statistic read only the snapshot, so later title changes do not rewrite old sessions.

### 6.2. Permission catalog (two places)

- There is **no `permissions` table**. The catalog is the constant `PERMISSION_CATALOG` in `src/types/permission.type.ts` (`key`, `label`, `description`, `scope`). `PermissionKey`, `PermissionScope`, `ALL_PERMISSION_KEYS`, `GROUP_PERMISSION_KEYS` and `GLOBAL_PERMISSION_KEYS` are derived from it. Screens read labels and scopes from this constant, not from a query.
- Keys and scope:

  | Key                  | Scope  | Assigned to | Allows                                                                                          |
  | -------------------- | ------ | ----------- | ----------------------------------------------------------------------------------------------- |
  | `group:admin`        | global | role        | Create and delete groups; edit every group, its members and their titles.                       |
  | `court:manage`       | global | role        | Add, edit, delete courts.                                                                       |
  | `shuttlecock:manage` | global | role        | Add, edit, delete shuttlecocks; set the default.                                                |
  | `title:manage`       | global | role        | Add, edit, delete titles and their permissions.                                                 |
  | `role:manage`        | global | role        | Add, edit, delete roles and their permissions; assign roles to accounts. Does not cover titles. |
  | `group:manage`       | group  | title       | Edit own group (name, female cap, default court) and its members and their titles. Not delete.  |
  | `session:write`      | group  | title       | Calculate and save sessions, delete sessions, change the prepayer, mark payments.               |
  | `payment:mark`       | group  | title       | Mark or unmark payments.                                                                        |

- Roles take only the five global keys, titles only the three group keys. The admin role holds the five global keys and no group key; an admin does group work only through the title of a member it is linked to, in that group only.
- **Link right**: linking or unlinking an account to a member, deleting a linked member, or moving it to another group needs **both** `group:admin` and `role:manage` (SQL `can_link_members()`). There is no separate key. Holders of the link right are also exempt from the "own title" locks (see 6.3).
- In the database, `permission_key` is `text` with a `check`: `title_permissions_permission_key_check` (the three group keys) and `role_permissions_permission_key_check` (the five global keys).
- The key list therefore lives in **two places**: the TypeScript catalog and the SQL `check` constraints. Adding or renaming a key needs both a new migration (replace the constraints) and a catalog edit. There is no automated check between the two; the duplication is accepted.

### 6.3. Permission functions and RLS

- `has_permission(p_permission text)`: true when `role_permissions` of the current user's role contains the key, or the role `is_admin` **and** the key is one of the five global keys. Admin does not pass for group keys.
- `has_group_permission(p_permission text, p_group_id text)`: true when the user is linked to a member of `p_group_id` whose title has the key in `title_permissions`. Only for `group:manage` it is also true when `has_permission('group:admin')`. It no longer falls back to `has_permission(p_permission)`.
- `can_link_members()`: the link right, `has_permission('group:admin') and has_permission('role:manage')`. Executable by `authenticated` and `service_role` only.
- All three functions are `security definer`, `stable`, `set search_path = ''`, and return `false` without a login. `is_admin()` only identifies the admin role (who may assign the admin role, and the admin role lock).
- RLS (all tables publicly readable; writes are for the `authenticated` role):
  - `groups`: insert (`groups insert by group admin`) and delete (`groups delete by group admin`) need `group:admin`; update needs `group:manage` on that group (which `group:admin` also grants).
  - `members`: all writes need `group:manage` on `group_id`.
  - `sessions`: insert, update and delete need `session:write` on `group_id`. A session whose group was deleted (`group_id = null`) cannot be edited by anyone.
  - `session_players`: insert and delete need `session:write`; update needs `payment:mark` or `session:write`, always checked against the `group_id` of the parent session.
  - `courts`, `shuttlecocks`: `court:manage` / `shuttlecock:manage` (global).
  - `roles`, `role_permissions`: `role:manage` (global).
  - `member_titles`, `title_permissions`: `title:manage` (global).
- Guard triggers: `guard_roles_change` (system role cannot be created, edited or deleted from a login; a user cannot delete the role they hold), `guard_profile_role_change` (no changing your own role; only an admin assigns or removes the admin role), `guard_member_profile_link` (only the link right changes `members.profile_id`, deletes a linked member or moves it to another group; nobody changes their own title except with the link right), `guard_role_permissions_change` (no editing the admin role's or your own role's keys; non-admins grant only keys they hold), `guard_title_permissions_change` (no editing the keys of a title you hold in any group, except with the link right; there is no "only keys you hold" rule for titles).
- Data migration and seeding (copying titles, assigning roles) are manual SQL scripts, not part of migrations. Migrations contain structure only, with one exception: `role_separation` adds `title:manage` to every role holding `role:manage` and deletes group keys from `role_permissions` before replacing the check constraint (group keys are not converted to `group:admin`).

### 6.4. CASL model (client)

The ability follows the CASL guide: **actions are verbs, subjects are domain entities, conditions use real columns**. Permission keys (`PERMISSION_CATALOG`) are storage only; they are translated to rules in one place, `defineAbilityFor` in `src/auth/casl/ability.ts`.

- `AppAbilities` lists the **valid (action, subject) pairs** ("Safer permissions inference" in the CASL TypeScript guide), so a wrong pair does not compile in `ability.can`, `can`/`cannot`, `<Can>` or `PermissionGuard`:

  | Subject                               | Actions                                        | Instance type (conditions)                                                | Fields                      |
  | ------------------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------- | --------------------------- |
  | `all`                                 | `manage`                                       |                                                                           |                             |
  | `Court`, `Shuttlecock`, `MemberTitle` | `manage`, `create`, `update`, `delete`         |                                                                           |                             |
  | `Role`                                | same + `assign` (give this role to an account) | `RoleSubject` = `{ id, is_admin }`, `asRole`                              |                             |
  | `Account`                             | `manage`, `update`                             | `AccountSubject` = `{ id, is_admin }` (holds the admin role), `asAccount` | `role_id`                   |
  | `Member`                              | `manage`, `update`                             |                                                                           | `profile_id` (account link) |
  | `Group`                               | `manage`, `create`, `update`, `delete`         | `GroupSubject` = `{ id }`, `asGroup`                                      |                             |
  | `Session`                             | same + `markPaid`                              | `SessionSubject` = `{ group_id }`, `asSession`                            |                             |

  `manage` and `all` are CASL keywords (any action, any subject).

- Key to rule mapping (must match RLS):

  | Source                                | Rule                                                                                                                                                                                                                           |
  | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
  | `group:admin` (role)                  | `can(['create', 'update', 'delete'], 'Group')`                                                                                                                                                                                 |
  | `group:admin` **and** `role:manage`   | `can('update', 'Member', 'profile_id')` (account link, SQL `can_link_members()`)                                                                                                                                               |
  | `court:manage` / `shuttlecock:manage` | `can('manage', 'Court')` / `can('manage', 'Shuttlecock')`                                                                                                                                                                      |
  | `title:manage`                        | `can('manage', 'MemberTitle')`                                                                                                                                                                                                 |
  | `role:manage`                         | `can('manage', 'Role')`, `can('update', 'Account', ['role_id'])`, then (non-Admin only) `cannot('assign', 'Role', { is_admin: true })` and `cannot('update', 'Account', ['role_id'], { is_admin: true })` with `.because(...)` |
  | signed-in account (also Admin)        | `cannot('update', 'Account', ['role_id'], { id: userId }).because(...)` (no changing your own role)                                                                                                                            |
  | `group:manage` (title)                | `can('update', 'Group', { id: { $in: groupIds } })` (no `delete`)                                                                                                                                                              |
  | `session:write` (title)               | `can('manage', 'Session', { group_id: { $in: groupIds } })` (includes `markPaid`)                                                                                                                                              |
  | `payment:mark` (title)                | `can('markPaid', 'Session', { group_id: { $in: groupIds } })`                                                                                                                                                                  |

  There is no `manage all` rule, not even for Admin. The Admin role counts as holding every system key (`GLOBAL_PERMISSION_KEYS`); `AuthProvider` passes them as `rolePermissionKeys` when `roles.is_admin`, and `isAdmin` is only used for the Admin-role `cannot` rules. The three group keys are read only from `memberships` (the linked member's title in that group) and give the condition with the linked groups that carry it; group keys held by a system role are ignored. No group means no rule, so sessions with `group_id = null` match no group rule.

- Checking a **subject type** (`ability.can('update', 'Group')`) asks "can I do this on at least one Group", so conditional rules pass. Checking an **instance** asks about that record. Instances are built with `asGroup(group)` / `asSession(session)` (`subject()` from CASL on a copy of the needed fields, so cached rows are not mutated). A plain object without them fails to compile, because CASL would detect it as `Object` and always deny.
- The `cannot` rules mirror the triggers `guard_profile_role_change` and `guard_member_profile_link`. They come after the matching `can` (CASL lets later rules win) and carry a reason; the Accounts screen shows it with `ability.relevantRuleFor('update', asAccount(profile), 'role_id')?.reason`.
- Accounts with no role and no membership get an empty ability. The database (`has_permission` / `has_group_permission` in RLS) stays the real enforcement.
- `AuthProvider` loads the profile with its role and `role_permissions` (`ProfileApi.fetchByUserId`) and the account's memberships with title permissions (`ProfileApi.fetchMembershipsByUserId`), then calls `defineAbilityFor` and passes the ability to `AbilityProvider`. Components read it with `useAppAbility()` (typed `useAbility`) for logic and `<Can>` for JSX; `useAuth()` does not expose the ability.
- `PermissionGuard I="…" a="…"` checks a subject type: `/calculator` `create Session`, `/settings/group` `update Group`, `/settings/title` `update MemberTitle`, `/settings/role` `update Role`, `/settings/account` `update Account`, `/settings/court` `update Court`, `/settings/shuttlecock` `update Shuttlecock`. The sidebar uses the same checks through the typed `<Can>` exported from `@/auth` (`src/auth/casl/react.ts`, a `'use client'` file because `@casl/react` creates a React context).
- Inside a page: group edit and members `ability.can('update', asGroup(group))`; group delete `ability.can('delete', asGroup(group))`; calculator group list `ability.can('create', asSession({ group_id }))`; History payment marks `ability.can('markPaid', asSession(bill))`; deleting a session and editing the prepayer `ability.can('update', asSession(bill))`; creating a group `ability.can('create', 'Group')`; Accounts: assignable roles `ability.can('assign', asRole(role))`, role change `ability.can('update', asAccount(profile), 'role_id')`, link/unlink `ability.can('update', 'Member', 'profile_id')`.

### 6.5. Types, forms and schemas

- There is **no mapper**: app types are the database rows (`Tables<'sessions'>`...) with enum columns narrowed in `src/types/*.type.ts`. Joined results have nested arrays (`TGroup.members`, `TSession.session_players`). `TMemberTitle` and the permission types are in `src/types/member-title.type.ts` and `src/types/permission.type.ts`.
- Sessions store money results as a snapshot (`total_cost`, `rounded_*_unit`, per-player `rounded_payable`...). Display values (session title, player counts) are computed when shown (`buildSessionTitle`, `countPlayers`).
- Form schemas (`src/app/<route>/schema/`) validate what the user types with `react-hook-form` + zod and use column names. Postgres validates stored data, so there are no read-side zod schemas.

```typescript
export type GroupDraft = z.infer<typeof groupFormSchema>; // { name, female_cap, default_court_id }
```

## 7. Routing

Configured in `next.config.ts`:

- `/` ➔ `/statistic` (permanent 308; it was `/calculator` with a permanent 308 before, so browsers that visited earlier may still have the old redirect cached)
- `/settings` ➔ `/settings/groups` (temporary 307)

Routes:

- `/statistic`: monthly statistics (calendar, sessions, member leaderboard); default page
- `/calculator`: session cost calculation
- `/history`: saved sessions
- `/login`: email/password admin login
- `/settings/group`: group list (creating a group is admin only)
- `/settings/group/[id]`: group detail and members
- `/settings/title`: member titles (Chức danh) and their group-scope permissions
- `/settings/role`: system roles and permissions (Phân quyền)
- `/settings/account`: login accounts, system role per account, account-to-member links
- `/settings/court`: courts
- `/settings/shuttlecock`: shuttlecock types and prices

`typedRoutes` is enabled, so `href` and `router.push()` are type-checked against these routes. Route types are generated by `next dev`, `next build` or `next typegen`.
