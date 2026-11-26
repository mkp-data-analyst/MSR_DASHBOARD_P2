import React, { useState, useEffect, useCallback } from 'react'
import { AlertCircle, RefreshCw } from 'lucide-react'
import { BannerGrid } from '../components/BannerGrid'
import { HomeDateFilterBar } from '../components/HomeDateFilterBar'
import { HomeSegmentSummaryCards } from '../components/HomeSegmentSummaryCards'
import { MSRPerformanceTable } from '../components/MSRPerformanceTable'
import { MSRTargetManagementModal } from '../components/MSRTargetManagementModal'
import { ParticipantPurchaseDetailsTable } from '../components/ParticipantPurchaseDetailsTable'
import {
  fetchAvailableMonths,
  fetchAvailableMSRs,
  fetchHomeSegmentAndMSRData,
  getCurrentCalendarMonthKey,
  getTodayISODate,
  SEGMENTS,
} from '../services/msrPerformanceService'
import { useAuth } from '../context/AuthContext'
import { ROLES } from '../constants/auth'

export function HomePerformanceDashboard() {
  const { role, profile } = useAuth()

  const [availableMonths, setAvailableMonths] = useState([])
  const [availableMSRs, setAvailableMSRs] = useState([])
  const [activePeriod, setActivePeriod] = useState(null) // { mode, monthKey, startDate, endDate, isFallbackMonth }
  const [selectedMSR, setSelectedMSR] = useState('ALL')
  const [selectedSegmentFilter, setSelectedSegmentFilter] = useState(SEGMENTS.PG_PART)
  const [isTargetModalOpen, setIsTargetModalOpen] = useState(false)

  const [isInitializing, setIsInitializing] = useState(true)
  const [isLoadingData, setIsLoadingData] = useState(false)
  const [dataError, setDataError] = useState(null)
  const [refreshCounter, setRefreshCounter] = useState(0)

  const [dashboardData, setDashboardData] = useState({
    totalFilteredRows: 0,
    segmentSummaries: {
      [SEGMENTS.PG_PART]: { totalTransactions: 0, totalActivation: 0, totalPoints: 0 },
      [SEGMENTS.PG6]: { totalTransactions: 0, totalActivation: 0, totalPoints: 0 },
      [SEGMENTS.TMGO]: { totalTransactions: 0, totalActivation: 0, totalPoints: 0 },
    },
    msrPerformanceRows: [],
    effectiveRole: null,
    effectiveMSR: null,
  })

  // 1. Initialize available months & MSRs directly from Postgres RPCs
  const initializeFilters = useCallback(async () => {
    setIsInitializing(true)
    setDataError(null)
    try {
      const [months, msrs] = await Promise.all([
        fetchAvailableMonths(),
        fetchAvailableMSRs(),
      ])

      setAvailableMonths(months)
      setAvailableMSRs(msrs)

      if (months.length > 0) {
        const currentKey = getCurrentCalendarMonthKey()
        const currentMatch = months.find((m) => m.monthKey === currentKey && m.rowCount > 0)
        const chosen = currentMatch || months[0]
        setActivePeriod((prev) => prev || {
          mode: 'month',
          monthKey: chosen.monthKey,
          startDate: chosen.startDate,
          endDate: chosen.endDate,
          isFallbackMonth: chosen.monthKey !== currentKey,
        })
      } else {
        const todayIso = getTodayISODate()
        setActivePeriod((prev) => prev || {
          mode: 'today',
          monthKey: '',
          startDate: todayIso,
          endDate: todayIso,
          isFallbackMonth: false,
        })
      }
    } catch (err) {
      console.error('[HomePerformanceDashboard] Filter init error:', err)
      setDataError(err.message || 'Unable to load available reporting periods.')
    } finally {
      setIsInitializing(false)
    }
  }, [])

  useEffect(() => {
    initializeFilters()
  }, [initializeFilters])

  // 2. Load Segment Summary Cards & MSR-Wise Performance Table via Server RPCs
  const loadSummaryAndMSR = useCallback(async () => {
    if (!activePeriod?.startDate || !activePeriod?.endDate) return
    setIsLoadingData(true)
    setDataError(null)
    try {
      const res = await fetchHomeSegmentAndMSRData({
        startDate: activePeriod.startDate,
        endDate: activePeriod.endDate,
        msrFilter: role === ROLES.MSR ? null : selectedMSR,
      })
      setDashboardData(res)
    } catch (err) {
      console.error('[HomePerformanceDashboard] Data load error:', err)
      setDataError(err.message || 'Failed to load MSR performance metrics.')
    } finally {
      setIsLoadingData(false)
    }
  }, [activePeriod?.startDate, activePeriod?.endDate, selectedMSR, role, refreshCounter])

  useEffect(() => {
    loadSummaryAndMSR()
  }, [loadSummaryAndMSR])

  const handleRefreshAll = () => {
    if (availableMonths.length === 0 && !activePeriod) {
      initializeFilters()
    } else {
      setRefreshCounter((c) => c + 1)
    }
  }

  return (
    <div className="w-full flex flex-col gap-3 sm:gap-5 font-sans overflow-x-hidden">
      
      {/* 1. Promotional Banner Strip (Mobile-First Responsive) */}
      <BannerGrid onSelectBanner={() => {}} />

      {/* Explicit Readable Error Banner (Never Swallowed) */}
      {dataError && (
        <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3.5 py-3 bg-rose-50 border border-rose-300 rounded-xl text-rose-900 text-[12px] sm:text-[12.5px] shadow-xs">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span className="leading-relaxed">{dataError}</span>
          </div>
          <button
            type="button"
            onClick={handleRefreshAll}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11.5px] font-medium cursor-pointer self-start sm:self-auto shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* 2. Date & Period Filter Bar */}
      <HomeDateFilterBar
        availableMonths={availableMonths}
        activePeriod={activePeriod}
        onPeriodChange={(nextPeriod) => setActivePeriod(nextPeriod)}
        isLoading={isInitializing || isLoadingData}
        onRefresh={handleRefreshAll}
        totalFilteredRows={dashboardData.totalFilteredRows}
        userRole={role}
        availableMSRs={availableMSRs}
        selectedMSR={selectedMSR}
        resolvedMSRName={dashboardData.effectiveMSR || profile?.display_name}
        onMSRChange={(msr) => setSelectedMSR(msr)}
      />

      {/* 3. Segment Summary Cards (PG PART, PG6, TMGO) */}
      <HomeSegmentSummaryCards
        segmentSummaries={dashboardData.segmentSummaries}
        isLoading={isInitializing || isLoadingData}
      />

      {/* 4. MSR-Wise Performance Table (Achieved, Target, Shortfall & Exceeded) */}
      <MSRPerformanceTable
        rows={dashboardData.msrPerformanceRows}
        userRole={role}
        isLoading={isInitializing || isLoadingData}
        error={dataError}
        onRetry={handleRefreshAll}
        onOpenTargetModal={() => setIsTargetModalOpen(true)}
        onTargetSaved={() => setRefreshCounter((c) => c + 1)}
        selectedSegmentFilter={selectedSegmentFilter}
        onSegmentFilterChange={(seg) => setSelectedSegmentFilter(seg)}
      />

      {/* 5. Participant-Wise Purchase Details Table (Server Paginated 50/page) */}
      <ParticipantPurchaseDetailsTable
        startDate={activePeriod?.startDate}
        endDate={activePeriod?.endDate}
        msrFilter={role === ROLES.MSR ? null : selectedMSR}
        refreshKey={refreshCounter}
      />

      {/* Admin-Only Batch Target Modal */}
      {role === ROLES.ADMIN && (
        <MSRTargetManagementModal
          isOpen={isTargetModalOpen}
          onClose={() => setIsTargetModalOpen(false)}
          availableMSRs={availableMSRs}
          onTargetsUpdated={() => setRefreshCounter((c) => c + 1)}
        />
      )}

    </div>
  )
}
