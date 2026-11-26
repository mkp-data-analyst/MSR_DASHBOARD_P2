import React, { useState, useEffect, useCallback } from 'react'
import {
  FileSpreadsheet,
  Search,
  X,
  ChevronLeft,
  ChevronRight,
  Package,
  AlertCircle,
  Loader2,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import {
  SEGMENTS,
  fetchParticipantPurchasePage,
  exportAllParticipantPurchases,
  formatISODateToDDMMYYYY,
} from '../services/msrPerformanceService'

export function ParticipantPurchaseDetailsTable({
  startDate,
  endDate,
  msrFilter = null,
  refreshKey = 0,
}) {
  const [selectedSegment, setSelectedSegment] = useState(SEGMENTS.PG_PART)
  const [searchTerm, setSearchTerm] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const pageSize = 50

  const [rows, setRows] = useState([])
  const [totalCount, setTotalCount] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)
  const [isExporting, setIsExporting] = useState(false)

  // Debounce search input cleanly
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchTerm.trim())
      setCurrentPage(1)
    }, 300)
    return () => clearTimeout(t)
  }, [searchTerm])

  // Reset page to 1 when period, MSR, or segment changes
  useEffect(() => {
    setCurrentPage(1)
  }, [startDate, endDate, msrFilter, selectedSegment])

  const loadPage = useCallback(async () => {
    if (!startDate || !endDate) return
    setIsLoading(true)
    setError(null)
    try {
      const res = await fetchParticipantPurchasePage({
        startDate,
        endDate,
        segment: selectedSegment,
        msrFilter,
        search: debouncedSearch,
        page: currentPage,
        pageSize,
      })
      setRows(res.rows)
      setTotalCount(res.totalCount)
      setTotalPages(res.totalPages)
    } catch (err) {
      setRows([])
      setTotalCount(0)
      setTotalPages(1)
      setError(err.message || 'Failed to load participant transactions.')
    } finally {
      setIsLoading(false)
    }
  }, [startDate, endDate, selectedSegment, msrFilter, debouncedSearch, currentPage, refreshKey])

  useEffect(() => {
    loadPage()
  }, [loadPage])

  // Server-paginated full export (zero arbitrary limits)
  const handleExportToExcel = async () => {
    setIsExporting(true)
    setError(null)
    try {
      const allRows = await exportAllParticipantPurchases({
        startDate,
        endDate,
        segment: selectedSegment,
        msrFilter,
        search: debouncedSearch,
      })

      if (allRows.length === 0) {
        throw new Error('No matching participant purchase rows to export.')
      }

      const exportData = allRows.map((tx) => ({
        'Transaction Date': tx.TransactionDate,
        'Participant Code': tx.ParticipantCode,
        'Participant Name': tx.Participantname,
        'Product Code': tx.ProductCode,
        'Product Name': tx.ProductName,
        'Segment': tx.segment,
        'Points Earned': tx.PointsEarned,
        'Guru Status': tx.isGuruActive ? 'Active' : 'Close',
        'MSR Assigned': tx.msrName,
        'Garage Name': tx.garageName,
        'City': tx.City,
        'Source': tx.Source,
      }))

      const ws = XLSX.utils.json_to_sheet(exportData)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'Participant_Purchases')
      XLSX.writeFile(wb, `Participant_Purchase_Details_${selectedSegment.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.xlsx`)
    } catch (err) {
      setError(err.message || 'Export failed.')
    } finally {
      setIsExporting(false)
    }
  }

  const rangeDisplay =
    startDate && endDate
      ? `${formatISODateToDDMMYYYY(startDate)} to ${formatISODateToDDMMYYYY(endDate)}`
      : ''

  return (
    <div className="w-full bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-2xs font-sans">
      
      {/* Header & Controls (Mobile-First Layout) */}
      <div className="p-2.5 sm:p-4 border-b border-slate-200/80 bg-slate-50/70 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5 sm:gap-3.5">
        
        <div className="flex flex-col sm:flex-row sm:items-center justify-between sm:justify-start gap-2 sm:gap-3">
          <div>
            <div className="flex items-center gap-1.5 sm:gap-2">
              <span className="p-1 sm:p-1.5 rounded-lg bg-amber-50 text-amber-700 border border-amber-200/80">
                <Package className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-600" />
              </span>
              <h3 className="text-[14px] sm:text-[17px] font-semibold text-slate-900 tracking-tight leading-snug">
                Participant-Wise Purchase Data
              </h3>
            </div>
            <p className="text-[11px] sm:text-[12px] text-slate-500 font-normal tracking-tight mt-0.5">
              Server-paginated ledger ({pageSize}/page){rangeDisplay ? ` • ${rangeDisplay}` : ''}
            </p>
          </div>

          {/* Segment Filter Tabs (Mutually Exclusive - No All Segments) */}
          <div className="flex items-center gap-1 bg-white p-0.5 sm:p-1 rounded-xl border border-slate-200 sm:ml-2 self-start sm:self-auto">
            {[SEGMENTS.PG_PART, SEGMENTS.PG6, SEGMENTS.TMGO].map((seg) => (
              <button
                key={seg}
                type="button"
                onClick={() => setSelectedSegment(seg)}
                className={`px-2.5 sm:px-3 py-1 rounded-lg text-[11px] sm:text-[11.5px] transition-all cursor-pointer whitespace-nowrap ${
                  selectedSegment === seg
                    ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white font-medium shadow-xs'
                    : 'text-slate-600 hover:text-amber-800 hover:bg-amber-50/50 font-normal'
                }`}
              >
                {seg}
              </button>
            ))}
          </div>
        </div>

        {/* Search & Export */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:flex-none min-w-[140px] sm:min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search mechanic, code, SKU, MSR..."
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
            disabled={isExporting || totalCount === 0}
            className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1 text-[11.5px] sm:text-[12px] font-medium rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs transition-colors cursor-pointer disabled:opacity-50 shrink-0"
            title="Export matching rows to Excel"
          >
            {isExporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileSpreadsheet className="w-3.5 h-3.5" />}
            <span>{isExporting ? 'Exporting...' : 'Export'}</span>
          </button>
        </div>

      </div>

      {/* Error State */}
      {error && (
        <div className="m-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-[12px] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={loadPage}
            className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-medium cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Responsive Table Wrapper */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-600 font-medium border-b border-slate-200 uppercase tracking-wider text-[10.5px] sm:text-[11px]">
            <tr>
              <th className="p-2.5 sm:p-3.5 whitespace-nowrap">Date</th>
              <th className="p-2.5 sm:p-3.5 whitespace-nowrap">Participant Code</th>
              <th className="p-2.5 sm:p-3.5 whitespace-nowrap">Participant Name</th>
              <th className="p-2.5 sm:p-3.5 whitespace-nowrap">Product Code</th>
              <th className="p-2.5 sm:p-3.5 whitespace-nowrap">Product Name</th>
              <th className="p-2.5 sm:p-3.5 whitespace-nowrap">Segment</th>
              <th className="p-2.5 sm:p-3.5 text-right whitespace-nowrap">Points</th>
              <th className="p-2.5 sm:p-3.5 text-center whitespace-nowrap">Guru Status</th>
              <th className="p-2.5 sm:p-3.5 whitespace-nowrap">Mapped MSR</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr>
                <td colSpan={9} className="p-8 text-center text-slate-500 text-xs font-normal">
                  <div className="inline-flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-amber-600" />
                    <span>Loading page {currentPage} from server...</span>
                  </div>
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={9} className="p-8 text-center text-slate-400 text-xs font-normal">
                  No participant purchase records found for {selectedSegment} in the selected period.
                </td>
              </tr>
            ) : (
              rows.map((row, idx) => (
                <tr key={`${row.transactionNo || idx}_${row.ParticipantCode}_${idx}`} className="hover:bg-amber-50/20 transition-colors">
                  <td className="p-2.5 sm:p-3.5 font-mono text-slate-700 text-[11.5px] sm:text-[12px] whitespace-nowrap">
                    {row.TransactionDate}
                  </td>
                  <td className="p-2.5 sm:p-3.5 font-mono font-medium text-amber-900 text-[11.5px] sm:text-[12px] whitespace-nowrap">
                    {row.ParticipantCode}
                  </td>
                  <td className="p-2.5 sm:p-3.5 min-w-[150px]">
                    <p className="font-medium text-slate-900 text-[12px] sm:text-[12.5px] tracking-tight">
                      {row.Participantname || 'Unknown Mechanic'}
                    </p>
                    {row.garageName && (
                      <p className="text-[10.5px] text-slate-400 font-normal truncate max-w-[200px]">{row.garageName}</p>
                    )}
                  </td>
                  <td className="p-2.5 sm:p-3.5 font-mono text-slate-700 text-[11.5px] sm:text-[12px] whitespace-nowrap">
                    {row.ProductCode}
                  </td>
                  <td className="p-2.5 sm:p-3.5 text-slate-800 text-[11.5px] sm:text-[12px] truncate max-w-[200px]" title={row.ProductName}>
                    {row.ProductName || 'Genuine Parts SKU'}
                  </td>
                  <td className="p-2.5 sm:p-3.5 whitespace-nowrap">
                    <span
                      className={`inline-block text-[10px] sm:text-[10.5px] font-medium px-2 py-0.5 rounded-full border ${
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
                  <td className="p-2.5 sm:p-3.5 text-right font-mono font-semibold text-slate-900 text-[12px] sm:text-[12.5px] tabular-nums whitespace-nowrap">
                    {Number(row.PointsEarned || 0).toLocaleString('en-IN')} pts
                  </td>
                  <td className="p-2.5 sm:p-3.5 text-center whitespace-nowrap">
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] sm:text-[10.5px] font-medium px-2 py-0.5 rounded-full border ${
                        row.isGuruActive
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${row.isGuruActive ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                      <span>{row.guruStatus}</span>
                    </span>
                  </td>
                  <td className="p-2.5 sm:p-3.5 text-slate-700 text-[11.5px] sm:text-[12px] font-medium whitespace-nowrap">
                    {row.msrName || 'Unassigned MSR'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Server-Side Pagination Footer */}
      <div className="p-3 sm:p-3.5 bg-slate-50/70 border-t border-slate-200/80 flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs">
        <span className="text-[11.5px] text-slate-500 tabular-nums">
          Showing {totalCount > 0 ? ((currentPage - 1) * pageSize + 1).toLocaleString('en-IN') : 0} to{' '}
          {Math.min(currentPage * pageSize, totalCount).toLocaleString('en-IN')} of{' '}
          {totalCount.toLocaleString('en-IN')} transactions
        </span>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={currentPage <= 1 || isLoading}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-2xs text-[11.5px]"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Prev</span>
          </button>
          <span className="text-[11.5px] font-mono text-slate-700 tabular-nums">
            Page {currentPage} of {totalPages.toLocaleString('en-IN')}
          </span>
          <button
            type="button"
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            disabled={currentPage >= totalPages || isLoading}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-2xs text-[11.5px]"
          >
            <span>Next</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

    </div>
  )
}
