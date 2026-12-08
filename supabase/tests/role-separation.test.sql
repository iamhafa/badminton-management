-- RLS, permission-function and trigger-guard tests for the role separation migration:
-- Admin keeps only the five system keys; group work comes from member titles inside a group.
-- Designed to run inside a single rolled-back transaction:
--   docker exec -i supabase_db_badminton-management psql -U postgres -d postgres -v ON_ERROR_STOP=1 < supabase/tests/role-separation.test.sql

BEGIN;

DO $$
DECLARE
  v_admin_uid        constant uuid := '00000000-0000-4000-b000-000000000001';
  v_coordinator_uid  constant uuid := '00000000-0000-4000-b000-000000000002';
  v_title_mgr_uid    constant uuid := '00000000-0000-4000-b000-000000000003';
  v_role_mgr_uid     constant uuid := '00000000-0000-4000-b000-000000000004';
  v_leader_uid       constant uuid := '00000000-0000-4000-b000-000000000005';
  v_newbie_uid       constant uuid := '00000000-0000-4000-b000-000000000006';
  v_linker_uid       constant uuid := '00000000-0000-4000-b000-000000000007';

  v_admin_role_id    text;
  v_coord_role_id    constant text := 'rs-coordinator';
  v_title_role_id    constant text := 'rs-title-mgr';
  v_role_role_id     constant text := 'rs-role-mgr';
  v_linker_role_id   constant text := 'rs-linker';

  v_leader_title     constant text := 'rs-leader';
  v_treasurer_title  constant text := 'rs-treasurer';
  v_plain_title      constant text := 'rs-plain';

  v_g1               constant text := 'rs-g1';
  v_g2               constant text := 'rs-g2';

  v_m_g1_leader      constant text := 'rs-m-g1-leader';
  v_m_g1_coord       constant text := 'rs-m-g1-coord';
  v_m_g1_title_mgr   constant text := 'rs-m-g1-title-mgr';
  v_m_g1_free        constant text := 'rs-m-g1-free';
  v_m_g2_admin       constant text := 'rs-m-g2-admin';
  v_m_g2_free        constant text := 'rs-m-g2-free';
  v_m_g2_linker      constant text := 'rs-m-g2-linker';

  v_court_id         constant text := 'rs-court';
  v_shuttle_id       constant text := 'rs-shuttle';
  v_s_g1             constant text := 'rs-s-g1';
  v_s_orphan         constant text := 'rs-s-orphan';

  v_session_base     jsonb;
  v_g1_members       jsonb;
  v_g2_members       jsonb;
  v_hint             text;
  v_count            integer;
  v_name             text;
BEGIN
  -- ---------------------------------------------------------------------------
  -- Seed fixtures as postgres (auth.uid() IS NULL)
  -- ---------------------------------------------------------------------------
  INSERT INTO auth.users (id, email)
  VALUES
    (v_admin_uid,       'rs-admin@example.com'),
    (v_coordinator_uid, 'rs-coordinator@example.com'),
    (v_title_mgr_uid,   'rs-title-mgr@example.com'),
    (v_role_mgr_uid,    'rs-role-mgr@example.com'),
    (v_leader_uid,      'rs-leader@example.com'),
    (v_newbie_uid,      'rs-newbie@example.com'),
    (v_linker_uid,      'rs-linker@example.com');

  -- Reuse any existing single admin role if already seeded; otherwise create one.
  SELECT id INTO v_admin_role_id FROM public.roles WHERE is_admin LIMIT 1;
  IF v_admin_role_id IS NULL THEN
    v_admin_role_id := 'rs-role-admin';
    INSERT INTO public.roles (id, name, color, is_admin, position)
    VALUES (v_admin_role_id, 'RS Admin', 'amber', true, 0);
  END IF;

  INSERT INTO public.roles (id, name, color, is_admin, position)
  VALUES
    (v_coord_role_id, 'RS Coordinator',    'violet', false, 1),
    (v_title_role_id, 'RS Title Manager',  'sky',    false, 2),
    (v_role_role_id,  'RS Role Manager',   'rose',   false, 3),
    (v_linker_role_id, 'RS Linker',        'emerald', false, 4);

  INSERT INTO public.role_permissions (role_id, permission_key)
  VALUES
    (v_coord_role_id, 'group:admin'),
    (v_title_role_id, 'title:manage'),
    (v_role_role_id,  'role:manage'),
    (v_linker_role_id, 'group:admin'),
    (v_linker_role_id, 'role:manage'),
    (v_linker_role_id, 'title:manage');

  UPDATE public.profiles SET role_id = v_admin_role_id WHERE id = v_admin_uid;
  UPDATE public.profiles SET role_id = v_coord_role_id WHERE id = v_coordinator_uid;
  UPDATE public.profiles SET role_id = v_title_role_id WHERE id = v_title_mgr_uid;
  UPDATE public.profiles SET role_id = v_role_role_id  WHERE id = v_role_mgr_uid;
  UPDATE public.profiles SET role_id = v_linker_role_id WHERE id = v_linker_uid;

  INSERT INTO public.member_titles (id, name, color, position)
  VALUES
    (v_leader_title,    'RS Leader',    'emerald', 0),
    (v_treasurer_title, 'RS Treasurer', 'amber',   1),
    (v_plain_title,     'RS Plain',     'slate',   2);

  INSERT INTO public.title_permissions (title_id, permission_key)
  VALUES
    (v_leader_title,    'group:manage'),
    (v_leader_title,    'session:write'),
    (v_leader_title,    'payment:mark'),
    (v_treasurer_title, 'payment:mark');

  INSERT INTO public.courts (id, name, address)
  VALUES (v_court_id, 'RS Court', '1 RS St');

  INSERT INTO public.shuttlecocks (id, name, tube_price, is_default)
  VALUES (v_shuttle_id, 'RS Shuttle', 250000, false);

  INSERT INTO public.groups (id, name, female_cap, default_court_id)
  VALUES
    (v_g1, 'RS Group 1', 50000, v_court_id),
    (v_g2, 'RS Group 2', 50000, v_court_id);

  INSERT INTO public.members (id, group_id, name, gender, title_id, profile_id, position)
  VALUES
    (v_m_g1_leader,    v_g1, 'G1 Leader',    'MALE',   v_leader_title, v_leader_uid,      0),
    (v_m_g1_coord,     v_g1, 'G1 Coord',     'MALE',   v_plain_title,  v_coordinator_uid, 1),
    (v_m_g1_title_mgr, v_g1, 'G1 Title Mgr', 'FEMALE', v_plain_title,  v_title_mgr_uid,   2),
    (v_m_g1_free,      v_g1, 'G1 Free',      'FEMALE', v_plain_title,  NULL,              3),
    (v_m_g2_admin,     v_g2, 'G2 Admin',     'MALE',   v_leader_title, v_admin_uid,       0),
    (v_m_g2_free,      v_g2, 'G2 Free',      'FEMALE', NULL,           NULL,              1),
    (v_m_g2_linker,    v_g2, 'G2 Linker',    'MALE',   v_treasurer_title, v_linker_uid,   2);

  v_g1_members := jsonb_build_array(
    jsonb_build_object('id', v_m_g1_leader,    'name', 'G1 Leader',    'gender', 'MALE',   'title_id', v_leader_title),
    jsonb_build_object('id', v_m_g1_coord,     'name', 'G1 Coord',     'gender', 'MALE',   'title_id', v_plain_title),
    jsonb_build_object('id', v_m_g1_title_mgr, 'name', 'G1 Title Mgr', 'gender', 'FEMALE', 'title_id', v_plain_title),
    jsonb_build_object('id', v_m_g1_free,      'name', 'G1 Free',      'gender', 'FEMALE', 'title_id', v_plain_title)
  );
  v_g2_members := jsonb_build_array(
    jsonb_build_object('id', v_m_g2_admin, 'name', 'G2 Admin', 'gender', 'MALE',   'title_id', v_leader_title),
    jsonb_build_object('id', v_m_g2_free,  'name', 'G2 Free',  'gender', 'FEMALE', 'title_id', NULL),
    jsonb_build_object('id', v_m_g2_linker, 'name', 'G2 Linker', 'gender', 'MALE', 'title_id', v_treasurer_title)
  );

  -- Full save_session payload minus id/group_id (save_session fills every column from the json).
  v_session_base := jsonb_build_object(
    'court_id', v_court_id, 'shuttlecock_id', v_shuttle_id,
    'group_name', 'RS Group', 'court_name', 'RS Court', 'shuttle_brand', 'RS Shuttle', 'iso_date', '2026-12-08',
    'hours_played', 2, 'court_fee', 0, 'tube_price', 0, 'shuttles_used', 0, 'water_fee', 0, 'female_cap', 0,
    'shuttle_total_cost', 0, 'total_cost', 0, 'water_drinkers_count', 0, 'water_per_person', 0,
    'rounded_female_unit', 0, 'rounded_male_unit', 0
  );

  INSERT INTO public.sessions (id, group_id, court_id, shuttlecock_id, group_name, court_name, shuttle_brand, iso_date)
  VALUES
    (v_s_g1,     v_g1, v_court_id, v_shuttle_id, 'RS Group 1', 'RS Court', 'RS Shuttle', '2026-12-08'),
    (v_s_orphan, NULL, v_court_id, v_shuttle_id, 'RS Deleted', 'RS Court', 'RS Shuttle', '2026-12-08');

  INSERT INTO public.session_players (session_id, player_id, position, name, gender, rounded_payable)
  VALUES
    (v_s_g1,     v_m_g1_free, 0, 'G1 Free',     'FEMALE', 50000),
    (v_s_orphan, 'rs-gone',   0, 'Gone Player', 'MALE',   50000);

  -- ===========================================================================
  -- ADMIN: system keys only; group work only through its own linked title
  -- ===========================================================================
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_uid, 'role', 'authenticated')::text, true);

  -- A1. Admin has system keys, not group keys
  IF public.has_permission('session:write') OR public.has_permission('group:manage') THEN
    RAISE EXCEPTION 'Test A1 failed: admin still holds a group key through has_permission';
  END IF;
  IF NOT (public.has_permission('court:manage') AND public.has_permission('title:manage') AND public.has_permission('group:admin')) THEN
    RAISE EXCEPTION 'Test A1 failed: admin is missing a system key';
  END IF;

  -- A2. Admin cannot save a session in a group it is not linked to
  BEGIN
    PERFORM public.save_session(
      v_session_base || jsonb_build_object('id', 'rs-s-a2', 'group_id', v_g1),
      '[]'::jsonb
    );
    RAISE EXCEPTION 'Test A2 failed: admin saved a session in rs-g1';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;

  -- A3. Admin cannot mark payment in rs-g1
  UPDATE public.session_players SET paid_method = 'TRANSFER', paid_at = now() WHERE session_id = v_s_g1;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Test A3 failed: admin marked payment on % rows', v_count;
  END IF;

  -- A4. Admin cannot delete a session of rs-g1
  DELETE FROM public.sessions WHERE id = v_s_g1;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Test A4 failed: admin deleted % sessions', v_count;
  END IF;

  -- A5. Admin (group:admin) edits any group, creates and deletes groups
  PERFORM public.save_group(
    jsonb_build_object('id', v_g1, 'name', 'RS Group 1 by Admin', 'female_cap', 50000, 'default_court_id', v_court_id),
    v_g1_members
  );
  SELECT name INTO v_name FROM public.groups WHERE id = v_g1;
  IF v_name <> 'RS Group 1 by Admin' THEN
    RAISE EXCEPTION 'Test A5 failed: admin rename not applied, got %', v_name;
  END IF;
  INSERT INTO public.groups (id, name) VALUES ('rs-g-new', 'RS New Group');
  DELETE FROM public.groups WHERE id = 'rs-g-new';
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'Test A5 failed: admin delete removed % rows', v_count;
  END IF;

  -- A6. Admin saves a session in rs-g2 through its linked rs-leader title
  PERFORM public.save_session(
    v_session_base || jsonb_build_object('id', 'rs-s-a6', 'group_id', v_g2),
    '[]'::jsonb
  );
  SELECT count(*) INTO v_count FROM public.sessions WHERE id = 'rs-s-a6';
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'Test A6 failed: admin session in rs-g2 not saved';
  END IF;

  -- A7. Admin holds the link right: link/unlink, and change own title
  UPDATE public.members SET profile_id = v_newbie_uid WHERE id = v_m_g1_free;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'Test A7 failed: admin link touched % rows', v_count;
  END IF;
  UPDATE public.members SET profile_id = NULL WHERE id = v_m_g1_free;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'Test A7 failed: admin unlink touched % rows', v_count;
  END IF;
  UPDATE public.members SET title_id = v_plain_title WHERE id = v_m_g2_admin;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'Test A7 failed: admin own title change touched % rows', v_count;
  END IF;
  UPDATE public.members SET title_id = v_leader_title WHERE id = v_m_g2_admin;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'Test A7 failed: admin own title restore touched % rows', v_count;
  END IF;

  -- ===========================================================================
  -- LEADER: rs-leader title in rs-g1, no role
  -- ===========================================================================
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_leader_uid, 'role', 'authenticated')::text, true);

  -- L1. Leader edits own group
  PERFORM public.save_group(
    jsonb_build_object('id', v_g1, 'name', 'RS Group 1 by Leader', 'female_cap', 50000, 'default_court_id', v_court_id),
    v_g1_members
  );
  SELECT name INTO v_name FROM public.groups WHERE id = v_g1;
  IF v_name <> 'RS Group 1 by Leader' THEN
    RAISE EXCEPTION 'Test L1 failed: leader rename not applied, got %', v_name;
  END IF;

  -- L2. Leader cannot delete the group
  DELETE FROM public.groups WHERE id = v_g1;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Test L2 failed: leader deleted % groups', v_count;
  END IF;

  -- L3. Leader cannot create a group
  BEGIN
    INSERT INTO public.groups (id, name) VALUES ('rs-g-leader', 'RS Leader Group');
    RAISE EXCEPTION 'Test L3 failed: leader created a group';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;

  -- L4. Leader saves sessions in own group only
  PERFORM public.save_session(
    v_session_base || jsonb_build_object('id', 'rs-s-l4', 'group_id', v_g1),
    '[]'::jsonb
  );
  SELECT count(*) INTO v_count FROM public.sessions WHERE id = 'rs-s-l4';
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'Test L4 failed: leader session in rs-g1 not saved';
  END IF;
  BEGIN
    PERFORM public.save_session(
      v_session_base || jsonb_build_object('id', 'rs-s-l4-g2', 'group_id', v_g2),
      '[]'::jsonb
    );
    RAISE EXCEPTION 'Test L4 failed: leader saved a session in rs-g2';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;

  -- ===========================================================================
  -- COORDINATOR: role with group:admin only (no link right), rs-plain in rs-g1
  -- ===========================================================================
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_coordinator_uid, 'role', 'authenticated')::text, true);

  -- C1. Coordinator edits any group
  PERFORM public.save_group(
    jsonb_build_object('id', v_g2, 'name', 'RS Group 2 by Coord', 'female_cap', 50000, 'default_court_id', v_court_id),
    v_g2_members
  );
  SELECT name INTO v_name FROM public.groups WHERE id = v_g2;
  IF v_name <> 'RS Group 2 by Coord' THEN
    RAISE EXCEPTION 'Test C1 failed: coordinator rename not applied, got %', v_name;
  END IF;

  -- C2. Coordinator creates and deletes a group
  INSERT INTO public.groups (id, name) VALUES ('rs-g-c', 'RS Coord Group');
  DELETE FROM public.groups WHERE id = 'rs-g-c';
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'Test C2 failed: coordinator delete removed % rows', v_count;
  END IF;

  -- C3. Coordinator cannot change own title
  BEGIN
    UPDATE public.members SET title_id = v_leader_title WHERE id = v_m_g1_coord;
    RAISE EXCEPTION 'Test C3 failed: coordinator changed own title';
  EXCEPTION
    WHEN raise_exception THEN
      GET STACKED DIAGNOSTICS v_hint = PG_EXCEPTION_HINT;
      IF v_hint <> 'self_title_change' THEN
        RAISE EXCEPTION 'Test C3 unexpected hint: %', v_hint;
      END IF;
  END;

  -- C4. Coordinator cannot link an account
  BEGIN
    UPDATE public.members SET profile_id = v_newbie_uid WHERE id = v_m_g1_free;
    RAISE EXCEPTION 'Test C4 failed: coordinator linked an account';
  EXCEPTION
    WHEN raise_exception THEN
      GET STACKED DIAGNOSTICS v_hint = PG_EXCEPTION_HINT;
      IF v_hint <> 'member_link_admin_only' THEN
        RAISE EXCEPTION 'Test C4 unexpected hint: %', v_hint;
      END IF;
  END;

  -- C5. Coordinator cannot delete a linked member
  BEGIN
    DELETE FROM public.members WHERE id = v_m_g1_title_mgr;
    RAISE EXCEPTION 'Test C5 failed: coordinator deleted a linked member';
  EXCEPTION
    WHEN raise_exception THEN
      GET STACKED DIAGNOSTICS v_hint = PG_EXCEPTION_HINT;
      IF v_hint <> 'member_link_admin_only' THEN
        RAISE EXCEPTION 'Test C5 unexpected hint: %', v_hint;
      END IF;
  END;

  -- C6. Coordinator cannot save a session (rs-plain has no session:write)
  BEGIN
    PERFORM public.save_session(
      v_session_base || jsonb_build_object('id', 'rs-s-c6', 'group_id', v_g1),
      '[]'::jsonb
    );
    RAISE EXCEPTION 'Test C6 failed: coordinator saved a session';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;

  -- C7. Coordinator cannot delete a group that has linked members (cascade hits the link guard)
  BEGIN
    DELETE FROM public.groups WHERE id = v_g1;
    RAISE EXCEPTION 'Test C7 failed: coordinator deleted a group with linked members';
  EXCEPTION
    WHEN raise_exception THEN
      GET STACKED DIAGNOSTICS v_hint = PG_EXCEPTION_HINT;
      IF v_hint <> 'member_link_admin_only' THEN
        RAISE EXCEPTION 'Test C7 unexpected hint: %', v_hint;
      END IF;
  END;
  SELECT count(*) INTO v_count FROM public.groups WHERE id = v_g1;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'Test C7 failed: rs-g1 no longer exists';
  END IF;

  -- ===========================================================================
  -- TITLE MANAGER: role with title:manage, rs-plain in rs-g1
  -- ===========================================================================
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_title_mgr_uid, 'role', 'authenticated')::text, true);

  -- T1. Grants any group key to a title it does not hold (unheld-key rule removed)
  INSERT INTO public.title_permissions (title_id, permission_key) VALUES (v_treasurer_title, 'session:write');
  DELETE FROM public.title_permissions WHERE title_id = v_treasurer_title AND permission_key = 'session:write';
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'Test T1 failed: title_permissions delete removed % rows', v_count;
  END IF;

  -- T2. Cannot change permissions of its own title
  BEGIN
    INSERT INTO public.title_permissions (title_id, permission_key) VALUES (v_plain_title, 'payment:mark');
    RAISE EXCEPTION 'Test T2 failed: title manager changed own title permissions';
  EXCEPTION
    WHEN raise_exception THEN
      GET STACKED DIAGNOSTICS v_hint = PG_EXCEPTION_HINT;
      IF v_hint <> 'self_title_permissions_locked' THEN
        RAISE EXCEPTION 'Test T2 unexpected hint: %', v_hint;
      END IF;
  END;

  -- T3. save_member_title creates a title with permissions
  PERFORM public.save_member_title(
    jsonb_build_object('id', 'rs-new-title', 'name', 'RS New Title', 'color', 'sky', 'position', 9),
    ARRAY['payment:mark']::text[]
  );
  SELECT count(*) INTO v_count FROM public.title_permissions WHERE title_id = 'rs-new-title' AND permission_key = 'payment:mark';
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'Test T3 failed: new title permission not saved';
  END IF;

  -- ===========================================================================
  -- ROLE MANAGER: role:manage no longer covers titles
  -- ===========================================================================
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_role_mgr_uid, 'role', 'authenticated')::text, true);

  -- R1. Cannot write title_permissions
  BEGIN
    INSERT INTO public.title_permissions (title_id, permission_key) VALUES (v_treasurer_title, 'session:write');
    RAISE EXCEPTION 'Test R1 failed: role manager wrote title_permissions';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;

  -- R2. Cannot create a title
  BEGIN
    PERFORM public.save_member_title(
      jsonb_build_object('id', 'rs-r2-title', 'name', 'RS R2 Title', 'color', 'sky', 'position', 10),
      '{}'::text[]
    );
    RAISE EXCEPTION 'Test R2 failed: role manager created a title';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;

  -- R3 / LK3. Cannot link an account. members RLS (group:manage on rs-g1) hides the row from this
  -- user, so the UPDATE matches 0 rows and the link guard trigger never fires.
  UPDATE public.members SET profile_id = v_newbie_uid WHERE id = v_m_g1_free;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Test LK3 failed: role manager link touched % rows', v_count;
  END IF;
  SELECT count(*) INTO v_count FROM public.members WHERE id = v_m_g1_free AND profile_id IS NOT NULL;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Test LK3 failed: rs-m-g1-free is linked after the role manager update';
  END IF;

  -- ===========================================================================
  -- LINKER: non-admin role with group:admin + role:manage (link right) + title:manage,
  -- rs-treasurer in rs-g2
  -- ===========================================================================
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_linker_uid, 'role', 'authenticated')::text, true);

  -- LK1. Links an unlinked member to newbie, then unlinks it
  IF NOT public.can_link_members() THEN
    RAISE EXCEPTION 'Test LK1 failed: can_link_members() is false for the linker';
  END IF;
  UPDATE public.members SET profile_id = v_newbie_uid WHERE id = v_m_g1_free;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'Test LK1 failed: linker link touched % rows', v_count;
  END IF;
  UPDATE public.members SET profile_id = NULL WHERE id = v_m_g1_free;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'Test LK1 failed: linker unlink touched % rows', v_count;
  END IF;

  -- LK2. The link right exempts the self-title lock (rule 5.3.5): edits permissions of own rs-treasurer
  INSERT INTO public.title_permissions (title_id, permission_key) VALUES (v_treasurer_title, 'session:write');
  DELETE FROM public.title_permissions WHERE title_id = v_treasurer_title AND permission_key = 'session:write';
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'Test LK2 failed: own title permission delete removed % rows', v_count;
  END IF;

  -- ===========================================================================
  -- KEY CONSTRAINTS (as postgres)
  -- ===========================================================================
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);

  -- K1. Roles only accept the five system keys
  BEGIN
    INSERT INTO public.role_permissions (role_id, permission_key) VALUES (v_coord_role_id, 'session:write');
    RAISE EXCEPTION 'Test K1 failed: role accepted group key session:write';
  EXCEPTION
    WHEN check_violation THEN NULL;
  END;

  -- K2. Titles only accept the three group keys
  BEGIN
    INSERT INTO public.title_permissions (title_id, permission_key) VALUES (v_plain_title, 'group:admin');
    RAISE EXCEPTION 'Test K2 failed: title accepted system key group:admin';
  EXCEPTION
    WHEN check_violation THEN NULL;
  END;

  -- ===========================================================================
  -- ORPHAN SESSION (group_id = null): nobody edits it
  -- ===========================================================================
  SET LOCAL ROLE authenticated;

  -- O1. Leader, then admin
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_leader_uid, 'role', 'authenticated')::text, true);
  UPDATE public.session_players SET paid_method = 'TRANSFER', paid_at = now() WHERE session_id = v_s_orphan;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Test O1 failed: leader marked payment on orphan session (% rows)', v_count;
  END IF;
  DELETE FROM public.sessions WHERE id = v_s_orphan;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Test O1 failed: leader deleted orphan session (% rows)', v_count;
  END IF;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_uid, 'role', 'authenticated')::text, true);
  UPDATE public.session_players SET paid_method = 'TRANSFER', paid_at = now() WHERE session_id = v_s_orphan;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Test O1 failed: admin marked payment on orphan session (% rows)', v_count;
  END IF;
  DELETE FROM public.sessions WHERE id = v_s_orphan;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Test O1 failed: admin deleted orphan session (% rows)', v_count;
  END IF;

  -- ===========================================================================
  -- ANON: can_link_members() is not executable
  -- ===========================================================================
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);
  SET LOCAL ROLE anon;

  -- LK4. anon cannot call can_link_members()
  BEGIN
    PERFORM public.can_link_members();
    RAISE EXCEPTION 'Test LK4 failed: anon executed can_link_members()';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;

  RESET ROLE;
  RAISE NOTICE 'ALL ROLE SEPARATION TESTS PASSED';
END $$;

ROLLBACK;
