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
│       ├── courts/                         # components/, hook/, schema/, layout.tsx, page.tsx
│       ├── groups/                         # components/, hook/, schema/, utils/, layout.tsx, page.tsx, [id]/page.tsx
│       ├── roles/                          # components/, hook/, schema/, layout.tsx, page.tsx
│       └── shuttlecocks/                   # components/, hook/, schema/, layout.tsx, page.tsx
│
├── auth/                                   # Auth & CASL RBAC module (casl/, guard/, hook/, provider/, index.ts)
│
├── components/                             # Cross-route shared UI
│   ├── common/                             # ConfirmDialog, LoadingState, ReloadButton, RoleBadge (+ GenderTag)
│   ├── form/                               # MoneyInput, FieldError
│   ├── layout/                             # AppShell, AppSidebar, HeaderLayout
│   ├── provider/                           # QueryProvider (QueryClient + online/offline listener)
│   └── ui/                                 # shadcn/ui primitives (@base-ui/react) — DO NOT EDIT DIRECTLY
│
├── enum/                                   # Shared enums: query-key.enum.ts (EQueryKey)
├── hook/                                   # Shared TanStack Query hooks (use-query-*, use-mobile)
├── libs/supabase/                          # Data access layer only: client/supabase.client.ts, types/database.type.ts, api/
├── store/                                  # Zustand UI stores: confirm.store, connection.store
├── style/                                  # globals.css (Tailwind CSS v4)
├── types/                                  # Domain types (*.type.ts)
└── utils/                                  # Pure helpers: date.ts, error.ts, format.ts, session.ts
```

## 2. Core Architectural Rules

1. **Colocation & boundaries**:
   - Code used by only one route lives in that route's folder (`components/`, `hook/`, `schema/`, `utils/`).
   - Move it to the shared `src/` folders only when a second route needs it.
   - Routes must not import from each other (e.g. `app/calculator` must not import from `app/settings`). Shared code must not import from `src/app/`.

2. **`page.tsx` is UI only**:
   - `page.tsx` holds the screen's main layout and JSX. Do not wrap the whole screen in one big component (e.g. a `HistoryList` rendered alone by the page); `components/` only holds smaller pieces (cards, forms, headers, empty states).
   - Page state and handlers live in a route hook: `app/calculator/hook/use-calculator.ts`, `app/settings/<tab>/hook/use-<tab>-page.ts` (`use-courts-page.ts`, `use-shuttlecocks-page.ts`, `use-groups-page.ts`, `use-group-detail-page.ts`, `use-roles-page.ts`), `app/history/hook/use-history-page.ts`, `app/statistic/hook/use-statistic-page.ts`, `app/login/hook/use-login-page.ts`.
   - Pure calculations live in the route's `utils/` (e.g. `app/calculator/utils/calculate-bill.ts` for `calculateBill`). No React there.

3. **Component naming**:
   - Every component file under `src/app/` is prefixed with its top-level screen name, so it is easy to find and never collides with shared components:
     - `/calculator` -> `Calculator*` (`CalculatorBillSummaryCard`, `CalculatorSessionCostForm`, ...)
     - `/history` -> `History*` (`HistorySessionCard`, `HistoryPaymentControl`, ...)
     - `/login` -> `Login*` (`LoginCourtPanel`)
     - `/statistic` -> `Statistics*` (`StatisticsLeaderboard`, `StatisticsAttendanceTier`, ...)
     - `/settings/*` -> `Settings<Entity>*` (`SettingsCourtForm`, `SettingsGroupForm`, `SettingsGroupMemberForm`, `SettingsGroupRosterManager`, `SettingsRoleForm`, `SettingsRoleCard`, `SettingsShuttlecockForm`)
   - Named exports follow the same prefix (`SettingsCourtAddForm`, `SettingsCourtEditForm`, ...).
   - New route components must follow this prefix rule.

4. **Data model = database (no mapper)**:
   - The database is **Supabase (Postgres)**. The schema (tables, check constraints, rpc functions, triggers, RLS policies) lives in SQL migrations under `supabase/migrations/`. Develop against the local stack (`npx supabase start`, Docker) or linked remote (`pnpm db:sync:prod`). Do not change the schema in a Dashboard by hand: add a migration with `npx supabase migration new <name>` and apply it with `pnpm db:sync:local` / `pnpm db:sync:prod`. Read `src/libs/supabase/types/database.type.ts` to see the current tables and functions.
   - Every table has `created_at` and `updated_at`; a `set_updated_at` trigger (moddatetime) maintains `updated_at`, so the app never sets it on updates. There is no soft delete (`deleted_at`): deleting always removes the row, and foreign keys (`on delete set null` / `cascade`) handle related rows.
   - App types use the database rows directly (snake_case, `null` for empty): `src/types/*.type.ts` only alias `Tables<'...'>` from `src/libs/supabase/types/database.type.ts` and narrow enum columns (`gender`, `role_color`, `paid_method`...). Do not add mapper functions that rename fields.
   - Form schemas in `src/app/<route>/schema/` use column names too (`female_cap`, `tube_price`). Form-only quirks (a `<select>` uses `''` for "none") are converted to `null` right where the row is built.
   - `database.type.ts` is generated: after adding a migration, run `pnpm db:types:local` (or `pnpm db:types:prod`). Never edit it by hand.

5. **`src/libs/`**:
   - Only external service integrations: the Supabase client and the class APIs `CourtApi`, `GroupApi`, `ProfileApi`, `RoleApi`, `SessionApi`, `ShuttlecockApi` (`src/libs/supabase/`).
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
   - Pure, stateless functions without React or SDK dependencies. Concise file names without `-utils` suffix.

9. **Imports**:
   - Inside the same route folder use relative paths (`./components/...`, `../schema/...`). Everything else uses the `@/` alias.

10. **Routing & redirects** (in `next.config.ts`):
    - `/` -> `/statistic` (permanent 308), `/settings` -> `/settings/groups` (temporary 307).
    - Routes: `/statistic` (default page), `/calculator`, `/history`, `/login`, `/settings/groups`, `/settings/groups/[id]`, `/settings/roles`, `/settings/courts`, `/settings/shuttlecocks`.
    - `typedRoutes` is on: `href` and `router.push()` only accept existing routes.

## 3. Code Standards & Verification

- Follow [.agents/rules/coding-conventions.md](.agents/rules/coding-conventions.md) (prefer `lodash` named imports like `import { isNull, isNil } from 'lodash'` for type and null/empty checks).

Before finalizing any task, run:

- Route types + TypeScript: `npx next typegen && npx tsc --noEmit -p .`
  - `next typegen` refreshes route types when the dev server is not running. If `tsc` reports errors only inside `.next/dev/types/` after moving routes, the dev-server cache is stale: restart `pnpm dev` (or delete `.next/dev`).
- Linting: `pnpm lint`
- Formatting: `pnpm format`
