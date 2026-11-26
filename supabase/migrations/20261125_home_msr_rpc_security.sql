-- ==============================================================================
-- MKP Group | MSR_DASHBOARD_P2 - Optimised Home Tab & Security Migration
-- Target: Supabase (PostgreSQL 15+)
--
-- IMPORTANT SAFETY & PERFORMANCE NOTES:
-- 1. Idempotent and non-destructive: uses CREATE OR REPLACE / IF NOT EXISTS;
--    does NOT drop or modify existing data in public.msr_earn_history_data,
--    public.msr_master, or public.profiles.
-- 2. Uses stored columns on public.msr_earn_history_data:
--      - tx_date (date)
--      - segment (text: 'PG PART', 'PG6', 'TMGO', or NULL for non-mobile)
--      - participant_key (text)
--    Replaces per-row parse_tx_date(), inline segment CASE, and TRIM("ParticipantCode")
--    with stored columns and filters tx_date + segment IS NOT NULL so indexes are used.
-- 3. Builds deduplicated msr_master mapping ONCE per call and aggregates
--    transactions before joining msr_master whenever possible.
-- 4. Resolves caller role & MSR identity ONCE at the top of each function and
--    wraps RLS helper calls in (SELECT ...) InitPlans so no helper runs per row.
-- ==============================================================================

-- 0. Non-destructive optional column on public.profiles for explicit MSR overrides
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS msr_name TEXT;

-- ------------------------------------------------------------------------------
-- 1. STORED-COLUMN INDEXES (plus preserved parse_tx_date utility for compatibility)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.parse_tx_date(p_text text)
RETURNS date
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
  SELECT
    CASE
      WHEN y BETWEEN 1900 AND 2100
       AND m BETWEEN 1 AND 12
       AND d BETWEEN 1 AND (
         CASE
           WHEN m IN (1, 3, 5, 7, 8, 10, 12) THEN 31
           WHEN m IN (4, 6, 9, 11) THEN 30
           WHEN (y % 4 = 0 AND (y % 100 <> 0 OR y % 400 = 0)) THEN 29
           ELSE 28
         END
       )
      THEN make_date(y, m, d)
      ELSE NULL
    END
  FROM (
    SELECT
      CASE
        WHEN s ~ '^[0-9]{4}-[0-9]{1,2}-[0-9]{1,2}$' THEN split_part(s, '-', 1)::int
        WHEN s ~ '^[0-9]{1,2}-[0-9]{1,2}-[0-9]{4}$' THEN split_part(s, '-', 3)::int
        WHEN s ~ '^[0-9]{1,2}/[0-9]{1,2}/[0-9]{4}$' THEN split_part(s, '/', 3)::int
        ELSE NULL
      END AS y,
      CASE
        WHEN s ~ '^[0-9]{4}-[0-9]{1,2}-[0-9]{1,2}$' THEN split_part(s, '-', 2)::int
        WHEN s ~ '^[0-9]{1,2}-[0-9]{1,2}-[0-9]{4}$' THEN split_part(s, '-', 2)::int
        WHEN s ~ '^[0-9]{1,2}/[0-9]{1,2}/[0-9]{4}$' THEN split_part(s, '/', 2)::int
        ELSE NULL
      END AS m,
      CASE
        WHEN s ~ '^[0-9]{4}-[0-9]{1,2}-[0-9]{1,2}$' THEN split_part(s, '-', 3)::int
        WHEN s ~ '^[0-9]{1,2}-[0-9]{1,2}-[0-9]{4}$' THEN split_part(s, '-', 1)::int
        WHEN s ~ '^[0-9]{1,2}/[0-9]{1,2}/[0-9]{4}$' THEN split_part(s, '/', 1)::int
        ELSE NULL
      END AS d
    FROM (SELECT NULLIF(TRIM(p_text), '') AS s) norm
  ) parts;
$$;

-- Composite B-tree indexes on stored columns (tx_date, segment, participant_key)
CREATE INDEX IF NOT EXISTS idx_msr_earn_history_tx_date_stored
  ON public.msr_earn_history_data (tx_date)
  WHERE tx_date IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_msr_earn_history_tx_date_seg_key
  ON public.msr_earn_history_data (tx_date, segment, participant_key)
  WHERE tx_date IS NOT NULL AND segment IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_msr_earn_history_seg_date_tx_sort
  ON public.msr_earn_history_data (
    segment,
    tx_date DESC,
    "Transaction No" DESC NULLS LAST,
    participant_key ASC
  )
  WHERE tx_date IS NOT NULL AND segment IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_msr_earn_history_key_seg_date
  ON public.msr_earn_history_data (participant_key, segment, tx_date)
  WHERE tx_date IS NOT NULL AND segment IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_msr_master_trimmed_code
  ON public.msr_master (TRIM(COALESCE("ParticipantCode", '')));

-- ------------------------------------------------------------------------------
-- 2. DEDUPLICATED MASTER VIEW & STORED-COLUMN CLASSIFIED VIEW
-- ------------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.v_msr_master_dedup AS
SELECT DISTINCT ON (TRIM(COALESCE("ParticipantCode", '')))
  TRIM(COALESCE("ParticipantCode", '')) AS participant_code,
  COALESCE(
    NULLIF(UPPER(REGEXP_REPLACE(TRIM(COALESCE("DSR/MSR Name", '')), E'[\\r\\n\\s]+', ' ', 'g')), ''),
    'Unassigned MSR'
  ) AS msr_name,
  NULLIF(TRIM(COALESCE("MECHANIC NAME", '')), '') AS mechanic_name,
  NULLIF(TRIM(COALESCE("MECHANIC GARAGE NAME", '')), '') AS garage_name
FROM public.msr_master
WHERE NULLIF(TRIM(COALESCE("ParticipantCode", '')), '') IS NOT NULL
ORDER BY
  TRIM(COALESCE("ParticipantCode", '')),
  UPPER(REGEXP_REPLACE(TRIM(COALESCE("DSR/MSR Name", '')), E'[\\r\\n\\s]+', ' ', 'g')) ASC;

CREATE OR REPLACE VIEW public.v_msr_classified_transactions AS
SELECT
  h."Transaction No" AS transaction_no,
  h."TransactionDate" AS raw_transaction_date,
  h.tx_date,
  COALESCE(h.participant_key, '') AS participant_code,
  COALESCE(NULLIF(TRIM(h."Participantname"), ''), m.mechanic_name, 'Unknown Mechanic') AS participant_name,
  COALESCE(NULLIF(TRIM(h."GarageName"), ''), m.garage_name, '') AS garage_name,
  TRIM(COALESCE(h."City", '')) AS city,
  TRIM(COALESCE(h."ProductCode", '')) AS product_code,
  COALESCE(NULLIF(TRIM(h."ProductName"), ''), 'Genuine Parts SKU') AS product_name,
  COALESCE(h."PointsEarned", 0)::bigint AS points_earned,
  TRIM(COALESCE(h."Source", '')) AS source,
  TRIM(COALESCE(h."CrossSellDistributorName", '')) AS cross_sell_distributor_name,
  COALESCE(m.msr_name, 'Unassigned MSR') AS msr_name,
  h.segment
FROM public.msr_earn_history_data h
LEFT JOIN public.v_msr_master_dedup m
  ON h.participant_key = m.participant_code;

REVOKE ALL ON public.v_msr_master_dedup FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.v_msr_classified_transactions FROM PUBLIC, anon, authenticated;

-- ------------------------------------------------------------------------------
-- 3. SERVER-SIDE ROLE & MSR IDENTITY RESOLUTION (Single lookup into profiles)
-- Never accepts role or MSR identity from the browser client.
-- ------------------------------------------------------------------------------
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
    LOWER(REGEXP_REPLACE(COALESCE(p.email, ''), E'[\\r\\n\\s]+', '', 'g'))
  INTO v_raw_role, v_raw_msr, user_email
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

-- Safe non-throwing helpers for RLS policies (always call via (SELECT ...))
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

-- Keep legacy RLS helper functions consistent with email/uid + case-insensitive lookup
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT LOWER(TRIM(COALESCE(p.role, '')))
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

-- ------------------------------------------------------------------------------
-- 4. MSR TARGETS & UPLOAD METADATA TABLES + INITPLAN-WRAPPED RLS POLICIES
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.msr_targets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  msr_name TEXT NOT NULL,
  segment TEXT NOT NULL CHECK (segment IN ('PG PART', 'PG6', 'TMGO')),
  target_transaction INTEGER NOT NULL DEFAULT 0 CHECK (target_transaction >= 0),
  target_activation INTEGER NOT NULL DEFAULT 0 CHECK (target_activation >= 0),
  target_points BIGINT NOT NULL DEFAULT 0 CHECK (target_points >= 0),
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_msr_targets_name_segment UNIQUE (msr_name, segment)
);

CREATE INDEX IF NOT EXISTS idx_msr_targets_lookup
  ON public.msr_targets (UPPER(REGEXP_REPLACE(TRIM(msr_name), E'[\\r\\n\\s]+', ' ', 'g')), segment);

ALTER TABLE public.msr_targets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "msr_targets_select_policy" ON public.msr_targets;
CREATE POLICY "msr_targets_select_policy"
  ON public.msr_targets FOR SELECT
  TO authenticated
  USING (
    (SELECT public.current_portal_role_safe()) IN ('admin', 'manager', 'guest')
    OR (
      (SELECT public.current_portal_role_safe()) = 'msr'
      AND UPPER(REGEXP_REPLACE(TRIM(msr_name), E'[\\r\\n\\s]+', ' ', 'g')) = (SELECT public.current_portal_msr_safe())
    )
  );

DROP POLICY IF EXISTS "msr_targets_admin_insert_policy" ON public.msr_targets;
CREATE POLICY "msr_targets_admin_insert_policy"
  ON public.msr_targets FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT public.is_portal_admin()));

DROP POLICY IF EXISTS "msr_targets_admin_update_policy" ON public.msr_targets;
CREATE POLICY "msr_targets_admin_update_policy"
  ON public.msr_targets FOR UPDATE
  TO authenticated
  USING ((SELECT public.is_portal_admin()))
  WITH CHECK ((SELECT public.is_portal_admin()));

DROP POLICY IF EXISTS "msr_targets_admin_delete_policy" ON public.msr_targets;
CREATE POLICY "msr_targets_admin_delete_policy"
  ON public.msr_targets FOR DELETE
  TO authenticated
  USING ((SELECT public.is_portal_admin()));

-- Upload Metadata Table
CREATE TABLE IF NOT EXISTS public.upload_metadata (
  table_name TEXT PRIMARY KEY,
  row_count BIGINT NOT NULL DEFAULT 0,
  col_count INTEGER NOT NULL DEFAULT 0,
  file_size_bytes BIGINT NOT NULL DEFAULT 0,
  min_date TEXT,
  max_date TEXT,
  last_uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  uploaded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  uploaded_by_email TEXT
);

ALTER TABLE public.upload_metadata ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "upload_metadata_select_policy" ON public.upload_metadata;
CREATE POLICY "upload_metadata_select_policy"
  ON public.upload_metadata FOR SELECT
  TO authenticated
  USING ((SELECT public.current_portal_role_safe()) IN ('admin', 'manager', 'msr', 'guest'));

DROP POLICY IF EXISTS "upload_metadata_admin_insert_policy" ON public.upload_metadata;
CREATE POLICY "upload_metadata_admin_insert_policy"
  ON public.upload_metadata FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT public.is_portal_admin()));

DROP POLICY IF EXISTS "upload_metadata_admin_update_policy" ON public.upload_metadata;
CREATE POLICY "upload_metadata_admin_update_policy"
  ON public.upload_metadata FOR UPDATE
  TO authenticated
  USING ((SELECT public.is_portal_admin()))
  WITH CHECK ((SELECT public.is_portal_admin()));

DROP POLICY IF EXISTS "upload_metadata_admin_delete_policy" ON public.upload_metadata;
CREATE POLICY "upload_metadata_admin_delete_policy"
  ON public.upload_metadata FOR DELETE
  TO authenticated
  USING ((SELECT public.is_portal_admin()));

-- 4B. Ensure no existing RLS policy on msr_earn_history_data, msr_master, or other
-- dashboard tables runs per-row auth/admin helpers without an InitPlan (SELECT ...).
DO $$
DECLARE
  pol RECORD;
  v_new_qual text;
  v_new_check text;
  v_qual_changed boolean;
  v_check_changed boolean;
BEGIN
  FOR pol IN
    SELECT
      schemaname,
      tablename,
      policyname,
      qual,
      with_check
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN (
        'msr_earn_history_data',
        'msr_master',
        'profiles',
        'msr_monthly_reports',
        'msr_sales_transactions',
        'msr_audit_logs',
        'msr_targets',
        'upload_metadata'
      )
  LOOP
    v_new_qual := pol.qual;
    v_qual_changed := false;
    IF v_new_qual IS NOT NULL
       AND v_new_qual !~* '^\(*\s*SELECT\s+(?:public\.|auth\.)?[a-z0-9_.]+\(\)(?:\s+AS\s+[a-z0-9_]+)?\s*\)*$' THEN
      v_new_qual := regexp_replace(
        v_new_qual,
        '\m(?:public\.)?(is_admin|is_portal_admin|is_manager_or_admin|current_user_role|current_portal_role_safe|current_portal_msr_safe)\(\)',
        '(SELECT public.\1())',
        'gi'
      );
      v_new_qual := regexp_replace(
        v_new_qual,
        '\mauth\.(uid|role|jwt)\(\)',
        '(SELECT auth.\1())',
        'gi'
      );
      v_new_qual := regexp_replace(
        v_new_qual,
        '\(\s*SELECT\s+\(\s*SELECT\s+([a-z0-9_]+\.[a-z0-9_]+)\(\)\s*\)(?:\s+AS\s+[a-z0-9_]+)?\s*\)',
        '(SELECT \1())',
        'gi'
      );
      v_new_qual := regexp_replace(
        v_new_qual,
        '\(\s*SELECT\s+\(\(\s*SELECT\s+([a-z0-9_]+\.[a-z0-9_]+)\(\)\s*\)\)(?:\s+AS\s+[a-z0-9_]+)?\s*\)',
        '(SELECT \1())',
        'gi'
      );
      v_qual_changed := (v_new_qual IS DISTINCT FROM pol.qual);
    END IF;

    v_new_check := pol.with_check;
    v_check_changed := false;
    IF v_new_check IS NOT NULL
       AND v_new_check !~* '^\(*\s*SELECT\s+(?:public\.|auth\.)?[a-z0-9_.]+\(\)(?:\s+AS\s+[a-z0-9_]+)?\s*\)*$' THEN
      v_new_check := regexp_replace(
        v_new_check,
        '\m(?:public\.)?(is_admin|is_portal_admin|is_manager_or_admin|current_user_role|current_portal_role_safe|current_portal_msr_safe)\(\)',
        '(SELECT public.\1())',
        'gi'
      );
      v_new_check := regexp_replace(
        v_new_check,
        '\mauth\.(uid|role|jwt)\(\)',
        '(SELECT auth.\1())',
        'gi'
      );
      v_new_check := regexp_replace(
        v_new_check,
        '\(\s*SELECT\s+\(\s*SELECT\s+([a-z0-9_]+\.[a-z0-9_]+)\(\)\s*\)(?:\s+AS\s+[a-z0-9_]+)?\s*\)',
        '(SELECT \1())',
        'gi'
      );
      v_new_check := regexp_replace(
        v_new_check,
        '\(\s*SELECT\s+\(\(\s*SELECT\s+([a-z0-9_]+\.[a-z0-9_]+)\(\)\s*\)\)(?:\s+AS\s+[a-z0-9_]+)?\s*\)',
        '(SELECT \1())',
        'gi'
      );
      v_check_changed := (v_new_check IS DISTINCT FROM pol.with_check);
    END IF;

    IF v_qual_changed OR v_check_changed THEN
      BEGIN
        IF v_qual_changed AND v_check_changed THEN
          EXECUTE format(
            'ALTER POLICY %I ON %I.%I USING (%s) WITH CHECK (%s)',
            pol.policyname, pol.schemaname, pol.tablename, v_new_qual, v_new_check
          );
        ELSIF v_qual_changed THEN
          EXECUTE format(
            'ALTER POLICY %I ON %I.%I USING (%s)',
            pol.policyname, pol.schemaname, pol.tablename, v_new_qual
          );
        ELSE
          EXECUTE format(
            'ALTER POLICY %I ON %I.%I WITH CHECK (%s)',
            pol.policyname, pol.schemaname, pol.tablename, v_new_check
          );
        END IF;
      EXCEPTION WHEN others THEN
        RAISE NOTICE 'Skipped ALTER POLICY %.% (%): %', pol.tablename, pol.policyname, SQLSTATE, SQLERRM;
      END;
    END IF;
  END LOOP;
END;
$$;

-- ------------------------------------------------------------------------------
-- 5. SHARED INTERNAL HELPERS (Single-build msr_master lookup & shared guru rollup)
-- ------------------------------------------------------------------------------

-- 5A. Deduplicates msr_master ONCE per call and resolves allowed participant_keys for an MSR
CREATE OR REPLACE FUNCTION public._home_msr_allowed_keys(p_msr_name text)
RETURNS text[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  WITH master_dedup AS (
    SELECT DISTINCT ON (TRIM(COALESCE(mm."ParticipantCode", '')))
      TRIM(COALESCE(mm."ParticipantCode", '')) AS participant_key,
      COALESCE(
        NULLIF(UPPER(REGEXP_REPLACE(TRIM(COALESCE(mm."DSR/MSR Name", '')), E'[\\r\\n\\s]+', ' ', 'g')), ''),
        'Unassigned MSR'
      ) AS msr_name
    FROM public.msr_master mm
    WHERE NULLIF(TRIM(COALESCE(mm."ParticipantCode", '')), '') IS NOT NULL
    ORDER BY
      TRIM(COALESCE(mm."ParticipantCode", '')),
      UPPER(REGEXP_REPLACE(TRIM(COALESCE(mm."DSR/MSR Name", '')), E'[\\r\\n\\s]+', ' ', 'g')) ASC
  )
  SELECT COALESCE(ARRAY(
    SELECT m.participant_key
    FROM master_dedup m
    WHERE m.msr_name = p_msr_name
  ), ARRAY[]::text[]);
$$;

-- 5B. Shared Guru Rollup Helper (Reused by Segment Summary & MSR Performance)
-- Computes per-(msr_name, segment, participant_key) points and tx counts ONCE:
--   - Uses stored tx_date, segment, participant_key with index filters
--   - Collapses ~80k rows to ~1,470 participant tuples BEFORE joining msr_master
--   - Builds deduplicated msr_master CTE ONCE
CREATE OR REPLACE FUNCTION public._home_scoped_guru_rollup(
  p_start_date date,
  p_end_date date,
  p_role text,
  p_msr text,
  p_clean_filter text
)
RETURNS TABLE (
  msr_name text,
  segment text,
  participant_key text,
  guru_points bigint,
  guru_tx_count bigint
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_filter_msr text := CASE
    WHEN p_role = 'msr' THEN p_msr
    WHEN p_clean_filter IS NOT NULL THEN p_clean_filter
    ELSE NULL
  END;
  v_allowed_keys text[];
BEGIN
  IF v_filter_msr IS NOT NULL AND v_filter_msr <> 'Unassigned MSR' AND v_filter_msr <> 'UNASSIGNED MSR' THEN
    v_allowed_keys := public._home_msr_allowed_keys(v_filter_msr);

    IF COALESCE(cardinality(v_allowed_keys), 0) = 0 THEN
      RETURN;
    END IF;

    RETURN QUERY
    SELECT
      v_filter_msr AS msr_name,
      h.segment,
      h.participant_key,
      SUM(COALESCE(h."PointsEarned", 0))::bigint AS guru_points,
      COUNT(*)::bigint AS guru_tx_count
    FROM public.msr_earn_history_data h
    WHERE h.tx_date BETWEEN p_start_date AND p_end_date
      AND h.segment IS NOT NULL
      AND h.participant_key = ANY(v_allowed_keys)
    GROUP BY h.segment, h.participant_key;
    RETURN;
  END IF;

  -- Unfiltered (or explicit Unassigned): aggregate transactions FIRST (~1.4k rows), then join deduplicated master ONCE
  RETURN QUERY
  WITH master_dedup AS MATERIALIZED (
    SELECT DISTINCT ON (TRIM(COALESCE(mm."ParticipantCode", '')))
      TRIM(COALESCE(mm."ParticipantCode", '')) AS participant_key,
      COALESCE(
        NULLIF(UPPER(REGEXP_REPLACE(TRIM(COALESCE(mm."DSR/MSR Name", '')), E'[\\r\\n\\s]+', ' ', 'g')), ''),
        'Unassigned MSR'
      ) AS msr_name
    FROM public.msr_master mm
    WHERE NULLIF(TRIM(COALESCE(mm."ParticipantCode", '')), '') IS NOT NULL
    ORDER BY
      TRIM(COALESCE(mm."ParticipantCode", '')),
      UPPER(REGEXP_REPLACE(TRIM(COALESCE(mm."DSR/MSR Name", '')), E'[\\r\\n\\s]+', ' ', 'g')) ASC
  ),
  raw_guru AS (
    SELECT
      h.segment,
      h.participant_key,
      SUM(COALESCE(h."PointsEarned", 0))::bigint AS guru_points,
      COUNT(*)::bigint AS guru_tx_count
    FROM public.msr_earn_history_data h
    WHERE h.tx_date BETWEEN p_start_date AND p_end_date
      AND h.segment IS NOT NULL
      AND h.participant_key IS NOT NULL
      AND h.participant_key <> ''
    GROUP BY h.segment, h.participant_key
  )
  SELECT
    COALESCE(m.msr_name, 'Unassigned MSR') AS msr_name,
    rg.segment,
    rg.participant_key,
    rg.guru_points,
    rg.guru_tx_count
  FROM raw_guru rg
  LEFT JOIN master_dedup m ON m.participant_key = rg.participant_key
  WHERE v_filter_msr IS NULL
     OR COALESCE(m.msr_name, 'Unassigned MSR') = v_filter_msr;
END;
$$;

-- ------------------------------------------------------------------------------
-- 6. HOME TAB & DATA MANAGEMENT SERVER-SIDE RPC FUNCTIONS
-- ------------------------------------------------------------------------------

-- 6A. Available Months Present in Transaction Data (Index-Only Scan on tx_date + segment)
CREATE OR REPLACE FUNCTION public.get_home_available_months()
RETURNS TABLE (
  month_key text,
  month_label text,
  start_date date,
  end_date date,
  row_count bigint
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_role text;
  v_msr text;
  v_allowed_keys text[];
BEGIN
  SELECT u.portal_role, u.resolved_msr INTO v_role, v_msr
  FROM public.resolve_current_portal_user() u;

  IF v_role = 'msr' THEN
    v_allowed_keys := public._home_msr_allowed_keys(v_msr);

    IF COALESCE(cardinality(v_allowed_keys), 0) = 0 THEN
      RETURN;
    END IF;

    RETURN QUERY
    WITH monthly_rows AS (
      SELECT date_trunc('month', h.tx_date)::date AS month_start
      FROM public.msr_earn_history_data h
      WHERE h.tx_date IS NOT NULL
        AND h.segment IS NOT NULL
        AND h.participant_key = ANY(v_allowed_keys)
    )
    SELECT
      to_char(mr.month_start, 'YYYY-MM') AS month_key,
      to_char(mr.month_start, 'Mon YYYY') AS month_label,
      mr.month_start AS start_date,
      (mr.month_start + interval '1 month - 1 day')::date AS end_date,
      COUNT(*)::bigint AS row_count
    FROM monthly_rows mr
    GROUP BY mr.month_start
    ORDER BY mr.month_start DESC;
    RETURN;
  END IF;

  RETURN QUERY
  WITH monthly_rows AS (
    SELECT date_trunc('month', h.tx_date)::date AS month_start
    FROM public.msr_earn_history_data h
    WHERE h.tx_date IS NOT NULL
      AND h.segment IS NOT NULL
  )
  SELECT
    to_char(mr.month_start, 'YYYY-MM') AS month_key,
    to_char(mr.month_start, 'Mon YYYY') AS month_label,
    mr.month_start AS start_date,
    (mr.month_start + interval '1 month - 1 day')::date AS end_date,
    COUNT(*)::bigint AS row_count
  FROM monthly_rows mr
  GROUP BY mr.month_start
  ORDER BY mr.month_start DESC;
END;
$$;

-- 6B. Segment Summary Cards RPC (Single-pass via _home_scoped_guru_rollup)
CREATE OR REPLACE FUNCTION public.get_home_segment_summary(
  p_start_date date,
  p_end_date date,
  p_msr_filter text DEFAULT NULL
)
RETURNS TABLE (
  segment text,
  total_transactions bigint,
  total_activation bigint,
  total_points bigint,
  total_segment_rows bigint,
  total_filtered_rows bigint,
  effective_role text,
  effective_msr text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_role text;
  v_msr text;
  v_clean_filter text;
BEGIN
  SELECT u.portal_role, u.resolved_msr INTO v_role, v_msr
  FROM public.resolve_current_portal_user() u;

  IF p_start_date IS NULL OR p_end_date IS NULL OR p_start_date > p_end_date THEN
    RAISE EXCEPTION 'Invalid date range supplied' USING ERRCODE = '22023';
  END IF;

  v_clean_filter := NULLIF(UPPER(REGEXP_REPLACE(TRIM(COALESCE(p_msr_filter, '')), E'[\\r\\n\\s]+', ' ', 'g')), '');
  IF v_clean_filter = 'ALL' THEN
    v_clean_filter := NULL;
  END IF;

  RETURN QUERY
  WITH seg_agg AS MATERIALIZED (
    SELECT
      ga.segment,
      COUNT(*)::bigint AS total_transactions,
      COUNT(*) FILTER (WHERE ga.guru_points >= 300 AND ga.guru_tx_count >= 5)::bigint AS total_activation,
      COALESCE(SUM(ga.guru_points), 0)::bigint AS total_points,
      COALESCE(SUM(ga.guru_tx_count), 0)::bigint AS total_segment_rows
    FROM public._home_scoped_guru_rollup(p_start_date, p_end_date, v_role, v_msr, v_clean_filter) ga
    GROUP BY ga.segment
  ),
  total_cte AS (
    SELECT COALESCE(SUM(sa.total_segment_rows), 0)::bigint AS total_filtered_rows
    FROM seg_agg sa
  ),
  segments(segment_id, sort_order) AS (
    VALUES ('PG PART'::text, 1), ('PG6'::text, 2), ('TMGO'::text, 3)
  )
  SELECT
    s.segment_id AS segment,
    COALESCE(sa.total_transactions, 0)::bigint AS total_transactions,
    COALESCE(sa.total_activation, 0)::bigint AS total_activation,
    COALESCE(sa.total_points, 0)::bigint AS total_points,
    COALESCE(sa.total_segment_rows, 0)::bigint AS total_segment_rows,
    tc.total_filtered_rows,
    v_role AS effective_role,
    CASE WHEN v_role = 'msr' THEN v_msr ELSE NULL END AS effective_msr
  FROM segments s
  LEFT JOIN seg_agg sa ON sa.segment = s.segment_id
  CROSS JOIN total_cte tc
  ORDER BY s.sort_order;
END;
$$;

-- 6C. MSR-Wise Performance Table RPC (Reuses _home_scoped_guru_rollup)
CREATE OR REPLACE FUNCTION public.get_home_msr_performance(
  p_start_date date,
  p_end_date date,
  p_msr_filter text DEFAULT NULL
)
RETURNS TABLE (
  id text,
  msr_name text,
  segment text,
  transaction_target bigint,
  transaction_achieved bigint,
  transaction_shortfall bigint,
  transaction_exceeded bigint,
  activation_target bigint,
  activation_achieved bigint,
  activation_shortfall bigint,
  activation_exceeded bigint,
  point_consumption_target bigint,
  point_consumption_achieved bigint,
  point_consumption_shortfall bigint,
  point_consumption_exceeded bigint
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_role text;
  v_msr text;
  v_clean_filter text;
BEGIN
  SELECT u.portal_role, u.resolved_msr INTO v_role, v_msr
  FROM public.resolve_current_portal_user() u;

  IF p_start_date IS NULL OR p_end_date IS NULL OR p_start_date > p_end_date THEN
    RAISE EXCEPTION 'Invalid date range supplied' USING ERRCODE = '22023';
  END IF;

  v_clean_filter := NULLIF(UPPER(REGEXP_REPLACE(TRIM(COALESCE(p_msr_filter, '')), E'[\\r\\n\\s]+', ' ', 'g')), '');
  IF v_clean_filter = 'ALL' THEN
    v_clean_filter := NULL;
  END IF;

  RETURN QUERY
  WITH msr_seg_agg AS MATERIALIZED (
    SELECT
      ga.msr_name,
      ga.segment,
      COUNT(*)::bigint AS tx_achieved,
      COUNT(*) FILTER (WHERE ga.guru_points >= 300 AND ga.guru_tx_count >= 5)::bigint AS act_achieved,
      COALESCE(SUM(ga.guru_points), 0)::bigint AS pts_achieved
    FROM public._home_scoped_guru_rollup(p_start_date, p_end_date, v_role, v_msr, v_clean_filter) ga
    GROUP BY ga.msr_name, ga.segment
  ),
  master_distinct_msrs AS (
    SELECT DISTINCT
      UPPER(REGEXP_REPLACE(TRIM(COALESCE(mm."DSR/MSR Name", '')), E'[\\r\\n\\s]+', ' ', 'g')) AS msr_name
    FROM public.msr_master mm
    WHERE v_role <> 'msr'
      AND v_clean_filter IS NULL
      AND NULLIF(TRIM(COALESCE(mm."ParticipantCode", '')), '') IS NOT NULL
      AND NULLIF(TRIM(COALESCE(mm."DSR/MSR Name", '')), '') IS NOT NULL
  ),
  msr_list AS (
    SELECT v_msr AS msr_name WHERE v_role = 'msr'
    UNION
    SELECT v_clean_filter AS msr_name WHERE v_role <> 'msr' AND v_clean_filter IS NOT NULL
    UNION
    SELECT mdm.msr_name FROM master_distinct_msrs mdm WHERE mdm.msr_name <> 'Unassigned MSR'
    UNION
    SELECT DISTINCT ma.msr_name FROM msr_seg_agg ma WHERE v_role <> 'msr' AND v_clean_filter IS NULL
  ),
  segments(segment_id, default_tx, default_act, default_pts, sort_order) AS (
    VALUES
      ('PG PART'::text, 10::bigint, 5::bigint, 1000::bigint, 1),
      ('PG6'::text,     5::bigint,  3::bigint,  500::bigint, 2),
      ('TMGO'::text,    5::bigint,  3::bigint,  500::bigint, 3)
  ),
  combined AS (
    SELECT
      ml.msr_name,
      s.segment_id AS segment,
      s.sort_order,
      CASE
        WHEN ml.msr_name = 'Unassigned MSR' THEN 0::bigint
        ELSE COALESCE(mt.target_transaction, s.default_tx)::bigint
      END AS tx_target,
      COALESCE(msa.tx_achieved, 0)::bigint AS tx_achieved,
      CASE
        WHEN ml.msr_name = 'Unassigned MSR' THEN 0::bigint
        ELSE COALESCE(mt.target_activation, s.default_act)::bigint
      END AS act_target,
      COALESCE(msa.act_achieved, 0)::bigint AS act_achieved,
      CASE
        WHEN ml.msr_name = 'Unassigned MSR' THEN 0::bigint
        ELSE COALESCE(mt.target_points, s.default_pts)::bigint
      END AS pts_target,
      COALESCE(msa.pts_achieved, 0)::bigint AS pts_achieved
    FROM msr_list ml
    CROSS JOIN segments s
    LEFT JOIN msr_seg_agg msa
      ON msa.msr_name = ml.msr_name
     AND msa.segment = s.segment_id
    LEFT JOIN public.msr_targets mt
      ON UPPER(REGEXP_REPLACE(TRIM(mt.msr_name), E'[\\r\\n\\s]+', ' ', 'g')) = ml.msr_name
     AND mt.segment = s.segment_id
  )
  SELECT
    c.msr_name || '_' || c.segment AS id,
    c.msr_name,
    c.segment,
    c.tx_target AS transaction_target,
    c.tx_achieved AS transaction_achieved,
    GREATEST(c.tx_target - c.tx_achieved, 0)::bigint AS transaction_shortfall,
    GREATEST(c.tx_achieved - c.tx_target, 0)::bigint AS transaction_exceeded,
    c.act_target AS activation_target,
    c.act_achieved AS activation_achieved,
    GREATEST(c.act_target - c.act_achieved, 0)::bigint AS activation_shortfall,
    GREATEST(c.act_achieved - c.act_target, 0)::bigint AS activation_exceeded,
    c.pts_target AS point_consumption_target,
    c.pts_achieved AS point_consumption_achieved,
    GREATEST(c.pts_target - c.pts_achieved, 0)::bigint AS point_consumption_shortfall,
    GREATEST(c.pts_achieved - c.pts_target, 0)::bigint AS point_consumption_exceeded
  FROM combined c
  ORDER BY
    c.sort_order,
    CASE WHEN c.msr_name = 'Unassigned MSR' THEN 1 ELSE 0 END,
    c.msr_name;
END;
$$;

-- 6D. Server-Side Paginated Participant Purchase Details RPC
-- Separate COUNT(*) + LIMIT/OFFSET pagination FIRST, then Active Guru evaluation
-- strictly for the <=50 distinct participant_keys on the requested page.
CREATE OR REPLACE FUNCTION public.get_home_participant_details(
  p_start_date date,
  p_end_date date,
  p_segment text DEFAULT 'PG PART',
  p_msr_filter text DEFAULT NULL,
  p_search text DEFAULT '',
  p_page integer DEFAULT 1,
  p_page_size integer DEFAULT 50
)
RETURNS TABLE (
  transaction_no bigint,
  transaction_date text,
  participant_code text,
  participant_name text,
  garage_name text,
  city text,
  product_code text,
  product_name text,
  segment text,
  points_earned bigint,
  is_guru_active boolean,
  guru_status text,
  msr_name text,
  source text,
  total_count bigint
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_role text;
  v_msr text;
  v_segment text;
  v_clean_filter text;
  v_filter_msr text;
  v_search text;
  v_search_lower text;
  v_size integer := GREATEST(1, LEAST(COALESCE(p_page_size, 50), 200));
  v_page integer := GREATEST(COALESCE(p_page, 1), 1);
  v_offset integer := (GREATEST(COALESCE(p_page, 1), 1) - 1) * GREATEST(1, LEAST(COALESCE(p_page_size, 50), 200));
  v_allowed_keys text[];
  v_total_count bigint := 0;
BEGIN
  SELECT u.portal_role, u.resolved_msr INTO v_role, v_msr
  FROM public.resolve_current_portal_user() u;

  IF p_start_date IS NULL OR p_end_date IS NULL OR p_start_date > p_end_date THEN
    RAISE EXCEPTION 'Invalid date range supplied' USING ERRCODE = '22023';
  END IF;

  v_segment := COALESCE(NULLIF(UPPER(TRIM(COALESCE(p_segment, ''))), ''), 'PG PART');
  IF v_segment NOT IN ('PG PART', 'PG6', 'TMGO') THEN
    v_segment := 'PG PART';
  END IF;

  v_clean_filter := NULLIF(UPPER(REGEXP_REPLACE(TRIM(COALESCE(p_msr_filter, '')), E'[\\r\\n\\s]+', ' ', 'g')), '');
  IF v_clean_filter = 'ALL' THEN
    v_clean_filter := NULL;
  END IF;

  v_filter_msr := CASE
    WHEN v_role = 'msr' THEN v_msr
    WHEN v_clean_filter IS NOT NULL THEN v_clean_filter
    ELSE NULL
  END;

  v_search := NULLIF(TRIM(COALESCE(p_search, '')), '');
  v_search_lower := LOWER(COALESCE(v_search, ''));

  IF v_filter_msr IS NOT NULL AND v_filter_msr <> 'Unassigned MSR' AND v_filter_msr <> 'UNASSIGNED MSR' THEN
    v_allowed_keys := public._home_msr_allowed_keys(v_filter_msr);

    IF COALESCE(cardinality(v_allowed_keys), 0) = 0 THEN
      RETURN;
    END IF;
  END IF;

  -- Fast Path (v_search IS NULL and not explicit Unassigned filter):
  --   1) Separate index-backed COUNT(*)
  --   2) Gated UNION ALL (one branch uses backward index scan LIMIT 50; other uses participant_key = ANY)
  --   3) Single deduplicated msr_master join + guru status ONLY for <=50 page keys
  IF v_search IS NULL AND (v_filter_msr IS NULL OR v_allowed_keys IS NOT NULL) THEN
    IF v_allowed_keys IS NULL THEN
      SELECT COUNT(*)::bigint
      INTO v_total_count
      FROM public.msr_earn_history_data h
      WHERE h.tx_date BETWEEN p_start_date AND p_end_date
        AND h.segment IS NOT NULL
        AND h.segment = v_segment;
    ELSE
      SELECT COUNT(*)::bigint
      INTO v_total_count
      FROM public.msr_earn_history_data h
      WHERE h.tx_date BETWEEN p_start_date AND p_end_date
        AND h.segment IS NOT NULL
        AND h.segment = v_segment
        AND h.participant_key = ANY(v_allowed_keys);
    END IF;

    IF COALESCE(v_total_count, 0) <= v_offset THEN
      RETURN;
    END IF;

    RETURN QUERY
    WITH master_dedup AS MATERIALIZED (
      SELECT DISTINCT ON (TRIM(COALESCE(mm."ParticipantCode", '')))
        TRIM(COALESCE(mm."ParticipantCode", '')) AS participant_key,
        COALESCE(
          NULLIF(UPPER(REGEXP_REPLACE(TRIM(COALESCE(mm."DSR/MSR Name", '')), E'[\\r\\n\\s]+', ' ', 'g')), ''),
          'Unassigned MSR'
        ) AS msr_name,
        NULLIF(TRIM(COALESCE(mm."MECHANIC NAME", '')), '') AS mechanic_name,
        NULLIF(TRIM(COALESCE(mm."MECHANIC GARAGE NAME", '')), '') AS garage_name
      FROM public.msr_master mm
      WHERE NULLIF(TRIM(COALESCE(mm."ParticipantCode", '')), '') IS NOT NULL
      ORDER BY
        TRIM(COALESCE(mm."ParticipantCode", '')),
        UPPER(REGEXP_REPLACE(TRIM(COALESCE(mm."DSR/MSR Name", '')), E'[\\r\\n\\s]+', ' ', 'g')) ASC
    ),
    page_rows AS MATERIALIZED (
      (
        SELECT
          h."Transaction No" AS transaction_no,
          h."TransactionDate" AS transaction_date,
          h.tx_date,
          COALESCE(h.participant_key, '') AS p_key,
          NULLIF(TRIM(h."Participantname"), '') AS raw_participant_name,
          NULLIF(TRIM(h."GarageName"), '') AS raw_garage_name,
          TRIM(COALESCE(h."City", '')) AS city,
          TRIM(COALESCE(h."ProductCode", '')) AS product_code,
          COALESCE(NULLIF(TRIM(h."ProductName"), ''), 'Genuine Parts SKU') AS product_name,
          h.segment,
          COALESCE(h."PointsEarned", 0)::bigint AS points_earned,
          TRIM(COALESCE(h."Source", '')) AS source
        FROM public.msr_earn_history_data h
        WHERE v_allowed_keys IS NULL
          AND h.tx_date BETWEEN p_start_date AND p_end_date
          AND h.segment IS NOT NULL
          AND h.segment = v_segment
        ORDER BY h.tx_date DESC, h."Transaction No" DESC NULLS LAST, h.participant_key ASC
        LIMIT v_size
        OFFSET v_offset
      )
      UNION ALL
      (
        SELECT
          h."Transaction No" AS transaction_no,
          h."TransactionDate" AS transaction_date,
          h.tx_date,
          COALESCE(h.participant_key, '') AS p_key,
          NULLIF(TRIM(h."Participantname"), '') AS raw_participant_name,
          NULLIF(TRIM(h."GarageName"), '') AS raw_garage_name,
          TRIM(COALESCE(h."City", '')) AS city,
          TRIM(COALESCE(h."ProductCode", '')) AS product_code,
          COALESCE(NULLIF(TRIM(h."ProductName"), ''), 'Genuine Parts SKU') AS product_name,
          h.segment,
          COALESCE(h."PointsEarned", 0)::bigint AS points_earned,
          TRIM(COALESCE(h."Source", '')) AS source
        FROM public.msr_earn_history_data h
        WHERE v_allowed_keys IS NOT NULL
          AND h.tx_date BETWEEN p_start_date AND p_end_date
          AND h.segment IS NOT NULL
          AND h.segment = v_segment
          AND h.participant_key = ANY(v_allowed_keys)
        ORDER BY h.tx_date DESC, h."Transaction No" DESC NULLS LAST, h.participant_key ASC
        LIMIT v_size
        OFFSET v_offset
      )
    ),
    page_keys AS (
      SELECT ARRAY(
        SELECT DISTINCT pr.p_key
        FROM page_rows pr
        WHERE pr.p_key <> ''
      ) AS keys_arr
    ),
    guru_status_cte AS (
      SELECT
        h.participant_key AS p_key,
        (SUM(COALESCE(h."PointsEarned", 0)::bigint) >= 300 AND COUNT(*) >= 5) AS is_active
      FROM public.msr_earn_history_data h
      CROSS JOIN page_keys pk
      WHERE h.tx_date BETWEEN p_start_date AND p_end_date
        AND h.segment IS NOT NULL
        AND h.segment = v_segment
        AND h.participant_key = ANY(pk.keys_arr)
      GROUP BY h.participant_key
    )
    SELECT
      pr.transaction_no,
      pr.transaction_date,
      pr.p_key AS participant_code,
      COALESCE(pr.raw_participant_name, md.mechanic_name, 'Unknown Mechanic') AS participant_name,
      COALESCE(pr.raw_garage_name, md.garage_name, '') AS garage_name,
      pr.city,
      pr.product_code,
      pr.product_name,
      pr.segment,
      pr.points_earned,
      COALESCE(gs.is_active, false) AS is_guru_active,
      CASE WHEN COALESCE(gs.is_active, false) THEN 'Active' ELSE 'Close' END AS guru_status,
      COALESCE(md.msr_name, COALESCE(v_filter_msr, 'Unassigned MSR')) AS msr_name,
      pr.source,
      v_total_count AS total_count
    FROM page_rows pr
    LEFT JOIN master_dedup md ON md.participant_key = pr.p_key
    LEFT JOIN guru_status_cte gs ON gs.p_key = pr.p_key
    ORDER BY pr.tx_date DESC, pr.transaction_no DESC NULLS LAST, pr.p_key ASC;
    RETURN;
  END IF;

  -- Search / Explicit Unassigned Path: single scan, single deduplicated msr_master join, top-N page + separate total_count
  RETURN QUERY
  WITH master_dedup AS MATERIALIZED (
    SELECT DISTINCT ON (TRIM(COALESCE(mm."ParticipantCode", '')))
      TRIM(COALESCE(mm."ParticipantCode", '')) AS participant_key,
      COALESCE(
        NULLIF(UPPER(REGEXP_REPLACE(TRIM(COALESCE(mm."DSR/MSR Name", '')), E'[\\r\\n\\s]+', ' ', 'g')), ''),
        'Unassigned MSR'
      ) AS msr_name,
      NULLIF(TRIM(COALESCE(mm."MECHANIC NAME", '')), '') AS mechanic_name,
      NULLIF(TRIM(COALESCE(mm."MECHANIC GARAGE NAME", '')), '') AS garage_name
    FROM public.msr_master mm
    WHERE NULLIF(TRIM(COALESCE(mm."ParticipantCode", '')), '') IS NOT NULL
    ORDER BY
      TRIM(COALESCE(mm."ParticipantCode", '')),
      UPPER(REGEXP_REPLACE(TRIM(COALESCE(mm."DSR/MSR Name", '')), E'[\\r\\n\\s]+', ' ', 'g')) ASC
  ),
  matched_rows AS MATERIALIZED (
    SELECT
      h."Transaction No" AS transaction_no,
      h."TransactionDate" AS transaction_date,
      h.tx_date,
      COALESCE(h.participant_key, '') AS p_key,
      COALESCE(NULLIF(TRIM(h."Participantname"), ''), md.mechanic_name, 'Unknown Mechanic') AS participant_name,
      COALESCE(NULLIF(TRIM(h."GarageName"), ''), md.garage_name, '') AS garage_name,
      TRIM(COALESCE(h."City", '')) AS city,
      TRIM(COALESCE(h."ProductCode", '')) AS product_code,
      COALESCE(NULLIF(TRIM(h."ProductName"), ''), 'Genuine Parts SKU') AS product_name,
      h.segment,
      COALESCE(h."PointsEarned", 0)::bigint AS points_earned,
      COALESCE(md.msr_name, 'Unassigned MSR') AS msr_name,
      TRIM(COALESCE(h."Source", '')) AS source
    FROM public.msr_earn_history_data h
    LEFT JOIN master_dedup md ON md.participant_key = h.participant_key
    WHERE h.tx_date BETWEEN p_start_date AND p_end_date
      AND h.segment IS NOT NULL
      AND h.segment = v_segment
      AND (
        v_filter_msr IS NULL
        OR (v_allowed_keys IS NOT NULL AND h.participant_key = ANY(v_allowed_keys))
        OR (v_allowed_keys IS NULL AND COALESCE(md.msr_name, 'Unassigned MSR') = v_filter_msr)
      )
      AND (
        v_search IS NULL
        OR strpos(
          LOWER(concat_ws(chr(31),
            COALESCE(h.participant_key, ''),
            COALESCE(NULLIF(TRIM(h."Participantname"), ''), md.mechanic_name, 'Unknown Mechanic'),
            COALESCE(NULLIF(TRIM(h."GarageName"), ''), md.garage_name, ''),
            TRIM(COALESCE(h."ProductCode", '')),
            COALESCE(NULLIF(TRIM(h."ProductName"), ''), 'Genuine Parts SKU'),
            COALESCE(md.msr_name, 'Unassigned MSR'),
            TRIM(COALESCE(h."City", ''))
          )),
          v_search_lower
        ) > 0
      )
  ),
  total_cte AS (
    SELECT COUNT(*)::bigint AS total_count
    FROM matched_rows
  ),
  page_rows AS MATERIALIZED (
    SELECT m.*
    FROM matched_rows m
    ORDER BY m.tx_date DESC, m.transaction_no DESC NULLS LAST, m.p_key ASC
    LIMIT v_size
    OFFSET v_offset
  ),
  page_keys AS (
    SELECT ARRAY(
      SELECT DISTINCT pr.p_key
      FROM page_rows pr
      WHERE pr.p_key <> ''
    ) AS keys_arr
  ),
  guru_status_cte AS (
    SELECT
      h.participant_key AS p_key,
      (SUM(COALESCE(h."PointsEarned", 0)::bigint) >= 300 AND COUNT(*) >= 5) AS is_active
    FROM public.msr_earn_history_data h
    CROSS JOIN page_keys pk
    WHERE h.tx_date BETWEEN p_start_date AND p_end_date
      AND h.segment IS NOT NULL
      AND h.segment = v_segment
      AND h.participant_key = ANY(pk.keys_arr)
    GROUP BY h.participant_key
  )
  SELECT
    pr.transaction_no,
    pr.transaction_date,
    pr.p_key AS participant_code,
    pr.participant_name,
    pr.garage_name,
    pr.city,
    pr.product_code,
    pr.product_name,
    pr.segment,
    pr.points_earned,
    COALESCE(gs.is_active, false) AS is_guru_active,
    CASE WHEN COALESCE(gs.is_active, false) THEN 'Active' ELSE 'Close' END AS guru_status,
    pr.msr_name,
    pr.source,
    tc.total_count
  FROM page_rows pr
  CROSS JOIN total_cte tc
  LEFT JOIN guru_status_cte gs ON gs.p_key = pr.p_key
  ORDER BY pr.tx_date DESC, pr.transaction_no DESC NULLS LAST, pr.p_key ASC;
END;
$$;

-- 6E. Unmapped Participants RPC (Aggregate by participant_key first, then join master ONCE)
CREATE OR REPLACE FUNCTION public.get_unmapped_participants()
RETURNS TABLE (
  participant_code text,
  participant_name text,
  garage_name text,
  transaction_count bigint
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_role text;
BEGIN
  SELECT u.portal_role INTO v_role FROM public.resolve_current_portal_user() u;
  IF v_role <> 'admin' THEN
    RAISE EXCEPTION 'Only Admins may inspect unmapped participants' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  WITH master_codes AS MATERIALIZED (
    SELECT DISTINCT TRIM(COALESCE(mm."ParticipantCode", '')) AS participant_key
    FROM public.msr_master mm
    WHERE NULLIF(TRIM(COALESCE(mm."ParticipantCode", '')), '') IS NOT NULL
  ),
  agg_participants AS (
    SELECT
      h.participant_key,
      COALESCE(MAX(NULLIF(TRIM(h."Participantname"), '')), 'Unknown Mechanic') AS participant_name,
      COALESCE(MAX(NULLIF(TRIM(h."GarageName"), '')), 'Unknown Garage') AS garage_name,
      COUNT(*)::bigint AS transaction_count
    FROM public.msr_earn_history_data h
    WHERE h.participant_key IS NOT NULL
      AND h.participant_key <> ''
    GROUP BY h.participant_key
  )
  SELECT
    ap.participant_key AS participant_code,
    ap.participant_name,
    ap.garage_name,
    ap.transaction_count
  FROM agg_participants ap
  LEFT JOIN master_codes mc ON mc.participant_key = ap.participant_key
  WHERE mc.participant_key IS NULL
  ORDER BY ap.transaction_count DESC, ap.participant_key ASC;
END;
$$;

-- 6F. Live Unique MSRs Helper RPC (for Admin/Manager/Guest filter dropdowns)
CREATE OR REPLACE FUNCTION public.get_home_available_msrs()
RETURNS TABLE (msr_name text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_role text;
  v_msr text;
BEGIN
  SELECT u.portal_role, u.resolved_msr INTO v_role, v_msr
  FROM public.resolve_current_portal_user() u;

  IF v_role = 'msr' THEN
    RETURN QUERY SELECT v_msr AS msr_name;
  ELSE
    RETURN QUERY
    SELECT DISTINCT m.msr_name
    FROM (
      SELECT
        COALESCE(
          NULLIF(UPPER(REGEXP_REPLACE(TRIM(COALESCE(mm."DSR/MSR Name", '')), E'[\\r\\n\\s]+', ' ', 'g')), ''),
          'Unassigned MSR'
        ) AS msr_name
      FROM public.msr_master mm
      WHERE NULLIF(TRIM(COALESCE(mm."ParticipantCode", '')), '') IS NOT NULL
    ) m
    WHERE m.msr_name <> 'Unassigned MSR'
    ORDER BY m.msr_name;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.resolve_current_portal_user() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public._home_msr_allowed_keys(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._home_scoped_guru_rollup(date, date, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_home_available_months() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_home_segment_summary(date, date, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_home_msr_performance(date, date, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_home_participant_details(date, date, text, text, text, integer, integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_unmapped_participants() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_home_available_msrs() FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.parse_tx_date(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_current_portal_user() TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_portal_role_safe() TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_portal_msr_safe() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_portal_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_home_available_months() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_home_segment_summary(date, date, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_home_msr_performance(date, date, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_home_participant_details(date, date, text, text, text, integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_unmapped_participants() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_home_available_msrs() TO authenticated;

NOTIFY pgrst, 'reload schema';
