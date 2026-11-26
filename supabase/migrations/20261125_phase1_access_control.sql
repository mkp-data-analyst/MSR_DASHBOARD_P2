-- ==============================================================================
-- MKP Group | MSR_DASHBOARD_P2 - Phase 1: Access Control (RBAC) Migration
-- Target: Supabase (PostgreSQL 15+)
--
-- Non-destructive & safe to re-run:
--   1. Adds access-control columns to public.profiles (is_active, access_changed_at,
--      access_changed_by, access_note) with safe defaults (no data deleted).
--   2. Updates public.current_user_role(), public.is_admin(),
--      public.is_manager_or_admin(), and public.resolve_current_portal_user()
--      so every role/identity/admin check strictly requires is_active = true.
--   3. Tightens public.profiles RLS so only active Admins can manage/update
--      profiles (non-Admins cannot self-update their own profile/is_active),
--      while users can still read their own row for disabled-account detection.
--   4. Drops legacy permissive target policies and attaches an active-access
--      RESTRICTIVE RLS policy across portal data tables so revoked sessions
--      immediately receive zero data.
--   5. Creates Admin-only RPCs:
--        - public.get_access_control_users()
--        - public.set_user_access(p_user_id uuid, p_active boolean, p_note text)
--      blocking self-revocation and revoking the last active Admin.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. NON-DESTRUCTIVE PROFILES SCHEMA EXTENSION
-- ------------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS access_changed_at timestamptz,
  ADD COLUMN IF NOT EXISTS access_changed_by uuid,
  ADD COLUMN IF NOT EXISTS access_note text;

CREATE INDEX IF NOT EXISTS idx_profiles_active_role
  ON public.profiles (is_active, LOWER(TRIM(COALESCE(role, ''))));

-- ------------------------------------------------------------------------------
-- 2. ACTIVE-USER-ENFORCED ROLE, MSR IDENTITY & ADMIN HELPERS
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT CASE
    WHEN p.is_active IS TRUE THEN NULLIF(LOWER(TRIM(COALESCE(p.role, ''))), '')
    ELSE NULL
  END
  FROM public.profiles p
  WHERE (
      COALESCE(LOWER(REGEXP_REPLACE(COALESCE(auth.jwt() ->> 'email', ''), E'[\\r\\n\\s]+', '', 'g')), '') <> ''
      AND LOWER(REGEXP_REPLACE(COALESCE(p.email, ''), E'[\\r\\n\\s]+', '', 'g')) =
          LOWER(REGEXP_REPLACE(COALESCE(auth.jwt() ->> 'email', ''), E'[\\r\\n\\s]+', '', 'g'))
    )
    OR (auth.uid() IS NOT NULL AND p.id = auth.uid())
  ORDER BY
    CASE
      WHEN COALESCE(LOWER(REGEXP_REPLACE(COALESCE(auth.jwt() ->> 'email', ''), E'[\\r\\n\\s]+', '', 'g')), '') <> ''
       AND LOWER(REGEXP_REPLACE(COALESCE(p.email, ''), E'[\\r\\n\\s]+', '', 'g')) =
           LOWER(REGEXP_REPLACE(COALESCE(auth.jwt() ->> 'email', ''), E'[\\r\\n\\s]+', '', 'g'))
      THEN 0 ELSE 1
    END,
    CASE WHEN auth.uid() IS NOT NULL AND p.id = auth.uid() THEN 0 ELSE 1 END
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE(public.current_user_role() = 'admin', false);
$$;

CREATE OR REPLACE FUNCTION public.is_manager_or_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE(public.current_user_role() IN ('admin', 'manager'), false);
$$;

CREATE OR REPLACE FUNCTION public.resolve_current_portal_user(
  OUT portal_role text,
  OUT resolved_msr text,
  OUT user_email text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_jwt_email text := LOWER(REGEXP_REPLACE(COALESCE(auth.jwt() ->> 'email', ''), E'[\\r\\n\\s]+', '', 'g'));
  v_raw_role text;
  v_raw_msr text;
  v_is_active boolean;
  v_norm_tokens text[];
  v_matched_msr text;
  v_distinct_msrs text[];
BEGIN
  IF v_uid IS NULL AND v_jwt_email = '' THEN
    RAISE EXCEPTION 'Authentication required to access MSR Portal' USING ERRCODE = '42501';
  END IF;

  SELECT
    LOWER(TRIM(COALESCE(p.role, ''))),
    NULLIF(UPPER(REGEXP_REPLACE(TRIM(COALESCE(NULLIF(TRIM(COALESCE(p.msr_name, '')), ''), p.display_name, '')), E'[\\r\\n\\s]+', ' ', 'g')), ''),
    LOWER(REGEXP_REPLACE(COALESCE(p.email, ''), E'[\\r\\n\\s]+', '', 'g')),
    COALESCE(p.is_active, false)
  INTO v_raw_role, v_raw_msr, user_email, v_is_active
  FROM public.profiles p
  WHERE (v_jwt_email <> '' AND LOWER(REGEXP_REPLACE(COALESCE(p.email, ''), E'[\\r\\n\\s]+', '', 'g')) = v_jwt_email)
     OR (v_uid IS NOT NULL AND p.id = v_uid)
  ORDER BY
    CASE WHEN v_jwt_email <> '' AND LOWER(REGEXP_REPLACE(COALESCE(p.email, ''), E'[\\r\\n\\s]+', '', 'g')) = v_jwt_email THEN 0 ELSE 1 END,
    CASE WHEN v_uid IS NOT NULL AND p.id = v_uid THEN 0 ELSE 1 END
  LIMIT 1;

  IF v_raw_role IS NULL OR v_raw_role NOT IN ('admin', 'manager', 'msr', 'guest') THEN
    RAISE EXCEPTION 'Access Denied: account role "%" is not authorized for the MSR Portal', COALESCE(v_raw_role, 'none')
      USING ERRCODE = '42501';
  END IF;

  IF v_is_active IS NOT TRUE THEN
    RAISE EXCEPTION 'Your access to the MSR Portal has been disabled. Please contact the administrator.'
      USING ERRCODE = '42501';
  END IF;

  portal_role := v_raw_role;
  resolved_msr := NULL;

  IF portal_role = 'msr' THEN
    IF v_raw_msr IS NULL OR v_raw_msr = '' THEN
      resolved_msr := '__UNMAPPED_MSR__';
      RETURN;
    END IF;

    -- Build unique normalized MSR names from msr_master ONCE
    SELECT ARRAY(
      SELECT DISTINCT
        UPPER(REGEXP_REPLACE(TRIM(COALESCE(mm."DSR/MSR Name", '')), E'[\\r\\n\\s]+', ' ', 'g'))
      FROM public.msr_master mm
      WHERE NULLIF(TRIM(COALESCE(mm."ParticipantCode", '')), '') IS NOT NULL
        AND NULLIF(TRIM(COALESCE(mm."DSR/MSR Name", '')), '') IS NOT NULL
    )
    INTO v_distinct_msrs;

    -- Priority 1: exact normalized match against msr_master "DSR/MSR Name"
    SELECT u_msr
    INTO v_matched_msr
    FROM unnest(COALESCE(v_distinct_msrs, ARRAY[]::text[])) AS u_msr
    WHERE u_msr = v_raw_msr
    LIMIT 1;

    -- Priority 2: unique all-token containment match
    -- Handles e.g. 'RAJENDRA KOLHE' -> 'RAJENDRA ARJUN KOLHE', 'TUSHAR VEDE' -> 'TUSHAR'
    IF v_matched_msr IS NULL THEN
      v_norm_tokens := regexp_split_to_array(v_raw_msr, E'\\s+');
      SELECT CASE WHEN COUNT(*) = 1 THEN MAX(u_msr) ELSE NULL END
      INTO v_matched_msr
      FROM unnest(COALESCE(v_distinct_msrs, ARRAY[]::text[])) AS u_msr
      WHERE v_norm_tokens <@ regexp_split_to_array(u_msr, E'\\s+')
         OR regexp_split_to_array(u_msr, E'\\s+') <@ v_norm_tokens;
    END IF;

    resolved_msr := COALESCE(v_matched_msr, v_raw_msr);
  END IF;
END;
$$;

-- Safe non-throwing helpers automatically honor is_active = true via resolve_current_portal_user()
CREATE OR REPLACE FUNCTION public.current_portal_role_safe()
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_role text;
BEGIN
  SELECT u.portal_role INTO v_role FROM public.resolve_current_portal_user() u;
  RETURN v_role;
EXCEPTION WHEN others THEN
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.current_portal_msr_safe()
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_msr text;
BEGIN
  SELECT u.resolved_msr INTO v_msr FROM public.resolve_current_portal_user() u;
  RETURN v_msr;
EXCEPTION WHEN others THEN
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.is_portal_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE(public.current_portal_role_safe() = 'admin', false);
$$;

-- ------------------------------------------------------------------------------
-- 3. LOCK DOWN public.profiles RLS & RESTRICT PORTAL TABLES TO ACTIVE USERS
-- ------------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Profiles viewable by authenticated users" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Admins full management on profiles" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_own_or_admin" ON public.profiles;
DROP POLICY IF EXISTS "profiles_admin_insert_policy" ON public.profiles;
DROP POLICY IF EXISTS "profiles_admin_update_policy" ON public.profiles;
DROP POLICY IF EXISTS "profiles_admin_delete_policy" ON public.profiles;

-- Authenticated user can view ONLY their own profile row (so deactivated sessions
-- still detect is_active = false), while active Admins can view all profiles.
CREATE POLICY "profiles_select_own_or_admin"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (
    (SELECT public.is_admin())
    OR id = (SELECT auth.uid())
    OR (
      NULLIF(LOWER(REGEXP_REPLACE(COALESCE((SELECT (auth.jwt() ->> 'email')), ''), E'[\\r\\n\\s]+', '', 'g')), '') IS NOT NULL
      AND LOWER(REGEXP_REPLACE(COALESCE(email, ''), E'[\\r\\n\\s]+', '', 'g')) =
          LOWER(REGEXP_REPLACE(COALESCE((SELECT (auth.jwt() ->> 'email')), ''), E'[\\r\\n\\s]+', '', 'g'))
    )
  );

-- Only active Admins may insert, update, or delete public.profiles rows.
CREATE POLICY "profiles_admin_insert_policy"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT public.is_admin()));

CREATE POLICY "profiles_admin_update_policy"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

CREATE POLICY "profiles_admin_delete_policy"
  ON public.profiles FOR DELETE
  TO authenticated
  USING ((SELECT public.is_admin()));

-- Drop legacy overly-broad msr_targets policies from initial schema if present
DO $$
BEGIN
  IF to_regclass('public.msr_targets') IS NOT NULL THEN
    DROP POLICY IF EXISTS "Targets viewable by authenticated users" ON public.msr_targets;
    DROP POLICY IF EXISTS "Managers and Admins can create and edit targets" ON public.msr_targets;
  END IF;
END;
$$;

-- Enforce active-user status via a fast InitPlan RESTRICTIVE policy on every
-- portal data table so an already-open revoked session immediately sees 0 rows
-- and cannot write to any table.
DO $$
DECLARE
  v_tbl text;
  v_tables text[] := ARRAY[
    'msr_earn_history_data',
    'msr_earn_history_staging',
    'msr_master',
    'msr_targets',
    'upload_metadata',
    'msr_monthly_reports',
    'msr_sales_transactions',
    'msr_audit_logs',
    'data_upload_staging'
  ];
BEGIN
  FOREACH v_tbl IN ARRAY v_tables LOOP
    IF to_regclass('public.' || v_tbl) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', v_tbl);
      EXECUTE format('DROP POLICY IF EXISTS "enforce_active_portal_user_access" ON public.%I', v_tbl);
      EXECUTE format(
        'CREATE POLICY "enforce_active_portal_user_access" ON public.%I AS RESTRICTIVE FOR ALL TO authenticated ' ||
        'USING ((SELECT public.current_user_role()) IN (''admin'', ''manager'', ''msr'', ''guest'')) ' ||
        'WITH CHECK ((SELECT public.current_user_role()) IN (''admin'', ''manager'', ''msr'', ''guest''))',
        v_tbl
      );
    END IF;
  END LOOP;
END;
$$;

-- ------------------------------------------------------------------------------
-- 4. ADMIN-ONLY ACCESS CONTROL RPCS
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_access_control_users()
RETURNS TABLE (
  id uuid,
  display_name text,
  email text,
  role text,
  is_active boolean,
  access_changed_at timestamptz,
  access_changed_by uuid,
  access_changed_by_name text,
  access_note text,
  is_current_user boolean
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_jwt_email text := LOWER(REGEXP_REPLACE(COALESCE(auth.jwt() ->> 'email', ''), E'[\\r\\n\\s]+', '', 'g'));
  v_caller_profile_id uuid;
BEGIN
  IF NOT COALESCE(public.is_admin(), false) THEN
    RAISE EXCEPTION 'Only active Admins can view Access Control users.' USING ERRCODE = '42501';
  END IF;

  SELECT p.id
  INTO v_caller_profile_id
  FROM public.profiles p
  WHERE (v_jwt_email <> '' AND LOWER(REGEXP_REPLACE(COALESCE(p.email, ''), E'[\\r\\n\\s]+', '', 'g')) = v_jwt_email)
     OR (v_uid IS NOT NULL AND p.id = v_uid)
  ORDER BY
    CASE WHEN v_jwt_email <> '' AND LOWER(REGEXP_REPLACE(COALESCE(p.email, ''), E'[\\r\\n\\s]+', '', 'g')) = v_jwt_email THEN 0 ELSE 1 END,
    CASE WHEN v_uid IS NOT NULL AND p.id = v_uid THEN 0 ELSE 1 END
  LIMIT 1;

  RETURN QUERY
  SELECT
    p.id,
    COALESCE(
      NULLIF(TRIM(REGEXP_REPLACE(COALESCE(p.display_name, ''), E'[\\r\\n\\s]+', ' ', 'g')), ''),
      NULLIF(SPLIT_PART(LOWER(REGEXP_REPLACE(COALESCE(p.email, ''), E'[\\r\\n\\s]+', '', 'g')), '@', 1), ''),
      'Unnamed User'
    ) AS display_name,
    LOWER(REGEXP_REPLACE(COALESCE(p.email, ''), E'[\\r\\n\\s]+', '', 'g')) AS email,
    CASE LOWER(TRIM(COALESCE(p.role, '')))
      WHEN 'admin' THEN 'Admin'
      WHEN 'manager' THEN 'Manager'
      WHEN 'msr' THEN 'MSR'
      WHEN 'guest' THEN 'Guest'
      ELSE INITCAP(LOWER(TRIM(COALESCE(p.role, ''))))
    END AS role,
    COALESCE(p.is_active, true) AS is_active,
    p.access_changed_at,
    p.access_changed_by,
    CASE
      WHEN p.access_changed_by IS NULL THEN NULL
      ELSE COALESCE(
        NULLIF(TRIM(REGEXP_REPLACE(COALESCE(cb_id.display_name, ''), E'[\\r\\n\\s]+', ' ', 'g')), ''),
        NULLIF(TRIM(REGEXP_REPLACE(COALESCE(cb_email.display_name, ''), E'[\\r\\n\\s]+', ' ', 'g')), ''),
        NULLIF(LOWER(REGEXP_REPLACE(COALESCE(cb_auth.email, cb_id.email, ''), E'[\\r\\n\\s]+', '', 'g')), '')
      )
    END AS access_changed_by_name,
    NULLIF(TRIM(COALESCE(p.access_note, '')), '') AS access_note,
    (
      (v_uid IS NOT NULL AND p.id = v_uid)
      OR (v_caller_profile_id IS NOT NULL AND p.id = v_caller_profile_id)
      OR (
        v_jwt_email <> ''
        AND LOWER(REGEXP_REPLACE(COALESCE(p.email, ''), E'[\\r\\n\\s]+', '', 'g')) = v_jwt_email
      )
    ) AS is_current_user
  FROM public.profiles p
  LEFT JOIN public.profiles cb_id
    ON cb_id.id = p.access_changed_by
  LEFT JOIN auth.users cb_auth
    ON cb_auth.id = p.access_changed_by
  LEFT JOIN LATERAL (
    SELECT cp.display_name
    FROM public.profiles cp
    WHERE cb_auth.email IS NOT NULL
      AND LOWER(REGEXP_REPLACE(COALESCE(cp.email, ''), E'[\\r\\n\\s]+', '', 'g')) =
          LOWER(REGEXP_REPLACE(COALESCE(cb_auth.email, ''), E'[\\r\\n\\s]+', '', 'g'))
    LIMIT 1
  ) cb_email ON true
  WHERE LOWER(TRIM(COALESCE(p.role, ''))) IN ('msr', 'admin', 'manager', 'guest')
  ORDER BY
    CASE LOWER(TRIM(COALESCE(p.role, '')))
      WHEN 'admin' THEN 1
      WHEN 'manager' THEN 2
      WHEN 'msr' THEN 3
      WHEN 'guest' THEN 4
      ELSE 5
    END,
    COALESCE(p.is_active, true) DESC,
    LOWER(TRIM(REGEXP_REPLACE(COALESCE(p.display_name, p.email, ''), E'[\\r\\n\\s]+', ' ', 'g')));
END;
$$;

CREATE OR REPLACE FUNCTION public.set_user_access(
  p_user_id uuid,
  p_active boolean,
  p_note text DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  display_name text,
  email text,
  role text,
  is_active boolean,
  access_changed_at timestamptz,
  access_changed_by uuid,
  access_note text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_jwt_email text := LOWER(REGEXP_REPLACE(COALESCE(auth.jwt() ->> 'email', ''), E'[\\r\\n\\s]+', '', 'g'));
  v_caller_profile_id uuid;
  v_target_id uuid;
  v_target_role text;
  v_target_email text;
  v_target_is_active boolean;
  v_other_active_admins integer;
  v_clean_note text;
BEGIN
  IF NOT COALESCE(public.is_admin(), false) THEN
    RAISE EXCEPTION 'Only active Admins can update user access.' USING ERRCODE = '42501';
  END IF;

  IF p_user_id IS NULL OR p_active IS NULL THEN
    RAISE EXCEPTION 'User ID and active state are required.' USING ERRCODE = '22023';
  END IF;

  SELECT p.id
  INTO v_caller_profile_id
  FROM public.profiles p
  WHERE (v_jwt_email <> '' AND LOWER(REGEXP_REPLACE(COALESCE(p.email, ''), E'[\\r\\n\\s]+', '', 'g')) = v_jwt_email)
     OR (v_uid IS NOT NULL AND p.id = v_uid)
  ORDER BY
    CASE WHEN v_jwt_email <> '' AND LOWER(REGEXP_REPLACE(COALESCE(p.email, ''), E'[\\r\\n\\s]+', '', 'g')) = v_jwt_email THEN 0 ELSE 1 END,
    CASE WHEN v_uid IS NOT NULL AND p.id = v_uid THEN 0 ELSE 1 END
  LIMIT 1;

  SELECT
    p.id,
    LOWER(TRIM(COALESCE(p.role, ''))),
    LOWER(REGEXP_REPLACE(COALESCE(p.email, ''), E'[\\r\\n\\s]+', '', 'g')),
    COALESCE(p.is_active, true)
  INTO v_target_id, v_target_role, v_target_email, v_target_is_active
  FROM public.profiles p
  WHERE p.id = p_user_id
  FOR UPDATE;

  IF v_target_id IS NULL THEN
    RAISE EXCEPTION 'Target user account was not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_target_role NOT IN ('msr', 'admin', 'manager', 'guest') THEN
    RAISE EXCEPTION 'Only MSR, Admin, Manager, and Guest accounts are managed in Access Control.' USING ERRCODE = '42501';
  END IF;

  -- Prevent an Admin from revoking their own access (check auth.uid(), resolved profile id, and normalized email)
  IF p_active IS FALSE AND (
    (v_uid IS NOT NULL AND v_target_id = v_uid)
    OR (v_caller_profile_id IS NOT NULL AND v_target_id = v_caller_profile_id)
    OR (v_jwt_email <> '' AND v_target_email = v_jwt_email)
  ) THEN
    RAISE EXCEPTION 'You cannot revoke your own Admin access.' USING ERRCODE = '42501';
  END IF;

  -- Prevent revoking the last active Admin in the portal
  IF p_active IS FALSE AND v_target_role = 'admin' AND v_target_is_active IS TRUE THEN
    SELECT COUNT(*)::integer
    INTO v_other_active_admins
    FROM public.profiles p
    WHERE LOWER(TRIM(COALESCE(p.role, ''))) = 'admin'
      AND COALESCE(p.is_active, true) IS TRUE
      AND p.id <> v_target_id;

    IF v_other_active_admins < 1 THEN
      RAISE EXCEPTION 'Cannot revoke the last active Admin account.' USING ERRCODE = '42501';
    END IF;
  END IF;

  v_clean_note := NULLIF(TRIM(REGEXP_REPLACE(COALESCE(p_note, ''), E'[\\r\\n\\s]+', ' ', 'g')), '');

  UPDATE public.profiles p
  SET
    is_active = p_active,
    access_changed_at = NOW(),
    access_changed_by = COALESCE(v_uid, v_caller_profile_id),
    access_note = v_clean_note
  WHERE p.id = v_target_id;

  RETURN QUERY
  SELECT
    p.id,
    COALESCE(
      NULLIF(TRIM(REGEXP_REPLACE(COALESCE(p.display_name, ''), E'[\\r\\n\\s]+', ' ', 'g')), ''),
      NULLIF(SPLIT_PART(LOWER(REGEXP_REPLACE(COALESCE(p.email, ''), E'[\\r\\n\\s]+', '', 'g')), '@', 1), ''),
      'Unnamed User'
    ) AS display_name,
    LOWER(REGEXP_REPLACE(COALESCE(p.email, ''), E'[\\r\\n\\s]+', '', 'g')) AS email,
    CASE LOWER(TRIM(COALESCE(p.role, '')))
      WHEN 'admin' THEN 'Admin'
      WHEN 'manager' THEN 'Manager'
      WHEN 'msr' THEN 'MSR'
      WHEN 'guest' THEN 'Guest'
      ELSE INITCAP(LOWER(TRIM(COALESCE(p.role, ''))))
    END AS role,
    COALESCE(p.is_active, true) AS is_active,
    p.access_changed_at,
    p.access_changed_by,
    NULLIF(TRIM(COALESCE(p.access_note, '')), '') AS access_note
  FROM public.profiles p
  WHERE p.id = v_target_id;
END;
$$;

REVOKE ALL ON FUNCTION public.get_access_control_users() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.set_user_access(uuid, boolean, text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.get_access_control_users() TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_user_access(uuid, boolean, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
