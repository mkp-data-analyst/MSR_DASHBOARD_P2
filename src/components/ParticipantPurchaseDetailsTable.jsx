import React, { useState, useMemo } from 'react'
import {
  FileSpreadsheet,
  Search,
  X,
  ChevronLeft,
  ChevronRight,
  Filter,
  Package,
  Layers,
  Wrench,
  Fuel,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { SEGMENTS } from '../services/msrPerformanceService'

export function ParticipantPurchaseDetailsTable({
  transactions = [],
  isLoading = false,
  selectedDateLabel = "Today's Transactions",
}) {
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedSegment, setSelectedSegment] = useState('ALL')
  const [currentPage, setCurrentPage] = useState(1)
  const pageSize = 20

  // Filtered rows
  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      if (selectedSegment !== 'ALL' && tx.segment !== selectedSegment) return false
      if (searchTerm) {
        const term = searchTerm.toLowerCase()
        const pCode = String(tx.ParticipantCode || '').toLowerCase()
        const pName = String(tx.participantName || tx.Participantname || '').toLowerCase()
        const prodCode = String(tx.ProductCode || '').toLowerCase()
        const prodName = String(tx.ProductName || '').toLowerCase()
        const msr = String(tx.msrName || '').toLowerCase()
        if (
          !pCode.includes(term) &&
          !pName.includes(term) &&
          !prodCode.includes(term) &&
          !prodName.includes(term) &&
          !msr.includes(term)
        ) {
          return false
        }
      }
      return true
    })
  }, [transactions, selectedSegment, searchTerm])

  // Pagination
  const totalPages = Math.ceil(filteredTransactions.length / pageSize) || 1
  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * pageSize
    return filteredTransactions.slice(start, start + pageSize)
  }, [filteredTransactions, currentPage])

  // Export to Excel
  const handleExportToExcel = () => {
    const exportData = filteredTransactions.map((tx) => ({
      'Transaction Date': tx.TransactionDate,
      'Participant Code': tx.ParticipantCode,
      'Participant Name': tx.participantName || tx.Participantname,
      'Product Code': tx.ProductCode,
      'Product Name': tx.ProductName,
      'Segment': tx.segment,
      'Points Earned': tx.pointsEarned ?? tx.PointsEarned,
      'MSR Assigned': tx.msrName,
      'Garage Name': tx.garageName || tx.GarageName,
      'City': tx.City,
      'Source': tx.Source,
    }))

    const ws = XLSX.utils.json_to_sheet(exportData)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Participant_Purchases')
    XLSX.writeFile(wb, `Participant_Purchase_Details_${new Date().toISOString().slice(0, 10)}.xlsx`)
  }

  return (
    <div className="w-full bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-2xs font-sans">
      
      {/* Table Header Controls */}
      <div className="p-4 border-b border-slate-200/80 bg-slate-50/70 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3.5">
        
        {/* Title & Subtitle */}
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-amber-50 text-amber-700 border border-amber-200/80">
              <Package className="w-4 h-4 text-amber-600" />
            </span>
            <h3 className="text-[17.5px] sm:text-[18.5px] font-semibold text-slate-900 tracking-tight leading-snug">
              Participant-Wise Purchase Data
            </h3>
          </div>
          <p className="text-[12px] sm:text-[12.5px] text-slate-500 font-normal tracking-tight mt-0.5">
            Individual purchase transactions from msr_earn_history_data with dynamically classified segments
          </p>
        </div>

        {/* Filter Controls & Search */}
        <div className="flex flex-wrap items-center gap-2.5">
          
          {/* Segment Filter Dropdown */}
          <select
            value={selectedSegment}
            onChange={(e) => {
              setSelectedSegment(e.target.value)
              setCurrentPage(1)
            }}
            className="px-3 py-1.5 text-[12.5px] bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 text-slate-800 font-medium shadow-2xs cursor-pointer"
          >
            <option value="ALL">All Segments</option>
            <option value={SEGMENTS.PG_PART}>{SEGMENTS.PG_PART}</option>
            <option value={SEGMENTS.PG6}>{SEGMENTS.PG6}</option>
            <option value={SEGMENTS.TMGO}>{SEGMENTS.TMGO}</option>
          </select>

          {/* Search Box */}
          <div className="relative min-w-[200px] sm:min-w-[240px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value)
                setCurrentPage(1)
              }}
              placeholder="Search code, mechanic, SKU..."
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
            title="Download visible purchase records to Excel"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export XLSX</span>
          </button>

        </div>

      </div>

      {/* Responsive Granular Transactions Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-600 font-medium border-b border-slate-200 uppercase tracking-wider text-[11px]">
            <tr>
              <th className="p-3.5">1. Transaction Date</th>
              <th className="p-3.5">2. Participant Code</th>
              <th className="p-3.5">3. Participant Name</th>
              <th className="p-3.5">4. Product Code</th>
              <th className="p-3.5">5. Product Name</th>
              <th className="p-3.5">6. Segment</th>
              <th className="p-3.5 text-right">7. Points Earned</th>
              <th className="p-3.5">Mapped MSR</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-slate-400 text-xs font-normal">
                  Loading transaction records from Supabase...
                </td>
              </tr>
            ) : paginatedRows.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-slate-400 text-xs font-normal">
                  No participant purchase records found for the selected reporting period.
                </td>
              </tr>
            ) : (
              paginatedRows.map((row, idx) => {
                const pName = row.participantName || row.Participantname || 'Mechanic'
                const pts = row.pointsEarned ?? row.PointsEarned ?? 0

                return (
                  <tr key={`${row.ParticipantCode}_${idx}`} className="hover:bg-amber-50/20 transition-colors">
                    
                    {/* 1. Transaction Date */}
                    <td className="p-3.5 font-mono text-slate-700 text-[12px] whitespace-nowrap">
                      {row.TransactionDate}
                    </td>

                    {/* 2. Participant Code */}
                    <td className="p-3.5 font-mono font-medium text-amber-900 text-[12px]">
                      {row.ParticipantCode}
                    </td>

                    {/* 3. Participant Name */}
                    <td className="p-3.5">
                      <p className="font-medium text-slate-900 text-[12.5px] tracking-tight">{pName}</p>
                      {row.garageName && (
                        <p className="text-[10.5px] text-slate-400 font-normal">{row.garageName}</p>
                      )}
                    </td>

                    {/* 4. Product Code */}
                    <td className="p-3.5 font-mono text-slate-700 text-[12px]">
                      {row.ProductCode}
                    </td>

                    {/* 5. Product Name */}
                    <td className="p-3.5 text-slate-800 text-[12px] truncate max-w-[220px]" title={row.ProductName}>
                      {row.ProductName || 'Genuine Parts SKU'}
                    </td>

                    {/* 6. Segment (Dynamically Classified) */}
                    <td className="p-3.5">
                      <span
                        className={`inline-block text-[10.5px] font-medium px-2 py-0.5 rounded-full border ${
                          row.segment === SEGMENTS.PG_PART
                            ? 'bg-amber-50 text-amber-900 border-amber-300'
                            : row.segment === SEGMENTS.PG6
                            ? 'bg-orange-50 text-orange-900 border-orange-300'
                            : row.segment === SEGMENTS.TMGO
                            ? 'bg-yellow-50 text-yellow-900 border-yellow-300'
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}
                      >
                        {row.segment}
                      </span>
                    </td>

                    {/* 7. Points Earned */}
                    <td className="p-3.5 text-right font-mono font-semibold text-slate-900 text-[12.5px] tabular-nums">
                      {pts} pts
                    </td>

                    {/* MSR Assigned */}
                    <td className="p-3.5 text-slate-700 text-[12px] font-medium whitespace-nowrap">
                      {row.msrName || 'Unassigned'}
                    </td>

                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="p-3.5 bg-slate-50/70 border-t border-slate-200/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
        <span className="text-[11.5px] text-slate-500">
          Showing {filteredTransactions.length > 0 ? (currentPage - 1) * pageSize + 1 : 0} to{' '}
          {Math.min(currentPage * pageSize, filteredTransactions.length)} of {filteredTransactions.length} transactions
        </span>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={currentPage === 1}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-2xs text-[11.5px]"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Prev</span>
          </button>
          <span className="text-[11.5px] font-mono text-slate-700">
            Page {currentPage} of {totalPages}
          </span>
          <button
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            disabled={currentPage >= totalPages}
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
