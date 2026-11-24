import React, { useState } from 'react'
import {
  Search,
  X,
  FileSpreadsheet,
  Download,
  ArrowUpRight,
  ArrowDownRight,
  Building,
  Eye,
} from 'lucide-react'
import * as XLSX from 'xlsx'

const SAMPLE_PERFORMANCE_ROWS = [
  {
    id: 'dsr-01',
    name: 'Amit Shinde',
    hub: 'Mumbai Central Depot',
    slcv: '₹48,90,250',
    mhcv: '₹12,40,000',
    tmgo: '34.2 KL',
    def: '28.5 KL',
    spares: '₹14,50,000',
    target: 7500000,
    actual: 8250250,
    achievement: 110.0,
    status: 'Approved',
  },
  {
    id: 'dsr-02',
    name: 'Vikram Joshi',
    hub: 'Nagpur & Vidarbha Hub',
    slcv: '₹18,50,000',
    mhcv: '₹79,20,000',
    tmgo: '18.4 KL',
    def: '14.2 KL',
    spares: '₹22,10,000',
    target: 12000000,
    actual: 11980000,
    achievement: 99.8,
    status: 'Submitted',
  },
  {
    id: 'dsr-03',
    name: 'Ravi Ahuja',
    hub: 'Pune Highway Corridor',
    slcv: '₹24,10,000',
    mhcv: '₹15,80,000',
    tmgo: '42.0 KL',
    def: '31.0 KL',
    spares: '₹34,50,000',
    target: 7000000,
    actual: 7650000,
    achievement: 109.3,
    status: 'Approved',
  },
  {
    id: 'dsr-04',
    name: 'Karthik Raman',
    hub: 'Karnataka Transit Depot',
    slcv: '₹14,80,000',
    mhcv: '₹19,20,000',
    tmgo: '30.1 KL',
    def: '12.5 KL',
    spares: '₹18,20,000',
    target: 5500000,
    actual: 5220000,
    achievement: 94.9,
    status: 'Under Review',
  },
  {
    id: 'dsr-05',
    name: 'Sunil Chouhan',
    hub: 'Indore & MP Hub',
    slcv: '₹22,40,000',
    mhcv: '₹28,50,000',
    tmgo: '26.8 KL',
    def: '18.0 KL',
    spares: '₹19,40,000',
    target: 6500000,
    actual: 7030000,
    achievement: 108.2,
    status: 'Approved',
  },
]

export function SalesPerformanceTable({ onExportPDF }) {
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedRow, setSelectedRow] = useState(null)

  const liveDate = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).toUpperCase() // e.g. "23 NOV 2026"

  const filtered = SAMPLE_PERFORMANCE_ROWS.filter((row) => {
    if (!searchTerm) return true
    const term = searchTerm.toLowerCase()
    return (
      row.name.toLowerCase().includes(term) ||
      row.hub.toLowerCase().includes(term) ||
      row.status.toLowerCase().includes(term)
    )
  })

  const handleExportToExcel = () => {
    const ws = XLSX.utils.json_to_sheet(filtered)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'DSR_Sales_Performance')
    XLSX.writeFile(wb, `DSR_Sales_Performance_${new Date().toISOString().slice(0, 10)}.xlsx`)
  }

  return (
    <>
      <div className="w-full bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-2xs font-sans">
        
        {/* Table Controls Header: Dynamic Live Title + Search Bar + Export Buttons */}
        <div className="p-3.5 border-b border-slate-200/80 bg-slate-50/70 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          
          {/* Dynamic Live Table Title */}
          <h3 className="text-[13px] sm:text-[14px] font-semibold text-slate-800 tracking-tight uppercase">
            DSR / MSR WISE SALES ON {liveDate}
          </h3>

          {/* Right: Search Input + Export to Excel */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            
            {/* Search Input */}
            <div className="relative min-w-[220px] sm:min-w-[260px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search DSR or sales segment..."
                className="w-full pl-9 pr-8 py-1.5 text-[12.5px] bg-white border border-slate-300/80 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-slate-800 placeholder-slate-400 transition-all shadow-2xs"
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded cursor-pointer"
                  title="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Export to Excel Button */}
            <button
              onClick={handleExportToExcel}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-[12.5px] font-medium rounded-lg bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white shadow-2xs transition-colors cursor-pointer shrink-0"
              title="Download visible sales data into Excel spreadsheet"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Export to Excel</span>
            </button>

          </div>
        </div>

        {/* High-Contrast Responsive Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 font-medium border-b border-slate-200 uppercase tracking-wider text-[11.5px]">
              <tr>
                <th className="p-3.5">Representative & Depot</th>
                <th className="p-3.5">SLCV (PG1-5)</th>
                <th className="p-3.5">MHCV (PG1-5)</th>
                <th className="p-3.5">TMGO</th>
                <th className="p-3.5">DEF</th>
                <th className="p-3.5">Spares</th>
                <th className="p-3.5">Target</th>
                <th className="p-3.5">Actual Billed</th>
                <th className="p-3.5">Achievement %</th>
                <th className="p-3.5 text-center">Status</th>
                <th className="p-3.5 text-right">View</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((row) => {
                const isOver = row.achievement >= 100
                return (
                  <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                    
                    <td className="p-3.5">
                      <p className="font-medium text-slate-900 text-[12.5px]">{row.name}</p>
                      <span className="text-[11.5px] text-slate-400 font-normal">{row.hub}</span>
                    </td>

                    <td className="p-3.5 font-mono text-slate-700 text-[12.5px]">{row.slcv}</td>
                    <td className="p-3.5 font-mono text-slate-700 text-[12.5px]">{row.mhcv}</td>
                    <td className="p-3.5 font-mono font-normal text-slate-800 text-[12.5px]">{row.tmgo}</td>
                    <td className="p-3.5 font-mono font-normal text-slate-800 text-[12.5px]">{row.def}</td>
                    <td className="p-3.5 font-mono text-slate-700 text-[12.5px]">{row.spares}</td>

                    <td className="p-3.5 font-mono text-slate-500 font-normal text-[12.5px]">
                      ₹{(row.target / 100000).toFixed(2)}L
                    </td>

                    <td className="p-3.5 font-mono font-semibold text-slate-900 text-[12.5px]">
                      ₹{(row.actual / 100000).toFixed(2)}L
                    </td>

                    <td className="p-3.5">
                      <div className="flex items-center gap-1.5">
                        <span className={`font-semibold tabular-nums text-[12.5px] ${isOver ? 'text-emerald-600' : 'text-amber-600'}`}>
                          {row.achievement}%
                        </span>
                        {isOver ? (
                          <ArrowUpRight className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <ArrowDownRight className="w-3.5 h-3.5 text-amber-600" />
                        )}
                      </div>
                      <div className="w-16 bg-slate-100 rounded-full h-1 mt-1 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${isOver ? 'bg-emerald-500' : 'bg-amber-500'}`}
                          style={{ width: `${Math.min(100, row.achievement)}%` }}
                        />
                      </div>
                    </td>

                    <td className="p-3.5 text-center">
                      <span
                        className={`inline-block text-[11px] font-medium px-2 py-0.5 rounded-full border ${
                          row.status === 'Approved'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : row.status === 'Submitted'
                            ? 'bg-blue-50 text-blue-800 border-blue-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>

                    <td className="p-3.5 text-right">
                      <button
                        onClick={() => setSelectedRow(row)}
                        className="p-1 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 cursor-pointer"
                        title="View details"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>

                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Row Detail Modal */}
      {selectedRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-slate-200 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-semibold text-slate-900 tracking-tight">
                {selectedRow.name} • {selectedRow.hub}
              </h3>
              <button
                onClick={() => setSelectedRow(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-slate-400 font-medium uppercase text-[10px]">Monthly Target</span>
                <p className="font-semibold text-slate-900 text-sm mt-0.5">₹{(selectedRow.target / 100000).toFixed(2)} Lakhs</p>
              </div>
              <div className="p-3 bg-blue-50 rounded-xl">
                <span className="text-blue-700 font-medium uppercase text-[10px]">Actual Billed</span>
                <p className="font-semibold text-blue-950 text-sm mt-0.5">₹{(selectedRow.actual / 100000).toFixed(2)} Lakhs</p>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-slate-400 font-medium uppercase text-[10px]">DEF Volume</span>
                <p className="font-semibold text-slate-900 mt-0.5">{selectedRow.def}</p>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-slate-400 font-medium uppercase text-[10px]">TMGO Lubricants</span>
                <p className="font-semibold text-slate-900 mt-0.5">{selectedRow.tmgo}</p>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setSelectedRow(null)}
                className="px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
