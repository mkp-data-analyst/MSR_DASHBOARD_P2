import React, { useState, useEffect, useCallback } from 'react'
import { motion } from 'framer-motion'
import {
  Calendar,
  Layers,
  Users,
  Package,
  Sparkles,
  LayoutDashboard,
  BarChart2,
  Table,
} from 'lucide-react'
import { BannerGrid } from '../components/BannerGrid'
import { HomeDateFilterBar } from '../components/HomeDateFilterBar'
import { HomeSegmentSummaryCards } from '../components/HomeSegmentSummaryCards'
import { MSRPerformanceTable } from '../components/MSRPerformanceTable'
import { MSRTargetManagementModal } from '../components/MSRTargetManagementModal'
import { ParticipantPurchaseDetailsTable } from '../components/ParticipantPurchaseDetailsTable'
import { KPIMetricGrid } from '../components/KPIMetricGrid'
import { SalesPerformanceTable } from '../components/SalesPerformanceTable'
import {
  fetchMSRPerformanceData,
  formatDateToDDMMYYYY,
} from '../services/msrPerformanceService'
import { useAuth } from '../context/AuthContext'
import { ROLES } from '../constants/auth'

export function HomePerformanceDashboard({
  onExportPDF,
  isExportingPDF,
}) {
  const { role, profile } = useAuth()

  // Default to today's date: '23-11-2026'
  const [selectedDates, setSelectedDates] = useState('23-11-2026')
  const [selectedMSR, setSelectedMSR] = useState('ALL')
  const [selectedSegmentFilter, setSelectedSegmentFilter] = useState('ALL')
  const [isTargetModalOpen, setIsTargetModalOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)

  // Sub-view toggle: 'msr_performance' (default) vs 'executive_kpis'
  const [activeSubView, setActiveSubView] = useState('msr_performance')

  // Dashboard Data State
  const [dashboardData, setDashboardData] = useState({
    rawCount: 0,
    enrichedCount: 0,
    segmentSummaries: {
      'PG PART': { totalTransactions: 0, totalActivation: 0, totalPoints: 0 },
      'PG6': { totalTransactions: 0, totalActivation: 0, totalPoints: 0 },
      'TMGO': { totalTransactions: 0, totalActivation: 0, totalPoints: 0 },
    },
    msrPerformanceRows: [],
    participantTransactions: [],
    availableMSRs: [],
  })

  // Detect bound MSR name if user role is MSR
  const boundMSRName =
    role === ROLES.MSR || role === ROLES.DSR || role === ROLES.SALES_REP
      ? profile?.display_name || 'RAHUL KHANDAGLE'
      : selectedMSR !== 'ALL'
      ? selectedMSR
      : null

  // Load Data function
  const loadPerformanceData = useCallback(async () => {
    setIsLoading(true)
    try {
      const data = await fetchMSRPerformanceData({
        dates: selectedDates,
        userRole: role,
        boundMSRName,
      })
      setDashboardData(data)
    } catch (err) {
      console.error('[HomePerformanceDashboard] Data load error:', err)
    } finally {
      setIsLoading(false)
    }
  }, [selectedDates, role, boundMSRName])

  useEffect(() => {
    loadPerformanceData()
  }, [loadPerformanceData])

  return (
    <div className="w-full flex flex-col gap-5 font-sans">
      
      {/* 1. Top Section: 4-Card Promotional Banner Grid (Preserved) */}
      <BannerGrid onSelectBanner={() => {}} />

      {/* Sub-view switcher pill bar (MSR Performance System vs Classic KPIs) */}
      <div className="w-full flex items-center justify-between border-b border-slate-200/80 pb-2.5">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveSubView('msr_performance')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-[12.5px] transition-all cursor-pointer ${
              activeSubView === 'msr_performance'
                ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white font-medium shadow-xs'
                : 'bg-white border border-slate-200 text-slate-600 hover:text-amber-700 hover:bg-amber-50/50 font-normal'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>MSR Performance & Reporting System</span>
          </button>

          <button
            onClick={() => setActiveSubView('executive_kpis')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-[12.5px] transition-all cursor-pointer ${
              activeSubView === 'executive_kpis'
                ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white font-medium shadow-xs'
                : 'bg-white border border-slate-200 text-slate-600 hover:text-amber-700 hover:bg-amber-50/50 font-normal'
            }`}
          >
            <BarChart2 className="w-3.5 h-3.5" />
            <span>Fleet Categories (12 KPI Matrix)</span>
          </button>
        </div>

        {/* Role Gating Status Pill */}
        <div className="hidden sm:flex items-center gap-2">
          <span className="text-[11.5px] text-slate-500 font-normal">Active Role:</span>
          <span className="text-[11px] font-semibold uppercase px-2 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-300">
            {role || 'ADMIN'}
          </span>
        </div>
      </div>

      {activeSubView === 'msr_performance' ? (
        <>
          {/* ========================================================================= */}
          {/* 1. DATE FILTER BAR (DEFAULT TODAY: 23-11-2026)                            */}
          {/* ========================================================================= */}
          <HomeDateFilterBar
            selectedDate={selectedDates}
            onDateChange={(dates) => setSelectedDates(dates)}
            isLoading={isLoading}
            onRefresh={loadPerformanceData}
            totalRecords={dashboardData.enrichedCount}
            userRole={role}
            availableMSRs={dashboardData.availableMSRs}
            selectedMSR={selectedMSR}
            onMSRChange={(msr) => setSelectedMSR(msr)}
          />

          {/* ========================================================================= */}
          {/* 2. SEGMENT-WISE SUMMARY CARDS (PG PART, PG6, TMGO)                        */}
          {/* ========================================================================= */}
          <HomeSegmentSummaryCards
            segmentSummaries={dashboardData.segmentSummaries}
            totalMSRCount={dashboardData.availableMSRs.length || 7}
          />

          {/* ========================================================================= */}
          {/* 3. MSR-WISE PERFORMANCE TABLE (WITH TARGET, ACHIEVED, SHORTFALL)          */}
          {/* ========================================================================= */}
          <MSRPerformanceTable
            rows={dashboardData.msrPerformanceRows}
            userRole={role}
            onOpenTargetModal={() => setIsTargetModalOpen(true)}
            selectedSegmentFilter={selectedSegmentFilter}
            onSegmentFilterChange={(seg) => setSelectedSegmentFilter(seg)}
          />

          {/* ========================================================================= */}
          {/* 4. PARTICIPANT-WISE PURCHASE DETAILS TABLE                                */}
          {/* ========================================================================= */}
          <ParticipantPurchaseDetailsTable
            transactions={dashboardData.participantTransactions}
            isLoading={isLoading}
            selectedDateLabel={
              Array.isArray(selectedDates)
                ? `${selectedDates[0]} to ${selectedDates[selectedDates.length - 1]}`
                : selectedDates
            }
          />
        </>
      ) : (
        /* Preserved Classic KPI Matrix & Sales Table */
        <>
          <KPIMetricGrid
            isLoading={isLoading}
            onRefresh={loadPerformanceData}
          />
          <SalesPerformanceTable onExportPDF={onExportPDF} />
        </>
      )}

      {/* Admin Target Management Modal */}
      {role === ROLES.ADMIN && (
        <MSRTargetManagementModal
          isOpen={isTargetModalOpen}
          onClose={() => setIsTargetModalOpen(false)}
          availableMSRs={dashboardData.availableMSRs}
          onTargetsUpdated={loadPerformanceData}
        />
      )}

    </div>
  )
}
