import React, { useState } from 'react'
import {
  Users,
  Search,
  X,
  FileSpreadsheet,
  Settings,
  CheckCircle2,
  AlertTriangle,
  ChevronRight,
  TrendingUp,
  Award,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { SEGMENTS } from '../services/msrPerformanceService'
import { ROLES } from '../constants/auth'

export function MSRPerformanceTable({
  rows = [],
  userRole = ROLES.ADMIN,
  onOpenTargetModal,
  selectedSegmentFilter = 'ALL',
  onSegmentFilterChange,
}) {
  const [searchTerm, setSearchTerm] = useState('')

  // Filter rows
  const filteredRows = rows.filter((r) => {
    if (selectedSegmentFilter !== 'ALL' && r.segment !== selectedSegmentFilter) return false
    if (searchTerm) {
      const term = searchTerm.toLowerCase()
      const matchMSR = r.msrName?.toLowerCase().includes(term)
      const matchSeg = r.segment?.toLowerCase().includes(term)
      if (!matchMSR && !matchSeg) return false
    }
    return true
  })

  // Export to Excel
  const handleExportToExcel = () => {
    const exportData = filteredRows.map((r) => ({
      'MSR Name': r.msrName,
      'Segment': r.segment,
      'Transaction Target': r.transactionTarget,
      'Transaction Achieved': r.transactionAchieved,
      'Transaction Shortfall': r.transactionShortfall,
      'Activation Target': r.activationTarget,
      'Activation Achieved': r.isActive ? 'Active (1)' : 'Close (0)',
      'Activation Shortfall': r.activationShortfall,
      'Point Consumption Target': r.pointConsumptionTarget,
      'Point Consumption Achieved': r.pointConsumptionAchieved,
      'Point Consumption Shortfall': r.pointConsumptionShortfall,
    }))

    const ws = XLSX.utils.json_to_sheet(exportData)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'MSR_Performance')
    XLSX.writeFile(wb, `MSR_Performance_Matrix_${new Date().toISOString().slice(0, 10)}.xlsx`)
  }

  return (
    <div className="w-full bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-2xs font-sans">
      
      {/* Table Controls & Filter Bar */}
      <div className="p-4 border-b border-slate-200/80 bg-slate-50/70 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3.5">
        
        {/* Title & Segment Quick Filters */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-amber-50 text-amber-700 border border-amber-200/80">
                <Users className="w-4 h-4 text-amber-600" />
              </span>
              <h3 className="text-[17.5px] sm:text-[18.5px] font-semibold text-slate-900 tracking-tight leading-snug">
                MSR-Wise Performance & Target Tracking
              </h3>
            </div>
            <p className="text-[12px] sm:text-[12.5px] text-slate-500 font-normal tracking-tight mt-0.5">
              Performance matrix per MSR & Segment with Target, Achieved, and Shortfall tracking
            </p>
          </div>

          {/* Segment Filter Tabs */}
          <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200 sm:ml-2">
            {['ALL', SEGMENTS.PG_PART, SEGMENTS.PG6, SEGMENTS.TMGO].map((seg) => (
              <button
                key={seg}
                onClick={() => onSegmentFilterChange && onSegmentFilterChange(seg)}
                className={`px-3 py-1 rounded-lg text-[11.5px] transition-all cursor-pointer whitespace-nowrap ${
                  selectedSegmentFilter === seg
                    ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white font-medium shadow-xs'
                    : 'text-slate-600 hover:text-amber-800 hover:bg-amber-50/50 font-normal'
                }`}
              >
                {seg === 'ALL' ? 'All Segments' : seg}
              </button>
            ))}
          </div>
        </div>

        {/* Right Actions: Search + Admin Target Setting + Excel */}
        <div className="flex flex-wrap items-center gap-2.5">
          
          {/* Search Box */}
          <div className="relative min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter MSR name..."
              className="w-full pl-8 pr-7 py-1.5 text-[12.5px] bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 text-slate-800 placeholder-slate-400 transition-all shadow-2xs"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Export to Excel */}
          <button
            onClick={handleExportToExcel}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-medium rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs transition-colors cursor-pointer"
            title="Export MSR Performance matrix to Excel"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export Excel</span>
          </button>

          {/* Admin Target Management Button (Only visible for Admin role) */}
          {userRole === ROLES.ADMIN && (
            <button
              onClick={onOpenTargetModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[12.5px] font-medium rounded-lg bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white shadow-xs transition-all cursor-pointer"
              title="Admin only: Update quotas and targets"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Manage Targets</span>
            </button>
          )}

        </div>

      </div>

      {/* Responsive Performance Matrix Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-slate-50 text-slate-600 font-medium border-b border-slate-200 uppercase tracking-wider text-[11px]">
            <tr>
              <th className="p-3.5">MSR Name</th>
              <th className="p-3.5">Segment</th>
              <th className="p-3.5 text-center bg-slate-100/60" colSpan={3}>
                Transaction (Distinct Participants)
              </th>
              <th className="p-3.5 text-center bg-amber-50/50" colSpan={3}>
                Activation Status (Target / Achieved / Shortfall)
              </th>
              <th className="p-3.5 text-center bg-slate-100/60" colSpan={3}>
                Point Consumption (Earned Points)
              </th>
            </tr>
            <tr className="border-t border-slate-200 text-[10.5px] text-slate-500 bg-slate-50/90 font-normal">
              <th className="p-2.5">Representative</th>
              <th className="p-2.5">Classification</th>
              
              {/* Transaction 3 Columns */}
              <th className="p-2.5 text-right font-medium">Target</th>
              <th className="p-2.5 text-right font-medium text-slate-900">Achieved</th>
              <th className="p-2.5 text-right font-medium">Shortfall</th>

              {/* Activation 3 Columns */}
              <th className="p-2.5 text-center font-medium bg-amber-50/40">Target</th>
              <th className="p-2.5 text-center font-medium bg-amber-50/40 text-slate-900">Achieved</th>
              <th className="p-2.5 text-center font-medium bg-amber-50/40">Shortfall</th>

              {/* Points 3 Columns */}
              <th className="p-2.5 text-right font-medium">Target</th>
              <th className="p-2.5 text-right font-medium text-slate-900">Achieved</th>
              <th className="p-2.5 text-right font-medium">Shortfall</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredRows.length === 0 ? (
              <tr>
                <td colSpan={11} className="p-8 text-center text-slate-400 text-xs font-normal">
                  No performance records found matching the selected filters.
                </td>
              </tr>
            ) : (
              filteredRows.map((row) => {
                const isTransMet = row.transactionAchieved >= row.transactionTarget
                const isPointsMet = row.pointConsumptionAchieved >= row.pointConsumptionTarget

                return (
                  <tr key={row.id} className="hover:bg-amber-50/30 transition-colors">
                    
                    {/* MSR Name */}
                    <td className="p-3.5">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-slate-200 text-slate-800 font-bold text-[10px] flex items-center justify-center shrink-0">
                          {row.msrName.slice(0, 2).toUpperCase()}
                        </div>
                        <span className="font-medium text-slate-900 text-[12.5px] tracking-tight">
                          {row.msrName}
                        </span>
                      </div>
                    </td>

                    {/* Segment Badge */}
                    <td className="p-3.5">
                      <span
                        className={`inline-block text-[10.5px] font-medium px-2 py-0.5 rounded-full border ${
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

                    {/* Transaction Target */}
                    <td className="p-3.5 text-right font-mono text-slate-500 text-[12px]">
                      {row.transactionTarget}
                    </td>

                    {/* Transaction Achieved */}
                    <td className="p-3.5 text-right font-mono font-semibold text-slate-900 text-[12.5px]">
                      {row.transactionAchieved}
                    </td>

                    {/* Transaction Shortfall */}
                    <td className="p-3.5 text-right">
                      {isTransMet ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          <span>0 (Met)</span>
                        </span>
                      ) : (
                        <span className="font-mono font-medium text-rose-600 text-[12px]">
                          -{row.transactionShortfall}
                        </span>
                      )}
                    </td>

                    {/* Activation Target */}
                    <td className="p-3.5 text-center font-mono text-slate-500 text-[12px] bg-amber-50/20">
                      {row.activationTarget}
                    </td>

                    {/* Activation Achieved */}
                    <td className="p-3.5 text-center bg-amber-50/20">
                      <span
                        className={`inline-flex items-center gap-1 text-[10.5px] font-medium px-2 py-0.5 rounded-full border ${
                          row.isActive
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${row.isActive ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                        <span>{row.isActive ? 'Active' : 'Close'}</span>
                      </span>
                    </td>

                    {/* Activation Shortfall */}
                    <td className="p-3.5 text-center bg-amber-50/20">
                      {row.activationShortfall === 0 ? (
                        <span className="text-emerald-700 font-medium text-[11px]">0</span>
                      ) : (
                        <span className="text-rose-600 font-medium text-[11px] font-mono">
                          -{row.activationShortfall}
                        </span>
                      )}
                    </td>

                    {/* Point Target */}
                    <td className="p-3.5 text-right font-mono text-slate-500 text-[12px]">
                      {row.pointConsumptionTarget.toLocaleString('en-IN')}
                    </td>

                    {/* Point Achieved */}
                    <td className="p-3.5 text-right font-mono font-semibold text-slate-900 text-[12.5px]">
                      {row.pointConsumptionAchieved.toLocaleString('en-IN')}
                    </td>

                    {/* Point Shortfall */}
                    <td className="p-3.5 text-right">
                      {isPointsMet ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          <span>0 (Met)</span>
                        </span>
                      ) : (
                        <span className="font-mono font-medium text-rose-600 text-[12px]">
                          -{row.pointConsumptionShortfall.toLocaleString('en-IN')}
                        </span>
                      )}
                    </td>

                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Table Footer Summary */}
      <div className="p-3 bg-slate-50/70 border-t border-slate-200/80 flex items-center justify-between text-[11.5px] text-slate-500">
        <span>Displaying {filteredRows.length} MSR-segment performance lines</span>
        <span className="font-medium text-slate-700">
          Target Shortfall = Target &minus; Achieved (Zero if Met)
        </span>
      </div>

    </div>
  )
}
