-- ==============================================================================
-- MKP Group | MSR_DASHBOARD_P2 - Data Management Atomic Upload & Live Schema RPCs
-- Target: Supabase (PostgreSQL 15+)
--
-- Features:
--   1. get_table_writable_columns(p_table_name): reads real non-generated
--      columns directly from pg_attribute (excluding GENERATED ALWAYS columns).
--   2. data_upload_staging + stage_upload_batch + commit_upload_batch +
--      abort_upload_batch: stages chunks without touching live tables, then
--      deletes existing rows and inserts all staged rows in ONE single Postgres
--      transaction so any failure rolls back cleanly leaving existing data intact.
-- ==============================================================================

-- ==============================================================================
-- 0. Fix Admin / Role RLS helpers so profiles lookup matches by JWT email OR auth.uid()
--    (handles auth.users.id vs profiles.id mismatch e.g. f7b47d28-... vs 70b674d6-...
--     and mixed-case role values such as 'Admin' vs 'admin')
-- ==============================================================================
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

CREATE TABLE IF NOT EXISTS public.data_upload_staging (
  batch_id UUID NOT NULL,
  table_name TEXT NOT NULL CHECK (table_name IN ('msr_earn_history_data', 'msr_master')),
  chunk_index INTEGER NOT NULL,
  rows_json JSONB NOT NULL,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (batch_id, chunk_index)
);

ALTER TABLE public.data_upload_staging ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "data_upload_staging_admin_policy" ON public.data_upload_staging;
CREATE POLICY "data_upload_staging_admin_policy"
  ON public.data_upload_staging FOR ALL
  TO authenticated
  USING ((SELECT public.is_portal_admin()) OR (SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_portal_admin()) OR (SELECT public.is_admin()));

-- 1. Live Writable Columns Discovery (excludes dropped & generated/identity columns)
CREATE OR REPLACE FUNCTION public.get_table_writable_columns(p_table_name text)
RETURNS TABLE (
  column_name text,
  data_type text,
  is_nullable boolean
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_role text;
BEGIN
  IF NOT COALESCE(public.is_admin(), false) THEN
    SELECT u.portal_role INTO v_role FROM public.resolve_current_portal_user() u;
    IF v_role <> 'admin' THEN
      RAISE EXCEPTION 'Only Admins may inspect writable table schema' USING ERRCODE = '42501';
    END IF;
  END IF;

  IF p_table_name NOT IN ('msr_earn_history_data', 'msr_master') THEN
    RAISE EXCEPTION 'Unsupported table: %', p_table_name USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
  SELECT
    a.attname::text AS column_name,
    pg_catalog.format_type(a.atttypid, a.atttypmod)::text AS data_type,
    (NOT a.attnotnull)::boolean AS is_nullable
  FROM pg_catalog.pg_attribute a
  JOIN pg_catalog.pg_class c ON c.oid = a.attrelid
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname = p_table_name
    AND a.attnum > 0
    AND NOT a.attisdropped
    AND a.attgenerated = ''
    AND a.attidentity = ''
    AND a.attname NOT IN ('tx_date', 'segment', 'participant_key')
  ORDER BY a.attnum;
END;
$$;

-- 2. Stage Upload Chunk (Zero impact on live msr_earn_history_data / msr_master)
CREATE OR REPLACE FUNCTION public.stage_upload_batch(
  p_batch_id uuid,
  p_table_name text,
  p_chunk_index integer,
  p_rows jsonb
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_role text;
BEGIN
  IF NOT COALESCE(public.is_admin(), false) THEN
    SELECT u.portal_role INTO v_role FROM public.resolve_current_portal_user() u;
    IF v_role <> 'admin' THEN
      RAISE EXCEPTION 'Only Admins may stage data uploads' USING ERRCODE = '42501';
    END IF;
  END IF;

  IF p_table_name NOT IN ('msr_earn_history_data', 'msr_master') THEN
    RAISE EXCEPTION 'Unsupported target table: %', p_table_name USING ERRCODE = '22023';
  END IF;

  IF jsonb_typeof(p_rows) <> 'array' THEN
    RAISE EXCEPTION 'Upload chunk must be a JSON array' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.data_upload_staging (
    batch_id,
    table_name,
    chunk_index,
    rows_json,
    created_by
  )
  VALUES (
    p_batch_id,
    p_table_name,
    p_chunk_index,
    p_rows,
    auth.uid()
  )
  ON CONFLICT (batch_id, chunk_index) DO UPDATE
    SET rows_json = EXCLUDED.rows_json,
        created_at = NOW();

  RETURN jsonb_array_length(p_rows);
END;
$$;

-- 3. Atomic Single-Transaction Replace (DELETE + INSERT inside ONE transaction)
CREATE OR REPLACE FUNCTION public.commit_upload_batch(
  p_batch_id uuid,
  p_table_name text
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_role text;
  v_chunk_count integer;
  v_inserted bigint := 0;
BEGIN
  IF NOT COALESCE(public.is_admin(), false) THEN
    SELECT u.portal_role INTO v_role FROM public.resolve_current_portal_user() u;
    IF v_role <> 'admin' THEN
      RAISE EXCEPTION 'Only Admins may commit table overwrites' USING ERRCODE = '42501';
    END IF;
  END IF;

  IF p_table_name NOT IN ('msr_earn_history_data', 'msr_master') THEN
    RAISE EXCEPTION 'Unsupported target table: %', p_table_name USING ERRCODE = '22023';
  END IF;

  SELECT COUNT(*)
  INTO v_chunk_count
  FROM public.data_upload_staging s
  WHERE s.batch_id = p_batch_id
    AND s.table_name = p_table_name;

  IF v_chunk_count = 0 THEN
    RAISE EXCEPTION 'No staged rows found for batch %', p_batch_id USING ERRCODE = '22023';
  END IF;

  PERFORM set_config('statement_timeout', '120000', true);

  IF p_table_name = 'msr_earn_history_data' THEN
    DELETE FROM public.msr_earn_history_data WHERE TRUE;

    INSERT INTO public.msr_earn_history_data (
      "Transaction No",
      "TransactionDate",
      "ParticipantCode",
      "Participantname",
      "GarageName",
      "GarageId",
      "City",
      "CouponCode",
      "ProductCode",
      "ProductName",
      "RegisteredDistributorcode",
      "RegisteredDistributorname",
      "Distributorcity",
      "PointsEarned",
      "Remarks",
      "CrossSellDistributorcode",
      "CrossSellDistributorName",
      "ChildID",
      "Data Upload Date",
      "Coupon Claim Date",
      "Source"
    )
    SELECT
      r."Transaction No",
      r."TransactionDate",
      r."ParticipantCode",
      r."Participantname",
      r."GarageName",
      r."GarageId",
      r."City",
      r."CouponCode",
      r."ProductCode",
      r."ProductName",
      r."RegisteredDistributorcode",
      r."RegisteredDistributorname",
      r."Distributorcity",
      r."PointsEarned",
      r."Remarks",
      r."CrossSellDistributorcode",
      r."CrossSellDistributorName",
      r."ChildID",
      r."Data Upload Date",
      r."Coupon Claim Date",
      r."Source"
    FROM public.data_upload_staging s
    CROSS JOIN LATERAL jsonb_to_recordset(s.rows_json) AS r (
      "Transaction No" bigint,
      "TransactionDate" text,
      "ParticipantCode" text,
      "Participantname" text,
      "GarageName" text,
      "GarageId" text,
      "City" text,
      "CouponCode" text,
      "ProductCode" text,
      "ProductName" text,
      "RegisteredDistributorcode" bigint,
      "RegisteredDistributorname" text,
      "Distributorcity" text,
      "PointsEarned" bigint,
      "Remarks" text,
      "CrossSellDistributorcode" text,
      "CrossSellDistributorName" text,
      "ChildID" text,
      "Data Upload Date" text,
      "Coupon Claim Date" text,
      "Source" text
    )
    WHERE s.batch_id = p_batch_id
      AND s.table_name = p_table_name
    ORDER BY s.chunk_index;

    GET DIAGNOSTICS v_inserted = ROW_COUNT;
  ELSE
    DELETE FROM public.msr_master WHERE TRUE;

    INSERT INTO public.msr_master (
      "ParticipantCode",
      "DSR/MSR Name",
      "MECHANIC NAME",
      "MECHANIC GARAGE NAME"
    )
    SELECT
      r."ParticipantCode",
      r."DSR/MSR Name",
      r."MECHANIC NAME",
      r."MECHANIC GARAGE NAME"
    FROM public.data_upload_staging s
    CROSS JOIN LATERAL jsonb_to_recordset(s.rows_json) AS r (
      "ParticipantCode" text,
      "DSR/MSR Name" text,
      "MECHANIC NAME" text,
      "MECHANIC GARAGE NAME" text
    )
    WHERE s.batch_id = p_batch_id
      AND s.table_name = p_table_name
    ORDER BY s.chunk_index;

    GET DIAGNOSTICS v_inserted = ROW_COUNT;
  END IF;

  DELETE FROM public.data_upload_staging
  WHERE batch_id = p_batch_id
     OR created_at < NOW() - INTERVAL '1 day';

  RETURN v_inserted;
END;
$$;

-- 4. Safe Staging Cleanup on Abort
CREATE OR REPLACE FUNCTION public.abort_upload_batch(p_batch_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_role text;
BEGIN
  IF NOT COALESCE(public.is_admin(), false) THEN
    SELECT u.portal_role INTO v_role FROM public.resolve_current_portal_user() u;
    IF v_role <> 'admin' THEN
      RETURN;
    END IF;
  END IF;

  DELETE FROM public.data_upload_staging
  WHERE batch_id = p_batch_id
     OR created_at < NOW() - INTERVAL '1 day';
END;
$$;

REVOKE ALL ON FUNCTION public.get_table_writable_columns(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.stage_upload_batch(uuid, text, integer, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.commit_upload_batch(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.abort_upload_batch(uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.get_table_writable_columns(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.stage_upload_batch(uuid, text, integer, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.commit_upload_batch(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.abort_upload_batch(uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
