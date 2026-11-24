/**
 * MSR Performance Dashboard & Reporting Service
 * 
 * Handles segment classification, activation rules, Supabase queries against
 * msr_earn_history_data and msr_master, target management, and aggregation.
 */

import { supabase, isSupabaseConfigured } from './supabaseClient'
import { ROLES } from '../constants/auth'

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

// In-memory cache for msr_master (829 rows)
let cachedMasterMap = null
let cachedMasterList = null

/**
 * 1. Segment Classification (Mandatory Mutually Exclusive Logic)
 * 
 * - PG PART: Source = 'Mobile' & CrossSellDistributorName <> 'BIW'
 * - PG6:     Source = 'Mobile' & CrossSellDistributorName = 'BIW' & ProductCode does NOT start with 'TMGO'
 * - TMGO:    Source = 'Mobile' & CrossSellDistributorName = 'BIW' & ProductCode starts with 'TMGO'
 */
export function classifySegment(row) {
  const source = (row.Source || row.source || '').trim().toLowerCase()
  const crossSell = (row.CrossSellDistributorName || row.cross_sell_distributor_name || '').trim()
  const productCode = (row.ProductCode || row.product_code || '').trim().toUpperCase()

  if (source === 'mobile') {
    if (crossSell !== 'BIW') {
      return SEGMENTS.PG_PART
    }
    if (productCode.startsWith('TMGO')) {
      return SEGMENTS.TMGO
    }
    return SEGMENTS.PG6
  }

  return 'OTHER'
}

/**
 * 2. Activation Logic
 * Active if SUM(PointsEarned) >= 300 AND COUNT(DISTINCT ParticipantCode) >= 5
 */
export function evaluateActivation(pointsEarned, distinctParticipants) {
  const points = Number(pointsEarned || 0)
  const participants = Number(distinctParticipants || 0)
  return points >= 300 && participants >= 5
}

/**
 * Date formatting helpers
 */
export function formatDateToDDMMYYYY(date) {
  const d = new Date(date)
  if (isNaN(d.getTime())) return ''
  const day = String(d.getDate()).padStart(2, '0')
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const year = d.getFullYear()
  return `${day}-${month}-${year}`
}

export function parseDDMMYYYYtoInput(str) {
  if (!str) return ''
  const parts = str.split('-')
  if (parts.length === 3) {
    if (parts[0].length === 4) return str // already YYYY-MM-DD
    return `${parts[2]}-${parts[1]}-${parts[0]}` // DD-MM-YYYY -> YYYY-MM-DD
  }
  return str
}

export function parseInputDateToDDMMYYYY(str) {
  if (!str) return ''
  const parts = str.split('-')
  if (parts.length === 3) {
    if (parts[2].length === 4) return str // already DD-MM-YYYY
    return `${parts[2]}-${parts[1]}-${parts[0]}` // YYYY-MM-DD -> DD-MM-YYYY
  }
  return str
}

export function getDatesInRange(startStr, endStr) {
  const s = new Date(parseDDMMYYYYtoInput(startStr))
  const e = new Date(parseDDMMYYYYtoInput(endStr))
  const dates = []
  let curr = new Date(s)
  while (curr <= e) {
    dates.push(formatDateToDDMMYYYY(curr))
    curr.setDate(curr.getDate() + 1)
  }
  return dates
}

/**
 * Fetch and Cache msr_master Table
 * Returns Map<ParticipantCode, { msrName, mechanicName, garageName }>
 */
export async function getMSRMasterMap() {
  if (cachedMasterMap && cachedMasterList) {
    return { map: cachedMasterMap, list: cachedMasterList }
  }

  try {
    const { data, error } = await supabase.from('msr_master').select('*')
    if (error) {
      console.warn('[msrPerformanceService] msr_master query error:', error.message)
      return { map: new Map(), list: [] }
    }

    const map = new Map()
    const list = data || []
    list.forEach((m) => {
      const code = String(m.ParticipantCode || '').trim()
      if (code) {
        map.set(code, {
          participantCode: code,
          msrName: m['DSR/MSR Name'] ? m['DSR/MSR Name'].trim() : 'Unassigned MSR',
          mechanicName: m['MECHANIC NAME'] || '',
          garageName: m['MECHANIC GARAGE NAME'] || '',
        })
      }
    })

    cachedMasterMap = map
    cachedMasterList = list
    return { map, list }
  } catch (err) {
    console.error('[msrPerformanceService] getMSRMasterMap error:', err)
    return { map: new Map(), list: [] }
  }
}

/**
 * Get List of Unique MSR Names from msr_master
 */
export async function getUniqueMSRNames() {
  const { list } = await getMSRMasterMap()
  const names = [...new Set(list.map((m) => m['DSR/MSR Name']?.trim()).filter(Boolean))]
  return names.sort()
}

/**
 * Target Storage & Management
 * Targets are defined per MSR and per Segment.
 */
const TARGETS_STORAGE_KEY = 'auto_xperts_msr_targets_v1'

const DEFAULT_BENCHMARK_TARGETS = {
  [SEGMENTS.PG_PART]: {
    transactionTarget: 10,
    activationTarget: 1,
    pointConsumptionTarget: 1000,
  },
  [SEGMENTS.PG6]: {
    transactionTarget: 5,
    activationTarget: 1,
    pointConsumptionTarget: 500,
  },
  [SEGMENTS.TMGO]: {
    transactionTarget: 5,
    activationTarget: 1,
    pointConsumptionTarget: 500,
  },
}

export function getMSRTargets() {
  try {
    const saved = localStorage.getItem(TARGETS_STORAGE_KEY)
    if (saved) {
      return JSON.parse(saved)
    }
  } catch (e) {
    console.warn('[msrPerformanceService] Target read error:', e)
  }
  return {}
}

export function saveMSRTargets(targets) {
  try {
    localStorage.setItem(TARGETS_STORAGE_KEY, JSON.stringify(targets))
    return true
  } catch (e) {
    console.error('[msrPerformanceService] Target save error:', e)
    return false
  }
}

export function getTargetForMSR(msrName, segment) {
  const allTargets = getMSRTargets()
  const msrTargets = allTargets[msrName]
  if (msrTargets && msrTargets[segment]) {
    return msrTargets[segment]
  }
  return DEFAULT_BENCHMARK_TARGETS[segment] || {
    transactionTarget: 5,
    activationTarget: 1,
    pointConsumptionTarget: 500,
  }
}

/**
 * Primary Data Loader for Home Tab
 * Fetches transaction records for the given date or date range,
 * applies segment classification, joins with msr_master,
 * applies role gating, and computes all metrics.
 * 
 * @param {Object} options
 * @param {string|string[]} options.dates - 'DD-MM-YYYY' or array of 'DD-MM-YYYY'
 * @param {string} options.userRole - 'admin' | 'manager' | 'msr' | 'guest'
 * @param {string} [options.msrName] - Bound MSR name for MSR role
 */
export async function fetchMSRPerformanceData({
  dates = '23-11-2026',
  userRole = ROLES.ADMIN,
  boundMSRName = null,
}) {
  const dateList = Array.isArray(dates) ? dates : [dates]
  const { map: masterMap, list: masterList } = await getMSRMasterMap()

  // 1. Query Supabase msr_earn_history_data (with fallback to msr_earn_histroy_data)
  let transactions = []
  try {
    let query = supabase
      .from('msr_earn_history_data')
      .select('TransactionDate, ParticipantCode, Participantname, ProductCode, ProductName, PointsEarned, CrossSellDistributorName, Source, City, GarageName')
    
    if (dateList.length === 1) {
      query = query.eq('TransactionDate', dateList[0])
    } else {
      query = query.in('TransactionDate', dateList)
    }

    const { data, error } = await query
    if (error) {
      // Try alternative spelling
      console.warn('[msrPerformanceService] Error with msr_earn_history_data, trying msr_earn_histroy_data:', error.message)
      const alt = await supabase
        .from('msr_earn_histroy_data')
        .select('*')
        .in('TransactionDate', dateList)
      transactions = alt.data || []
    } else {
      transactions = data || []
    }
  } catch (err) {
    console.error('[msrPerformanceService] Transaction fetch error:', err)
    transactions = []
  }

  // 2. Classify and Enrich Transactions with MSR Mapping
  const enrichedRows = []
  transactions.forEach((tx) => {
    const pCode = String(tx.ParticipantCode || '').trim()
    const masterInfo = masterMap.get(pCode)
    const msrName = masterInfo ? masterInfo.msrName : 'Unassigned / Direct'
    const segment = classifySegment(tx)

    // Role-based gating: If user is an MSR, filter strictly by their mapped MSR
    if (userRole === ROLES.MSR || userRole === ROLES.DSR || userRole === ROLES.SALES_REP) {
      if (boundMSRName && msrName.toLowerCase() !== boundMSRName.toLowerCase()) {
        return // Exclude other MSRs' data
      }
    }

    enrichedRows.push({
      ...tx,
      participantName: tx.Participantname || masterInfo?.mechanicName || 'Unknown Mechanic',
      garageName: tx.GarageName || masterInfo?.garageName || 'Unknown Garage',
      msrName,
      segment,
      pointsEarned: Number(tx.PointsEarned || 0),
    })
  })

  // 3. Aggregate Performance by MSR & Segment
  const uniqueMSRs = [...new Set(masterList.map((m) => m['DSR/MSR Name']?.trim()).filter(Boolean))].sort()
  
  // Filter MSR list if role is MSR
  const activeMSRsToProcess = (userRole === ROLES.MSR && boundMSRName)
    ? uniqueMSRs.filter((m) => m.toLowerCase() === boundMSRName.toLowerCase())
    : uniqueMSRs

  const segmentMetrics = {
    [SEGMENTS.PG_PART]: { totalTransactions: 0, totalActivation: 0, totalPoints: 0, participantsSet: new Set() },
    [SEGMENTS.PG6]: { totalTransactions: 0, totalActivation: 0, totalPoints: 0, participantsSet: new Set() },
    [SEGMENTS.TMGO]: { totalTransactions: 0, totalActivation: 0, totalPoints: 0, participantsSet: new Set() },
  }

  // MSR-wise tracking map: msrMap[msrName][segment] = { points, participantsSet }
  const msrAggregates = {}
  activeMSRsToProcess.forEach((msr) => {
    msrAggregates[msr] = {
      [SEGMENTS.PG_PART]: { points: 0, participants: new Set() },
      [SEGMENTS.PG6]: { points: 0, participants: new Set() },
      [SEGMENTS.TMGO]: { points: 0, participants: new Set() },
    }
  })

  // Accumulate transactions
  enrichedRows.forEach((row) => {
    const { msrName, segment, participantCode, pointsEarned } = row
    if (segmentMetrics[segment]) {
      segmentMetrics[segment].totalPoints += pointsEarned
      segmentMetrics[segment].participantsSet.add(participantCode)
    }

    if (msrAggregates[msrName] && msrAggregates[msrName][segment]) {
      msrAggregates[msrName][segment].points += pointsEarned
      msrAggregates[msrName][segment].participants.add(participantCode)
    }
  })

  // Set distinct transaction counts on segment summaries
  Object.keys(segmentMetrics).forEach((seg) => {
    segmentMetrics[seg].totalTransactions = segmentMetrics[seg].participantsSet.size
  })

  // 4. Build MSR-Wise Performance Table Rows (with Target, Achieved, Shortfall)
  const msrPerformanceRows = []

  activeMSRsToProcess.forEach((msr) => {
    [SEGMENTS.PG_PART, SEGMENTS.PG6, SEGMENTS.TMGO].forEach((segment) => {
      const stats = msrAggregates[msr][segment]
      const actualPoints = stats.points
      const actualTransactions = stats.participants.size
      const isActive = evaluateActivation(actualPoints, actualTransactions)
      const actualActivation = isActive ? 1 : 0

      // Increment total activations for segment
      if (isActive && segmentMetrics[segment]) {
        segmentMetrics[segment].totalActivation += 1
      }

      // Targets
      const target = getTargetForMSR(msr, segment)
      const transTarget = target.transactionTarget || 0
      const actTarget = target.activationTarget || 0
      const ptTarget = target.pointConsumptionTarget || 0

      // Shortfall calculations: Shortfall = Target - Achieved (0 if Achieved >= Target)
      const transShortfall = Math.max(0, transTarget - actualTransactions)
      const actShortfall = Math.max(0, actTarget - actualActivation)
      const ptShortfall = Math.max(0, ptTarget - actualPoints)

      msrPerformanceRows.push({
        id: `${msr}_${segment}`,
        msrName: msr,
        segment,
        transactionTarget: transTarget,
        transactionAchieved: actualTransactions,
        transactionShortfall: transShortfall,
        activationTarget: actTarget,
        activationAchieved: actualActivation,
        isActive,
        activationShortfall: actShortfall,
        pointConsumptionTarget: ptTarget,
        pointConsumptionAchieved: actualPoints,
        pointConsumptionShortfall: ptShortfall,
      })
    })
  })

  return {
    rawCount: transactions.length,
    enrichedCount: enrichedRows.length,
    segmentSummaries: {
      [SEGMENTS.PG_PART]: {
        segment: SEGMENTS.PG_PART,
        totalTransactions: segmentMetrics[SEGMENTS.PG_PART].totalTransactions,
        totalActivation: segmentMetrics[SEGMENTS.PG_PART].totalActivation,
        totalPoints: segmentMetrics[SEGMENTS.PG_PART].totalPoints,
      },
      [SEGMENTS.PG6]: {
        segment: SEGMENTS.PG6,
        totalTransactions: segmentMetrics[SEGMENTS.PG6].totalTransactions,
        totalActivation: segmentMetrics[SEGMENTS.PG6].totalActivation,
        totalPoints: segmentMetrics[SEGMENTS.PG6].totalPoints,
      },
      [SEGMENTS.TMGO]: {
        segment: SEGMENTS.TMGO,
        totalTransactions: segmentMetrics[SEGMENTS.TMGO].totalTransactions,
        totalActivation: segmentMetrics[SEGMENTS.TMGO].totalActivation,
        totalPoints: segmentMetrics[SEGMENTS.TMGO].totalPoints,
      },
    },
    msrPerformanceRows,
    participantTransactions: enrichedRows,
    availableMSRs: uniqueMSRs,
  }
}
