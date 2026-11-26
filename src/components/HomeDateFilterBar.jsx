import React from 'react'
import {
  Calendar,
  RefreshCw,
  User,
  ChevronDown,
} from 'lucide-react'
import {
  formatISODateToDDMMYYYY,
  getTodayISODate,
  getCurrentCalendarMonthKey,
} from '../services/msrPerformanceService'
import { ROLES } from '../constants/auth'

export function HomeDateFilterBar({
  availableMonths = [],
  activePeriod, // { mode: 'month'|'today'|'custom', monthKey, startDate, endDate, fallbackNote }
  onPeriodChange,
  isLoading = false,
  onRefresh,
  totalFilteredRows = 0,
  userRole = ROLES.ADMIN,
  availableMSRs = [],
  selectedMSR = 'ALL',
  resolvedMSRName = null,
  onMSRChange,
}) {
  const currentCalendarKey = getCurrentCalendarMonthKey()
  const hasCurrentCalendarMonth = availableMonths.some(
    (m) => m.monthKey === currentCalendarKey && m.rowCount > 0
  )

  const handleThisMonthClick = () => {
    const targetMonth =
      availableMonths.find((m) => m.monthKey === currentCalendarKey && m.rowCount > 0) ||
      availableMonths[0]
    if (!targetMonth) return
    onPeriodChange({
      mode: 'month',
      monthKey: targetMonth.monthKey,
      startDate: targetMonth.startDate,
      endDate: targetMonth.endDate,
      isFallbackMonth: targetMonth.monthKey !== currentCalendarKey,
    })
  }

  const handleMonthDropdownChange = (monthKey) => {
    const found = availableMonths.find((m) => m.monthKey === monthKey)
    if (!found) return
    onPeriodChange({
      mode: 'month',
      monthKey: found.monthKey,
      startDate: found.startDate,
      endDate: found.endDate,
      isFallbackMonth: false,
    })
  }

  const handleTodayClick = () => {
    const todayIso = getTodayISODate()
    onPeriodChange({
      mode: 'today',
      monthKey: activePeriod?.monthKey || '',
      startDate: todayIso,
      endDate: todayIso,
      isFallbackMonth: false,
    })
  }

  const handleCustomModeClick = () => {
    const fallbackStart = activePeriod?.startDate || availableMonths[0]?.startDate || getTodayISODate()
    const fallbackEnd = activePeriod?.endDate || availableMonths[0]?.endDate || getTodayISODate()
    onPeriodChange({
      mode: 'custom',
      monthKey: activePeriod?.monthKey || '',
      startDate: fallbackStart,
      endDate: fallbackEnd,
      isFallbackMonth: false,
    })
  }

  const handleCustomDateChange = (newStart, newEnd) => {
    if (!newStart || !newEnd) return
    const start = newStart <= newEnd ? newStart : newEnd
    const end = newStart <= newEnd ? newEnd : newStart
    onPeriodChange({
      mode: 'custom',
      monthKey: '',
      startDate: start,
      endDate: end,
      isFallbackMonth: false,
    })
  }

  const activeMonthObj = availableMonths.find((m) => m.monthKey === activePeriod?.monthKey)
  const rangeLabel =
    activePeriod?.startDate && activePeriod?.endDate
      ? activePeriod.startDate === activePeriod.endDate
        ? formatISODateToDDMMYYYY(activePeriod.startDate)
        : `${formatISODateToDDMMYYYY(activePeriod.startDate)} to ${formatISODateToDDMMYYYY(activePeriod.endDate)}`
      : '—'

  return (
    <div className="w-full bg-white border border-slate-200/90 rounded-xl sm:rounded-2xl p-2.5 sm:p-3.5 shadow-2xs font-sans">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3.5">
        
        {/* Left: Period Controls & Live Filtered Record Count */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap min-w-0">
          
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="p-1 sm:p-1.5 rounded-lg bg-amber-50 text-amber-700 border border-amber-200/80">
              <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-600" />
            </span>
            <span className="text-[12px] sm:text-[13px] font-medium text-slate-800 tracking-tight">
              {activePeriod?.mode === 'month' && activeMonthObj
                ? activeMonthObj.monthLabel
                : activePeriod?.mode === 'today'
                ? 'Today'
                : 'Custom'}
            </span>
          </div>

          {/* Preset Filter Pills (Mobile-First Wrapping) */}
          <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200/80 text-[11px] sm:text-[12px] flex-wrap">
            
            <button
              type="button"
              onClick={handleThisMonthClick}
              disabled={availableMonths.length === 0}
              className={`px-2 sm:px-2.5 py-1 rounded-md transition-all cursor-pointer font-medium disabled:opacity-50 ${
                activePeriod?.mode === 'month' &&
                ((hasCurrentCalendarMonth && activePeriod?.monthKey === currentCalendarKey) ||
                  (!hasCurrentCalendarMonth && activePeriod?.monthKey === availableMonths[0]?.monthKey))
                  ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title={
                hasCurrentCalendarMonth
                  ? 'Current calendar month'
                  : `Current calendar month has no records; shows latest (${availableMonths[0]?.monthLabel || '—'})`
              }
            >
              This Month
            </button>

            {/* Month Picker: Only months present in msr_earn_history_data */}
            <div className="relative inline-flex items-center">
              <select
                value={activePeriod?.mode === 'month' ? (activePeriod.monthKey || '') : ''}
                onChange={(e) => handleMonthDropdownChange(e.target.value)}
                disabled={availableMonths.length === 0}
                aria-label="Select available reporting month"
                className={`pl-2 pr-6 py-1 text-[11px] sm:text-[12px] font-medium rounded-md appearance-none cursor-pointer transition-all focus:outline-none focus:ring-2 focus:ring-amber-500/20 disabled:opacity-50 ${
                  activePeriod?.mode === 'month'
                    ? 'bg-amber-50 text-amber-900 border border-amber-300'
                    : 'bg-white text-slate-700 hover:text-amber-800 border border-slate-200/90'
                }`}
              >
                {activePeriod?.mode !== 'month' && (
                  <option value="">Month...</option>
                )}
                {availableMonths.map((m) => (
                  <option key={m.monthKey} value={m.monthKey} className="bg-white text-slate-900">
                    {m.monthLabel}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3 h-3 absolute right-1.5 pointer-events-none text-slate-500" />
            </div>

            <button
              type="button"
              onClick={handleTodayClick}
              className={`px-2 sm:px-2.5 py-1 rounded-md transition-all cursor-pointer font-medium ${
                activePeriod?.mode === 'today'
                  ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Today
            </button>

            <button
              type="button"
              onClick={handleCustomModeClick}
              className={`px-2 sm:px-2.5 py-1 rounded-md transition-all cursor-pointer font-medium ${
                activePeriod?.mode === 'custom'
                  ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Custom
            </button>
          </div>

          {/* Active Date Range & Filtered Record Count Badge */}
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-900 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200/90 shrink-0 tabular-nums">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
            <span>{totalFilteredRows.toLocaleString('en-IN')} records</span>
            <span className="text-amber-700/70 hidden sm:inline">({rangeLabel})</span>
          </span>

          {activePeriod?.isFallbackMonth && activeMonthObj && (
            <span className="text-[10.5px] font-normal text-amber-800 bg-amber-50/70 border border-amber-200 px-2 py-0.5 rounded-md">
              Latest data: {activeMonthObj.monthLabel}
            </span>
          )}
        </div>

        {/* Right: Custom Range Inputs + MSR Scope Filter + Refresh */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 flex-wrap">
          
          {activePeriod?.mode === 'custom' && (
            <div className="flex items-center gap-1 bg-slate-50 p-1 rounded-lg border border-slate-200 text-xs w-full sm:w-auto">
              <input
                type="date"
                aria-label="Custom start date"
                value={activePeriod.startDate || ''}
                onChange={(e) => handleCustomDateChange(e.target.value, activePeriod.endDate)}
                className="flex-1 sm:flex-none min-w-0 px-1.5 py-1 text-[11px] sm:text-[12px] bg-white border border-slate-300 rounded focus:ring-1 focus:ring-amber-500 focus:border-amber-500 text-slate-800 font-mono shadow-2xs"
              />
              <span className="text-slate-400 text-[10px] shrink-0">to</span>
              <input
                type="date"
                aria-label="Custom end date"
                value={activePeriod.endDate || ''}
                onChange={(e) => handleCustomDateChange(activePeriod.startDate, e.target.value)}
                className="flex-1 sm:flex-none min-w-0 px-1.5 py-1 text-[11px] sm:text-[12px] bg-white border border-slate-300 rounded focus:ring-1 focus:ring-amber-500 focus:border-amber-500 text-slate-800 font-mono shadow-2xs"
              />
            </div>
          )}

          {/* MSR Dropdown (Admin / Manager / Guest) vs Read-only MSR chip */}
          {userRole !== ROLES.MSR ? (
            <div className="relative flex-1 sm:flex-none min-w-[130px] sm:min-w-0">
              <select
                value={selectedMSR}
                onChange={(e) => onMSRChange && onMSRChange(e.target.value)}
                aria-label="Filter by MSR"
                className="w-full sm:w-auto px-2.5 py-1 sm:py-1.5 text-[11.5px] sm:text-[12.5px] bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 text-slate-800 font-medium shadow-2xs cursor-pointer sm:max-w-[200px] truncate"
              >
                <option value="ALL">All MSRs ({availableMSRs.length || 7})</option>
                {availableMSRs.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-[11.5px] text-amber-900 font-medium shrink-0">
              <User className="w-3 h-3 text-amber-600 shrink-0" />
              <span className="truncate max-w-[160px]">{resolvedMSRName || 'My Territory'}</span>
            </div>
          )}

          {/* Refresh */}
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="inline-flex items-center gap-1 px-2.5 py-1 sm:py-1.5 text-[11.5px] sm:text-[12.5px] font-medium rounded-lg bg-white border border-slate-200/90 text-slate-700 hover:text-amber-700 hover:border-amber-300 shadow-2xs transition-all cursor-pointer disabled:opacity-50 shrink-0"
            title="Refresh live dashboard data"
          >
            <RefreshCw className={`w-3 h-3 sm:w-3.5 sm:h-3.5 ${isLoading ? 'animate-spin text-amber-600' : 'text-slate-500'}`} />
            <span>Refresh</span>
          </button>

        </div>

      </div>
    </div>
  )
}
