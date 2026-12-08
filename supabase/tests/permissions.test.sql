-- Comprehensive RLS, trigger guard, column grant, and RPC tests for permission hardening.
-- Designed to run inside a single rolled-back transaction:
--   docker exec -i supabase_db_badminton-management psql -U postgres -d postgres -v ON_ERROR_STOP=1 < supabase/tests/permissions.test.sql

BEGIN;

DO $$
DECLARE
  v_admin_uid          constant uuid := '00000000-0000-4000-a000-000000000001';
  v_role_mgr_uid       constant uuid := '00000000-0000-4000-a000-000000000002';
  v_group1_mgr_uid     constant uuid := '00000000-0000-4000-a000-000000000003';
  v_group12_mgr_uid    constant uuid := '00000000-0000-4000-a000-000000000004';
  v_treasurer_uid      constant uuid := '00000000-0000-4000-a000-000000000005';
  v_shuttle_mgr_uid    constant uuid := '00000000-0000-4000-a000-000000000006';

  v_admin_role_id      text;
  v_role_mgr_role_id   constant text := 'test-role-mgr';
  v_shuttle_role_id    constant text := 'test-shuttle-mgr';
  v_other_role_id      constant text := 'test-other-role';

  v_mgr_title_id       constant text := 'test-title-mgr';
  v_treasurer_title_id constant text := 'test-title-treasurer';
  v_plain_title_id     constant text := 'test-title-plain';

  v_group1_id          constant text := 'test-group-1';
  v_group2_id          constant text := 'test-group-2';
  v_new_group_id       constant text := 'test-group-new';

  v_m_g1_mgr           constant text := 'test-member-g1-mgr';
  v_m_g12_mgr_g1       constant text := 'test-member-g12-mgr-g1';
  v_m_g12_mgr_g2       constant text := 'test-member-g12-mgr-g2';
  v_m_treasurer        constant text := 'test-member-treasurer';
  v_m_linked_target    constant text := 'test-member-linked-target';
  v_m_plain_g1         constant text := 'test-member-plain-g1';
  v_m_added_g1         constant text := 'test-member-added-g1';

  v_court_id           constant text := 'test-court-1';
  v_shuttle_def_id     constant text := 'test-shuttle-default';
  v_shuttle_alt_id     constant text := 'test-shuttle-alt';
  v_session_id         constant text := 'test-session-1';

  v_state              text;
  v_msg                text;
  v_hint               text;
  v_count              integer;
  v_name               text;
  v_is_admin           boolean;
  v_is_default         boolean;
  v_paid_method        text;
BEGIN
  -- ---------------------------------------------------------------------------
  -- Seed fixtures as postgres (auth.uid() IS NULL)
  -- ---------------------------------------------------------------------------
  INSERT INTO auth.users (id, email)
  VALUES
    (v_admin_uid,       'test-admin@example.com'),
    (v_role_mgr_uid,    'test-role-mgr@example.com'),
    (v_group1_mgr_uid,  'test-group1-mgr@example.com'),
    (v_group12_mgr_uid, 'test-group12-mgr@example.com'),
    (v_treasurer_uid,   'test-treasurer@example.com'),
    (v_shuttle_mgr_uid, 'test-shuttle-mgr@example.com');

  -- Reuse any existing single admin role if already seeded; otherwise create one.
  SELECT id INTO v_admin_role_id FROM public.roles WHERE is_admin LIMIT 1;
  IF v_admin_role_id IS NULL THEN
    v_admin_role_id := 'test-role-admin';
    INSERT INTO public.roles (id, name, color, is_admin, position)
    VALUES (v_admin_role_id, 'Test Admin', 'amber', true, 0);
  END IF;

  INSERT INTO public.roles (id, name, color, is_admin, position)
  VALUES
    (v_role_mgr_role_id, 'Test Role Manager', 'violet', false, 1),
    (v_shuttle_role_id,  'Test Shuttle Manager', 'sky', false, 2);

  INSERT INTO public.role_permissions (role_id, permission_key)
  VALUES
    (v_role_mgr_role_id, 'role:manage'),
    (v_role_mgr_role_id, 'court:manage'),
    (v_shuttle_role_id,  'shuttlecock:manage');

  UPDATE public.profiles SET role_id = v_admin_role_id    WHERE id = v_admin_uid;
  UPDATE public.profiles SET role_id = v_role_mgr_role_id WHERE id = v_role_mgr_uid;
  UPDATE public.profiles SET role_id = v_shuttle_role_id  WHERE id = v_shuttle_mgr_uid;

  INSERT INTO public.member_titles (id, name, color, position)
  VALUES
    (v_mgr_title_id,       'Test Group Manager', 'emerald', 0),
    (v_treasurer_title_id, 'Test Treasurer',     'amber',   1),
    (v_plain_title_id,     'Test Plain Title',   'slate',   2);

  INSERT INTO public.title_permissions (title_id, permission_key)
  VALUES
    (v_mgr_title_id,       'group:manage'),
    (v_treasurer_title_id, 'payment:mark');

  INSERT INTO public.courts (id, name, address)
  VALUES (v_court_id, 'Test Court', '123 Test St');

  -- Clear any pre-existing default shuttlecock inside this rolled-back tx so unique index allows our fixture.
  UPDATE public.shuttlecocks SET is_default = false WHERE is_default;
  INSERT INTO public.shuttlecocks (id, name, tube_price, is_default)
  VALUES
    (v_shuttle_def_id, 'Test Shuttle Default', 250000, true),
    (v_shuttle_alt_id, 'Test Shuttle Alt',     280000, false);

  INSERT INTO public.groups (id, name, female_cap, default_court_id)
  VALUES
    (v_group1_id, 'Test Group 1', 50000, v_court_id),
    (v_group2_id, 'Test Group 2', 50000, v_court_id);

  INSERT INTO public.members (id, group_id, name, gender, title_id, profile_id, position)
  VALUES
    (v_m_g1_mgr,        v_group1_id, 'G1 Manager',     'MALE',   v_mgr_title_id,       v_group1_mgr_uid,  0),
    (v_m_g12_mgr_g1,    v_group1_id, 'G12 Manager G1', 'MALE',   v_mgr_title_id,       v_group12_mgr_uid, 1),
    (v_m_treasurer,     v_group1_id, 'Treasurer',      'FEMALE', v_treasurer_title_id, v_treasurer_uid,   2),
    (v_m_linked_target, v_group1_id, 'Linked Target',  'MALE',   v_plain_title_id,     v_shuttle_mgr_uid, 3),
    (v_m_plain_g1,      v_group1_id, 'Plain Member',   'FEMALE', NULL,                 NULL,              4),
    (v_m_g12_mgr_g2,    v_group2_id, 'G12 Manager G2', 'MALE',   v_mgr_title_id,       v_group12_mgr_uid, 0);

  INSERT INTO public.sessions (id, group_id, court_id, shuttlecock_id, group_name, court_name, shuttle_brand, iso_date)
  VALUES (v_session_id, v_group1_id, v_court_id, v_shuttle_def_id, 'Test Group 1', 'Test Court', 'Test Shuttle Default', '2026-12-05');

  INSERT INTO public.session_players (session_id, player_id, position, name, gender, rounded_payable)
  VALUES (v_session_id, v_m_plain_g1, 0, 'Plain Member', 'FEMALE', 50000);

  -- ===========================================================================
  -- TEST 1 (#1): save_group for non-admin group:manage
  -- ===========================================================================
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_group1_mgr_uid, 'role', 'authenticated')::text, true);

  -- 1a. Update groups.name on Group 1 (preserving all existing members) -> succeeds
  PERFORM public.save_group(
    jsonb_build_object('id', v_group1_id, 'name', 'Test Group 1 Renamed', 'female_cap', 50000, 'default_court_id', v_court_id),
    jsonb_build_array(
      jsonb_build_object('id', v_m_g1_mgr,        'name', 'G1 Manager',     'gender', 'MALE',   'title_id', v_mgr_title_id),
      jsonb_build_object('id', v_m_g12_mgr_g1,    'name', 'G12 Manager G1', 'gender', 'MALE',   'title_id', v_mgr_title_id),
      jsonb_build_object('id', v_m_treasurer,     'name', 'Treasurer',      'gender', 'FEMALE', 'title_id', v_treasurer_title_id),
      jsonb_build_object('id', v_m_linked_target, 'name', 'Linked Target',  'gender', 'MALE',   'title_id', v_plain_title_id),
      jsonb_build_object('id', v_m_plain_g1,      'name', 'Plain Member',   'gender', 'FEMALE', 'title_id', NULL)
    )
  );
  SELECT name INTO v_name FROM public.groups WHERE id = v_group1_id;
  IF v_name <> 'Test Group 1 Renamed' THEN
    RAISE EXCEPTION 'Test 1a failed: expected renamed group, got %', v_name;
  END IF;

  -- 1b. Unchanged group columns + add a new unlinked member -> succeeds
  PERFORM public.save_group(
    jsonb_build_object('id', v_group1_id, 'name', 'Test Group 1 Renamed', 'female_cap', 50000, 'default_court_id', v_court_id),
    jsonb_build_array(
      jsonb_build_object('id', v_m_g1_mgr,        'name', 'G1 Manager',     'gender', 'MALE',   'title_id', v_mgr_title_id),
      jsonb_build_object('id', v_m_g12_mgr_g1,    'name', 'G12 Manager G1', 'gender', 'MALE',   'title_id', v_mgr_title_id),
      jsonb_build_object('id', v_m_treasurer,     'name', 'Treasurer',      'gender', 'FEMALE', 'title_id', v_treasurer_title_id),
      jsonb_build_object('id', v_m_linked_target, 'name', 'Linked Target',  'gender', 'MALE',   'title_id', v_plain_title_id),
      jsonb_build_object('id', v_m_plain_g1,      'name', 'Plain Member',   'gender', 'FEMALE', 'title_id', NULL),
      jsonb_build_object('id', v_m_added_g1,      'name', 'Added Member',   'gender', 'MALE',   'title_id', NULL)
    )
  );
  SELECT count(*) INTO v_count FROM public.members WHERE id = v_m_added_g1 AND group_id = v_group1_id;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'Test 1b failed: new member not inserted';
  END IF;

  -- 1c. Brand-new group ID by non-admin -> MUST fail
  BEGIN
    PERFORM public.save_group(
      jsonb_build_object('id', v_new_group_id, 'name', 'Unauthorized New Group'),
      '[]'::jsonb
    );
    RAISE EXCEPTION 'Test 1c failed: non-admin created a brand-new group';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;

  -- 1d. Group 2 (where caller lacks group:manage) -> MUST fail
  BEGIN
    PERFORM public.save_group(
      jsonb_build_object('id', v_group2_id, 'name', 'Unauthorized Group 2 Edit'),
      jsonb_build_array(
        jsonb_build_object('id', v_m_g12_mgr_g2, 'name', 'G12 Manager G2', 'gender', 'MALE', 'title_id', v_mgr_title_id)
      )
    );
    RAISE EXCEPTION 'Test 1d failed: user modified Group 2 without group:manage';
  EXCEPTION
    WHEN raise_exception THEN
      GET STACKED DIAGNOSTICS v_msg = MESSAGE_TEXT;
      IF v_msg NOT LIKE '%Không có quyền sửa nhóm này%' THEN
        RAISE EXCEPTION 'Test 1d unexpected error: %', v_msg;
      END IF;
  END;

  -- ===========================================================================
  -- TEST 2 (#2): session_players column-level grants
  -- ===========================================================================
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_treasurer_uid, 'role', 'authenticated')::text, true);

  -- 2a. Treasurer with payment:mark CAN update paid_method and paid_at
  UPDATE public.session_players
  SET paid_method = 'TRANSFER', paid_at = now()
  WHERE session_id = v_session_id AND player_id = v_m_plain_g1;

  SELECT paid_method INTO v_paid_method
  FROM public.session_players
  WHERE session_id = v_session_id AND player_id = v_m_plain_g1;
  IF v_paid_method <> 'TRANSFER' THEN
    RAISE EXCEPTION 'Test 2a failed: paid_method not updated';
  END IF;

  -- 2b. Treasurer CANNOT update rounded_payable -> MUST fail with insufficient_privilege
  BEGIN
    UPDATE public.session_players
    SET rounded_payable = 0
    WHERE session_id = v_session_id AND player_id = v_m_plain_g1;
    RAISE EXCEPTION 'Test 2b failed: treasurer updated rounded_payable';
  EXCEPTION
    WHEN insufficient_privilege THEN
      GET STACKED DIAGNOSTICS v_msg = MESSAGE_TEXT;
      IF v_msg NOT LIKE '%permission denied%' THEN
        RAISE EXCEPTION 'Test 2b unexpected 42501 message: %', v_msg;
      END IF;
  END;

  -- ===========================================================================
  -- TEST 3 (#3): role_permissions & roles self-guard + save_role
  -- ===========================================================================
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_role_mgr_uid, 'role', 'authenticated')::text, true);

  -- 3a. Create another non-admin role with duplicate permission keys -> succeeds, is_admin=false, deduped
  PERFORM public.save_role(
    jsonb_build_object('id', v_other_role_id, 'name', 'Other Role', 'color', 'sky', 'position', 5),
    ARRAY['court:manage', 'court:manage']::text[]
  );
  SELECT is_admin INTO v_is_admin FROM public.roles WHERE id = v_other_role_id;
  SELECT count(*) INTO v_count FROM public.role_permissions WHERE role_id = v_other_role_id AND permission_key = 'court:manage';
  IF v_is_admin IS DISTINCT FROM false OR v_count <> 1 THEN
    RAISE EXCEPTION 'Test 3a failed: is_admin=%, perm_count=%', v_is_admin, v_count;
  END IF;

  -- 3b. CANNOT grant an unheld permission (shuttlecock:manage) on another role; rollback preserves prior perms
  BEGIN
    PERFORM public.save_role(
      jsonb_build_object('id', v_other_role_id, 'name', 'Other Role Escalated', 'color', 'emerald', 'position', 6),
      ARRAY['shuttlecock:manage']::text[]
    );
    RAISE EXCEPTION 'Test 3b-unheld failed: role:manage user granted unheld permission shuttlecock:manage';
  EXCEPTION
    WHEN raise_exception THEN
      GET STACKED DIAGNOSTICS v_hint = PG_EXCEPTION_HINT;
      IF v_hint <> 'cannot_grant_unheld_permission' THEN
        RAISE EXCEPTION 'Test 3b-unheld unexpected hint: %', v_hint;
      END IF;
  END;

  -- Replacing with a held permission (role:manage) succeeds
  PERFORM public.save_role(
    jsonb_build_object('id', v_other_role_id, 'name', 'Other Role Edited', 'color', 'emerald', 'position', 6),
    ARRAY['role:manage']::text[]
  );
  SELECT count(*) INTO v_count FROM public.role_permissions WHERE role_id = v_other_role_id;
  IF v_count <> 1 OR NOT EXISTS (
    SELECT 1 FROM public.role_permissions WHERE role_id = v_other_role_id AND permission_key = 'role:manage'
  ) THEN
    RAISE EXCEPTION 'Test 3b failed: permissions not replaced cleanly';
  END IF;

  -- 3c. Clear permissions with empty array -> succeeds
  PERFORM public.save_role(
    jsonb_build_object('id', v_other_role_id, 'name', 'Other Role Edited', 'color', 'emerald', 'position', 6),
    '{}'::text[]
  );
  SELECT count(*) INTO v_count FROM public.role_permissions WHERE role_id = v_other_role_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Test 3c failed: expected 0 permissions, got %', v_count;
  END IF;

  -- 3d. Delete other non-admin role -> succeeds
  DELETE FROM public.roles WHERE id = v_other_role_id;
  SELECT count(*) INTO v_count FROM public.roles WHERE id = v_other_role_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Test 3d failed: other role was not deleted';
  END IF;

  -- 3e. CANNOT UPDATE own role
  BEGIN
    UPDATE public.roles SET name = 'Hacked Own Role' WHERE id = v_role_mgr_role_id;
    RAISE EXCEPTION 'Test 3e failed: role:manage user updated own role';
  EXCEPTION
    WHEN raise_exception THEN
      GET STACKED DIAGNOSTICS v_hint = PG_EXCEPTION_HINT;
      IF v_hint <> 'self_role_locked' THEN
        RAISE EXCEPTION 'Test 3e unexpected hint: %', v_hint;
      END IF;
  END;

  -- 3f. CANNOT DELETE own role
  BEGIN
    DELETE FROM public.roles WHERE id = v_role_mgr_role_id;
    RAISE EXCEPTION 'Test 3f failed: role:manage user deleted own role';
  EXCEPTION
    WHEN raise_exception THEN
      GET STACKED DIAGNOSTICS v_hint = PG_EXCEPTION_HINT;
      IF v_hint <> 'role_in_use_by_self' THEN
        RAISE EXCEPTION 'Test 3f unexpected hint: %', v_hint;
      END IF;
  END;

  -- 3g. CANNOT INSERT role_permissions for own role_id
  BEGIN
    INSERT INTO public.role_permissions (role_id, permission_key)
    VALUES (v_role_mgr_role_id, 'shuttlecock:manage');
    RAISE EXCEPTION 'Test 3g failed: inserted role_permission for own role';
  EXCEPTION
    WHEN raise_exception THEN
      GET STACKED DIAGNOSTICS v_hint = PG_EXCEPTION_HINT;
      IF v_hint <> 'self_role_permissions_locked' THEN
        RAISE EXCEPTION 'Test 3g unexpected hint: %', v_hint;
      END IF;
  END;

  -- 3h. CANNOT UPDATE role_permissions for own role_id
  BEGIN
    UPDATE public.role_permissions
    SET permission_key = 'court:manage'
    WHERE role_id = v_role_mgr_role_id AND permission_key = 'role:manage';
    RAISE EXCEPTION 'Test 3h failed: updated role_permission for own role';
  EXCEPTION
    WHEN raise_exception THEN
      GET STACKED DIAGNOSTICS v_hint = PG_EXCEPTION_HINT;
      IF v_hint <> 'self_role_permissions_locked' THEN
        RAISE EXCEPTION 'Test 3h unexpected hint: %', v_hint;
      END IF;
  END;

  -- 3i. CANNOT DELETE role_permissions for own role_id
  BEGIN
    DELETE FROM public.role_permissions
    WHERE role_id = v_role_mgr_role_id AND permission_key = 'role:manage';
    RAISE EXCEPTION 'Test 3i failed: deleted role_permission for own role';
  EXCEPTION
    WHEN raise_exception THEN
      GET STACKED DIAGNOSTICS v_hint = PG_EXCEPTION_HINT;
      IF v_hint <> 'self_role_permissions_locked' THEN
        RAISE EXCEPTION 'Test 3i unexpected hint: %', v_hint;
      END IF;
  END;

  -- 3j. CANNOT modify role_permissions of the is_admin role (INSERT, UPDATE, DELETE)
  BEGIN
    INSERT INTO public.role_permissions (role_id, permission_key)
    VALUES (v_admin_role_id, 'court:manage');
    RAISE EXCEPTION 'Test 3j-insert failed: inserted role_permission on is_admin role';
  EXCEPTION
    WHEN raise_exception THEN
      GET STACKED DIAGNOSTICS v_hint = PG_EXCEPTION_HINT;
      IF v_hint <> 'system_role_locked' THEN
        RAISE EXCEPTION 'Test 3j-insert unexpected hint: %', v_hint;
      END IF;
  END;

  -- Seed a row on admin role as postgres briefly to verify UPDATE/DELETE are also blocked
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);
  INSERT INTO public.role_permissions (role_id, permission_key)
  VALUES (v_admin_role_id, 'court:manage')
  ON CONFLICT DO NOTHING;

  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_role_mgr_uid, 'role', 'authenticated')::text, true);

  BEGIN
    UPDATE public.role_permissions
    SET permission_key = 'shuttlecock:manage'
    WHERE role_id = v_admin_role_id AND permission_key = 'court:manage';
    RAISE EXCEPTION 'Test 3j-update failed: updated role_permission on is_admin role';
  EXCEPTION
    WHEN raise_exception THEN
      GET STACKED DIAGNOSTICS v_hint = PG_EXCEPTION_HINT;
      IF v_hint <> 'system_role_locked' THEN
        RAISE EXCEPTION 'Test 3j-update unexpected hint: %', v_hint;
      END IF;
  END;

  BEGIN
    DELETE FROM public.role_permissions
    WHERE role_id = v_admin_role_id AND permission_key = 'court:manage';
    RAISE EXCEPTION 'Test 3j-delete failed: deleted role_permission on is_admin role';
  EXCEPTION
    WHEN raise_exception THEN
      GET STACKED DIAGNOSTICS v_hint = PG_EXCEPTION_HINT;
      IF v_hint <> 'system_role_locked' THEN
        RAISE EXCEPTION 'Test 3j-delete unexpected hint: %', v_hint;
      END IF;
  END;

  -- 3k. CANNOT move a permission out of own role via UPDATE role_id
  BEGIN
    PERFORM public.save_role(
      jsonb_build_object('id', v_other_role_id, 'name', 'Other Temp Role', 'color', 'sky', 'position', 5),
      '{}'::text[]
    );
    UPDATE public.role_permissions
    SET role_id = v_other_role_id
    WHERE role_id = v_role_mgr_role_id AND permission_key = 'role:manage';
    RAISE EXCEPTION 'Test 3k failed: moved permission out of own role';
  EXCEPTION
    WHEN raise_exception THEN
      GET STACKED DIAGNOSTICS v_hint = PG_EXCEPTION_HINT;
      IF v_hint <> 'self_role_permissions_locked' THEN
        RAISE EXCEPTION 'Test 3k unexpected hint: %', v_hint;
      END IF;
  END;
  DELETE FROM public.roles WHERE id = v_other_role_id;

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);
  DELETE FROM public.role_permissions WHERE role_id = v_admin_role_id AND permission_key = 'court:manage';

  -- ===========================================================================
  -- TEST 4 (#4): members link & self-title guard
  -- ===========================================================================
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_group12_mgr_uid, 'role', 'authenticated')::text, true);

  -- 4a. Non-admin with group:manage on Group 1 & 2 CANNOT move a linked member to Group 2
  BEGIN
    UPDATE public.members SET group_id = v_group2_id WHERE id = v_m_linked_target;
    RAISE EXCEPTION 'Test 4a failed: non-admin moved linked member across groups';
  EXCEPTION
    WHEN raise_exception THEN
      GET STACKED DIAGNOSTICS v_hint = PG_EXCEPTION_HINT;
      IF v_hint <> 'member_link_admin_only' THEN
        RAISE EXCEPTION 'Test 4a unexpected hint: %', v_hint;
      END IF;
  END;

  -- 4b. Non-admin CANNOT directly DELETE a linked member
  BEGIN
    DELETE FROM public.members WHERE id = v_m_linked_target;
    RAISE EXCEPTION 'Test 4b failed: non-admin deleted linked member';
  EXCEPTION
    WHEN raise_exception THEN
      GET STACKED DIAGNOSTICS v_hint = PG_EXCEPTION_HINT;
      IF v_hint <> 'member_link_admin_only' THEN
        RAISE EXCEPTION 'Test 4b unexpected hint: %', v_hint;
      END IF;
  END;

  -- 4c. Non-admin CANNOT delete a linked member by omitting them from save_group, and rollback preserves group
  BEGIN
    PERFORM public.save_group(
      jsonb_build_object('id', v_group1_id, 'name', 'Should Rollback Group 1', 'female_cap', 50000, 'default_court_id', v_court_id),
      jsonb_build_array(
        jsonb_build_object('id', v_m_g1_mgr,     'name', 'G1 Manager',     'gender', 'MALE',   'title_id', v_mgr_title_id),
        jsonb_build_object('id', v_m_g12_mgr_g1, 'name', 'G12 Manager G1', 'gender', 'MALE',   'title_id', v_mgr_title_id),
        jsonb_build_object('id', v_m_treasurer,  'name', 'Treasurer',      'gender', 'FEMALE', 'title_id', v_treasurer_title_id),
        jsonb_build_object('id', v_m_plain_g1,   'name', 'Plain Member',   'gender', 'FEMALE', 'title_id', NULL)
        -- v_m_linked_target intentionally omitted!
      )
    );
    RAISE EXCEPTION 'Test 4c failed: save_group deleted linked member as non-admin';
  EXCEPTION
    WHEN raise_exception THEN
      GET STACKED DIAGNOSTICS v_hint = PG_EXCEPTION_HINT;
      IF v_hint <> 'member_link_admin_only' THEN
        RAISE EXCEPTION 'Test 4c unexpected hint: %', v_hint;
      END IF;
  END;
  SELECT name INTO v_name FROM public.groups WHERE id = v_group1_id;
  IF v_name <> 'Test Group 1 Renamed' THEN
    RAISE EXCEPTION 'Test 4c failed: group name was not rolled back, got %', v_name;
  END IF;

  -- 4d. Non-admin CANNOT change title_id on their own linked row (directly or via save_group)
  BEGIN
    UPDATE public.members SET title_id = v_plain_title_id WHERE id = v_m_g12_mgr_g1;
    RAISE EXCEPTION 'Test 4d failed: user changed their own title_id';
  EXCEPTION
    WHEN raise_exception THEN
      GET STACKED DIAGNOSTICS v_hint = PG_EXCEPTION_HINT;
      IF v_hint <> 'self_title_change' THEN
        RAISE EXCEPTION 'Test 4d unexpected hint: %', v_hint;
      END IF;
  END;

  BEGIN
    PERFORM public.save_group(
      jsonb_build_object('id', v_group2_id, 'name', 'Test Group 2', 'female_cap', 50000, 'default_court_id', v_court_id),
      jsonb_build_array(
        jsonb_build_object('id', v_m_g12_mgr_g2, 'name', 'G12 Manager G2', 'gender', 'MALE', 'title_id', v_plain_title_id)
      )
    );
    RAISE EXCEPTION 'Test 4d-rpc failed: user changed their own title_id via save_group';
  EXCEPTION
    WHEN raise_exception THEN
      GET STACKED DIAGNOSTICS v_hint = PG_EXCEPTION_HINT;
      IF v_hint <> 'self_title_change' THEN
        RAISE EXCEPTION 'Test 4d-rpc unexpected hint: %', v_hint;
      END IF;
  END;

  -- 4e. Admin CAN do all three (change own/linked title, move linked member across groups, delete linked member)
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_uid, 'role', 'authenticated')::text, true);

  UPDATE public.members SET title_id = v_plain_title_id WHERE id = v_m_g12_mgr_g1;
  UPDATE public.members SET group_id = v_group2_id WHERE id = v_m_linked_target;
  DELETE FROM public.members WHERE id = v_m_linked_target;

  SELECT count(*) INTO v_count FROM public.members WHERE id = v_m_linked_target;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Test 4e failed: admin could not delete linked member';
  END IF;

  -- ===========================================================================
  -- TEST 5 (#5): save_member_title / save_role atomicity on invalid permission key
  -- ===========================================================================
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_uid, 'role', 'authenticated')::text, true);

  -- 5a. New title with invalid permission rolls back both member_titles and title_permissions
  BEGIN
    PERFORM public.save_member_title(
      jsonb_build_object('id', 'test-title-atomic-fail', 'name', 'Atomic Fail Title', 'color', 'rose', 'position', 9),
      ARRAY['group:manage', 'role:manage']::text[]
    );
    RAISE EXCEPTION 'Test 5a failed: save_member_title accepted invalid permission role:manage';
  EXCEPTION
    WHEN check_violation THEN NULL;
  END;

  SELECT count(*) INTO v_count FROM public.member_titles WHERE id = 'test-title-atomic-fail';
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Test 5a failed: member_titles row was not rolled back';
  END IF;
  SELECT count(*) INTO v_count FROM public.title_permissions WHERE title_id = 'test-title-atomic-fail';
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Test 5a failed: title_permissions row was not rolled back';
  END IF;

  -- 5b. Updating an existing title with invalid permission rolls back both name change and permission wipe
  BEGIN
    PERFORM public.save_member_title(
      jsonb_build_object('id', v_treasurer_title_id, 'name', 'Corrupted Treasurer', 'color', 'amber', 'position', 1),
      ARRAY['role:manage']::text[]
    );
    RAISE EXCEPTION 'Test 5b failed: save_member_title accepted invalid permission on existing title';
  EXCEPTION
    WHEN check_violation THEN NULL;
  END;

  SELECT name INTO v_name FROM public.member_titles WHERE id = v_treasurer_title_id;
  IF v_name <> 'Test Treasurer' THEN
    RAISE EXCEPTION 'Test 5b failed: existing title name was not rolled back, got %', v_name;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.title_permissions WHERE title_id = v_treasurer_title_id AND permission_key = 'payment:mark'
  ) THEN
    RAISE EXCEPTION 'Test 5b failed: existing title_permissions were lost';
  END IF;

  -- 5c. save_role with invalid permission rolls back role insert
  BEGIN
    PERFORM public.save_role(
      jsonb_build_object('id', 'test-role-atomic-fail', 'name', 'Atomic Fail Role', 'color', 'rose', 'position', 9),
      ARRAY['court:manage', 'invalid:perm']::text[]
    );
    RAISE EXCEPTION 'Test 5c failed: save_role accepted invalid permission';
  EXCEPTION
    WHEN check_violation THEN NULL;
  END;

  SELECT count(*) INTO v_count FROM public.roles WHERE id = 'test-role-atomic-fail';
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Test 5c failed: roles row was not rolled back';
  END IF;

  -- ===========================================================================
  -- TEST 6 (#7): set_default_shuttlecock
  -- ===========================================================================
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_shuttle_mgr_uid, 'role', 'authenticated')::text, true);

  -- 6a. Calling set_default_shuttlecock on ALREADY-default shuttlecock succeeds
  PERFORM public.set_default_shuttlecock(v_shuttle_def_id);
  SELECT is_default INTO v_is_default FROM public.shuttlecocks WHERE id = v_shuttle_def_id;
  IF NOT v_is_default THEN
    RAISE EXCEPTION 'Test 6a failed: default shuttlecock did not stay default';
  END IF;

  -- 6a2. Switching default shuttlecock flips old default off and new default on
  PERFORM public.set_default_shuttlecock(v_shuttle_alt_id);
  IF NOT (SELECT is_default FROM public.shuttlecocks WHERE id = v_shuttle_alt_id)
     OR (SELECT is_default FROM public.shuttlecocks WHERE id = v_shuttle_def_id) THEN
    RAISE EXCEPTION 'Test 6a2 failed: default shuttlecock did not switch cleanly';
  END IF;
  PERFORM public.set_default_shuttlecock(v_shuttle_def_id);

  -- 6b. Nonexistent ID raises exception and keeps existing default intact
  BEGIN
    PERFORM public.set_default_shuttlecock('nonexistent-shuttle-id');
    RAISE EXCEPTION 'Test 6b failed: nonexistent shuttlecock did not raise exception';
  EXCEPTION
    WHEN raise_exception THEN
      GET STACKED DIAGNOSTICS v_msg = MESSAGE_TEXT;
      IF v_msg NOT LIKE '%Không có quyền đặt loại cầu mặc định hoặc loại cầu không tồn tại%' THEN
        RAISE EXCEPTION 'Test 6b unexpected error: %', v_msg;
      END IF;
  END;
  SELECT is_default INTO v_is_default FROM public.shuttlecocks WHERE id = v_shuttle_def_id;
  IF NOT v_is_default THEN
    RAISE EXCEPTION 'Test 6b failed: default shuttlecock was unset after failed call';
  END IF;

  -- 6c. Unauthorized user raises exception
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_treasurer_uid, 'role', 'authenticated')::text, true);
  BEGIN
    PERFORM public.set_default_shuttlecock(v_shuttle_alt_id);
    RAISE EXCEPTION 'Test 6c failed: unauthorized user set default shuttlecock';
  EXCEPTION
    WHEN raise_exception THEN
      GET STACKED DIAGNOSTICS v_msg = MESSAGE_TEXT;
      IF v_msg NOT LIKE '%Không có quyền đặt loại cầu mặc định hoặc loại cầu không tồn tại%' THEN
        RAISE EXCEPTION 'Test 6c unexpected error: %', v_msg;
      END IF;
  END;

  -- ===========================================================================
  -- TEST 7 (#10): anon least privilege
  -- ===========================================================================
  RESET ROLE;
  SET LOCAL ROLE anon;
  PERFORM set_config('request.jwt.claims', '', true);

  -- 7a. SELECT on roles, role_permissions, member_titles, title_permissions, profiles MUST fail with insufficient_privilege
  BEGIN
    PERFORM count(*) FROM public.roles;
    RAISE EXCEPTION 'Test 7a-roles failed: anon could SELECT roles';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    PERFORM count(*) FROM public.role_permissions;
    RAISE EXCEPTION 'Test 7a-role_permissions failed: anon could SELECT role_permissions';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    PERFORM count(*) FROM public.member_titles;
    RAISE EXCEPTION 'Test 7a-member_titles failed: anon could SELECT member_titles';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    PERFORM count(*) FROM public.title_permissions;
    RAISE EXCEPTION 'Test 7a-title_permissions failed: anon could SELECT title_permissions';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    PERFORM count(*) FROM public.profiles;
    RAISE EXCEPTION 'Test 7a-profiles failed: anon could SELECT profiles';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  -- 7b. INSERT/UPDATE/DELETE on sessions MUST fail with insufficient_privilege
  BEGIN
    INSERT INTO public.sessions (id, iso_date) VALUES ('anon-sess', '2026-12-05');
    RAISE EXCEPTION 'Test 7b-insert failed: anon could INSERT sessions';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    UPDATE public.sessions SET court_fee = 1 WHERE id = v_session_id;
    RAISE EXCEPTION 'Test 7b-update failed: anon could UPDATE sessions';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    DELETE FROM public.sessions WHERE id = v_session_id;
    RAISE EXCEPTION 'Test 7b-delete failed: anon could DELETE sessions';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  -- 7c. EXECUTE on write RPCs MUST fail with insufficient_privilege
  BEGIN
    PERFORM public.save_group('{}'::jsonb, '[]'::jsonb);
    RAISE EXCEPTION 'Test 7c-save_group failed: anon could EXECUTE save_group';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    PERFORM public.save_session('{}'::jsonb, '[]'::jsonb);
    RAISE EXCEPTION 'Test 7c-save_session failed: anon could EXECUTE save_session';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    PERFORM public.save_role('{}'::jsonb, '{}'::text[]);
    RAISE EXCEPTION 'Test 7c-save_role failed: anon could EXECUTE save_role';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    PERFORM public.save_member_title('{}'::jsonb, '{}'::text[]);
    RAISE EXCEPTION 'Test 7c-save_member_title failed: anon could EXECUTE save_member_title';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    PERFORM public.set_default_shuttlecock(v_shuttle_def_id);
    RAISE EXCEPTION 'Test 7c-set_default_shuttlecock failed: anon could EXECUTE set_default_shuttlecock';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    PERFORM public.update_session_prepayer(v_session_id, '');
    RAISE EXCEPTION 'Test 7c-update_session_prepayer failed: anon could EXECUTE update_session_prepayer';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  -- 7d. Public catalog & session reads STILL succeed for anon
  PERFORM count(*) FROM public.sessions;
  PERFORM count(*) FROM public.session_players;
  PERFORM count(*) FROM public.groups;
  PERFORM count(*) FROM public.members;
  PERFORM count(*) FROM public.courts;
  PERFORM count(*) FROM public.shuttlecocks;

  -- ===========================================================================
  -- TEST 8 (#2/#3 follow-up): title_permissions self-title & unheld-permission guard
  -- ===========================================================================
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);
  INSERT INTO public.members (id, group_id, name, gender, title_id, profile_id, position)
  VALUES ('test-member-role-mgr', v_group1_id, 'Role Mgr Member', 'MALE', v_plain_title_id, v_role_mgr_uid, 9);

  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_role_mgr_uid, 'role', 'authenticated')::text, true);

  -- 8a. CANNOT insert title_permissions on a title the caller holds
  -- This user has role:manage only (no title:manage), so RLS would also deny the insert. The case
  -- still sees 'self_title_permissions_locked' only because the BEFORE trigger fires before the RLS
  -- check. The fixture stays as is because 8b depends on it; rule 5.3.5 (self-title lock for a
  -- title:manage holder) is covered by case T2 in supabase/tests/role-separation.test.sql.
  BEGIN
    INSERT INTO public.title_permissions (title_id, permission_key)
    VALUES (v_plain_title_id, 'group:manage');
    RAISE EXCEPTION 'Test 8a failed: role:manage user modified permissions on own held title';
  EXCEPTION
    WHEN raise_exception THEN
      GET STACKED DIAGNOSTICS v_hint = PG_EXCEPTION_HINT;
      IF v_hint <> 'self_title_permissions_locked' THEN
        RAISE EXCEPTION 'Test 8a unexpected hint: %', v_hint;
      END IF;
  END;

  -- 8b. role:manage-only user CANNOT write title_permissions (no title:manage)
  BEGIN
    INSERT INTO public.title_permissions (title_id, permission_key)
    VALUES (v_mgr_title_id, 'session:write');
    RAISE EXCEPTION 'Test 8b failed: title_permissions insert by role:manage-only user was not denied';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;

  -- 8c. Admin CAN modify title_permissions freely
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_uid, 'role', 'authenticated')::text, true);
  INSERT INTO public.title_permissions (title_id, permission_key)
  VALUES (v_plain_title_id, 'session:write');
  DELETE FROM public.title_permissions
  WHERE title_id = v_plain_title_id AND permission_key = 'session:write';

  RESET ROLE;
  RAISE NOTICE 'ALL PERMISSION TESTS PASSED';
END $$;

ROLLBACK;
