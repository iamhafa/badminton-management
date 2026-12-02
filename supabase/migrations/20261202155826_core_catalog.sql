-- Core Catalog: extensions, courts, shuttlecocks, groups, members, and catalog RPCs (DDL only).

-- Extensions
CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA "extensions";
CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";
CREATE EXTENSION IF NOT EXISTS "supabase_vault" WITH SCHEMA "vault";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";
CREATE EXTENSION IF NOT EXISTS "moddatetime" WITH SCHEMA "extensions";

-- Tables
CREATE TABLE IF NOT EXISTS "public"."courts" (
  "id" "text" DEFAULT ("gen_random_uuid"())::"text" NOT NULL,
  "name" "text" NOT NULL,
  "address" "text" DEFAULT ''::"text" NOT NULL,
  "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
  CONSTRAINT "courts_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "public"."courts" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."shuttlecocks" (
  "id" "text" DEFAULT ("gen_random_uuid"())::"text" NOT NULL,
  "name" "text" NOT NULL,
  "tube_price" integer NOT NULL,
  "is_default" boolean DEFAULT false NOT NULL,
  "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
  CONSTRAINT "shuttlecocks_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "shuttlecocks_tube_price_check" CHECK (("tube_price" >= 0))
);

ALTER TABLE "public"."shuttlecocks" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."groups" (
  "id" "text" DEFAULT ("gen_random_uuid"())::"text" NOT NULL,
  "name" "text" NOT NULL,
  "female_cap" integer DEFAULT 50000 NOT NULL,
  "default_court_id" "text",
  "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
  CONSTRAINT "groups_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "groups_female_cap_check" CHECK (("female_cap" >= 0)),
  CONSTRAINT "groups_default_court_id_fkey" FOREIGN KEY ("default_court_id") REFERENCES "public"."courts"("id") ON DELETE SET NULL
);

ALTER TABLE "public"."groups" OWNER TO "postgres";

-- Note: title_id and profile_id are added in 03_auth_and_permissions after member_titles and profiles exist.
CREATE TABLE IF NOT EXISTS "public"."members" (
  "id" "text" DEFAULT ("gen_random_uuid"())::"text" NOT NULL,
  "group_id" "text" NOT NULL,
  "name" "text" NOT NULL,
  "gender" "text" NOT NULL,
  "position" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
  CONSTRAINT "members_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "members_gender_check" CHECK (("gender" = ANY (ARRAY['MALE'::"text", 'FEMALE'::"text"]))),
  CONSTRAINT "members_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE CASCADE
);

ALTER TABLE "public"."members" OWNER TO "postgres";

-- Indexes
CREATE UNIQUE INDEX "shuttlecocks_one_default" ON "public"."shuttlecocks" USING "btree" ("is_default") WHERE "is_default";
CREATE INDEX "members_group_id" ON "public"."members" USING "btree" ("group_id", "position");

-- Triggers (updated_at)
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.courts
  FOR EACH ROW EXECUTE FUNCTION extensions.moddatetime(updated_at);
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.shuttlecocks
  FOR EACH ROW EXECUTE FUNCTION extensions.moddatetime(updated_at);
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.groups
  FOR EACH ROW EXECUTE FUNCTION extensions.moddatetime(updated_at);
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.members
  FOR EACH ROW EXECUTE FUNCTION extensions.moddatetime(updated_at);

-- Functions
CREATE OR REPLACE FUNCTION public.set_default_shuttlecock(p_id text) RETURNS void
  LANGUAGE plpgsql
  AS $$
begin
  update public.shuttlecocks set is_default = false where is_default and id <> p_id;
  update public.shuttlecocks set is_default = true where id = p_id and not is_default;
end;
$$;

ALTER FUNCTION "public"."set_default_shuttlecock"("p_id" "text") OWNER TO "postgres";
