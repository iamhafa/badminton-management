-- Separate Admin (system keys only) from group operations (title permissions inside a group).
-- Adds the system key group:admin, splits title:manage out of role:manage, and stops roles from
-- carrying group keys. This migration contains a data step (1-3) because the new check constraint
-- would fail on existing rows.

-- 1. Drop the old role key constraint so the data step can add title:manage.
alter table public.role_permissions drop constraint role_permissions_permission_key_check;

-- 2. Every role that manages roles keeps managing titles.
insert into public.role_permissions (role_id, permission_key)
select rp.role_id, 'title:manage'
from public.role_permissions rp
where rp.permission_key = 'role:manage'
on conflict do nothing;

-- 3. Roles no longer carry group keys (group:manage is not converted to group:admin).
delete from public.role_permissions
where permission_key in ('group:manage', 'session:write', 'payment:mark');

-- 4. Roles accept only the five system keys.
-- The same list appears in has_permission below and in PERMISSION_CATALOG (src/types/permission.type.ts).
alter table public.role_permissions
  add constraint role_permissions_permission_key_check
  check (permission_key in ('group:admin', 'court:manage', 'shuttlecock:manage', 'title:manage', 'role:manage'));

-- 5. Admin passes only for system keys; other roles need an explicit row.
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
        and (
          (r.is_admin and p_permission in ('group:admin', 'court:manage', 'shuttlecock:manage', 'title:manage', 'role:manage'))
          or exists (
            select 1 from public.role_permissions rp
            where rp.role_id = r.id and rp.permission_key = p_permission
          )
        )
    );
  $$;

-- 6. Group keys come only from the caller's linked title in that group; group:admin also grants group:manage.
create or replace function public.has_group_permission(p_permission text, p_group_id text) returns boolean
  language sql
  stable
  security definer
  set search_path = ''
  as $$
    select
      (p_permission = 'group:manage' and public.has_permission('group:admin'))
      or exists (
        select 1
        from public.members m
        join public.title_permissions tp on tp.title_id = m.title_id
        where m.profile_id = (select auth.uid())
          and m.group_id = p_group_id
          and tp.permission_key = p_permission
      );
  $$;

-- 7. "Link right": linking accounts to members needs both group:admin and role:manage.
create or replace function public.can_link_members() returns boolean
  language sql
  stable
  security definer
  set search_path = ''
  as $$
    select public.has_permission('group:admin') and public.has_permission('role:manage');
  $$;

revoke execute on function public.can_link_members() from public, anon;
grant execute on function public.can_link_members() to authenticated, service_role;

-- 8. Policies.
drop policy "groups insert by admin" on public.groups;
create policy "groups insert by group admin"
  on public.groups for insert
  to authenticated
  with check (public.has_permission('group:admin'));

drop policy "groups delete by group permission" on public.groups;
create policy "groups delete by group admin"
  on public.groups for delete
  to authenticated
  using (public.has_permission('group:admin'));

drop policy "member_titles write by permission" on public.member_titles;
create policy "member_titles write by permission"
  on public.member_titles for all
  to authenticated
  using (public.has_permission('title:manage'))
  with check (public.has_permission('title:manage'));

drop policy "title_permissions write by permission" on public.title_permissions;
create policy "title_permissions write by permission"
  on public.title_permissions for all
  to authenticated
  using (public.has_permission('title:manage'))
  with check (public.has_permission('title:manage'));

-- 9. Member link guard: the exemptions move from is_admin() to the link right.
create or replace function public.guard_member_profile_link() returns trigger
  language plpgsql
  security definer
  set search_path = ''
  as $$
begin
  if (select auth.uid()) is null then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;
  if tg_op = 'DELETE' then
    if old.profile_id is not null and not public.can_link_members() then
      raise exception 'Chỉ người có quyền liên kết mới được xóa thành viên đã liên kết tài khoản.'
        using hint = 'member_link_admin_only';
    end if;
    return old;
  end if;
  if tg_op = 'INSERT' then
    if new.profile_id is not null and not public.can_link_members() then
      raise exception 'Chỉ người có quyền liên kết mới được liên kết hoặc gỡ liên kết tài khoản với thành viên.'
        using hint = 'member_link_admin_only';
    end if;
    return new;
  end if;
  -- UPDATE
  if new.profile_id is distinct from old.profile_id and not public.can_link_members() then
    raise exception 'Chỉ người có quyền liên kết mới được liên kết hoặc gỡ liên kết tài khoản với thành viên.'
      using hint = 'member_link_admin_only';
  end if;
  if new.group_id is distinct from old.group_id
     and (old.profile_id is not null or new.profile_id is not null)
     and not public.can_link_members() then
    raise exception 'Chỉ người có quyền liên kết mới được chuyển nhóm cho thành viên đã liên kết tài khoản.'
      using hint = 'member_link_admin_only';
  end if;
  if old.profile_id = (select auth.uid())
     and new.title_id is distinct from old.title_id
     and not public.can_link_members() then
    raise exception 'Không thể tự đổi chức danh của chính mình.'
      using hint = 'self_title_change';
  end if;
  return new;
end;
$$;

-- 10. Title permission guard: drop the unheld-key rule; the self-title lock is exempt only with the link right.
create or replace function public.guard_title_permissions_change() returns trigger
  language plpgsql
  security definer
  set search_path = ''
  as $$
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
  if not public.can_link_members() and exists (
    select 1 from public.members m
    where m.profile_id = (select auth.uid()) and m.title_id = any(v_title_ids)
  ) then
    raise exception 'Không thể sửa quyền của chức danh mà chính bạn đang giữ.' using hint = 'self_title_permissions_locked';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;
-- 11. Column comments that described the old Admin and link rules.
comment on column public.roles.is_admin is
  'Vai trò Admin hệ thống (bị khóa): chỉ giữ đúng 5 quyền hệ thống (group:admin, court:manage, shuttlecock:manage, '
  'title:manage, role:manage; has_permission chỉ trả về true cho các quyền này), không bao giờ có quyền nhóm. '
  'Không thể sửa hoặc xóa từ ứng dụng. Chỉ có tối đa 1 dòng.';
comment on column public.members.profile_id is
  'Liên kết thành viên này với một tài khoản đăng nhập (profiles.id). null = chưa liên kết. '
  'Một tài khoản chỉ liên kết với tối đa 1 thành viên trong cùng 1 nhóm (xem members_one_profile_per_group_idx), '
  'nhưng có thể liên kết với thành viên ở nhiều nhóm khác nhau. Chỉ người có quyền liên kết '
  '(group:admin + role:manage, xem can_link_members()) được sửa cột này.';
