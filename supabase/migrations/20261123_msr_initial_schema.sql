-- ==============================================================================
-- MKP Group | MSR_DASHBOARD_P2 Initial Schema & Row-Level Security (RLS)
-- Target: Supabase (PostgreSQL 15+)
-- Roles Supported: 'admin', 'manager', 'sales_rep', 'dsr'
-- ==============================================================================

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. USER PROFILES TABLE
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT NOT NULL UNIQUE,
    display_name TEXT,
    role TEXT NOT NULL CHECK (role IN ('admin', 'manager', 'sales_rep', 'dsr')) DEFAULT 'sales_rep',
    department TEXT DEFAULT 'Automotive Distribution',
    region TEXT DEFAULT 'West',
    phone TEXT,
    avatar_url TEXT,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Index for role lookup performance
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);

-- 3. MSR MONTHLY REPORTS TABLE
-- Tracks aggregated Monthly Sales Reports (MSR) across divisions & representatives
CREATE TABLE IF NOT EXISTS public.msr_monthly_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    report_month DATE NOT NULL, -- e.g. 2026-11-01
    division TEXT NOT NULL CHECK (division IN ('SLCV', 'MHCV', 'Spares', 'Lubricants', 'Tires', 'Accessories', 'General')),
    region TEXT NOT NULL,
    state TEXT,
    sales_rep_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    sales_rep_name TEXT NOT NULL,
    monthly_target NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    actual_sales NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    variance_amount NUMERIC(14, 2) GENERATED ALWAYS AS (actual_sales - monthly_target) STORED,
    achievement_pct NUMERIC(6, 2) GENERATED ALWAYS AS (
        CASE WHEN monthly_target > 0 THEN ROUND((actual_sales / monthly_target) * 100, 2) ELSE 0.00 END
    ) STORED,
    total_orders INTEGER NOT NULL DEFAULT 0,
    active_dealers INTEGER NOT NULL DEFAULT 0,
    gross_margin_pct NUMERIC(5, 2) DEFAULT 0.00,
    status TEXT NOT NULL CHECK (status IN ('draft', 'submitted', 'under_review', 'approved', 'rejected')) DEFAULT 'submitted',
    notes TEXT,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_msr_reports_month ON public.msr_monthly_reports(report_month);
CREATE INDEX IF NOT EXISTS idx_msr_reports_division ON public.msr_monthly_reports(division);
CREATE INDEX IF NOT EXISTS idx_msr_reports_rep ON public.msr_monthly_reports(sales_rep_id);

-- 4. MSR SALES TRANSACTIONS (Granular Ingestion Ledger)
-- High-throughput line-item ledger populated via Excel/CSV chunked upserts
CREATE TABLE IF NOT EXISTS public.msr_sales_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_number VARCHAR(100) NOT NULL,
    invoice_date DATE NOT NULL,
    customer_code VARCHAR(100) NOT NULL,
    customer_name VARCHAR(255) NOT NULL,
    customer_type VARCHAR(50) DEFAULT 'Dealer',
    dealer_code VARCHAR(100),
    division VARCHAR(50) NOT NULL,
    region VARCHAR(100) NOT NULL,
    city VARCHAR(100),
    part_number VARCHAR(100),
    part_description TEXT,
    quantity NUMERIC(12, 2) DEFAULT 1,
    unit_price NUMERIC(14, 2) DEFAULT 0.00,
    discount_pct NUMERIC(5, 2) DEFAULT 0.00,
    taxable_amount NUMERIC(14, 2) DEFAULT 0.00,
    tax_amount NUMERIC(14, 2) DEFAULT 0.00,
    invoice_amount NUMERIC(14, 2) NOT NULL,
    margin_amount NUMERIC(14, 2) DEFAULT 0.00,
    sales_rep_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    sales_rep_name VARCHAR(255),
    source_filename VARCHAR(255),
    batch_import_id UUID,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_msr_trans_inv_part ON public.msr_sales_transactions(invoice_number, COALESCE(part_number, 'HEADER'));
CREATE INDEX IF NOT EXISTS idx_msr_trans_date ON public.msr_sales_transactions(invoice_date);
CREATE INDEX IF NOT EXISTS idx_msr_trans_division ON public.msr_sales_transactions(division);
CREATE INDEX IF NOT EXISTS idx_msr_trans_customer ON public.msr_sales_transactions(customer_code);

-- 5. MSR TARGETS & SCHEMES TABLE
CREATE TABLE IF NOT EXISTS public.msr_targets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    fiscal_year VARCHAR(20) NOT NULL DEFAULT '2026-27',
    target_month DATE NOT NULL,
    division VARCHAR(50) NOT NULL,
    region VARCHAR(100) NOT NULL,
    sales_rep_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    target_revenue NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    target_volume INTEGER DEFAULT 0,
    min_margin_pct NUMERIC(5, 2) DEFAULT 12.00,
    assigned_by UUID REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 6. AUDIT & INGESTION LOGS
CREATE TABLE IF NOT EXISTS public.msr_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    action TEXT NOT NULL,
    entity_name TEXT NOT NULL,
    entity_id TEXT,
    performed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- ==============================================================================
-- 7. SECURITY HELPER FUNCTIONS
-- ==============================================================================

-- Safely retrieve current authenticated user's role
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid() LIMIT 1;
$$;

-- Safely check if current user is admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT COALESCE((SELECT role = 'admin' FROM public.profiles WHERE id = auth.uid()), false);
$$;

-- Safely check if current user is manager or admin
CREATE OR REPLACE FUNCTION public.is_manager_or_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT COALESCE((SELECT role IN ('admin', 'manager') FROM public.profiles WHERE id = auth.uid()), false);
$$;

-- Automatically create profile on Supabase auth.users signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    INSERT INTO public.profiles (id, email, display_name, role)
    VALUES (
        NEW.id,
        NEW.email,
        COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
        COALESCE(NEW.raw_user_meta_data->>'role', 'sales_rep')
    )
    ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email,
        display_name = COALESCE(EXCLUDED.display_name, profiles.display_name);
    RETURN NEW;
END;
$$;

-- Trigger on auth.users
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ==============================================================================
-- 8. ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.msr_monthly_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.msr_sales_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.msr_targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.msr_audit_logs ENABLE ROW LEVEL SECURITY;

-- 8.1 PROFILES POLICIES
-- Anyone authenticated can view profiles (for assigning targets, showing reps)
CREATE POLICY "Profiles viewable by authenticated users"
    ON public.profiles FOR SELECT
    TO authenticated
    USING (true);

-- Users can update their own profile
CREATE POLICY "Users can update own profile"
    ON public.profiles FOR UPDATE
    TO authenticated
    USING (id = auth.uid())
    WITH CHECK (id = auth.uid());

-- Admins can update any profile (including changing roles)
CREATE POLICY "Admins full management on profiles"
    ON public.profiles FOR ALL
    TO authenticated
    USING (public.is_admin());

-- 8.2 MSR_MONTHLY_REPORTS POLICIES
-- Admins have full access
CREATE POLICY "Admins full access to msr_monthly_reports"
    ON public.msr_monthly_reports FOR ALL
    TO authenticated
    USING (public.is_admin());

-- Managers can view all reports, insert, and update
CREATE POLICY "Managers can view all and manage reports"
    ON public.msr_monthly_reports FOR ALL
    TO authenticated
    USING (public.is_manager_or_admin());

-- Sales Rep / DSR can view their own reports or submitted reports
CREATE POLICY "Reps can view own reports"
    ON public.msr_monthly_reports FOR SELECT
    TO authenticated
    USING (
        sales_rep_id = auth.uid() 
        OR created_by = auth.uid() 
        OR public.is_manager_or_admin()
    );

CREATE POLICY "Reps can create new draft or submitted reports"
    ON public.msr_monthly_reports FOR INSERT
    TO authenticated
    WITH CHECK (
        sales_rep_id = auth.uid() 
        OR created_by = auth.uid() 
        OR public.is_manager_or_admin()
    );

-- 8.3 MSR_SALES_TRANSACTIONS POLICIES
CREATE POLICY "Admins full access to transactions"
    ON public.msr_sales_transactions FOR ALL
    TO authenticated
    USING (public.is_admin());

CREATE POLICY "Managers can view all transactions and insert"
    ON public.msr_sales_transactions FOR ALL
    TO authenticated
    USING (public.is_manager_or_admin());

CREATE POLICY "Sales reps can view their own division/region transactions"
    ON public.msr_sales_transactions FOR SELECT
    TO authenticated
    USING (
        sales_rep_id = auth.uid() 
        OR public.is_manager_or_admin()
    );

CREATE POLICY "Sales reps and managers can insert transactions via Excel import"
    ON public.msr_sales_transactions FOR INSERT
    TO authenticated
    WITH CHECK (
        sales_rep_id = auth.uid() 
        OR public.is_manager_or_admin()
    );

-- 8.4 MSR_TARGETS POLICIES
CREATE POLICY "Targets viewable by authenticated users"
    ON public.msr_targets FOR SELECT
    TO authenticated
    USING (
        sales_rep_id = auth.uid() 
        OR public.is_manager_or_admin()
    );

CREATE POLICY "Managers and Admins can create and edit targets"
    ON public.msr_targets FOR ALL
    TO authenticated
    USING (public.is_manager_or_admin());

-- 8.5 AUDIT LOGS POLICIES
CREATE POLICY "Audit logs insertable by all authenticated"
    ON public.msr_audit_logs FOR INSERT
    TO authenticated
    WITH CHECK (true);

CREATE POLICY "Audit logs viewable by managers and admins"
    ON public.msr_audit_logs FOR SELECT
    TO authenticated
    USING (public.is_manager_or_admin());

-- ==============================================================================
-- 9. REALTIME PUBLICATION CONFIGURATION
-- Enable real-time change stream for live dashboard subscribers
-- ==============================================================================
ALTER PUBLICATION supabase_realtime ADD TABLE public.msr_monthly_reports;
ALTER PUBLICATION supabase_realtime ADD TABLE public.msr_sales_transactions;
ALTER PUBLICATION supabase_realtime ADD TABLE public.msr_targets;
