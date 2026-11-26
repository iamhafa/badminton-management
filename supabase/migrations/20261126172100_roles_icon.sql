-- Bổ sung lựa chọn icon cho bảng roles và lưu snapshot role_icon trên session_players.

alter table public.roles
  add column if not exists icon text;

update public.roles
set icon = case id
  when '00000000-0000-4000-8000-000000000001' then 'crown'
  when '00000000-0000-4000-8000-000000000002' then 'shield'
  else icon
end
where icon is null;

alter table public.session_players
  add column if not exists role_icon text;

update public.session_players
set role_icon = case role
  when 'Trưởng nhóm' then 'crown'
  when 'Phó nhóm' then 'shield'
  else role_icon
end
where role_icon is null and role in ('Trưởng nhóm', 'Phó nhóm');
