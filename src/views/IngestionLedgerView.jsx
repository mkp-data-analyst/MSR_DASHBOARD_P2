import React, { useState } from 'react'
import {
  Table,
  Search,
  Filter,
  FileSpreadsheet,
  Download,
  Calendar,
  Building,
  CheckCircle,
} from 'lucide-react'
import * as XLSX from 'xlsx'

export function IngestionLedgerView({ transactions, onOpenExcelModal }) {
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedDivision, setSelectedDivision] = useState('ALL')

  const filtered = transactions.filter((tx) => {
    if (selectedDivision !== 'ALL' && tx.division !== selectedDivision) return false
    if (searchTerm) {
      const term = searchTerm.toLowerCase()
      const matchInv = tx.invoice_number?.toLowerCase().includes(term)
      const matchCust = tx.customer_name?.toLowerCase().includes(term)
      const matchPart = tx.part_number?.toLowerCase().includes(term)
      const matchRep = tx.sales_rep_name?.toLowerCase().includes(term)
      if (!matchInv && !matchCust && !matchPart && !matchRep) return false
    }
    return true
  })

  const exportCurrentLedgerToExcel = () => {
    const ws = XLSX.utils.json_to_sheet(filtered)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Ingestion_Ledger')
    XLSX.writeFile(wb, `MSR_Ingestion_Ledger_${new Date().toISOString().split('T')[0]}.xlsx`)
  }

  return (
    <div className="space-y-5">
      {/* Search & Actions Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Granular Ingestion Ledger (msr_sales_transactions)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Parsed from Oracle INSIGHT ERP wholesale files • {filtered.length} line items displayed
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Search Input */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search invoice, dealer, SKU..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="text-xs bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2 w-56 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <select
            value={selectedDivision}
            onChange={(e) => setSelectedDivision(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-medium focus:outline-hidden focus:ring-2 focus:ring-blue-500"
          >
            <option value="ALL">All Segments</option>
            <option value="SLCV">SLCV</option>
            <option value="MHCV">MHCV</option>
            <option value="Spares">Spares</option>
            <option value="Lubricants">Lubricants</option>
            <option value="Tires">Tires</option>
          </select>

          <button
            onClick={exportCurrentLedgerToExcel}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Export XLSX</span>
          </button>

          <button
            onClick={onOpenExcelModal}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white text-xs font-semibold shadow-xs transition-all cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Upload New Chunks</span>
          </button>
        </div>
      </div>

      {/* Ledger Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 uppercase tracking-wider text-[10px]">
              <tr>
                <th className="p-4">Invoice # & Date</th>
                <th className="p-4">Customer / Dealer</th>
                <th className="p-4">Division</th>
                <th className="p-4">SKU / Description</th>
                <th className="p-4 text-right">Qty</th>
                <th className="p-4 text-right">Taxable</th>
                <th className="p-4 text-right">Final Amount</th>
                <th className="p-4">Sales Rep</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((tx) => (
                <tr key={tx.id} className="hover:bg-slate-50/80 transition-colors">
                  
                  <td className="p-4">
                    <span className="font-mono font-bold text-blue-600">
                      {tx.invoice_number}
                    </span>
                    <p className="text-[11px] text-slate-400 mt-0.5">{tx.invoice_date}</p>
                  </td>

                  <td className="p-4">
                    <p className="font-semibold text-slate-800">{tx.customer_name}</p>
                    <span className="text-[10px] text-slate-400 font-mono">
                      {tx.customer_code} • {tx.dealer_code || 'Direct'}
                    </span>
                  </td>

                  <td className="p-4">
                    <span className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                      {tx.division}
                    </span>
                  </td>

                  <td className="p-4">
                    <p className="font-mono text-slate-800 font-medium">{tx.part_number}</p>
                    <p className="text-[11px] text-slate-500 truncate max-w-[200px]">{tx.part_description}</p>
                  </td>

                  <td className="p-4 text-right font-medium text-slate-700">
                    {tx.quantity}
                  </td>

                  <td className="p-4 text-right font-mono text-slate-600">
                    ₹{(tx.taxable_amount || 0).toLocaleString('en-IN')}
                  </td>

                  <td className="p-4 text-right font-mono font-bold text-slate-900">
                    ₹{tx.invoice_amount.toLocaleString('en-IN')}
                  </td>

                  <td className="p-4 text-slate-600 font-medium">
                    {tx.sales_rep_name || 'System Rep'}
                  </td>

                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
