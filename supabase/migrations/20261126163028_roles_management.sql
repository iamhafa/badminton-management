-- Hệ thống quản lý vai trò (roles) dùng chung toàn CLB và bộ quyền hạn (permissions).
-- Chuyển members.role (check constraint cứng) sang members.role_id -> roles(id) on delete set null.
-- Cập nhật session_players giữ snapshot tên role và thêm role_color.

-- 1. Tạo bảng public.roles.
create table public.roles (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  description text,
  color text not null default 'slate',
  permissions text[] not null default '{}'::text[],
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index roles_position_idx on public.roles using btree (position, created_at);

alter table public.roles enable row level security;
create policy "public read" on public.roles for select using (true);
create policy "public write" on public.roles using (true) with check (true);

create trigger set_updated_at before update on public.roles
  for each row execute function extensions.moddatetime(updated_at);

grant all on table public.roles to anon;
grant all on table public.roles to authenticated;
grant all on table public.roles to service_role;

-- 2. Seed 2 vai trò mặc định tương ứng LEADER / VICE_LEADER cũ.
insert into public.roles (id, name, description, color, permissions, position)
values
  (
    '00000000-0000-4000-8000-000000000001',
    'Trưởng nhóm',
    'Quản lý toàn bộ nhóm, buổi chơi, sân cầu, loại cầu và phân quyền',
    'amber',
    array[
      'session:write',
      'payment:mark',
      'group:manage',
      'court:manage',
      'shuttlecock:manage',
      'role:manage'
    ]::text[],
    0
  ),
  (
    '00000000-0000-4000-8000-000000000002',
    'Phó nhóm',
    'Hỗ trợ tạo buổi chơi, tính tiền và đánh dấu thanh toán',
    'violet',
    array[
      'session:write',
      'payment:mark'
    ]::text[],
    1
  )
on conflict (id) do nothing;

-- 3. Chuyển public.members từ role (text + check) sang role_id (FK -> roles.id on delete set null).
alter table public.members
  add column role_id text references public.roles(id) on delete set null;

create index members_role_id_idx on public.members using btree (role_id);

update public.members
set role_id = case role
  when 'LEADER' then '00000000-0000-4000-8000-000000000001'
  when 'VICE_LEADER' then '00000000-0000-4000-8000-000000000002'
  else null
end
where role is not null;

alter table public.members
  drop constraint if exists members_role_check,
  drop column role;

-- 4. Cập nhật public.session_players: bỏ check cứng, thêm role_color và migrate snapshot cũ.
alter table public.session_players
  drop constraint if exists session_players_role_check,
  add column role_color text;

update public.session_players
set
  role = case role
    when 'LEADER' then 'Trưởng nhóm'
    when 'VICE_LEADER' then 'Phó nhóm'
    else role
  end,
  role_color = case role
    when 'LEADER' then 'amber'
    when 'VICE_LEADER' then 'violet'
    else role_color
  end
where role in ('LEADER', 'VICE_LEADER');

-- 5. Cập nhật RPC save_group để đọc và upsert members.role_id.
create or replace function public.save_group(p_group jsonb, p_members jsonb) returns void
  language plpgsql
  as $$
declare
  v_group public.groups := jsonb_populate_record(null::public.groups, p_group);
begin
  insert into public.groups (id, name, female_cap, default_court_id, created_at)
  values (
    v_group.id,
    v_group.name,
    coalesce(v_group.female_cap, 50000),
    v_group.default_court_id,
    coalesce(v_group.created_at, now())
  )
  on conflict (id) do update set
    name             = excluded.name,
    female_cap       = excluded.female_cap,
    default_court_id = excluded.default_court_id
  where (groups.name, groups.female_cap, groups.default_court_id)
        is distinct from (excluded.name, excluded.female_cap, excluded.default_court_id);

  delete from public.members
  where group_id = v_group.id
    and id not in (select e ->> 'id' from jsonb_array_elements(coalesce(p_members, '[]'::jsonb)) as e);

  insert into public.members (id, group_id, name, gender, role_id, position)
  select e ->> 'id', v_group.id, e ->> 'name', e ->> 'gender', nullif(e ->> 'role_id', ''), (ord - 1)::integer
  from jsonb_array_elements(coalesce(p_members, '[]'::jsonb)) with ordinality as t(e, ord)
  on conflict (id) do update set
    name     = excluded.name,
    gender   = excluded.gender,
    role_id  = excluded.role_id,
    position = excluded.position
  where (members.name, members.gender, members.role_id, members.position)
        is distinct from (excluded.name, excluded.gender, excluded.role_id, excluded.position);
end;
$$;
