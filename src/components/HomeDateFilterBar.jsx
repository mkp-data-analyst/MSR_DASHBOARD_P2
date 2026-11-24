import React, { useState } from 'react'
import {
  Calendar,
  Filter,
  RefreshCw,
  ChevronDown,
  Check,
  User,
  Shield,
  Layers,
  ArrowRight,
} from 'lucide-react'
import {
  formatDateToDDMMYYYY,
  parseDDMMYYYYtoInput,
  parseInputDateToDDMMYYYY,
  getDatesInRange,
} from '../services/msrPerformanceService'
import { ROLES } from '../constants/auth'

export function HomeDateFilterBar({
  selectedDate, // 'DD-MM-YYYY' or { startDate, endDate }
  onDateChange,
  isLoading = false,
  onRefresh,
  totalRecords = 0,
  userRole = ROLES.ADMIN,
  availableMSRs = [],
  selectedMSR = 'ALL',
  onMSRChange,
}) {
  const [filterMode, setFilterMode] = useState('single') // 'single' | 'range'
  const [singleDateInput, setSingleDateInput] = useState(
    typeof selectedDate === 'string' ? parseDDMMYYYYtoInput(selectedDate) : '2026-11-23'
  )
  const [rangeStartInput, setRangeStartInput] = useState(
    typeof selectedDate === 'object' ? parseDDMMYYYYtoInput(selectedDate.startDate) : '2026-11-01'
  )
  const [rangeEndInput, setRangeEndInput] = useState(
    typeof selectedDate === 'object' ? parseDDMMYYYYtoInput(selectedDate.endDate) : '2026-11-23'
  )

  const handleApplySingleDate = (dateVal) => {
    setSingleDateInput(dateVal)
    const ddmmyyyy = parseInputDateToDDMMYYYY(dateVal)
    onDateChange(ddmmyyyy)
  }

  const handleApplyRange = (start, end) => {
    setRangeStartInput(start)
    setRangeEndInput(end)
    const dates = getDatesInRange(start, end)
    onDateChange(dates)
  }

  // Quick Presets
  const applyPreset = (preset) => {
    const today = new Date('2026-11-23T00:00:00') // Anchor to target date 23 Nov 2026
    if (preset === 'today') {
      setFilterMode('single')
      const todayStr = formatDateToDDMMYYYY(today)
      setSingleDateInput(parseDDMMYYYYtoInput(todayStr))
      onDateChange(todayStr)
    } else if (preset === 'yesterday') {
      setFilterMode('single')
      const yest = new Date(today)
      yest.setDate(yest.getDate() - 1)
      const yestStr = formatDateToDDMMYYYY(yest)
      setSingleDateInput(parseDDMMYYYYtoInput(yestStr))
      onDateChange(yestStr)
    } else if (preset === 'last7') {
      setFilterMode('range')
      const start = new Date(today)
      start.setDate(start.getDate() - 6)
      const startStr = formatDateToDDMMYYYY(start)
      const endStr = formatDateToDDMMYYYY(today)
      setRangeStartInput(parseDDMMYYYYtoInput(startStr))
      setRangeEndInput(parseDDMMYYYYtoInput(endStr))
      onDateChange(getDatesInRange(startStr, endStr))
    } else if (preset === 'month') {
      setFilterMode('range')
      const start = new Date(today.getFullYear(), today.getMonth(), 1)
      const startStr = formatDateToDDMMYYYY(start)
      const endStr = formatDateToDDMMYYYY(today)
      setRangeStartInput(parseDDMMYYYYtoInput(startStr))
      setRangeEndInput(parseDDMMYYYYtoInput(endStr))
      onDateChange(getDatesInRange(startStr, endStr))
    }
  }

  const isTodayActive =
    filterMode === 'single' &&
    parseInputDateToDDMMYYYY(singleDateInput) === '23-11-2026'

  return (
    <div className="w-full bg-white border border-slate-200/90 rounded-2xl p-4 shadow-2xs font-sans">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        
        {/* Left: Section Eyebrow + Date Presets */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-amber-50 text-amber-700 border border-amber-200/80">
                <Calendar className="w-4 h-4 text-amber-600" />
              </span>
              <h2 className="text-[17.5px] sm:text-[18.5px] font-semibold text-slate-900 tracking-tight leading-snug">
                Reporting Period & Date Filters
              </h2>
            </div>
            <p className="text-[12px] sm:text-[12.5px] text-slate-500 font-normal tracking-tight mt-0.5">
              Default is Today's transaction data (23 Nov 2026) across all segments
            </p>
          </div>

          {/* Quick Presets Pills */}
          <div className="flex items-center gap-1.5 flex-wrap sm:ml-2 pl-0 sm:pl-3 sm:border-l sm:border-slate-200">
            <button
              onClick={() => applyPreset('today')}
              className={`px-3 py-1 rounded-lg text-[12px] transition-all cursor-pointer ${
                isTodayActive
                  ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white font-medium shadow-xs'
                  : 'bg-slate-100 hover:bg-amber-50 hover:text-amber-800 text-slate-600 font-normal'
              }`}
            >
              Today (Default)
            </button>
            <button
              onClick={() => applyPreset('yesterday')}
              className="px-2.5 py-1 rounded-lg text-[12px] bg-slate-100 hover:bg-amber-50 hover:text-amber-800 text-slate-600 font-normal transition-all cursor-pointer"
            >
              Yesterday
            </button>
            <button
              onClick={() => applyPreset('last7')}
              className="px-2.5 py-1 rounded-lg text-[12px] bg-slate-100 hover:bg-amber-50 hover:text-amber-800 text-slate-600 font-normal transition-all cursor-pointer"
            >
              Last 7 Days
            </button>
            <button
              onClick={() => applyPreset('month')}
              className="px-2.5 py-1 rounded-lg text-[12px] bg-slate-100 hover:bg-amber-50 hover:text-amber-800 text-slate-600 font-normal transition-all cursor-pointer"
            >
              This Month (Nov)
            </button>
          </div>
        </div>

        {/* Right: Date Picker Controls + MSR Scope + Refresh */}
        <div className="flex flex-wrap items-center gap-2.5">
          
          {/* Mode Selector (Single Date vs Date Range) */}
          <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200">
            <button
              onClick={() => setFilterMode('single')}
              className={`px-2.5 py-1 rounded-md text-[11.5px] transition-all cursor-pointer ${
                filterMode === 'single'
                  ? 'bg-white text-slate-900 font-medium shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800 font-normal'
              }`}
            >
              Single Date
            </button>
            <button
              onClick={() => setFilterMode('range')}
              className={`px-2.5 py-1 rounded-md text-[11.5px] transition-all cursor-pointer ${
                filterMode === 'range'
                  ? 'bg-white text-slate-900 font-medium shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800 font-normal'
              }`}
            >
              Custom Range
            </button>
          </div>

          {/* Date Picker Inputs */}
          {filterMode === 'single' ? (
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={singleDateInput}
                onChange={(e) => handleApplySingleDate(e.target.value)}
                className="px-3 py-1.5 text-[12.5px] bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 text-slate-800 font-mono shadow-2xs"
              />
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={rangeStartInput}
                onChange={(e) => setRangeStartInput(e.target.value)}
                className="px-2.5 py-1.5 text-[12px] bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 text-slate-800 font-mono shadow-2xs"
              />
              <span className="text-slate-400 text-xs">to</span>
              <input
                type="date"
                value={rangeEndInput}
                onChange={(e) => setRangeEndInput(e.target.value)}
                className="px-2.5 py-1.5 text-[12px] bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 text-slate-800 font-mono shadow-2xs"
              />
              <button
                onClick={() => handleApplyRange(rangeStartInput, rangeEndInput)}
                className="px-2.5 py-1.5 text-[12px] font-medium bg-amber-500 hover:bg-amber-600 text-white rounded-lg transition-colors cursor-pointer"
              >
                Apply
              </button>
            </div>
          )}

          {/* MSR Scope Filter (For Admin, Manager, and Guest) */}
          {userRole !== ROLES.MSR ? (
            <div className="relative">
              <select
                value={selectedMSR}
                onChange={(e) => onMSRChange && onMSRChange(e.target.value)}
                className="px-3 py-1.5 text-[12.5px] bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 text-slate-800 font-medium shadow-2xs cursor-pointer pr-8"
              >
                <option value="ALL">All MSRs (7 Leads)</option>
                {availableMSRs.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-[12px] text-amber-900 font-medium">
              <User className="w-3.5 h-3.5 text-amber-600" />
              <span>Scope: {selectedMSR}</span>
            </div>
          )}

          {/* Record Count Badge */}
          <span className="inline-flex items-center gap-1 text-[11px] sm:text-[11.5px] font-medium text-amber-900 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200/90 tracking-tight">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            <span>{totalRecords} records</span>
          </span>

          {/* Refresh Action Button */}
          <button
            onClick={onRefresh}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-medium rounded-lg bg-white border border-slate-200/90 text-slate-700 hover:text-amber-700 hover:border-amber-300 shadow-2xs transition-all cursor-pointer disabled:opacity-50"
            title="Refresh Supabase data"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-amber-600' : 'text-slate-500'}`} />
            <span>Refresh</span>
          </button>

        </div>

      </div>
    </div>
  )
}
