-- Ghi nhận người đã thanh toán trước tiền sân và tiền cầu (Prepayer) cho từng buổi chơi.
--   * Cột mới sessions.prepayer_id (text, cho phép null, không FK), song song với water_payer_id.
--   * save_session: kiểm tra Prepayer thuộc buổi và tự đánh dấu đã thanh toán cho Prepayer.
--   * update_session_prepayer: sửa Prepayer của buổi đã lưu, RLS session:write vẫn áp.

-- 1. Cột người đã thanh toán trước.
alter table public.sessions
  add column if not exists prepayer_id text;

comment on column public.sessions.prepayer_id is
  'Người đã thanh toán trước tiền sân và tiền cầu: player_id của một người chơi trong session_players của chính buổi này, người đã bỏ tiền túi trả trước tiền sân (court_fee) và tiền cầu. Các người chơi khác chuyển phần tiền của mình cho người này. null = chưa ghi nhận (các buổi lưu trước khi có tính năng). Giá trị cột không ảnh hưởng tới số tiền phải trả của bất kỳ ai. Tách biệt với water_payer_id (người ứng tiền nước).';

-- 2. save_session: giữ nguyên hành vi cũ (tự gán id, created_at, updated_at; không security definer
--    nên RLS insert/update theo quyền người gọi vẫn áp), thêm kiểm tra + tự đánh dấu cho Prepayer.
--    create or replace giữ nguyên owner và các grant đã có của hàm.
create or replace function public.save_session(p_session jsonb, p_players jsonb) returns text
  language plpgsql
  as $$
declare
  v_id text := coalesce(nullif(p_session ->> 'id', ''), gen_random_uuid()::text);
  v_now timestamptz := now();
  v_prepayer text := nullif(p_session ->> 'prepayer_id', '');
begin
  insert into public.sessions
  select (jsonb_populate_record(
    null::public.sessions,
    p_session || jsonb_build_object(
      'id', v_id,
      'prepayer_id', v_prepayer,
      'created_at', coalesce(p_session ->> 'created_at', v_now::text),
      'updated_at', v_now
    )
  )).*;

  insert into public.session_players
  select (jsonb_populate_record(
    null::public.session_players,
    e || jsonb_build_object('session_id', v_id, 'created_at', v_now, 'updated_at', v_now)
  )).*
  from jsonb_array_elements(coalesce(p_players, '[]'::jsonb)) as e;

  -- Prepayer phải thuộc chính buổi này; null được bỏ qua.
  -- raise exception hủy cả transaction, nên không dòng nào được lưu.
  if v_prepayer is not null
     and not exists (select 1 from public.session_players sp
                     where sp.session_id = v_id and sp.player_id = v_prepayer) then
    raise exception 'prepayer_id % không thuộc buổi chơi', v_prepayer;
  end if;

  -- Phần của Prepayer tự được đánh dấu đã thanh toán tại thời điểm lưu.
  update public.session_players sp
  set paid_method = 'TRANSFER', paid_at = v_now
  where sp.session_id = v_id
    and sp.player_id = v_prepayer
    and sp.paid_method is null;

  return v_id;
end;
$$;

-- 3. update_session_prepayer: chỉ sửa sessions.prepayer_id, không đụng cột khác hay session_players
--    (kể cả paid_method / paid_at). Không security definer => RLS session:write trên sessions vẫn áp.
create or replace function public.update_session_prepayer(
  p_session_id text,
  p_prepayer_id text
) returns void
  language plpgsql
  as $$
declare
  v_prepayer text := nullif(p_prepayer_id, '');
begin
  if v_prepayer is not null
     and not exists (select 1 from public.session_players sp
                     where sp.session_id = p_session_id and sp.player_id = v_prepayer) then
    raise exception 'prepayer_id % không thuộc buổi chơi', v_prepayer;
  end if;

  update public.sessions
  set prepayer_id = v_prepayer
  where id = p_session_id;

  -- RLS lọc bỏ dòng thay vì báo lỗi khi người gọi không có quyền: không dòng nào bị sửa => báo lỗi rõ ràng.
  if not found then
    raise exception 'Không có quyền sửa buổi chơi % hoặc buổi không tồn tại', p_session_id;
  end if;
end;
$$;

grant execute on function public.update_session_prepayer(text, text)
  to anon, authenticated, service_role;
