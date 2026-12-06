-- Harden RLS, trigger guards, column grants, least-privilege anon/PUBLIC ACLs,
-- and add transactional save_role / save_member_title RPCs.

-- 1. Fix save_group so non-admin group:manage users do not hit groups INSERT RLS on existing groups.
CREATE OR REPLACE FUNCTION public.save_group(p_group jsonb, p_members jsonb) RETURNS void
  LANGUAGE plpgsql
  SECURITY INVOKER
  SET search_path = ''
  AS $$
declare
  v_group public.groups := jsonb_populate_record(null::public.groups, p_group);
begin
  if exists (select 1 from public.groups where id = v_group.id) then
    if not public.has_group_permission('group:manage', v_group.id) then
      raise exception 'Không có quyền sửa nhóm này.';
    end if;

    update public.groups
    set name             = v_group.name,
        female_cap       = coalesce(v_group.female_cap, 50000),
        default_court_id = v_group.default_court_id
    where id = v_group.id
      and (name, female_cap, default_court_id)
          is distinct from (v_group.name, coalesce(v_group.female_cap, 50000), v_group.default_court_id);
  else
    insert into public.groups (id, name, female_cap, default_court_id, created_at)
    values (
      v_group.id,
      v_group.name,
      coalesce(v_group.female_cap, 50000),
      v_group.default_court_id,
      coalesce(v_group.created_at, now())
    );
  end if;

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

-- 2. Restrict session_players updates to payment tracking columns only.
REVOKE UPDATE ON TABLE public.session_players FROM authenticated, anon;
GRANT UPDATE (paid_method, paid_at) ON TABLE public.session_players TO authenticated;

-- 3. Block non-admins from updating the role currently assigned to themselves.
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
    if not public.is_admin() and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role_id = old.id
    ) then
      raise exception 'Không thể sửa vai trò mà bạn đang giữ.' using hint = 'self_role_locked';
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

-- 4. Guard role_permissions against modifying system admin roles or the caller's own role.
CREATE OR REPLACE FUNCTION public.guard_role_permissions_change() RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = ''
  AS $$
declare
  v_role_ids text[];
begin
  if (select auth.uid()) is null then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

  -- Check both old and new role_id on UPDATE so permissions cannot be moved into or out of a locked role.
  v_role_ids := case tg_op
    when 'INSERT' then array[new.role_id]
    when 'DELETE' then array[old.role_id]
    else array[old.role_id, new.role_id]
  end;

  if exists (
    select 1 from public.roles r
    where r.id = any(v_role_ids) and r.is_admin
  ) then
    raise exception 'Không thể sửa quyền của vai trò hệ thống.' using hint = 'system_role_locked';
  end if;

  if not public.is_admin() and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role_id = any(v_role_ids)
  ) then
    raise exception 'Không thể sửa quyền của vai trò mà bạn đang giữ.' using hint = 'self_role_permissions_locked';
  end if;

  if tg_op in ('INSERT', 'UPDATE')
     and not public.is_admin()
     and not public.has_permission(new.permission_key) then
    raise exception 'Bạn chỉ được gán những quyền mà chính mình đang có.' using hint = 'cannot_grant_unheld_permission';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

ALTER FUNCTION public.guard_role_permissions_change() OWNER TO postgres;

DROP TRIGGER IF EXISTS guard_role_permissions_change ON public.role_permissions;
CREATE TRIGGER guard_role_permissions_change
  BEFORE INSERT OR UPDATE OR DELETE ON public.role_permissions
  FOR EACH ROW EXECUTE FUNCTION public.guard_role_permissions_change();

-- 4b. Guard title_permissions against modifying titles held by the caller or granting unheld permissions.
CREATE OR REPLACE FUNCTION public.guard_title_permissions_change() RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = ''
  AS $$
declare
  v_title_ids text[];
begin
  if (select auth.uid()) is null then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

  v_title_ids := case tg_op
    when 'INSERT' then array[new.title_id]
    when 'DELETE' then array[old.title_id]
    else array[old.title_id, new.title_id]
  end;

  if not public.is_admin() and exists (
    select 1 from public.members m
    where m.profile_id = (select auth.uid()) and m.title_id = any(v_title_ids)
  ) then
    raise exception 'Không thể sửa quyền của chức danh mà chính bạn đang giữ.' using hint = 'self_title_permissions_locked';
  end if;

  if tg_op in ('INSERT', 'UPDATE')
     and not public.is_admin()
     and not public.has_permission(new.permission_key) then
    raise exception 'Bạn chỉ được gán những quyền mà chính mình đang có.' using hint = 'cannot_grant_unheld_permission';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

ALTER FUNCTION public.guard_title_permissions_change() OWNER TO postgres;

DROP TRIGGER IF EXISTS guard_title_permissions_change ON public.title_permissions;
CREATE TRIGGER guard_title_permissions_change
  BEFORE INSERT OR UPDATE OR DELETE ON public.title_permissions
  FOR EACH ROW EXECUTE FUNCTION public.guard_title_permissions_change();

-- 5. Extend member link guard to protect DELETE, cross-group moves of linked members, and self title changes.
CREATE OR REPLACE FUNCTION public.guard_member_profile_link() RETURNS trigger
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

  if tg_op = 'DELETE' then
    if old.profile_id is not null and not public.is_admin() then
      raise exception 'Chỉ quản trị viên mới được xóa thành viên đã liên kết tài khoản.'
        using hint = 'member_link_admin_only';
    end if;
    return old;
  end if;

  if tg_op = 'INSERT' then
    if new.profile_id is not null and not public.is_admin() then
      raise exception 'Chỉ quản trị viên mới được liên kết hoặc gỡ liên kết tài khoản với thành viên.'
        using hint = 'member_link_admin_only';
    end if;
    return new;
  end if;

  -- UPDATE
  if new.profile_id is distinct from old.profile_id and not public.is_admin() then
    raise exception 'Chỉ quản trị viên mới được liên kết hoặc gỡ liên kết tài khoản với thành viên.'
      using hint = 'member_link_admin_only';
  end if;

  if new.group_id is distinct from old.group_id
     and (old.profile_id is not null or new.profile_id is not null)
     and not public.is_admin() then
    raise exception 'Chỉ quản trị viên mới được liên kết hoặc gỡ liên kết tài khoản với thành viên.'
      using hint = 'member_link_admin_only';
  end if;

  if old.profile_id = (select auth.uid())
     and new.title_id is distinct from old.title_id
     and not public.is_admin() then
    raise exception 'Không thể tự đổi chức danh của chính mình.'
      using hint = 'self_title_change';
  end if;

  return new;
end;
$$;

DROP TRIGGER IF EXISTS guard_member_profile_link ON public.members;
CREATE TRIGGER guard_member_profile_link
  BEFORE INSERT OR UPDATE OR DELETE ON public.members
  FOR EACH ROW EXECUTE FUNCTION public.guard_member_profile_link();

-- 6. Transactional role and member-title save RPCs.
CREATE OR REPLACE FUNCTION public.save_role(p_role jsonb, p_permissions text[]) RETURNS void
  LANGUAGE plpgsql
  SECURITY INVOKER
  SET search_path = ''
  AS $$
declare
  v_role public.roles := jsonb_populate_record(null::public.roles, p_role);
  v_id   text         := coalesce(nullif(v_role.id, ''), gen_random_uuid()::text);
  v_keys text[]       := coalesce(array(select distinct k from unnest(coalesce(p_permissions, '{}'::text[])) as k), '{}'::text[]);
begin
  -- Omit is_admin from INSERT so Postgres applies DEFAULT false when omitted in p_role.
  insert into public.roles (id, name, description, color, icon, position, created_at)
  values (
    v_id,
    v_role.name,
    v_role.description,
    coalesce(nullif(v_role.color, ''), 'slate'),
    v_role.icon,
    coalesce(v_role.position, 0),
    coalesce(v_role.created_at, now())
  )
  on conflict (id) do update set
    name        = excluded.name,
    description = excluded.description,
    color       = excluded.color,
    icon        = excluded.icon,
    position    = excluded.position;

  delete from public.role_permissions
  where role_id = v_id
    and not (permission_key = any(v_keys));

  insert into public.role_permissions (role_id, permission_key)
  select v_id, k
  from unnest(v_keys) as k
  on conflict do nothing;
end;
$$;

ALTER FUNCTION public.save_role(jsonb, text[]) OWNER TO postgres;

CREATE OR REPLACE FUNCTION public.save_member_title(p_title jsonb, p_permissions text[]) RETURNS void
  LANGUAGE plpgsql
  SECURITY INVOKER
  SET search_path = ''
  AS $$
declare
  v_title public.member_titles := jsonb_populate_record(null::public.member_titles, p_title);
  v_id    text                 := coalesce(nullif(v_title.id, ''), gen_random_uuid()::text);
  v_keys  text[]               := coalesce(array(select distinct k from unnest(coalesce(p_permissions, '{}'::text[])) as k), '{}'::text[]);
begin
  insert into public.member_titles (id, name, color, icon, position, created_at)
  values (
    v_id,
    v_title.name,
    coalesce(nullif(v_title.color, ''), 'slate'),
    v_title.icon,
    coalesce(v_title.position, 0),
    coalesce(v_title.created_at, now())
  )
  on conflict (id) do update set
    name     = excluded.name,
    color    = excluded.color,
    icon     = excluded.icon,
    position = excluded.position;

  delete from public.title_permissions
  where title_id = v_id
    and not (permission_key = any(v_keys));

  insert into public.title_permissions (title_id, permission_key)
  select v_id, k
  from unnest(v_keys) as k
  on conflict do nothing;
end;
$$;

ALTER FUNCTION public.save_member_title(jsonb, text[]) OWNER TO postgres;

-- 7. Fail clearly when set_default_shuttlecock touches no rows (missing id or lacking permission).
CREATE OR REPLACE FUNCTION public.set_default_shuttlecock(p_id text) RETURNS void
  LANGUAGE plpgsql
  SECURITY INVOKER
  SET search_path = ''
  AS $$
begin
  update public.shuttlecocks set is_default = false where is_default and id <> p_id;
  update public.shuttlecocks set is_default = true where id = p_id;
  if not found then
    raise exception 'Không có quyền đặt loại cầu mặc định hoặc loại cầu không tồn tại.';
  end if;
end;
$$;

-- 8. Least-privilege read policies and table/function grants for anon and authenticated.
DROP POLICY IF EXISTS "public read" ON public.roles;
DROP POLICY IF EXISTS "authenticated read" ON public.roles;
CREATE POLICY "authenticated read" ON public.roles FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "public read" ON public.role_permissions;
DROP POLICY IF EXISTS "authenticated read" ON public.role_permissions;
CREATE POLICY "authenticated read" ON public.role_permissions FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "public read" ON public.member_titles;
DROP POLICY IF EXISTS "authenticated read" ON public.member_titles;
CREATE POLICY "authenticated read" ON public.member_titles FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "public read" ON public.title_permissions;
DROP POLICY IF EXISTS "authenticated read" ON public.title_permissions;
CREATE POLICY "authenticated read" ON public.title_permissions FOR SELECT TO authenticated USING (true);

REVOKE ALL ON TABLE public.roles, public.role_permissions, public.member_titles, public.title_permissions, public.profiles FROM anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.courts, public.shuttlecocks, public.groups, public.members, public.sessions, public.session_players FROM anon;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLE public.courts, public.shuttlecocks, public.groups, public.members, public.sessions, public.session_players, public.roles FROM authenticated;

REVOKE EXECUTE ON FUNCTION
  public.save_group(jsonb, jsonb),
  public.save_session(jsonb, jsonb),
  public.save_role(jsonb, text[]),
  public.save_member_title(jsonb, text[]),
  public.set_default_shuttlecock(text),
  public.update_session_prepayer(text, text)
FROM anon, PUBLIC;

GRANT EXECUTE ON FUNCTION
  public.save_group(jsonb, jsonb),
  public.save_session(jsonb, jsonb),
  public.save_role(jsonb, text[]),
  public.save_member_title(jsonb, text[]),
  public.set_default_shuttlecock(text),
  public.update_session_prepayer(text, text)
TO authenticated, service_role;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON TABLES FROM anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon;
