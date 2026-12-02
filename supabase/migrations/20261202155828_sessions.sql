-- Sessions: sessions, session_players, and session RPCs (DDL only).

-- Tables
CREATE TABLE IF NOT EXISTS "public"."sessions" (
  "id" "text" DEFAULT ("gen_random_uuid"())::"text" NOT NULL,
  "group_id" "text",
  "court_id" "text",
  "shuttlecock_id" "text",
  "group_name" "text" DEFAULT ''::"text" NOT NULL,
  "court_name" "text" DEFAULT ''::"text" NOT NULL,
  "shuttle_brand" "text" DEFAULT ''::"text" NOT NULL,
  "iso_date" "date" NOT NULL,
  "hours_played" numeric(4,1) DEFAULT 2 NOT NULL,
  "court_fee" integer DEFAULT 0 NOT NULL,
  "tube_price" integer DEFAULT 0 NOT NULL,
  "shuttles_used" integer DEFAULT 0 NOT NULL,
  "water_fee" integer DEFAULT 0 NOT NULL,
  "water_payer_id" "text",
  "prepayer_id" "text",
  "female_cap" integer DEFAULT 0 NOT NULL,
  "shuttle_total_cost" numeric DEFAULT 0 NOT NULL,
  "total_cost" numeric DEFAULT 0 NOT NULL,
  "water_drinkers_count" integer DEFAULT 0 NOT NULL,
  "water_per_person" numeric DEFAULT 0 NOT NULL,
  "rounded_female_unit" integer DEFAULT 0 NOT NULL,
  "rounded_male_unit" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
  CONSTRAINT "sessions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "sessions_court_id_fkey" FOREIGN KEY ("court_id") REFERENCES "public"."courts"("id") ON DELETE SET NULL,
  CONSTRAINT "sessions_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE SET NULL,
  CONSTRAINT "sessions_shuttlecock_id_fkey" FOREIGN KEY ("shuttlecock_id") REFERENCES "public"."shuttlecocks"("id") ON DELETE SET NULL
);

ALTER TABLE "public"."sessions" OWNER TO "postgres";

COMMENT ON COLUMN public.sessions.prepayer_id IS
  'Người đã thanh toán trước tiền sân và tiền cầu: player_id của một người chơi trong session_players của chính buổi này, người đã bỏ tiền túi trả trước tiền sân (court_fee) và tiền cầu. Các người chơi khác chuyển phần tiền của mình cho người này. null = chưa ghi nhận (các buổi lưu trước khi có tính năng). Giá trị cột không ảnh hưởng tới số tiền phải trả của bất kỳ ai. Tách biệt với water_payer_id (người ứng tiền nước).';

CREATE TABLE IF NOT EXISTS "public"."session_players" (
  "session_id" "text" NOT NULL,
  "player_id" "text" NOT NULL,
  "position" integer DEFAULT 0 NOT NULL,
  "name" "text" NOT NULL,
  "gender" "text" NOT NULL,
  "type" "text" DEFAULT 'REGULAR'::"text" NOT NULL,
  "guest_source" "text",
  "role" "text",
  "role_color" "text",
  "role_icon" "text",
  "drinks_water" boolean DEFAULT true NOT NULL,
  "court_and_shuttle_share" numeric DEFAULT 0 NOT NULL,
  "water_share" numeric DEFAULT 0 NOT NULL,
  "base_share" numeric DEFAULT 0 NOT NULL,
  "water_credit" numeric DEFAULT 0 NOT NULL,
  "raw_net_payable" numeric DEFAULT 0 NOT NULL,
  "rounded_payable" integer DEFAULT 0 NOT NULL,
  "paid_method" "text",
  "paid_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
  CONSTRAINT "session_players_pkey" PRIMARY KEY ("session_id", "player_id"),
  CONSTRAINT "session_players_check" CHECK ((("paid_method" IS NULL) = ("paid_at" IS NULL))),
  CONSTRAINT "session_players_gender_check" CHECK (("gender" = ANY (ARRAY['MALE'::"text", 'FEMALE'::"text"]))),
  CONSTRAINT "session_players_guest_source_check" CHECK (("guest_source" = ANY (ARRAY['FRIEND'::"text", 'FACEBOOK'::"text"]))),
  CONSTRAINT "session_players_paid_method_check" CHECK (("paid_method" = ANY (ARRAY['TRANSFER'::"text", 'CASH'::"text"]))),
  CONSTRAINT "session_players_type_check" CHECK (("type" = ANY (ARRAY['REGULAR'::"text", 'GUEST'::"text"]))),
  CONSTRAINT "session_players_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "public"."sessions"("id") ON DELETE CASCADE
);

ALTER TABLE "public"."session_players" OWNER TO "postgres";

-- Indexes
CREATE INDEX "sessions_group_id" ON "public"."sessions" USING "btree" ("group_id");
CREATE INDEX "sessions_iso_date" ON "public"."sessions" USING "btree" ("iso_date" DESC, "created_at" DESC);

-- Triggers
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.sessions
  FOR EACH ROW EXECUTE FUNCTION extensions.moddatetime(updated_at);
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.session_players
  FOR EACH ROW EXECUTE FUNCTION extensions.moddatetime(updated_at);

-- Functions
CREATE OR REPLACE FUNCTION public.save_session(p_session jsonb, p_players jsonb) RETURNS text
  LANGUAGE plpgsql
  AS $$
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

ALTER FUNCTION "public"."save_session"("p_session" "jsonb", "p_players" "jsonb") OWNER TO "postgres";

CREATE OR REPLACE FUNCTION public.update_session_prepayer(
  p_session_id text,
  p_prepayer_id text
) RETURNS void
  LANGUAGE plpgsql
  AS $$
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
