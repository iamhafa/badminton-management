-- Giai đoạn 2: Bảng public.profiles ánh xạ 1-1 auth.users, trigger tự đồng bộ,
-- hàm kiểm tra quyền public.has_permission(text), và Hybrid RLS.
--
-- Lưu ý về mô hình "Hybrid RLS":
--   1. ĐỌC (SELECT) giữ công khai (`USING (true)`) cho dữ liệu CLB (sessions, session_players,
--      groups, members, courts, shuttlecocks, roles) để khách chưa đăng nhập vẫn xem được
--      Thống kê và Lịch sử buổi chơi.
--   2. Riêng `public.profiles` chứa email tài khoản nên KHÔNG mở đọc công khai: chỉ chính chủ
--      hoặc người có quyền `role:manage` mới đọc được; chỉ `role:manage` mới sửa được `role_id`.
--   3. GHI / SỬA / XÓA (INSERT, UPDATE, DELETE) trên toàn bộ bảng khóa chặt ở tầng DB bằng
--      `public.has_permission(...)` (kiểm tra `auth.uid()` -> `profiles.role_id` -> `roles.permissions`),
--      tránh trường hợp người dùng gọi thẳng API Supabase vượt qua lớp ẩn/hiện nút ở UI.

-- 1. Tạo bảng public.profiles.
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text,
  role_id text references public.roles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index profiles_role_id_idx on public.profiles using btree (role_id);

alter table public.profiles enable row level security;

create trigger set_updated_at before update on public.profiles
  for each row execute function extensions.moddatetime(updated_at);

grant select, update on table public.profiles to authenticated;
grant all on table public.profiles to service_role;

-- 2. Trigger tự động tạo profile khi tạo tài khoản mới trong auth.users.
create or replace function public.handle_new_user() returns trigger
  language plpgsql
  security definer
  set search_path = ''
  as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), nullif(new.raw_user_meta_data ->> 'full_name', ''))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill các user đã tồn tại sẵn trong auth.users (nếu có).
insert into public.profiles (id, email, display_name)
select
  u.id,
  coalesce(u.email, ''),
  coalesce(nullif(u.raw_user_meta_data ->> 'display_name', ''), nullif(u.raw_user_meta_data ->> 'full_name', ''))
from auth.users u
on conflict (id) do nothing;

-- 3. Hàm kiểm tra quyền của user hiện tại theo roles.permissions.
create or replace function public.has_permission(p_permission text) returns boolean
  language sql
  stable
  security definer
  set search_path = ''
  as $$
    select exists (
      select 1
      from public.profiles p
      join public.roles r on r.id = p.role_id
      where p.id = (select auth.uid())
        and p_permission = any(r.permissions)
    );
  $$;

grant execute on function public.has_permission(text) to anon, authenticated, service_role;

-- 4. Hybrid RLS cho public.profiles.
create policy "profiles select self or role manager"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id or public.has_permission('role:manage'));

create policy "profiles update by role manager"
  on public.profiles for update
  to authenticated
  using (public.has_permission('role:manage'))
  with check (public.has_permission('role:manage'));

-- 5. Thay thế "public write" bằng policy phân quyền theo từng bảng.
--    Chú ý: vẫn giữ nguyên policy "public read" (SELECT USING (true)) cho chế độ xem công khai.

-- courts
drop policy if exists "public write" on public.courts;
create policy "courts write by permission"
  on public.courts for all
  to authenticated
  using (public.has_permission('court:manage'))
  with check (public.has_permission('court:manage'));

-- groups
drop policy if exists "public write" on public.groups;
create policy "groups write by permission"
  on public.groups for all
  to authenticated
  using (public.has_permission('group:manage'))
  with check (public.has_permission('group:manage'));

-- members
drop policy if exists "public write" on public.members;
create policy "members write by permission"
  on public.members for all
  to authenticated
  using (public.has_permission('group:manage'))
  with check (public.has_permission('group:manage'));

-- shuttlecocks
drop policy if exists "public write" on public.shuttlecocks;
create policy "shuttlecocks write by permission"
  on public.shuttlecocks for all
  to authenticated
  using (public.has_permission('shuttlecock:manage'))
  with check (public.has_permission('shuttlecock:manage'));

-- roles
drop policy if exists "public write" on public.roles;
create policy "roles write by permission"
  on public.roles for all
  to authenticated
  using (public.has_permission('role:manage'))
  with check (public.has_permission('role:manage'));

-- sessions
drop policy if exists "public write" on public.sessions;
create policy "sessions insert by permission"
  on public.sessions for insert
  to authenticated
  with check (public.has_permission('session:write'));

create policy "sessions update by permission"
  on public.sessions for update
  to authenticated
  using (public.has_permission('session:write'))
  with check (public.has_permission('session:write'));

create policy "sessions delete by permission"
  on public.sessions for delete
  to authenticated
  using (public.has_permission('session:write'));

-- session_players (cho phép cập nhật thanh toán khi có payment:mark hoặc session:write)
drop policy if exists "public write" on public.session_players;
create policy "session_players insert by permission"
  on public.session_players for insert
  to authenticated
  with check (public.has_permission('session:write'));

create policy "session_players update by permission"
  on public.session_players for update
  to authenticated
  using (public.has_permission('payment:mark') or public.has_permission('session:write'))
  with check (public.has_permission('payment:mark') or public.has_permission('session:write'));

create policy "session_players delete by permission"
  on public.session_players for delete
  to authenticated
  using (public.has_permission('session:write'));
