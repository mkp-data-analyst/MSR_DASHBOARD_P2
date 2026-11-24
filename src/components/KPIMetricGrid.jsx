import React from 'react'
import { RefreshCw } from 'lucide-react'

/**
 * ==============================================================================
 * Exact 12 KPIs & Analytics Metrics matching the reference screenshot
 * ==============================================================================
 */
export const EXACT_REFERENCE_KPIS = [
  // ROW 1
  {
    id: 'slcv_pg1_5',
    title: 'SLCV (PG1 – PG5)',
    unit: 'in lakhs',
    value: '0.06',
    change: '-98.7% vs prev day',
    isPositive: false,
  },
  {
    id: 'mhcv_pg1_5',
    title: 'MHCV (PG1 – PG5)',
    unit: 'in lakhs',
    value: '0.16',
    change: '-99.2% vs prev day',
    isPositive: false,
  },
  {
    id: 'tmgo',
    title: 'TMGO',
    unit: 'in KL',
    value: '0.00',
    change: '-100% vs prev day',
    isPositive: false,
  },
  {
    id: 'pg6',
    title: 'PG6',
    unit: 'in lakhs',
    value: '0.00',
    change: '-100% vs prev day',
    isPositive: false,
  },
  {
    id: 'def',
    title: 'DEF',
    unit: 'in KL',
    value: '0.00',
    change: '-100% vs prev day',
    isPositive: false,
  },
  {
    id: 'brake_liner',
    title: 'BRAKE LINER',
    unit: 'in Sold Quantity',
    value: '0',
    change: '-100% vs prev day',
    isPositive: false,
  },
  // ROW 2
  {
    id: 'filters',
    title: 'FILTERS',
    unit: 'in lakhs',
    value: '0.04',
    change: '-99.6% vs prev day',
    isPositive: false,
  },
  {
    id: 'clutch',
    title: 'CLUTCH',
    unit: 'in lakhs',
    value: '0.00',
    change: '-100% vs prev day',
    isPositive: false,
  },
  {
    id: 'focus_slcv',
    title: 'FOCUS PART (SLCV)',
    unit: 'in lakhs',
    value: '0.02',
    change: '-90.0% vs prev day',
    isPositive: false,
  },
  {
    id: 'focus_mhcv',
    title: 'FOCUS PART (MHCV)',
    unit: 'in lakhs',
    value: '0.00',
    change: '-100% vs prev day',
    isPositive: false,
  },
  {
    id: 'vcp',
    title: 'VCP',
    unit: 'in lakhs',
    value: '0.00',
    change: '0.0% vs prev day',
    isPositive: true,
  },
  {
    id: 'tga',
    title: 'TGA',
    unit: 'in lakhs',
    value: '0.00',
    change: '0.0% vs prev day',
    isPositive: true,
  },
]

export function KPIMetricGrid({
  metrics = EXACT_REFERENCE_KPIS,
  isLoading = false,
  onRefresh,
}) {
  return (
    <section className="w-full">
      
      {/* Section Header: Sharp, clean, professional hierarchy */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3 pb-2.5 border-b border-slate-200/80">
        <div>
          <h2 className="text-[17.5px] sm:text-[18.5px] font-semibold text-slate-900 tracking-tight leading-snug">
            KPIs & Analytics
          </h2>
          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
            <span className="text-[12px] sm:text-[12.5px] text-slate-500 font-normal tracking-tight">
              Today's Sales Performance Data
            </span>

            {/* Enterprise Aggregate pill */}
            <span className="inline-flex items-center text-[11px] sm:text-[11.5px] font-medium text-amber-900 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200/90 tracking-tight">
              Enterprise Aggregate
            </span>

            {/* Live Supabase Indicator */}
            {isLoading ? (
              <span className="inline-flex items-center gap-1.5 text-[11px] sm:text-[11.5px] font-medium text-amber-800 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200/90 tracking-tight">
                <RefreshCw className="w-2.5 h-2.5 animate-spin text-amber-600" />
                Syncing live...
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[11px] sm:text-[11.5px] font-medium text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200/80 tracking-tight">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Live Supabase
              </span>
            )}
          </div>
        </div>

        {/* Refresh Action */}
        <button
          onClick={onRefresh}
          disabled={isLoading}
          className="self-start sm:self-center inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[12.5px] font-medium rounded-lg bg-white border border-slate-200/90 text-slate-700 hover:text-amber-700 hover:border-amber-300 shadow-2xs transition-all cursor-pointer disabled:opacity-50"
          title="Refresh live sales data"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-amber-600' : 'text-slate-500'}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* 12 KPI Metric Cards: Completely non-bold, sharp, and slightly lifted font sizing */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-2.5">
        {metrics.map((metric) => (
          <div
            key={metric.id}
            className="bg-white border border-slate-200/90 rounded-xl p-3 sm:p-3.5 shadow-2xs hover:border-slate-300 transition-all flex flex-col justify-between min-h-[94px]"
          >
            <div>
              {/* Card Label: Completely non-bold, sharp, clean font styling */}
              <div className="leading-snug truncate">
                <span
                  className="text-[12px] sm:text-[12.5px] font-normal text-slate-600 tracking-tight"
                  title={`${metric.title} (${metric.unit})`}
                >
                  {metric.title}
                </span>
                <span className="text-[11px] sm:text-[11.5px] font-normal text-slate-400 ml-1">
                  ({metric.unit})
                </span>
              </div>

              {/* Main KPI Value: Clean, sharp semi-bold tabular figures */}
              <div className="text-[26.5px] sm:text-[28.5px] font-semibold tracking-tight text-slate-900 leading-none mt-1.5 mb-1.5 tabular-nums">
                {metric.value}
              </div>
            </div>

            {/* Comparison Delta Line */}
            <p
              className={`text-[11.5px] sm:text-[12px] font-medium leading-none tracking-tight ${
                metric.isPositive ? 'text-[#059669]' : 'text-[#dc2626]'
              }`}
            >
              {metric.change}
            </p>
          </div>
        ))}
      </div>

    </section>
  )
}
