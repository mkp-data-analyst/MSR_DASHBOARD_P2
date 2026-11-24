import React, { useState } from 'react'
import { motion } from 'framer-motion'
import {
  FileText,
  CheckCircle,
  Clock,
  AlertCircle,
  Filter,
  Plus,
  ArrowUpRight,
  ArrowDownRight,
  Download,
  Eye,
  ShieldCheck,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { ROLES } from '../constants/auth'
import { MSR_DIVISIONS, MSR_REGIONS } from '../constants/msrConstants'

export function MSRMonthlyReportsView({ reports, onApproveReport }) {
  const { hasRole, role, user } = useAuth()
  const isManagerOrAdmin = hasRole([ROLES.ADMIN, ROLES.MANAGER])

  const [filterDivision, setFilterDivision] = useState('ALL')
  const [filterStatus, setFilterStatus] = useState('ALL')
  const [selectedReport, setSelectedReport] = useState(null)

  const filteredReports = reports.filter((r) => {
    if (filterDivision !== 'ALL' && r.division !== filterDivision) return false
    if (filterStatus !== 'ALL' && r.status !== filterStatus) return false
    return true
  })

  const getStatusBadge = (status) => {
    switch (status) {
      case 'approved':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle className="w-3 h-3" />
            Approved
          </span>
        )
      case 'under_review':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            <Clock className="w-3 h-3" />
            Under Review
          </span>
        )
      case 'submitted':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-900 border border-amber-200">
            <Clock className="w-3 h-3 text-amber-700" />
            Submitted
          </span>
        )
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
            Draft
          </span>
        )
    }
  }

  return (
    <div className="space-y-5">
      
      {/* Top Banner & Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            MSR Monthly Reports & Performance Summary
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Division-level aggregation with Row-Level Security (RLS) enforcement
          </p>
        </div>

        {/* Filter Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={filterDivision}
            onChange={(e) => setFilterDivision(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-medium focus:outline-hidden focus:ring-2 focus:ring-blue-500"
          >
            <option value="ALL">All Divisions</option>
            {MSR_DIVISIONS.filter(d => d.id !== 'ALL').map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-medium focus:outline-hidden focus:ring-2 focus:ring-blue-500"
          >
            <option value="ALL">All Statuses</option>
            <option value="approved">Approved</option>
            <option value="submitted">Submitted</option>
            <option value="under_review">Under Review</option>
            <option value="draft">Draft</option>
          </select>
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 uppercase tracking-wider text-[10px]">
              <tr>
                <th className="p-4">Division & Month</th>
                <th className="p-4">Representative</th>
                <th className="p-4">Target (INR)</th>
                <th className="p-4">Actual Billed</th>
                <th className="p-4">Achievement %</th>
                <th className="p-4">Orders</th>
                <th className="p-4">Margin %</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredReports.map((report) => {
                const isOver = report.actual_sales >= report.monthly_target
                return (
                  <tr key={report.id} className="hover:bg-slate-50/80 transition-colors">
                    
                    {/* Division & Month */}
                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">{report.division}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-900 border border-amber-200/80 font-medium">
                          {report.report_month}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5 truncate max-w-[180px]">
                        {report.region}
                      </p>
                    </td>

                    {/* Sales Rep */}
                    <td className="p-4">
                      <span className="font-semibold text-slate-800">{report.sales_rep_name}</span>
                    </td>

                    {/* Target */}
                    <td className="p-4 font-mono font-medium text-slate-600">
                      ₹{report.monthly_target.toLocaleString('en-IN')}
                    </td>

                    {/* Actual Billed */}
                    <td className="p-4 font-mono font-bold text-slate-900">
                      ₹{report.actual_sales.toLocaleString('en-IN')}
                    </td>

                    {/* Achievement */}
                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        <span className={`font-bold ${isOver ? 'text-emerald-600' : 'text-amber-600'}`}>
                          {report.achievement_pct}%
                        </span>
                        {isOver ? (
                          <ArrowUpRight className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <ArrowDownRight className="w-3.5 h-3.5 text-amber-600" />
                        )}
                      </div>
                      {/* Micro Progress Bar */}
                      <div className="w-20 bg-slate-100 rounded-full h-1.5 mt-1 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${isOver ? 'bg-emerald-500' : 'bg-amber-500'}`}
                          style={{ width: `${Math.min(100, report.achievement_pct)}%` }}
                        />
                      </div>
                    </td>

                    {/* Total Orders */}
                    <td className="p-4 font-medium text-slate-700">
                      {report.total_orders}
                    </td>

                    {/* Gross Margin */}
                    <td className="p-4 font-semibold text-slate-800">
                      {report.gross_margin_pct}%
                    </td>

                    {/* Status */}
                    <td className="p-4">
                      {getStatusBadge(report.status)}
                    </td>

                    {/* Actions */}
                    <td className="p-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setSelectedReport(report)}
                          title="View Details"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {isManagerOrAdmin && report.status !== 'approved' && (
                          <button
                            onClick={() => onApproveReport && onApproveReport(report.id)}
                            className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold transition-all"
                          >
                            Approve
                          </button>
                        )}
                      </div>
                    </td>

                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail Slideover / Modal */}
      {selectedReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full border border-slate-200 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                MSR Report Details • {selectedReport.division}
              </h3>
              <button
                onClick={() => setSelectedReport(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-slate-50 rounded-xl">
                  <span className="text-slate-400 font-bold uppercase text-[10px]">Division</span>
                  <p className="font-bold text-slate-900 text-sm mt-0.5">{selectedReport.division}</p>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl">
                  <span className="text-slate-400 font-bold uppercase text-[10px]">Report Month</span>
                  <p className="font-bold text-slate-900 text-sm mt-0.5">{selectedReport.report_month}</p>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl">
                  <span className="text-slate-400 font-bold uppercase text-[10px]">Monthly Target</span>
                  <p className="font-bold text-slate-900 text-sm mt-0.5">₹{selectedReport.monthly_target.toLocaleString('en-IN')}</p>
                </div>
                <div className="p-3 bg-amber-50 rounded-xl border border-amber-200">
                  <span className="text-amber-800 font-bold uppercase text-[10px]">Actual Billed</span>
                  <p className="font-bold text-amber-950 text-sm mt-0.5">₹{selectedReport.actual_sales.toLocaleString('en-IN')}</p>
                </div>
              </div>

              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-slate-400 font-bold uppercase text-[10px]">Field Notes</span>
                <p className="text-slate-700 mt-1">{selectedReport.notes || 'No notes attached to this report.'}</p>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setSelectedReport(null)}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}
