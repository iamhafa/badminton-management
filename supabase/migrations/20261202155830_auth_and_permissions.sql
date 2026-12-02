-- Auth & Permissions: roles, role_permissions, profiles, member_titles, title_permissions,
-- member links, permission checkers, guard triggers, and save_group RPC (DDL only).

-- Tables
CREATE TABLE IF NOT EXISTS public.roles (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name text NOT NULL,
  description text,
  color text NOT NULL DEFAULT 'slate',
  icon text,
  is_admin boolean NOT NULL DEFAULT false,
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON COLUMN public.roles.is_admin IS
  'Vai trò quản trị viên hệ thống: toàn quyền với mọi dữ liệu (has_permission luôn trả về true), '
  'không thể sửa hoặc xóa từ ứng dụng. Chỉ có tối đa 1 dòng.';

CREATE INDEX roles_position_idx ON public.roles USING btree (position, created_at);
CREATE UNIQUE INDEX roles_single_admin_idx ON public.roles ((true)) WHERE is_admin;

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.roles
  FOR EACH ROW EXECUTE FUNCTION extensions.moddatetime(updated_at);

CREATE TABLE IF NOT EXISTS public.role_permissions (
  role_id text NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  permission_key text NOT NULL
    CONSTRAINT role_permissions_permission_key_check
    CHECK (permission_key IN ('group:manage', 'session:write', 'payment:mark', 'court:manage', 'shuttlecock:manage', 'role:manage')),
  PRIMARY KEY (role_id, permission_key)
);

CREATE INDEX role_permissions_permission_key_idx ON public.role_permissions USING btree (permission_key);

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  display_name text,
  role_id text REFERENCES public.roles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX profiles_role_id_idx ON public.profiles USING btree (role_id);

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION extensions.moddatetime(updated_at);

CREATE TABLE IF NOT EXISTS public.member_titles (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name text NOT NULL,
  color text NOT NULL DEFAULT 'slate',
  icon text,
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX member_titles_position_idx ON public.member_titles USING btree (position, created_at);

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.member_titles
  FOR EACH ROW EXECUTE FUNCTION extensions.moddatetime(updated_at);

CREATE TABLE IF NOT EXISTS public.title_permissions (
  title_id text NOT NULL REFERENCES public.member_titles(id) ON DELETE CASCADE,
  permission_key text NOT NULL
    CONSTRAINT title_permissions_permission_key_check
    CHECK (permission_key IN ('group:manage', 'session:write', 'payment:mark')),
  PRIMARY KEY (title_id, permission_key)
);

CREATE INDEX title_permissions_permission_key_idx ON public.title_permissions USING btree (permission_key);

-- Extend members with title_id and profile_id
ALTER TABLE public.members
  ADD COLUMN title_id text REFERENCES public.member_titles(id) ON DELETE SET NULL,
  ADD COLUMN profile_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL;

CREATE INDEX members_title_id_idx ON public.members USING btree (title_id);
CREATE INDEX members_profile_id_idx ON public.members USING btree (profile_id);
CREATE UNIQUE INDEX members_one_profile_per_group_idx
  ON public.members USING btree (group_id, profile_id)
  WHERE profile_id IS NOT NULL;

COMMENT ON COLUMN public.members.profile_id IS
  'Liên kết thành viên này với một tài khoản đăng nhập (profiles.id). null = chưa liên kết. '
  'Một tài khoản chỉ liên kết với tối đa 1 thành viên trong cùng 1 nhóm (xem members_one_profile_per_group_idx), '
  'nhưng có thể liên kết với thành viên ở nhiều nhóm khác nhau. Chỉ quản trị viên (is_admin) được sửa cột này.';

-- Save group RPC (uses members.title_id)
CREATE OR REPLACE FUNCTION public.save_group(p_group jsonb, p_members jsonb) RETURNS void
  LANGUAGE plpgsql
  AS $$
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

  insert into public.members (id, group_id, name, gender, title_id, position)
  select e ->> 'id', v_group.id, e ->> 'name', e ->> 'gender', nullif(e ->> 'title_id', ''), (ord - 1)::integer
  from jsonb_array_elements(coalesce(p_members, '[]'::jsonb)) with ordinality as t(e, ord)
  on conflict (id) do update set
    name     = excluded.name,
    gender   = excluded.gender,
    title_id = excluded.title_id,
    position = excluded.position
  where (members.name, members.gender, members.title_id, members.position)
        is distinct from (excluded.name, excluded.gender, excluded.title_id, excluded.position);
end;
$$;

ALTER FUNCTION "public"."save_group"("p_group" "jsonb", "p_members" "jsonb") OWNER TO "postgres";

-- Auth sync trigger
CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = ''
  AS $$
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

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Permission helper functions
CREATE OR REPLACE FUNCTION public.is_admin() RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path = ''
  AS $$
    select exists (
      select 1
      from public.profiles p
      join public.roles r on r.id = p.role_id
      where p.id = (select auth.uid())
        and r.is_admin
    );
  $$;

CREATE OR REPLACE FUNCTION public.has_permission(p_permission text) RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path = ''
  AS $$
    select exists (
      select 1
      from public.profiles p
      join public.roles r on r.id = p.role_id
      where p.id = (select auth.uid())
        and (
          r.is_admin
          or exists (
            select 1 from public.role_permissions rp
            where rp.role_id = r.id and rp.permission_key = p_permission
          )
        )
    );
  $$;

CREATE OR REPLACE FUNCTION public.has_group_permission(p_permission text, p_group_id text) RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path = ''
  AS $$
    select
      public.has_permission(p_permission)
      or exists (
        select 1
        from public.members m
        join public.title_permissions tp on tp.title_id = m.title_id
        where m.profile_id = (select auth.uid())
          and m.group_id = p_group_id
          and tp.permission_key = p_permission
      );
  $$;

-- Guard triggers
CREATE OR REPLACE FUNCTION public.guard_roles_change() RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = ''
  AS $$
begin
  if (select auth.uid()) is null then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.is_admin then
      raise exception 'Không thể tạo vai trò hệ thống.' using hint = 'system_role_locked';
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if old.is_admin then
      if (new.is_admin, new.name, new.description, new.color, new.icon, new.position)
         is distinct from
         (old.is_admin, old.name, old.description, old.color, old.icon, old.position) then
        raise exception 'Vai trò hệ thống không thể chỉnh sửa.' using hint = 'system_role_locked';
      end if;
    elsif new.is_admin then
      raise exception 'Không thể đặt vai trò thành vai trò hệ thống.' using hint = 'system_role_locked';
    end if;
    return new;
  end if;

  -- DELETE
  if old.is_admin then
    raise exception 'Không thể xóa vai trò hệ thống.' using hint = 'system_role_locked';
  end if;
  if exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role_id = old.id
  ) then
    raise exception 'Không thể xóa vai trò mà bạn đang giữ.' using hint = 'role_in_use_by_self';
  end if;
  return old;
end;
$$;

CREATE TRIGGER guard_roles_change
  BEFORE INSERT OR UPDATE OR DELETE ON public.roles
  FOR EACH ROW EXECUTE FUNCTION public.guard_roles_change();

CREATE OR REPLACE FUNCTION public.guard_profile_role_change() RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = ''
  AS $$
declare
  v_old_admin boolean := false;
  v_new_admin boolean := false;
begin
  if (select auth.uid()) is null or new.role_id is not distinct from old.role_id then
    return new;
  end if;

  if new.id = (select auth.uid()) then
    raise exception 'Không thể tự đổi vai trò của chính mình.' using hint = 'self_role_change';
  end if;

  select coalesce(bool_or(r.is_admin), false) into v_old_admin from public.roles r where r.id = old.role_id;
  select coalesce(bool_or(r.is_admin), false) into v_new_admin from public.roles r where r.id = new.role_id;

  if (v_old_admin or v_new_admin) and not public.is_admin() then
    raise exception 'Chỉ quản trị viên mới được gán hoặc gỡ vai trò Quản trị viên.' using hint = 'admin_role_forbidden';
  end if;

  return new;
end;
$$;

CREATE TRIGGER guard_profile_role_change
  BEFORE UPDATE OF role_id ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_role_change();

CREATE OR REPLACE FUNCTION public.guard_member_profile_link() RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = ''
  AS $$
begin
  if (select auth.uid()) is null then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.profile_id is null then
      return new;
    end if;
  elsif new.profile_id is not distinct from old.profile_id then
    return new;
  end if;
  if not public.is_admin() then
    raise exception 'Chỉ quản trị viên mới được liên kết hoặc gỡ liên kết tài khoản với thành viên.'
      using hint = 'member_link_admin_only';
  end if;
  return new;
end;
$$;

CREATE TRIGGER guard_member_profile_link
  BEFORE INSERT OR UPDATE OF profile_id ON public.members
  FOR EACH ROW EXECUTE FUNCTION public.guard_member_profile_link();
