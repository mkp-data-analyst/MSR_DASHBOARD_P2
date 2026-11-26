import React, { useState, useEffect, useTransition } from 'react'
import {
  X,
  Search,
  ChevronLeft,
  ChevronRight,
  Database,
  Loader2,
  FileSpreadsheet,
} from 'lucide-react'
import { fetchPaginatedTableData } from '../services/dataManagementService'

export function TableDataViewModal({ isOpen, onClose, tableName, tableTitle }) {
  const [rows, setRows] = useState([])
  const [totalRows, setTotalRows] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [currentPage, setCurrentPage] = useState(1)
  const [searchQuery, setSearchQuery] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [loadError, setLoadError] = useState(null)
  const [isPending, startTransition] = useTransition()

  const loadData = async (page = 1, search = '') => {
    setIsLoading(true)
    setLoadError(null)
    try {
      const res = await fetchPaginatedTableData(tableName, {
        page,
        pageSize: 25,
        search,
      })
      setRows(res.rows || [])
      setTotalRows(res.totalRows || 0)
      setTotalPages(res.totalPages || 1)
      setCurrentPage(res.page || 1)
    } catch (err) {
      console.error('[TableDataViewModal] Load error:', err)
      setRows([])
      setLoadError(err.message || 'Failed loading table records.')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    if (isOpen) {
      setCurrentPage(1)
      setSearchQuery('')
      loadData(1, '')
    }
  }, [isOpen, tableName])

  const handleSearchChange = (e) => {
    const val = e.target.value
    setSearchQuery(val)
    startTransition(() => {
      loadData(1, val)
    })
  }

  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= totalPages) {
      loadData(newPage, searchQuery)
    }
  }

  if (!isOpen) return null

  const columns = Array.isArray(rows) && rows.length > 0 ? Object.keys(rows[0]) : []

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-2xl flex flex-col w-full max-w-6xl max-h-[92vh] sm:max-h-[88vh] overflow-hidden">
        
        {/* Modal Header */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/70 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-[15px] sm:text-[16px] font-semibold text-slate-900 tracking-tight">
                {tableTitle || tableName}
              </h3>
              <p className="text-[11.5px] text-slate-500 font-normal">
                {(totalRows || 0).toLocaleString()} total database records
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search & Stats Bar */}
        <div className="px-4 sm:px-6 py-2.5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white shrink-0">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={handleSearchChange}
              placeholder="Search by participant, product, or code..."
              className="w-full pl-9 pr-4 py-1.5 rounded-xl border border-slate-200 bg-slate-50/50 text-[12.5px] text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all"
            />
          </div>

          <div className="flex items-center gap-2 text-[12px] text-slate-500 font-medium self-end sm:self-auto">
            <span>
              Showing {rows.length > 0 ? (currentPage - 1) * 25 + 1 : 0}–
              {Math.min(currentPage * 25, totalRows)} of {totalRows.toLocaleString()}
            </span>
          </div>
        </div>

        {/* Table Content Area */}
        <div className="flex-1 overflow-auto bg-slate-50/30">
          {loadError ? (
            <div className="h-64 flex flex-col items-center justify-center gap-2 text-rose-700 text-center px-4">
              <p className="text-[13px] font-medium">{loadError}</p>
            </div>
          ) : isLoading ? (
            <div className="h-64 flex flex-col items-center justify-center gap-2 text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin text-amber-500" />
              <span className="text-[12px] font-medium">Loading records...</span>
            </div>
          ) : rows.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center gap-1.5 text-slate-400 text-center px-4">
              <Database className="w-8 h-8 text-slate-300 mb-1" />
              <p className="text-[13px] font-medium text-slate-700">No records found</p>
              <p className="text-[11.5px] text-slate-400">
                {searchQuery ? 'Try adjusting your search keywords.' : 'No data currently stored in this table.'}
              </p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse min-w-max">
              <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200 text-slate-600 text-[11px] sm:text-[11.5px] font-medium uppercase tracking-wider">
                <tr>
                  <th className="px-3.5 py-2.5 bg-slate-50">#</th>
                  {columns.map((col) => (
                    <th key={col} className="px-3.5 py-2.5 bg-slate-50 whitespace-nowrap">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[12px] sm:text-[12.5px] text-slate-700 bg-white">
                {rows.map((row, rIdx) => (
                  <tr
                    key={rIdx}
                    className="hover:bg-amber-50/30 transition-colors"
                  >
                    <td className="px-3.5 py-2 text-slate-400 font-mono text-[11px]">
                      {(currentPage - 1) * 25 + rIdx + 1}
                    </td>
                    {columns.map((col) => {
                      const val = row[col]
                      const isNumeric = typeof val === 'number'
                      return (
                        <td
                          key={col}
                          className={`px-3.5 py-2 whitespace-nowrap ${
                            isNumeric ? 'font-mono text-slate-800 tabular-nums' : 'text-slate-700'
                          }`}
                        >
                          {val !== null && val !== undefined ? String(val) : '—'}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Modal Footer with Pagination */}
        <div className="px-4 sm:px-6 py-2.5 border-t border-slate-200 bg-white flex items-center justify-between shrink-0">
          <span className="text-[12px] text-slate-500 font-normal">
            Page <span className="font-semibold text-slate-800">{currentPage}</span> of{' '}
            <span className="font-semibold text-slate-800">{totalPages}</span>
          </span>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => handlePageChange(currentPage - 1)}
              disabled={currentPage <= 1 || isLoading}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-[12px] font-medium transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Previous</span>
            </button>
            <button
              onClick={() => handlePageChange(currentPage + 1)}
              disabled={currentPage >= totalPages || isLoading}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-[12px] font-medium transition-colors cursor-pointer"
            >
              <span className="hidden sm:inline">Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

      </div>
    </div>
  )
}
