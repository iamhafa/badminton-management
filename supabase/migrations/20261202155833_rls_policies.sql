-- RLS Policies & Grants across all public tables and functions (DDL only).

-- Enable RLS
ALTER TABLE "public"."courts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."shuttlecocks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."groups" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."members" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."sessions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."session_players" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."profiles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."roles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."role_permissions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."member_titles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."title_permissions" ENABLE ROW LEVEL SECURITY;

-- Policies: courts
CREATE POLICY "public read" ON "public"."courts" FOR SELECT USING (true);
CREATE POLICY "courts write by permission"
  ON public.courts FOR ALL
  TO authenticated
  USING (public.has_permission('court:manage'))
  WITH CHECK (public.has_permission('court:manage'));

-- Policies: shuttlecocks
CREATE POLICY "public read" ON "public"."shuttlecocks" FOR SELECT USING (true);
CREATE POLICY "shuttlecocks write by permission"
  ON public.shuttlecocks FOR ALL
  TO authenticated
  USING (public.has_permission('shuttlecock:manage'))
  WITH CHECK (public.has_permission('shuttlecock:manage'));

-- Policies: groups
CREATE POLICY "public read" ON "public"."groups" FOR SELECT USING (true);
CREATE POLICY "groups insert by admin"
  ON public.groups FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());
CREATE POLICY "groups update by group permission"
  ON public.groups FOR UPDATE
  TO authenticated
  USING (public.has_group_permission('group:manage', id))
  WITH CHECK (public.has_group_permission('group:manage', id));
CREATE POLICY "groups delete by group permission"
  ON public.groups FOR DELETE
  TO authenticated
  USING (public.has_group_permission('group:manage', id));

-- Policies: members
CREATE POLICY "public read" ON "public"."members" FOR SELECT USING (true);
CREATE POLICY "members write by group permission"
  ON public.members FOR ALL
  TO authenticated
  USING (public.has_group_permission('group:manage', group_id))
  WITH CHECK (public.has_group_permission('group:manage', group_id));

-- Policies: sessions
CREATE POLICY "public read" ON "public"."sessions" FOR SELECT USING (true);
CREATE POLICY "sessions insert by group permission"
  ON public.sessions FOR INSERT
  TO authenticated
  WITH CHECK (public.has_group_permission('session:write', group_id));
CREATE POLICY "sessions update by group permission"
  ON public.sessions FOR UPDATE
  TO authenticated
  USING (public.has_group_permission('session:write', group_id))
  WITH CHECK (public.has_group_permission('session:write', group_id));
CREATE POLICY "sessions delete by group permission"
  ON public.sessions FOR DELETE
  TO authenticated
  USING (public.has_group_permission('session:write', group_id));

-- Policies: session_players
CREATE POLICY "public read" ON "public"."session_players" FOR SELECT USING (true);
CREATE POLICY "session_players insert by group permission"
  ON public.session_players FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.sessions s
      WHERE s.id = session_players.session_id
        AND public.has_group_permission('session:write', s.group_id)
    )
  );
CREATE POLICY "session_players update by group permission"
  ON public.session_players FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.sessions s
      WHERE s.id = session_players.session_id
        AND (public.has_group_permission('payment:mark', s.group_id)
             OR public.has_group_permission('session:write', s.group_id))
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.sessions s
      WHERE s.id = session_players.session_id
        AND (public.has_group_permission('payment:mark', s.group_id)
             OR public.has_group_permission('session:write', s.group_id))
    )
  );
CREATE POLICY "session_players delete by group permission"
  ON public.session_players FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.sessions s
      WHERE s.id = session_players.session_id
        AND public.has_group_permission('session:write', s.group_id)
    )
  );

-- Policies: profiles
CREATE POLICY "profiles select self or role manager"
  ON public.profiles FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = id OR public.has_permission('role:manage'));
CREATE POLICY "profiles update by role manager"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (public.has_permission('role:manage'))
  WITH CHECK (public.has_permission('role:manage'));

-- Policies: roles
CREATE POLICY "public read" ON "public"."roles" FOR SELECT USING (true);
CREATE POLICY "roles write by permission"
  ON public.roles FOR ALL
  TO authenticated
  USING (public.has_permission('role:manage'))
  WITH CHECK (public.has_permission('role:manage'));

-- Policies: role_permissions
CREATE POLICY "public read" ON "public"."role_permissions" FOR SELECT USING (true);
CREATE POLICY "role_permissions write by permission"
  ON public.role_permissions FOR ALL
  TO authenticated
  USING (public.has_permission('role:manage'))
  WITH CHECK (public.has_permission('role:manage'));

-- Policies: member_titles
CREATE POLICY "public read" ON "public"."member_titles" FOR SELECT USING (true);
CREATE POLICY "member_titles write by permission"
  ON public.member_titles FOR ALL
  TO authenticated
  USING (public.has_permission('role:manage'))
  WITH CHECK (public.has_permission('role:manage'));

-- Policies: title_permissions
CREATE POLICY "public read" ON "public"."title_permissions" FOR SELECT USING (true);
CREATE POLICY "title_permissions write by permission"
  ON public.title_permissions FOR ALL
  TO authenticated
  USING (public.has_permission('role:manage'))
  WITH CHECK (public.has_permission('role:manage'));

-- Schema Grants
GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";

-- Table Grants & Revokes
GRANT ALL ON TABLE "public"."courts" TO "anon", "authenticated", "service_role";
GRANT ALL ON TABLE "public"."shuttlecocks" TO "anon", "authenticated", "service_role";
GRANT ALL ON TABLE "public"."groups" TO "anon", "authenticated", "service_role";
GRANT ALL ON TABLE "public"."members" TO "anon", "authenticated", "service_role";
GRANT ALL ON TABLE "public"."sessions" TO "anon", "authenticated", "service_role";
GRANT ALL ON TABLE "public"."session_players" TO "anon", "authenticated", "service_role";
GRANT ALL ON TABLE "public"."roles" TO "anon", "authenticated", "service_role";

GRANT SELECT ON TABLE public.profiles TO authenticated;
REVOKE UPDATE ON TABLE public.profiles FROM authenticated;
GRANT UPDATE (role_id) ON TABLE public.profiles TO authenticated;
GRANT ALL ON TABLE public.profiles TO service_role;

GRANT SELECT ON TABLE public.member_titles TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.member_titles TO authenticated;
GRANT ALL ON TABLE public.member_titles TO service_role;

GRANT SELECT ON TABLE public.title_permissions TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.title_permissions TO authenticated;
GRANT ALL ON TABLE public.title_permissions TO service_role;

GRANT SELECT ON TABLE public.role_permissions TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.role_permissions TO authenticated;
GRANT ALL ON TABLE public.role_permissions TO service_role;

-- Function Grants
GRANT ALL ON FUNCTION "public"."save_group"("p_group" "jsonb", "p_members" "jsonb") TO "anon", "authenticated", "service_role";
GRANT ALL ON FUNCTION "public"."save_session"("p_session" "jsonb", "p_players" "jsonb") TO "anon", "authenticated", "service_role";
GRANT ALL ON FUNCTION "public"."set_default_shuttlecock"("p_id" "text") TO "anon", "authenticated", "service_role";
GRANT EXECUTE ON FUNCTION public.update_session_prepayer(text, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_permission(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_group_permission(text, text) TO anon, authenticated, service_role;

-- Default Privileges
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres", "anon", "authenticated", "service_role";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres", "anon", "authenticated", "service_role";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres", "anon", "authenticated", "service_role";
