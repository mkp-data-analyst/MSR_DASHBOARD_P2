import React, { useState } from 'react'
import {
  Users,
  Search,
  X,
  FileSpreadsheet,
  Settings,
  CheckCircle2,
  AlertCircle,
  Edit3,
  Check,
  Loader2,
  TrendingUp,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { SEGMENTS, upsertMSRTarget } from '../services/msrPerformanceService'
import { ROLES } from '../constants/auth'

function MetricOutcomeCell({ target, achieved, shortfall, exceeded, formatNumber = false }) {
  const fmt = (n) => (formatNumber ? Number(n || 0).toLocaleString('en-IN') : String(n || 0))

  if (achieved > target) {
    return (
      <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-1.5 py-0.5 rounded-md tabular-nums whitespace-nowrap">
        <TrendingUp className="w-3 h-3 text-emerald-600 shrink-0" />
        <span>+{fmt(exceeded)} Exceeded</span>
      </span>
    )
  }

  if (shortfall === 0 && target > 0) {
    return (
      <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-md whitespace-nowrap">
        <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
        <span>0 (Met)</span>
      </span>
    )
  }

  if (shortfall === 0) {
    return <span className="font-mono text-slate-400 text-[11px]">0</span>
  }

  return (
    <span className="font-mono font-medium text-rose-600 text-[11.5px] sm:text-[12px] tabular-nums whitespace-nowrap">
      -{fmt(shortfall)}
    </span>
  )
}

export function MSRPerformanceTable({
  rows = [],
  userRole = ROLES.ADMIN,
  isLoading = false,
  error = null,
  onRetry,
  onOpenTargetModal,
  onTargetSaved,
  selectedSegmentFilter = SEGMENTS.PG_PART,
  onSegmentFilterChange,
}) {
  const [searchTerm, setSearchTerm] = useState('')
  const [editingRowId, setEditingRowId] = useState(null)
  const [editValues, setEditValues] = useState({
    transactionTarget: 0,
    activationTarget: 0,
    pointConsumptionTarget: 0,
  })
  const [isSavingRow, setIsSavingRow] = useState(false)
  const [saveError, setSaveError] = useState(null)

  const isAdmin = userRole === ROLES.ADMIN

  // Filter rows (Segment is strictly one of PG PART, PG6, TMGO - no All Segments)
  const filteredRows = rows.filter((r) => {
    if (r.segment !== selectedSegmentFilter) return false
    if (searchTerm) {
      const term = searchTerm.toLowerCase()
      const matchMSR = r.msrName?.toLowerCase().includes(term)
      if (!matchMSR) return false
    }
    return true
  })

  // Calculate segment totals across rows for complete reconciliation with top cards
  const totals = filteredRows.reduce(
    (acc, r) => {
      acc.transactionTarget += Number(r.transactionTarget || 0)
      acc.transactionAchieved += Number(r.transactionAchieved || 0)
      acc.transactionShortfall += Number(r.transactionShortfall || 0)
      acc.activationTarget += Number(r.activationTarget || 0)
      acc.activationAchieved += Number(r.activationAchieved || 0)
      acc.activationShortfall += Number(r.activationShortfall || 0)
      acc.pointTarget += Number(r.pointConsumptionTarget || 0)
      acc.pointAchieved += Number(r.pointConsumptionAchieved || 0)
      acc.pointShortfall += Number(r.pointConsumptionShortfall || 0)
      return acc
    },
    {
      transactionTarget: 0,
      transactionAchieved: 0,
      transactionShortfall: 0,
      activationTarget: 0,
      activationAchieved: 0,
      activationShortfall: 0,
      pointTarget: 0,
      pointAchieved: 0,
      pointShortfall: 0,
    }
  )

  const startInlineEdit = (row) => {
    if (!isAdmin || row.msrName === 'Unassigned MSR') return
    setSaveError(null)
    setEditingRowId(row.id)
    setEditValues({
      transactionTarget: row.transactionTarget,
      activationTarget: row.activationTarget,
      pointConsumptionTarget: row.pointConsumptionTarget,
    })
  }

  const cancelInlineEdit = () => {
    setEditingRowId(null)
    setSaveError(null)
  }

  const commitInlineEdit = async (row) => {
    if (!isAdmin) return
    setIsSavingRow(true)
    setSaveError(null)
    try {
      await upsertMSRTarget({
        msrName: row.msrName,
        segment: row.segment,
        transactionTarget: editValues.transactionTarget,
        activationTarget: editValues.activationTarget,
        pointConsumptionTarget: editValues.pointConsumptionTarget,
      })
      setEditingRowId(null)
      if (onTargetSaved) await onTargetSaved()
    } catch (err) {
      setSaveError(err.message || 'Failed to save target.')
    } finally {
      setIsSavingRow(false)
    }
  }

  // Export to Excel
  const handleExportToExcel = () => {
    const exportData = filteredRows.map((r) => ({
      'MSR Name': r.msrName,
      'Segment': r.segment,
      'Transaction Target': r.transactionTarget,
      'Transaction Achieved': r.transactionAchieved,
      'Transaction Shortfall': r.transactionShortfall,
      'Transaction Exceeded': r.transactionExceeded,
      'Active Gurus Target': r.activationTarget,
      'Active Gurus Achieved': r.activationAchieved,
      'Active Gurus Shortfall': r.activationShortfall,
      'Active Gurus Exceeded': r.activationExceeded,
      'Points Target': r.pointConsumptionTarget,
      'Points Achieved': r.pointConsumptionAchieved,
      'Points Shortfall': r.pointConsumptionShortfall,
      'Points Exceeded': r.pointConsumptionExceeded,
    }))

    const ws = XLSX.utils.json_to_sheet(exportData)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'MSR_Performance')
    XLSX.writeFile(wb, `MSR_Performance_Matrix_${new Date().toISOString().slice(0, 10)}.xlsx`)
  }

  return (
    <div className="w-full bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-2xs font-sans">
      
      {/* Header & Controls (Mobile-First Layout) */}
      <div className="p-2.5 sm:p-4 border-b border-slate-200/80 bg-slate-50/70 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5 sm:gap-3.5">
        
        <div className="flex flex-col sm:flex-row sm:items-center justify-between sm:justify-start gap-2 sm:gap-3">
          <div>
            <div className="flex items-center gap-1.5 sm:gap-2">
              <span className="p-1 sm:p-1.5 rounded-lg bg-amber-50 text-amber-700 border border-amber-200/80">
                <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-600" />
              </span>
              <h3 className="text-[14px] sm:text-[17px] font-semibold text-slate-900 tracking-tight leading-snug">
                MSR-Wise Performance & Target Tracking
              </h3>
            </div>
            <p className="text-[11px] sm:text-[12px] text-slate-500 font-normal tracking-tight mt-0.5">
              Achieved, Target, Shortfall & Exceeded tracking per MSR {isAdmin ? '(Admin inline edit enabled)' : '(Read-only)'}
            </p>
          </div>

          {/* Segment Filter Tabs (Mutually Exclusive - No All Segments) */}
          <div className="flex items-center gap-1 bg-white p-0.5 sm:p-1 rounded-xl border border-slate-200 sm:ml-2 self-start sm:self-auto">
            {[SEGMENTS.PG_PART, SEGMENTS.PG6, SEGMENTS.TMGO].map((seg) => (
              <button
                key={seg}
                type="button"
                onClick={() => {
                  setEditingRowId(null)
                  onSegmentFilterChange && onSegmentFilterChange(seg)
                }}
                className={`px-2.5 sm:px-3 py-1 rounded-lg text-[11px] sm:text-[11.5px] transition-all cursor-pointer whitespace-nowrap ${
                  selectedSegmentFilter === seg
                    ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white font-medium shadow-xs'
                    : 'text-slate-600 hover:text-amber-800 hover:bg-amber-50/50 font-normal'
                }`}
              >
                {seg}
              </button>
            ))}
          </div>
        </div>

        {/* Right Actions: Search + Export + Admin Target Modal */}
        <div className="flex flex-wrap items-center gap-2">
          
          <div className="relative flex-1 sm:flex-none min-w-[140px] sm:min-w-[180px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search MSR..."
              className="w-full pl-8 pr-7 py-1 text-[11.5px] sm:text-[12.5px] bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-amber-500 text-slate-800 placeholder-slate-400 transition-all shadow-2xs"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleExportToExcel}
            disabled={filteredRows.length === 0}
            className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1 text-[11.5px] sm:text-[12px] font-medium rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs transition-colors cursor-pointer disabled:opacity-50 shrink-0"
            title="Export MSR Performance matrix to Excel"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export</span>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={onOpenTargetModal}
              className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1 text-[11.5px] sm:text-[12px] font-medium rounded-lg bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white shadow-xs transition-all cursor-pointer shrink-0"
              title="Admin only: Manage all targets"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Targets</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline Save Error Alert */}
      {saveError && (
        <div className="mx-3 mt-3 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-[12px] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{saveError}</span>
          </div>
          <button
            type="button"
            onClick={() => setSaveError(null)}
            className="p-1 hover:bg-rose-100 rounded cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Error / Loading / Empty / Data Views */}
      {error ? (
        <div className="p-6 text-center space-y-2.5">
          <div className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-rose-50 text-rose-600 border border-rose-200">
            <AlertCircle className="w-4 h-4" />
          </div>
          <p className="text-[12.5px] text-rose-700 font-medium max-w-xl mx-auto">{error}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-orange-600 text-white text-xs font-medium cursor-pointer"
            >
              Retry Query
            </button>
          )}
        </div>
      ) : isLoading ? (
        <div className="p-8 flex items-center justify-center gap-2 text-slate-500 text-xs">
          <Loader2 className="w-4 h-4 animate-spin text-amber-600" />
          <span>Aggregating server-side MSR performance...</span>
        </div>
      ) : filteredRows.length === 0 ? (
        <div className="p-8 text-center text-slate-400 text-xs font-normal">
          No MSR performance records match the selected segment and date range.
        </div>
      ) : (
        <>
          {/* MOBILE-FIRST CARD STACK (< md viewports: zero clipped text or cramping) */}
          <div className="block md:hidden divide-y divide-slate-100">
            {filteredRows.map((row) => {
              const isEditing = editingRowId === row.id
              return (
                <div key={row.id} className="p-3 space-y-2.5 bg-white">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-6 h-6 rounded-full bg-amber-100 text-amber-900 font-bold text-[10px] flex items-center justify-center shrink-0 border border-amber-200">
                        {row.msrName.slice(0, 2).toUpperCase()}
                      </div>
                      <span className="font-semibold text-slate-900 text-[13px] truncate">
                        {row.msrName}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200">
                        {row.segment}
                      </span>
                      {isAdmin && row.msrName !== 'Unassigned MSR' && (
                        isEditing ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => commitInlineEdit(row)}
                              disabled={isSavingRow}
                              className="p-1 rounded-md bg-emerald-600 text-white cursor-pointer disabled:opacity-50"
                              title="Save targets"
                            >
                              {isSavingRow ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={cancelInlineEdit}
                              disabled={isSavingRow}
                              className="p-1 rounded-md bg-slate-200 text-slate-700 cursor-pointer"
                              title="Cancel"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => startInlineEdit(row)}
                            className="p-1 rounded-md border border-slate-200 text-amber-700 hover:bg-amber-50 cursor-pointer"
                            title="Edit targets inline"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  {/* 3 Metric Strips on Mobile */}
                  <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                    <div className="p-2 rounded-lg bg-slate-50 border border-slate-100 space-y-1">
                      <p className="text-slate-500 text-[10px]">Transactions</p>
                      <p className="font-semibold text-slate-900 text-[14px] tabular-nums">{row.transactionAchieved}</p>
                      <div className="text-[10px] text-slate-500">
                        Tgt:{' '}
                        {isEditing ? (
                          <input
                            type="number"
                            min="0"
                            value={editValues.transactionTarget}
                            onChange={(e) => setEditValues((p) => ({ ...p, transactionTarget: e.target.value }))}
                            className="w-12 px-1 py-0.5 text-[11px] bg-white border border-amber-400 rounded font-mono text-slate-900"
                          />
                        ) : (
                          <span className="font-mono text-slate-700">{row.transactionTarget}</span>
                        )}
                      </div>
                      <MetricOutcomeCell
                        target={row.transactionTarget}
                        achieved={row.transactionAchieved}
                        shortfall={row.transactionShortfall}
                        exceeded={row.transactionExceeded}
                      />
                    </div>

                    <div className="p-2 rounded-lg bg-amber-50/40 border border-amber-100 space-y-1">
                      <p className="text-slate-600 text-[10px]">Active Gurus</p>
                      <p className="font-semibold text-slate-900 text-[14px] tabular-nums">{row.activationAchieved}</p>
                      <div className="text-[10px] text-slate-500">
                        Tgt:{' '}
                        {isEditing ? (
                          <input
                            type="number"
                            min="0"
                            value={editValues.activationTarget}
                            onChange={(e) => setEditValues((p) => ({ ...p, activationTarget: e.target.value }))}
                            className="w-12 px-1 py-0.5 text-[11px] bg-white border border-amber-400 rounded font-mono text-slate-900"
                          />
                        ) : (
                          <span className="font-mono text-slate-700">{row.activationTarget}</span>
                        )}
                      </div>
                      <MetricOutcomeCell
                        target={row.activationTarget}
                        achieved={row.activationAchieved}
                        shortfall={row.activationShortfall}
                        exceeded={row.activationExceeded}
                      />
                    </div>

                    <div className="p-2 rounded-lg bg-slate-50 border border-slate-100 space-y-1">
                      <p className="text-slate-500 text-[10px]">Points</p>
                      <p className="font-semibold text-slate-900 text-[14px] tabular-nums truncate">
                        {row.pointConsumptionAchieved.toLocaleString('en-IN')}
                      </p>
                      <div className="text-[10px] text-slate-500">
                        Tgt:{' '}
                        {isEditing ? (
                          <input
                            type="number"
                            min="0"
                            step="50"
                            value={editValues.pointConsumptionTarget}
                            onChange={(e) => setEditValues((p) => ({ ...p, pointConsumptionTarget: e.target.value }))}
                            className="w-14 px-1 py-0.5 text-[11px] bg-white border border-amber-400 rounded font-mono text-slate-900"
                          />
                        ) : (
                          <span className="font-mono text-slate-700">{row.pointConsumptionTarget.toLocaleString('en-IN')}</span>
                        )}
                      </div>
                      <MetricOutcomeCell
                        target={row.pointConsumptionTarget}
                        achieved={row.pointConsumptionAchieved}
                        shortfall={row.pointConsumptionShortfall}
                        exceeded={row.pointConsumptionExceeded}
                        formatNumber
                      />
                    </div>
                  </div>
                </div>
              )
            })}

            {/* Mobile Reconciled Totals Strip */}
            <div className="p-3 bg-slate-100/90 border-t-2 border-slate-200 flex items-center justify-between text-[11.5px]">
              <span className="font-semibold text-slate-900">Total ({selectedSegmentFilter})</span>
              <div className="flex items-center gap-3 font-mono font-semibold text-slate-900 tabular-nums">
                <span>Tx: {totals.transactionAchieved}</span>
                <span className="text-amber-800">Act: {totals.activationAchieved}</span>
                <span>Pts: {totals.pointAchieved.toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>

          {/* DESKTOP & TABLET MATRIX TABLE (md+) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 text-slate-600 font-medium border-b border-slate-200 uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="p-3">MSR Name</th>
                  <th className="p-3">Segment</th>
                  <th className="p-3 text-center bg-slate-100/60" colSpan={3}>
                    Transaction (Distinct Participants)
                  </th>
                  <th className="p-3 text-center bg-amber-50/50" colSpan={3}>
                    Active Gurus (≥300 pts & ≥5 tx)
                  </th>
                  <th className="p-3 text-center bg-slate-100/60" colSpan={3}>
                    Point Consumption (Earned Points)
                  </th>
                  {isAdmin && <th className="p-3 text-center">Edit</th>}
                </tr>
                <tr className="border-t border-slate-200 text-[10.5px] text-slate-500 bg-slate-50/90 font-normal">
                  <th className="p-2.5">Representative</th>
                  <th className="p-2.5">Classification</th>
                  
                  <th className="p-2.5 text-right font-medium">Target</th>
                  <th className="p-2.5 text-right font-medium text-slate-900">Achieved</th>
                  <th className="p-2.5 text-right font-medium">Status</th>

                  <th className="p-2.5 text-center font-medium bg-amber-50/40">Target</th>
                  <th className="p-2.5 text-center font-medium bg-amber-50/40 text-slate-900">Achieved</th>
                  <th className="p-2.5 text-center font-medium bg-amber-50/40">Status</th>

                  <th className="p-2.5 text-right font-medium">Target</th>
                  <th className="p-2.5 text-right font-medium text-slate-900">Achieved</th>
                  <th className="p-2.5 text-right font-medium">Status</th>
                  {isAdmin && <th className="p-2.5 text-center">Target</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRows.map((row) => {
                  const isEditing = editingRowId === row.id

                  return (
                    <tr key={row.id} className="hover:bg-amber-50/30 transition-colors">
                      
                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full bg-slate-200 text-slate-800 font-bold text-[10px] flex items-center justify-center shrink-0">
                            {row.msrName.slice(0, 2).toUpperCase()}
                          </div>
                          <span className="font-medium text-slate-900 text-[12.5px] tracking-tight whitespace-nowrap">
                            {row.msrName}
                          </span>
                        </div>
                      </td>

                      <td className="p-3">
                        <span
                          className={`inline-block text-[10.5px] font-medium px-2 py-0.5 rounded-full border whitespace-nowrap ${
                            row.segment === SEGMENTS.PG_PART
                              ? 'bg-amber-50 text-amber-900 border-amber-300'
                              : row.segment === SEGMENTS.PG6
                              ? 'bg-orange-50 text-orange-900 border-orange-300'
                              : 'bg-yellow-50 text-yellow-900 border-yellow-300'
                          }`}
                        >
                          {row.segment}
                        </span>
                      </td>

                      {/* Transaction Target / Achieved / Outcome */}
                      <td className="p-3 text-right font-mono text-slate-500 text-[12px]">
                        {isEditing ? (
                          <input
                            type="number"
                            min="0"
                            value={editValues.transactionTarget}
                            onChange={(e) => setEditValues((p) => ({ ...p, transactionTarget: e.target.value }))}
                            className="w-16 px-1.5 py-0.5 text-right text-[12px] bg-white border border-amber-400 rounded font-mono text-slate-900 focus:outline-none"
                          />
                        ) : (
                          row.transactionTarget
                        )}
                      </td>
                      <td className="p-3 text-right font-mono font-semibold text-slate-900 text-[12.5px] tabular-nums">
                        {row.transactionAchieved}
                      </td>
                      <td className="p-3 text-right">
                        <MetricOutcomeCell
                          target={row.transactionTarget}
                          achieved={row.transactionAchieved}
                          shortfall={row.transactionShortfall}
                          exceeded={row.transactionExceeded}
                        />
                      </td>

                      {/* Activation Target / Achieved / Outcome */}
                      <td className="p-3 text-center font-mono text-slate-500 text-[12px] bg-amber-50/20">
                        {isEditing ? (
                          <input
                            type="number"
                            min="0"
                            value={editValues.activationTarget}
                            onChange={(e) => setEditValues((p) => ({ ...p, activationTarget: e.target.value }))}
                            className="w-14 px-1.5 py-0.5 text-center text-[12px] bg-white border border-amber-400 rounded font-mono text-slate-900 focus:outline-none"
                          />
                        ) : (
                          row.activationTarget
                        )}
                      </td>
                      <td className="p-3 text-center font-mono font-semibold text-slate-900 text-[12.5px] tabular-nums bg-amber-50/20">
                        {row.activationAchieved}
                      </td>
                      <td className="p-3 text-center bg-amber-50/20">
                        <MetricOutcomeCell
                          target={row.activationTarget}
                          achieved={row.activationAchieved}
                          shortfall={row.activationShortfall}
                          exceeded={row.activationExceeded}
                        />
                      </td>

                      {/* Points Target / Achieved / Outcome */}
                      <td className="p-3 text-right font-mono text-slate-500 text-[12px]">
                        {isEditing ? (
                          <input
                            type="number"
                            min="0"
                            step="50"
                            value={editValues.pointConsumptionTarget}
                            onChange={(e) => setEditValues((p) => ({ ...p, pointConsumptionTarget: e.target.value }))}
                            className="w-20 px-1.5 py-0.5 text-right text-[12px] bg-white border border-amber-400 rounded font-mono text-slate-900 focus:outline-none"
                          />
                        ) : (
                          row.pointConsumptionTarget.toLocaleString('en-IN')
                        )}
                      </td>
                      <td className="p-3 text-right font-mono font-semibold text-slate-900 text-[12.5px] tabular-nums">
                        {row.pointConsumptionAchieved.toLocaleString('en-IN')}
                      </td>
                      <td className="p-3 text-right">
                        <MetricOutcomeCell
                          target={row.pointConsumptionTarget}
                          achieved={row.pointConsumptionAchieved}
                          shortfall={row.pointConsumptionShortfall}
                          exceeded={row.pointConsumptionExceeded}
                          formatNumber
                        />
                      </td>

                      {/* Admin-Only Inline Edit Controls */}
                      {isAdmin && (
                        <td className="p-3 text-center">
                          {row.msrName === 'Unassigned MSR' ? (
                            <span className="text-[10px] text-slate-400">—</span>
                          ) : isEditing ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => commitInlineEdit(row)}
                                disabled={isSavingRow}
                                className="p-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer disabled:opacity-50"
                                title="Save target row"
                              >
                                {isSavingRow ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                              </button>
                              <button
                                type="button"
                                onClick={cancelInlineEdit}
                                disabled={isSavingRow}
                                className="p-1 rounded-md bg-slate-200 hover:bg-slate-300 text-slate-700 cursor-pointer"
                                title="Cancel editing"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => startInlineEdit(row)}
                              className="p-1.5 rounded-lg border border-slate-200 text-amber-700 hover:bg-amber-50 hover:border-amber-300 cursor-pointer transition-colors"
                              title={`Edit targets for ${row.msrName}`}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
              <tfoot className="bg-slate-100/90 font-semibold text-slate-900 border-t-2 border-slate-300 text-[11.5px]">
                <tr>
                  <td className="p-3">
                    <span className="font-semibold text-slate-900">Total (Reconciled)</span>
                  </td>
                  <td className="p-3">
                    <span className="text-[10.5px] font-medium text-slate-600">{selectedSegmentFilter}</span>
                  </td>
                  <td className="p-3 text-right font-mono text-slate-600">{totals.transactionTarget}</td>
                  <td className="p-3 text-right font-mono font-bold text-slate-900">{totals.transactionAchieved}</td>
                  <td className="p-3 text-right font-mono text-slate-600">
                    {totals.transactionShortfall > 0 ? `-${totals.transactionShortfall}` : '0'}
                  </td>
                  <td className="p-3 text-center font-mono text-slate-600 bg-amber-50/50">{totals.activationTarget}</td>
                  <td className="p-3 text-center font-mono font-bold text-amber-900 bg-amber-50/50">{totals.activationAchieved}</td>
                  <td className="p-3 text-center font-mono text-slate-600 bg-amber-50/50">
                    {totals.activationShortfall > 0 ? `-${totals.activationShortfall}` : '0'}
                  </td>
                  <td className="p-3 text-right font-mono text-slate-600">{totals.pointTarget.toLocaleString('en-IN')}</td>
                  <td className="p-3 text-right font-mono font-bold text-slate-900">{totals.pointAchieved.toLocaleString('en-IN')}</td>
                  <td className="p-3 text-right font-mono text-slate-600">
                    {totals.pointShortfall > 0 ? `-${totals.pointShortfall.toLocaleString('en-IN')}` : '0'}
                  </td>
                  {isAdmin && <td className="p-3" />}
                </tr>
              </tfoot>
            </table>
          </div>
        </>
      )}

      {/* Footer Note */}
      <div className="p-3 bg-slate-50/70 border-t border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11.5px] text-slate-500">
        <span>Displaying {filteredRows.length} MSR-segment rows</span>
        <span className="font-medium text-slate-700">
          Shortfall = GREATEST(Target &minus; Achieved, 0) • Exceeded when Achieved &gt; Target
        </span>
      </div>
    </div>
  )
}
