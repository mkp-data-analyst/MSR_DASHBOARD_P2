import React from 'react'
import {
  Package,
  Fuel,
  Wrench,
} from 'lucide-react'
import { SEGMENTS } from '../services/msrPerformanceService'

export function HomeSegmentSummaryCards({ segmentSummaries, isLoading = false }) {
  const cards = [
    {
      id: SEGMENTS.PG_PART,
      title: 'PG PART (PG1–PG5)',
      icon: Wrench,
      data: segmentSummaries?.[SEGMENTS.PG_PART] || { totalTransactions: 0, totalActivation: 0, totalPoints: 0 },
      theme: {
        border: 'border-amber-200/90',
        badge: 'bg-amber-50 text-amber-900 border-amber-300',
        topStrip: 'bg-gradient-to-r from-amber-400 to-amber-500',
        accentBg: 'bg-amber-50',
      },
    },
    {
      id: SEGMENTS.PG6,
      title: 'PG6',
      icon: Package,
      data: segmentSummaries?.[SEGMENTS.PG6] || { totalTransactions: 0, totalActivation: 0, totalPoints: 0 },
      theme: {
        border: 'border-orange-200/90',
        badge: 'bg-orange-50 text-orange-900 border-orange-300',
        topStrip: 'bg-gradient-to-r from-orange-400 to-orange-500',
        accentBg: 'bg-orange-50',
      },
    },
    {
      id: SEGMENTS.TMGO,
      title: 'TMGO',
      icon: Fuel,
      data: segmentSummaries?.[SEGMENTS.TMGO] || { totalTransactions: 0, totalActivation: 0, totalPoints: 0 },
      theme: {
        border: 'border-yellow-200/90',
        badge: 'bg-yellow-50 text-yellow-900 border-yellow-300',
        topStrip: 'bg-gradient-to-r from-yellow-400 to-amber-500',
        accentBg: 'bg-yellow-50',
      },
    },
  ]

  return (
    <section className="w-full" aria-label="Segment summary cards">
      {/* 3 Compact Segment Summary Cards (Mobile-First Responsive Grid) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3.5">
        {cards.map((card) => {
          const Icon = card.icon
          const { totalTransactions, totalActivation, totalPoints } = card.data

          return (
            <div
              key={card.id}
              className={`bg-white border ${card.theme.border} rounded-xl sm:rounded-2xl shadow-2xs overflow-hidden flex flex-col justify-between transition-all hover:shadow-xs hover:border-amber-400`}
            >
              {/* Top Subtle Accent Strip */}
              <div className={`h-1 w-full ${card.theme.topStrip}`} />

              <div className="p-2.5 sm:p-3.5">
                
                {/* Header: Segment Title & Compact Icon */}
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className={`inline-block text-[9.5px] sm:text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.2 rounded-md border shrink-0 ${card.theme.badge}`}>
                      {card.id}
                    </span>
                    <h3 className="text-[12.5px] sm:text-[13.5px] font-semibold text-slate-900 tracking-tight truncate">
                      {card.title}
                    </h3>
                  </div>

                  <div className={`p-1 sm:p-1.5 rounded-lg ${card.theme.accentBg} text-amber-700 shrink-0 border border-slate-200/60`}>
                    <Icon className="w-3.5 h-3.5 text-amber-600" />
                  </div>
                </div>

                {/* 3 Metrics in Compact Grid: Non-Bold Labels, Tabular Figures */}
                <div className="grid grid-cols-3 gap-1.5 pt-2 text-center sm:text-left">
                  
                  {/* 1. TRANSACTIONS (Distinct Participants) */}
                  <div className="bg-slate-50/80 rounded-lg p-1.5 sm:p-2 border border-slate-100">
                    <p className="font-normal text-[10.5px] sm:text-[11px] text-slate-600 tracking-tight leading-none truncate">
                      Transactions
                    </p>
                    <div className={`text-[17px] sm:text-[20px] font-semibold text-slate-900 tracking-tight leading-none mt-1.5 tabular-nums ${isLoading ? 'animate-pulse opacity-60' : ''}`}>
                      {isLoading ? '—' : Number(totalTransactions || 0).toLocaleString('en-IN')}
                    </div>
                  </div>

                  {/* 2. ACTIVE GURUS (No /7) */}
                  <div className="bg-slate-50/80 rounded-lg p-1.5 sm:p-2 border border-slate-100">
                    <p className="font-normal text-[10.5px] sm:text-[11px] text-slate-600 tracking-tight leading-none truncate" title="Active Gurus (≥300 pts & ≥5 transactions)">
                      Active Gurus
                    </p>
                    <div className={`text-[17px] sm:text-[20px] font-semibold text-slate-900 tracking-tight leading-none mt-1.5 tabular-nums ${isLoading ? 'animate-pulse opacity-60' : ''}`}>
                      {isLoading ? '—' : Number(totalActivation || 0).toLocaleString('en-IN')}
                    </div>
                  </div>

                  {/* 3. POINTS (Sum of PointsEarned) */}
                  <div className="bg-slate-50/80 rounded-lg p-1.5 sm:p-2 border border-slate-100">
                    <p className="font-normal text-[10.5px] sm:text-[11px] text-slate-600 tracking-tight leading-none truncate">
                      Points
                    </p>
                    <div className={`text-[17px] sm:text-[20px] font-semibold text-slate-900 tracking-tight leading-none mt-1.5 tabular-nums truncate ${isLoading ? 'animate-pulse opacity-60' : ''}`}>
                      {isLoading ? '—' : Number(totalPoints || 0).toLocaleString('en-IN')}
                    </div>
                  </div>

                </div>

              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
