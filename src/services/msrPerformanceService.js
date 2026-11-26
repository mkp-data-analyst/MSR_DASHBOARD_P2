/**
 * MSR Performance Dashboard & Reporting Service
 *
 * All heavy aggregation, segment classification, date parsing, Active Guru rules,
 * role resolution, and pagination run server-side in PostgreSQL via Supabase RPCs.
 * Never swallows database errors and never uses client-side full-table calculations.
 */

import { supabase } from './supabaseClient.js'

export const SEGMENTS = {
  PG_PART: 'PG PART',
  PG6: 'PG6',
  TMGO: 'TMGO',
}

export const SEGMENT_CONFIGS = [
  {
    id: SEGMENTS.PG_PART,
    label: 'PG PART (PG1–PG5)',
    description: "Source = 'Mobile' & CrossSellDistributorName <> 'BIW'",
    badgeColor: 'bg-amber-50 text-amber-900 border-amber-300',
    accentColor: '#f59e0b',
  },
  {
    id: SEGMENTS.PG6,
    label: 'PG6',
    description: "Source = 'Mobile' & CrossSellDistributorName = 'BIW' & ProductCode not 'TMGO*'",
    badgeColor: 'bg-orange-50 text-orange-900 border-orange-300',
    accentColor: '#ea580c',
  },
  {
    id: SEGMENTS.TMGO,
    label: 'TMGO',
    description: "Source = 'Mobile' & CrossSellDistributorName = 'BIW' & ProductCode 'TMGO*'",
    badgeColor: 'bg-yellow-50 text-yellow-900 border-yellow-300',
    accentColor: '#d97706',
  },
]

export const DEFAULT_BENCHMARK_TARGETS = {
  [SEGMENTS.PG_PART]: {
    transactionTarget: 10,
    activationTarget: 5,
    pointConsumptionTarget: 1000,
  },
  [SEGMENTS.PG6]: {
    transactionTarget: 5,
    activationTarget: 3,
    pointConsumptionTarget: 500,
  },
  [SEGMENTS.TMGO]: {
    transactionTarget: 5,
    activationTarget: 3,
    pointConsumptionTarget: 500,
  },
}

/**
 * Pure String Date Formatters (Never pass DD-MM-YYYY strings to new Date())
 */
export function formatISODateToDDMMYYYY(isoDate) {
  if (!isoDate) return ''
  const parts = String(isoDate).trim().split('-')
  if (parts.length === 3 && parts[0].length === 4) {
    return `${parts[2].padStart(2, '0')}-${parts[1].padStart(2, '0')}-${parts[0]}`
  }
  return String(isoDate)
}

export function formatDDMMYYYYToISO(ddmmyyyy) {
  if (!ddmmyyyy) return ''
  const parts = String(ddmmyyyy).trim().split('-')
  if (parts.length === 3 && parts[2].length === 4) {
    return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`
  }
  if (parts.length === 3 && parts[0].length === 4) {
    return String(ddmmyyyy).trim()
  }
  return ''
}

export function getTodayISODate() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function getCurrentCalendarMonthKey() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  return `${y}-${m}`
}

function formatSupabaseError(context, error) {
  if (!error) return 'Unknown database error'
  const msg = error.message || String(error)
  if (
    error.code === 'PGRST202' ||
    msg.includes('Could not find the function') ||
    msg.includes('schema cache')
  ) {
    return `Required database function or table is not yet initialized in Supabase (${msg}). Please apply the Home MSR SQL migration in the Supabase SQL Editor.`
  }
  console.error(`[msrPerformanceService] ${context}:`, error)
  return msg
}

/**
 * 1. Fetch distinct months present in public.msr_earn_history_data (role-scoped server-side)
 */
export async function fetchAvailableMonths() {
  const { data, error } = await supabase.rpc('get_home_available_months')
  if (error) {
    throw new Error(formatSupabaseError('fetchAvailableMonths', error))
  }
  return (data || []).map((row) => ({
    monthKey: row.month_key,
    monthLabel: row.month_label,
    startDate: row.start_date,
    endDate: row.end_date,
    rowCount: Number(row.row_count || 0),
  }))
}

/**
 * 2. Fetch available MSRs visible to the logged-in user (server-enforced)
 */
export async function fetchAvailableMSRs() {
  const { data, error } = await supabase.rpc('get_home_available_msrs')
  if (error) {
    throw new Error(formatSupabaseError('fetchAvailableMSRs', error))
  }
  return (data || []).map((r) => r.msr_name).filter(Boolean)
}

/**
 * 3. Fetch unique MSR names from msr_master (used by Data Management modals)
 */
export async function getUniqueMSRNames() {
  try {
    return await fetchAvailableMSRs()
  } catch (err) {
    console.warn('[msrPerformanceService] get_home_available_msrs fallback to paginated msr_master:', err.message)
    const all = []
    const pageSize = 1000
    for (let page = 0; ; page++) {
      const { data, error } = await supabase
        .from('msr_master')
        .select('"DSR/MSR Name"')
        .range(page * pageSize, page * pageSize + pageSize - 1)
      if (error) throw new Error(error.message)
      if (!data || data.length === 0) break
      all.push(...data)
      if (data.length < pageSize) break
    }
    const set = new Set()
    all.forEach((m) => {
      const normalized = String(m['DSR/MSR Name'] || '')
        .replace(/[\r\n\s]+/g, ' ')
        .trim()
        .toUpperCase()
      if (normalized) set.add(normalized)
    })
    return [...set].sort()
  }
}

export function invalidateMasterCache() {
  // No-op kept for backward compatibility with dataManagementService callers;
  // all dashboard metrics now read live server-side state via RPCs.
}

/**
 * 4. Fetch Home Segment Summary & MSR-Wise Performance Table via Server RPCs
 * Note: Role and MSR identity are derived strictly inside Postgres from auth.jwt() -> public.profiles.
 */
export async function fetchHomeSegmentAndMSRData({
  startDate,
  endDate,
  msrFilter = null,
}) {
  if (!startDate || !endDate) {
    throw new Error('Start date and end date are required.')
  }

  const rpcParams = {
    p_start_date: startDate,
    p_end_date: endDate,
    p_msr_filter: msrFilter && msrFilter !== 'ALL' ? msrFilter : null,
  }

  const [summaryRes, msrRes] = await Promise.all([
    supabase.rpc('get_home_segment_summary', rpcParams),
    supabase.rpc('get_home_msr_performance', rpcParams),
  ])

  if (summaryRes.error) {
    throw new Error(formatSupabaseError('get_home_segment_summary', summaryRes.error))
  }
  if (msrRes.error) {
    throw new Error(formatSupabaseError('get_home_msr_performance', msrRes.error))
  }

  const summaryRows = summaryRes.data || []
  const segmentSummaries = {
    [SEGMENTS.PG_PART]: { totalTransactions: 0, totalActivation: 0, totalPoints: 0, totalSegmentRows: 0 },
    [SEGMENTS.PG6]: { totalTransactions: 0, totalActivation: 0, totalPoints: 0, totalSegmentRows: 0 },
    [SEGMENTS.TMGO]: { totalTransactions: 0, totalActivation: 0, totalPoints: 0, totalSegmentRows: 0 },
  }

  let totalFilteredRows = 0
  let effectiveRole = null
  let effectiveMSR = null

  summaryRows.forEach((r) => {
    totalFilteredRows = Number(r.total_filtered_rows || 0)
    effectiveRole = r.effective_role || effectiveRole
    effectiveMSR = r.effective_msr || effectiveMSR
    if (segmentSummaries[r.segment]) {
      segmentSummaries[r.segment] = {
        segment: r.segment,
        totalTransactions: Number(r.total_transactions || 0),
        totalActivation: Number(r.total_activation || 0),
        totalPoints: Number(r.total_points || 0),
        totalSegmentRows: Number(r.total_segment_rows || 0),
      }
    }
  })

  const msrPerformanceRows = (msrRes.data || []).map((r) => {
    const txTarget = Number(r.transaction_target || 0)
    const txAchieved = Number(r.transaction_achieved || 0)
    const actTarget = Number(r.activation_target || 0)
    const actAchieved = Number(r.activation_achieved || 0)
    const ptsTarget = Number(r.point_consumption_target || 0)
    const ptsAchieved = Number(r.point_consumption_achieved || 0)

    return {
      id: r.id,
      msrName: r.msr_name,
      segment: r.segment,
      transactionTarget: txTarget,
      transactionAchieved: txAchieved,
      transactionShortfall: Number(r.transaction_shortfall ?? Math.max(0, txTarget - txAchieved)),
      transactionExceeded: Number(r.transaction_exceeded ?? Math.max(0, txAchieved - txTarget)),
      activationTarget: actTarget,
      activationAchieved: actAchieved,
      activationShortfall: Number(r.activation_shortfall ?? Math.max(0, actTarget - actAchieved)),
      activationExceeded: Number(r.activation_exceeded ?? Math.max(0, actAchieved - actTarget)),
      isActive: actAchieved >= actTarget && actTarget > 0,
      pointConsumptionTarget: ptsTarget,
      pointConsumptionAchieved: ptsAchieved,
      pointConsumptionShortfall: Number(r.point_consumption_shortfall ?? Math.max(0, ptsTarget - ptsAchieved)),
      pointConsumptionExceeded: Number(r.point_consumption_exceeded ?? Math.max(0, ptsAchieved - ptsTarget)),
    }
  })

  return {
    totalFilteredRows,
    segmentSummaries,
    msrPerformanceRows,
    effectiveRole,
    effectiveMSR,
  }
}

/**
 * 5. Server-Side Paginated Participant Purchase Details RPC (50 rows per page + search)
 */
export async function fetchParticipantPurchasePage({
  startDate,
  endDate,
  segment = SEGMENTS.PG_PART,
  msrFilter = null,
  search = '',
  page = 1,
  pageSize = 50,
}) {
  if (!startDate || !endDate) {
    return { rows: [], totalCount: 0, page: 1, pageSize, totalPages: 1 }
  }

  const { data, error } = await supabase.rpc('get_home_participant_details', {
    p_start_date: startDate,
    p_end_date: endDate,
    p_segment: segment,
    p_msr_filter: msrFilter && msrFilter !== 'ALL' ? msrFilter : null,
    p_search: search || '',
    p_page: page,
    p_page_size: pageSize,
  })

  if (error) {
    throw new Error(formatSupabaseError('get_home_participant_details', error))
  }

  const list = data || []
  const totalCount = list.length > 0 ? Number(list[0].total_count || 0) : 0
  const rows = list.map((r) => ({
    transactionNo: r.transaction_no,
    TransactionDate: r.transaction_date,
    ParticipantCode: r.participant_code,
    participantCode: r.participant_code,
    Participantname: r.participant_name,
    participantName: r.participant_name,
    garageName: r.garage_name,
    City: r.city,
    ProductCode: r.product_code,
    ProductName: r.product_name,
    segment: r.segment,
    PointsEarned: Number(r.points_earned || 0),
    pointsEarned: Number(r.points_earned || 0),
    isGuruActive: Boolean(r.is_guru_active),
    guruStatus: r.guru_status || (r.is_guru_active ? 'Active' : 'Close'),
    msrName: r.msr_name,
    Source: r.source,
  }))

  return {
    rows,
    totalCount,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
  }
}

/**
 * 6. Full Paginated Export Helper (iterates server pages with zero arbitrary caps)
 */
export async function exportAllParticipantPurchases({
  startDate,
  endDate,
  segment = SEGMENTS.PG_PART,
  msrFilter = null,
  search = '',
}) {
  const allRows = []
  const batchSize = 200
  let page = 1

  while (true) {
    const res = await fetchParticipantPurchasePage({
      startDate,
      endDate,
      segment,
      msrFilter,
      search,
      page,
      pageSize: batchSize,
    })
    allRows.push(...res.rows)
    if (allRows.length >= res.totalCount || res.rows.length < batchSize) {
      break
    }
    page += 1
  }

  return allRows
}

/**
 * 7. Targets Management (Persisted in Supabase public.msr_targets with Admin-only RLS)
 */
export async function fetchMSRTargetsMap() {
  const { data, error } = await supabase
    .from('msr_targets')
    .select('msr_name, segment, target_transaction, target_activation, target_points')

  if (error) {
    throw new Error(formatSupabaseError('fetchMSRTargetsMap', error))
  }

  const map = {}
  ;(data || []).forEach((row) => {
    const msr = String(row.msr_name || '').replace(/[\r\n\s]+/g, ' ').trim().toUpperCase()
    if (!msr) return
    if (!map[msr]) map[msr] = {}
    map[msr][row.segment] = {
      transactionTarget: Number(row.target_transaction || 0),
      activationTarget: Number(row.target_activation || 0),
      pointConsumptionTarget: Number(row.target_points || 0),
    }
  })
  return map
}

export async function upsertMSRTarget({
  msrName,
  segment,
  transactionTarget,
  activationTarget,
  pointConsumptionTarget,
}) {
  const cleanMSR = String(msrName || '').replace(/[\r\n\s]+/g, ' ').trim().toUpperCase()
  if (!cleanMSR) throw new Error('MSR name is required.')
  if (![SEGMENTS.PG_PART, SEGMENTS.PG6, SEGMENTS.TMGO].includes(segment)) {
    throw new Error(`Invalid segment: ${segment}`)
  }

  const { data: authData } = await supabase.auth.getUser()
  const payload = {
    msr_name: cleanMSR,
    segment,
    target_transaction: Math.max(0, parseInt(transactionTarget, 10) || 0),
    target_activation: Math.max(0, parseInt(activationTarget, 10) || 0),
    target_points: Math.max(0, parseInt(pointConsumptionTarget, 10) || 0),
    updated_by: authData?.user?.id || null,
    updated_at: new Date().toISOString(),
  }

  const { error } = await supabase
    .from('msr_targets')
    .upsert(payload, { onConflict: 'msr_name,segment' })

  if (error) {
    throw new Error(formatSupabaseError('upsertMSRTarget', error))
  }
  return true
}

export async function saveAllMSRTargetsBatch(targetsMap) {
  const { data: authData } = await supabase.auth.getUser()
  const userId = authData?.user?.id || null
  const nowIso = new Date().toISOString()

  const rows = []
  Object.entries(targetsMap || {}).forEach(([msr, segMap]) => {
    const cleanMSR = String(msr || '').replace(/[\r\n\s]+/g, ' ').trim().toUpperCase()
    if (!cleanMSR || cleanMSR === 'UNASSIGNED MSR') return
    Object.entries(segMap || {}).forEach(([seg, vals]) => {
      if (![SEGMENTS.PG_PART, SEGMENTS.PG6, SEGMENTS.TMGO].includes(seg)) return
      rows.push({
        msr_name: cleanMSR,
        segment: seg,
        target_transaction: Math.max(0, parseInt(vals?.transactionTarget, 10) || 0),
        target_activation: Math.max(0, parseInt(vals?.activationTarget, 10) || 0),
        target_points: Math.max(0, parseInt(vals?.pointConsumptionTarget, 10) || 0),
        updated_by: userId,
        updated_at: nowIso,
      })
    })
  })

  if (rows.length === 0) return true

  const { error } = await supabase
    .from('msr_targets')
    .upsert(rows, { onConflict: 'msr_name,segment' })

  if (error) {
    throw new Error(formatSupabaseError('saveAllMSRTargetsBatch', error))
  }
  return true
}
