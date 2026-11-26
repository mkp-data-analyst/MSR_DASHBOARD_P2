-- ==============================================================================
-- MKP Group | MSR_DASHBOARD_P2 - Staged Batched Upload for msr_earn_history_data
-- Target: Supabase (PostgreSQL 15+)
--
-- Non-destructive & safe to re-run:
--   1. Creates public.msr_earn_history_staging (exact 21 data columns, NO
--      generated columns, NO indexes) with Admin-only RLS using (SELECT public.is_admin()).
--   2. public.clear_earn_history_staging(): Admin check first, then TRUNCATE staging.
--   3. public.commit_earn_history_upload(...): Admin check first, verifies staging
--      non-empty, then inside ONE atomic transaction temporarily drops & recreates
--      secondary indexes on msr_earn_history_data, TRUNCATEs live table, runs
--      INSERT ... SELECT from staging, TRUNCATEs staging, computes live min/max
--      TransactionDate range, and updates public.upload_metadata.
--   4. public.get_table_live_metadata(p_table_name): returns live row count,
--      column count, size, last uploaded timestamp, and min/max dates directly
--      from the live table + upload_metadata.
-- ==============================================================================

-- Ensure is_admin() matches live profiles cleanly by JWT email OR auth.uid(), case-insensitive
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

-- 1. Staging table matching the exact 21 writable columns of msr_earn_history_data
--    (no generated columns, no indexes for maximum chunk insert throughput)
CREATE TABLE IF NOT EXISTS public.msr_earn_history_staging (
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
);

ALTER TABLE public.msr_earn_history_staging ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "msr_earn_history_staging_admin_policy" ON public.msr_earn_history_staging;
CREATE POLICY "msr_earn_history_staging_admin_policy"
  ON public.msr_earn_history_staging FOR ALL
  TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

REVOKE ALL ON TABLE public.msr_earn_history_staging FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.msr_earn_history_staging TO authenticated;

-- 2. RPC: clear_earn_history_staging()
CREATE OR REPLACE FUNCTION public.clear_earn_history_staging()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT COALESCE(public.is_admin(), false) THEN
    RAISE EXCEPTION 'Only Admins may clear earn history staging' USING ERRCODE = '42501';
  END IF;

  TRUNCATE TABLE public.msr_earn_history_staging;
END;
$$;

-- 3. RPC: commit_earn_history_upload()
--    Drops & recreates non-constraint secondary indexes inside the same transaction
--    so bulk insert + bottom-up index build completes well within statement limits.
CREATE OR REPLACE FUNCTION public.commit_earn_history_upload(
  p_col_count integer DEFAULT NULL,
  p_file_size_bytes bigint DEFAULT NULL
)
RETURNS TABLE (
  inserted_rows bigint,
  min_date text,
  max_date text,
  committed_at timestamptz,
  commit_ms numeric
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
SET statement_timeout = '120s'
SET maintenance_work_mem = '64MB'
AS $$
DECLARE
  v_t0 timestamptz := clock_timestamp();
  v_staged_count bigint := 0;
  v_inserted bigint := 0;
  v_min_date text;
  v_max_date text;
  v_now timestamptz := NOW();
  v_col_count integer;
  v_saved_size bigint;
  v_idx_names text[];
  v_idx_defs text[];
  v_i integer;
BEGIN
  -- Admin check first
  IF NOT COALESCE(public.is_admin(), false) THEN
    RAISE EXCEPTION 'Only Admins may commit earn history uploads' USING ERRCODE = '42501';
  END IF;

  -- Verify staging table is not empty
  SELECT COUNT(*) INTO v_staged_count
  FROM public.msr_earn_history_staging;

  IF COALESCE(v_staged_count, 0) = 0 THEN
    RAISE EXCEPTION 'Staging table public.msr_earn_history_staging is empty. Live table was not modified.' USING ERRCODE = '22023';
  END IF;

  -- Capture non-constraint secondary indexes and drop temporarily inside this transaction
  SELECT
    COALESCE(array_agg(format('%I.%I', n.nspname, idx.relname) ORDER BY idx.relname), ARRAY[]::text[]),
    COALESCE(array_agg(pg_catalog.pg_get_indexdef(i.indexrelid) ORDER BY idx.relname), ARRAY[]::text[])
  INTO v_idx_names, v_idx_defs
  FROM pg_catalog.pg_index i
  JOIN pg_catalog.pg_class tbl ON tbl.oid = i.indrelid
  JOIN pg_catalog.pg_namespace n ON n.oid = tbl.relnamespace
  JOIN pg_catalog.pg_class idx ON idx.oid = i.indexrelid
  WHERE n.nspname = 'public'
    AND tbl.relname = 'msr_earn_history_data'
    AND i.indisvalid
    AND NOT i.indisprimary
    AND NOT EXISTS (
      SELECT 1 FROM pg_catalog.pg_constraint con WHERE con.conindid = idx.oid
    );

  FOR v_i IN 1..COALESCE(array_length(v_idx_names, 1), 0) LOOP
    EXECUTE 'DROP INDEX IF EXISTS ' || v_idx_names[v_i];
  END LOOP;

  -- Atomic TRUNCATE + typed INSERT ... SELECT from staging
  TRUNCATE TABLE public.msr_earn_history_data;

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
    s."Transaction No",
    s."TransactionDate",
    s."ParticipantCode",
    s."Participantname",
    s."GarageName",
    s."GarageId",
    s."City",
    s."CouponCode",
    s."ProductCode",
    s."ProductName",
    s."RegisteredDistributorcode",
    s."RegisteredDistributorname",
    s."Distributorcity",
    s."PointsEarned",
    s."Remarks",
    s."CrossSellDistributorcode",
    s."CrossSellDistributorName",
    s."ChildID",
    s."Data Upload Date",
    s."Coupon Claim Date",
    s."Source"
  FROM public.msr_earn_history_staging s;

  GET DIAGNOSTICS v_inserted = ROW_COUNT;

  -- Recreate secondary indexes using bottom-up bulk sort inside the same transaction
  FOR v_i IN 1..COALESCE(array_length(v_idx_defs, 1), 0) LOOP
    EXECUTE v_idx_defs[v_i];
  END LOOP;

  -- Clear staging table after successful insert
  TRUNCATE TABLE public.msr_earn_history_staging;

  -- Read live date range using stored tx_date index (fallback parse_tx_date only if null)
  SELECT
    to_char(MIN(h.tx_date), 'DD-MM-YYYY'),
    to_char(MAX(h.tx_date), 'DD-MM-YYYY')
  INTO v_min_date, v_max_date
  FROM public.msr_earn_history_data h
  WHERE h.tx_date IS NOT NULL;

  IF v_min_date IS NULL THEN
    SELECT
      to_char(MIN(public.parse_tx_date(h."TransactionDate")), 'DD-MM-YYYY'),
      to_char(MAX(public.parse_tx_date(h."TransactionDate")), 'DD-MM-YYYY')
    INTO v_min_date, v_max_date
    FROM public.msr_earn_history_data h;
  END IF;

  SELECT COUNT(*)::integer
  INTO v_col_count
  FROM pg_catalog.pg_attribute a
  JOIN pg_catalog.pg_class c ON c.oid = a.attrelid
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname = 'msr_earn_history_data'
    AND a.attnum > 0
    AND NOT a.attisdropped
    AND a.attgenerated = ''
    AND a.attidentity = ''
    AND a.attname NOT IN ('tx_date', 'segment', 'participant_key');

  v_saved_size := COALESCE(NULLIF(p_file_size_bytes, 0), 0);

  INSERT INTO public.upload_metadata (
    table_name,
    row_count,
    col_count,
    file_size_bytes,
    min_date,
    max_date,
    last_uploaded_at,
    uploaded_by,
    uploaded_by_email
  )
  VALUES (
    'msr_earn_history_data',
    v_inserted,
    COALESCE(NULLIF(p_col_count, 0), v_col_count, 21),
    v_saved_size,
    v_min_date,
    v_max_date,
    v_now,
    auth.uid(),
    NULLIF(TRIM(COALESCE(auth.jwt() ->> 'email', '')), '')
  )
  ON CONFLICT (table_name) DO UPDATE
    SET row_count = EXCLUDED.row_count,
        col_count = EXCLUDED.col_count,
        file_size_bytes = CASE
          WHEN EXCLUDED.file_size_bytes > 0 THEN EXCLUDED.file_size_bytes
          ELSE public.upload_metadata.file_size_bytes
        END,
        min_date = EXCLUDED.min_date,
        max_date = EXCLUDED.max_date,
        last_uploaded_at = EXCLUDED.last_uploaded_at,
        uploaded_by = EXCLUDED.uploaded_by,
        uploaded_by_email = EXCLUDED.uploaded_by_email;

  RETURN QUERY
  SELECT
    v_inserted,
    v_min_date,
    v_max_date,
    v_now,
    ROUND(EXTRACT(EPOCH FROM (clock_timestamp() - v_t0)) * 1000.0, 2);
END;
$$;

-- 4. RPC: Live Table Metadata Reader (always reads live table row count + date range)
CREATE OR REPLACE FUNCTION public.get_table_live_metadata(p_table_name text)
RETURNS TABLE (
  row_count bigint,
  col_count integer,
  file_size_bytes bigint,
  min_date text,
  max_date text,
  last_uploaded_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_row_count bigint := 0;
  v_col_count integer := 0;
  v_min_date text := NULL;
  v_max_date text := NULL;
  v_meta_size bigint := 0;
  v_meta_ts timestamptz := NULL;
BEGIN
  IF COALESCE(public.current_user_role(), '') NOT IN ('admin', 'manager', 'msr', 'guest') THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF p_table_name NOT IN ('msr_earn_history_data', 'msr_master') THEN
    RAISE EXCEPTION 'Unsupported table: %', p_table_name USING ERRCODE = '22023';
  END IF;

  SELECT COUNT(*)::integer
  INTO v_col_count
  FROM pg_catalog.pg_attribute a
  JOIN pg_catalog.pg_class c ON c.oid = a.attrelid
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname = p_table_name
    AND a.attnum > 0
    AND NOT a.attisdropped
    AND a.attgenerated = ''
    AND a.attidentity = ''
    AND a.attname NOT IN ('tx_date', 'segment', 'participant_key');

  SELECT um.file_size_bytes, um.last_uploaded_at
  INTO v_meta_size, v_meta_ts
  FROM public.upload_metadata um
  WHERE um.table_name = p_table_name;

  IF p_table_name = 'msr_earn_history_data' THEN
    SELECT COUNT(*)::bigint INTO v_row_count FROM public.msr_earn_history_data;
    SELECT
      to_char(MIN(h.tx_date), 'DD-MM-YYYY'),
      to_char(MAX(h.tx_date), 'DD-MM-YYYY')
    INTO v_min_date, v_max_date
    FROM public.msr_earn_history_data h
    WHERE h.tx_date IS NOT NULL;
  ELSE
    SELECT COUNT(*)::bigint INTO v_row_count FROM public.msr_master;
  END IF;

  RETURN QUERY
  SELECT
    v_row_count,
    COALESCE(v_col_count, CASE WHEN p_table_name = 'msr_earn_history_data' THEN 21 ELSE 4 END),
    COALESCE(NULLIF(v_meta_size, 0), pg_catalog.pg_total_relation_size(format('public.%I', p_table_name)::regclass)),
    v_min_date,
    v_max_date,
    v_meta_ts;
END;
$$;

REVOKE ALL ON FUNCTION public.clear_earn_history_staging() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.commit_earn_history_upload(integer, bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_table_live_metadata(text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.clear_earn_history_staging() TO authenticated;
GRANT EXECUTE ON FUNCTION public.commit_earn_history_upload(integer, bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_table_live_metadata(text) TO authenticated;

NOTIFY pgrst, 'reload schema';
