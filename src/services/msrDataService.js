import { supabase, TABLES, isSupabaseConfigured } from './supabaseClient'

/**
 * MKP Group | MSR_DASHBOARD_P2 Data Service
 * 
 * Handles querying, aggregation, filtering, and caching for MSR reports,
 * transaction ledgers, targets, and executive performance metrics.
 * Provides resilient mock fallback so the application works seamlessly
 * out of the box during deployment and offline reviews.
 */

// Rich initial mock dataset for MSR domain
const MOCK_MONTHLY_REPORTS = [
  {
    id: 'msr-rep-001',
    report_month: '2026-11-01',
    division: 'SLCV',
    region: 'West Region (Maharashtra & Goa)',
    sales_rep_name: 'Amit Shinde (MSR Lead)',
    sales_rep_id: 'ac507d15-03ac-487f-b089-1e51241594f8',
    monthly_target: 4500000,
    actual_sales: 4890250,
    variance_amount: 390250,
    achievement_pct: 108.67,
    total_orders: 142,
    active_dealers: 28,
    gross_margin_pct: 16.4,
    status: 'approved',
    notes: 'Surpassed SLCV monthly target via Pune & Mumbai transport hub expansion.',
  },
  {
    id: 'msr-rep-002',
    report_month: '2026-11-01',
    division: 'MHCV',
    region: 'West Region (Maharashtra & Goa)',
    sales_rep_name: 'Vikram Joshi',
    sales_rep_id: 'rep-vikram-02',
    monthly_target: 8500000,
    actual_sales: 7920000,
    variance_amount: -580000,
    achievement_pct: 93.18,
    total_orders: 88,
    active_dealers: 19,
    gross_margin_pct: 14.8,
    status: 'submitted',
    notes: 'Fleet delivery delay for 3 prime chassis accounted for remaining variance.',
  },
  {
    id: 'msr-rep-003',
    report_month: '2026-11-01',
    division: 'Spares',
    region: 'North Region (Delhi NCR & Punjab)',
    sales_rep_name: 'Ravi Ahuja (DSR)',
    sales_rep_id: 'bd128f72-91ca-4e2b-b6d4-8c763e0231aa',
    monthly_target: 3200000,
    actual_sales: 3450000,
    variance_amount: 250000,
    achievement_pct: 107.81,
    total_orders: 310,
    active_dealers: 64,
    gross_margin_pct: 19.2,
    status: 'approved',
    notes: 'High demand in OE replacement clutch and brake assemblies.',
  },
  {
    id: 'msr-rep-004',
    report_month: '2026-11-01',
    division: 'Lubricants',
    region: 'South Region (Karnataka & Tamil Nadu)',
    sales_rep_name: 'Karthik Raman',
    sales_rep_id: 'rep-karthik-04',
    monthly_target: 2800000,
    actual_sales: 2420000,
    variance_amount: -380000,
    achievement_pct: 86.43,
    total_orders: 195,
    active_dealers: 42,
    gross_margin_pct: 13.5,
    status: 'under_review',
    notes: 'Monsoon transition affected bulk drum orders in regional depots.',
  },
  {
    id: 'msr-rep-005',
    report_month: '2026-11-01',
    division: 'Tires',
    region: 'Central Region (Madhya Pradesh)',
    sales_rep_name: 'Sunil Chouhan',
    sales_rep_id: 'rep-sunil-05',
    monthly_target: 3800000,
    actual_sales: 4015000,
    variance_amount: 215000,
    achievement_pct: 105.66,
    total_orders: 112,
    active_dealers: 24,
    gross_margin_pct: 15.1,
    status: 'approved',
    notes: 'National highway corridor logistics fleets ordered bulk radial tires.',
  },
]

const MOCK_SALES_TRANSACTIONS = [
  {
    id: 'tx-001',
    invoice_number: 'INV-2026-9801',
    invoice_date: '2026-11-20',
    customer_code: 'DLR-MUM-104',
    customer_name: 'Navi Mumbai Commercial Motors Ltd',
    dealer_code: 'MKP-D-441',
    division: 'SLCV',
    region: 'West',
    part_number: 'MKP-CHASSIS-410',
    part_description: 'Ace Tipper Subframe Assembly 4x2',
    quantity: 4,
    unit_price: 385000,
    discount_pct: 4.5,
    taxable_amount: 1470700,
    tax_amount: 264726,
    invoice_amount: 1735426,
    sales_rep_name: 'Amit Shinde (MSR Lead)',
    created_at: '2026-11-20T10:14:00Z',
  },
  {
    id: 'tx-002',
    invoice_number: 'INV-2026-9802',
    invoice_date: '2026-11-20',
    customer_code: 'DLR-PUN-089',
    customer_name: 'Deccan Heavy Logistics Spares',
    dealer_code: 'MKP-D-312',
    division: 'MHCV',
    region: 'West',
    part_number: 'MKP-ENG-HD6',
    part_description: 'Turbocharged Diesel Powerpack 6-Cyl',
    quantity: 2,
    unit_price: 680000,
    discount_pct: 6.0,
    taxable_amount: 1278400,
    tax_amount: 230112,
    invoice_amount: 1508512,
    sales_rep_name: 'Vikram Joshi',
    created_at: '2026-11-20T11:45:00Z',
  },
  {
    id: 'tx-003',
    invoice_number: 'INV-2026-9803',
    invoice_date: '2026-11-19',
    customer_code: 'WKP-DEL-203',
    customer_name: 'Guru Auto Service Hub - Azadpur',
    dealer_code: 'MKP-D-801',
    division: 'Spares',
    region: 'North',
    part_number: 'MKP-BRK-DISC9',
    part_description: 'Heavy Commercial Brake Caliper Set',
    quantity: 35,
    unit_price: 4200,
    discount_pct: 8.0,
    taxable_amount: 135240,
    tax_amount: 24343,
    invoice_amount: 159583,
    sales_rep_name: 'Ravi Ahuja (DSR)',
    created_at: '2026-11-19T14:22:00Z',
  },
  {
    id: 'tx-004',
    invoice_number: 'INV-2026-9804',
    invoice_date: '2026-11-18',
    customer_code: 'DLR-BLR-045',
    customer_name: 'Karnataka Highway Fleet Spares',
    dealer_code: 'MKP-D-619',
    division: 'Lubricants',
    region: 'South',
    part_number: 'LUB-15W40-DRUM',
    part_description: 'MKP Syn-Guard 15W-40 CI-4 210L Drum',
    quantity: 12,
    unit_price: 36500,
    discount_pct: 5.0,
    taxable_amount: 416100,
    tax_amount: 74898,
    invoice_amount: 490998,
    sales_rep_name: 'Karthik Raman',
    created_at: '2026-11-18T16:30:00Z',
  },
  {
    id: 'tx-005',
    invoice_number: 'INV-2026-9805',
    invoice_date: '2026-11-18',
    customer_code: 'DLR-IND-012',
    customer_name: 'Malwa Express Logistics Indore',
    dealer_code: 'MKP-D-119',
    division: 'Tires',
    region: 'Central',
    part_number: 'TIR-295-80R225',
    part_description: 'Steel Radial All-Position 295/80R22.5',
    quantity: 24,
    unit_price: 24800,
    discount_pct: 7.0,
    taxable_amount: 553536,
    tax_amount: 99636,
    invoice_amount: 653172,
    sales_rep_name: 'Sunil Chouhan',
    created_at: '2026-11-18T17:10:00Z',
  },
]

/**
 * Fetch MSR Monthly Summary Reports
 */
export async function fetchMSRMonthlyReports(filters = {}) {
  try {
    let query = supabase
      .from(TABLES.MSR_MONTHLY_REPORTS)
      .select('*')
      .order('actual_sales', { ascending: false })

    if (filters.division && filters.division !== 'ALL') {
      query = query.eq('division', filters.division)
    }
    if (filters.salesRepId) {
      query = query.eq('sales_rep_id', filters.salesRepId)
    }

    const { data, error } = await query

    if (error || !data || data.length === 0) {
      // Gracefully filter mock reports
      let filtered = [...MOCK_MONTHLY_REPORTS]
      if (filters.division && filters.division !== 'ALL') {
        filtered = filtered.filter(item => item.division === filters.division)
      }
      return filtered
    }

    return data
  } catch (err) {
    console.warn('[msrDataService] Error fetching reports, using mock:', err.message)
    return MOCK_MONTHLY_REPORTS
  }
}

/**
 * Fetch granular Sales Transactions
 */
export async function fetchMSRTransactions(limit = 100, filters = {}) {
  try {
    let query = supabase
      .from(TABLES.MSR_SALES_TRANSACTIONS)
      .select('*')
      .order('invoice_date', { ascending: false })
      .limit(limit)

    if (filters.division && filters.division !== 'ALL') {
      query = query.eq('division', filters.division)
    }

    const { data, error } = await query

    if (error || !data || data.length === 0) {
      return MOCK_SALES_TRANSACTIONS
    }

    return data
  } catch (err) {
    console.warn('[msrDataService] Error fetching transactions, using mock:', err.message)
    return MOCK_SALES_TRANSACTIONS
  }
}

/**
 * Calculate Executive KPI Cards Summary
 */
export async function getExecutiveKPISummary(reports = null) {
  const activeReports = reports || (await fetchMSRMonthlyReports())

  const totalTarget = activeReports.reduce((acc, curr) => acc + Number(curr.monthly_target || 0), 0)
  const totalActual = activeReports.reduce((acc, curr) => acc + Number(curr.actual_sales || 0), 0)
  const totalVariance = totalActual - totalTarget
  const achievementPct = totalTarget > 0 ? (totalActual / totalTarget) * 100 : 0
  const totalOrders = activeReports.reduce((acc, curr) => acc + Number(curr.total_orders || 0), 0)
  const totalDealers = activeReports.reduce((acc, curr) => acc + Number(curr.active_dealers || 0), 0)
  const avgMargin = activeReports.length > 0
    ? activeReports.reduce((acc, curr) => acc + Number(curr.gross_margin_pct || 0), 0) / activeReports.length
    : 0

  return {
    totalTarget,
    totalActual,
    totalVariance,
    achievementPct: Number(achievementPct.toFixed(2)),
    totalOrders,
    totalDealers,
    avgMargin: Number(avgMargin.toFixed(2)),
    reportsCount: activeReports.length,
  }
}
