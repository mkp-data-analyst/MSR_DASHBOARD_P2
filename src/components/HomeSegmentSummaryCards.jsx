import React from 'react'
import {
  Layers,
  CheckCircle2,
  TrendingUp,
  Activity,
  Award,
  Zap,
  Package,
  Fuel,
  Wrench,
  Users,
} from 'lucide-react'
import { SEGMENTS } from '../services/msrPerformanceService'

export function HomeSegmentSummaryCards({ segmentSummaries, totalMSRCount = 7 }) {
  const cards = [
    {
      id: SEGMENTS.PG_PART,
      title: 'PG PART (PG1–PG5)',
      description: 'Mobile Source & Cross-Sell Distributor <> BIW',
      icon: Wrench,
      data: segmentSummaries[SEGMENTS.PG_PART] || { totalTransactions: 0, totalActivation: 0, totalPoints: 0 },
      theme: {
        border: 'border-amber-200/90',
        badge: 'bg-amber-50 text-amber-900 border-amber-300',
        topStrip: 'bg-gradient-to-r from-amber-400 to-amber-500',
        accentBg: 'bg-amber-50/60',
        pillBg: 'bg-amber-100 text-amber-900',
      },
    },
    {
      id: SEGMENTS.PG6,
      title: 'PG6',
      description: 'Mobile Source & Cross-Sell = BIW (Non-TMGO)',
      icon: Package,
      data: segmentSummaries[SEGMENTS.PG6] || { totalTransactions: 0, totalActivation: 0, totalPoints: 0 },
      theme: {
        border: 'border-orange-200/90',
        badge: 'bg-orange-50 text-orange-900 border-orange-300',
        topStrip: 'bg-gradient-to-r from-orange-400 to-orange-500',
        accentBg: 'bg-orange-50/60',
        pillBg: 'bg-orange-100 text-orange-900',
      },
    },
    {
      id: SEGMENTS.TMGO,
      title: 'TMGO',
      description: 'Mobile Source & Cross-Sell = BIW (TMGO Lubricants)',
      icon: Fuel,
      data: segmentSummaries[SEGMENTS.TMGO] || { totalTransactions: 0, totalActivation: 0, totalPoints: 0 },
      theme: {
        border: 'border-yellow-200/90',
        badge: 'bg-yellow-50 text-yellow-900 border-yellow-300',
        topStrip: 'bg-gradient-to-r from-yellow-400 to-amber-500',
        accentBg: 'bg-yellow-50/60',
        pillBg: 'bg-yellow-100 text-yellow-900',
      },
    },
  ]

  return (
    <section className="w-full">
      {/* 3 Comparative Segment Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4">
        {cards.map((card) => {
          const Icon = card.icon
          const { totalTransactions, totalActivation, totalPoints } = card.data

          return (
            <div
              key={card.id}
              className={`bg-white border ${card.theme.border} rounded-2xl shadow-2xs overflow-hidden flex flex-col justify-between transition-all hover:shadow-md hover:border-amber-300`}
            >
              {/* Top Accent Strip */}
              <div className={`h-1.5 w-full ${card.theme.topStrip}`} />

              <div className="p-4 sm:p-5">
                
                {/* Header: Segment Title & Subtitle */}
                <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
                  <div>
                    <span className={`inline-block text-[10.5px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full border mb-1 ${card.theme.badge}`}>
                      Segment • {card.id}
                    </span>
                    <h3 className="text-[16px] sm:text-[17px] font-semibold text-slate-900 tracking-tight leading-snug">
                      {card.title}
                    </h3>
                    <p className="text-[11.5px] text-slate-500 font-normal tracking-tight mt-0.5">
                      {card.description}
                    </p>
                  </div>

                  <div className={`p-2.5 rounded-xl ${card.theme.accentBg} text-slate-800 shrink-0 border border-slate-200/60 shadow-2xs`}>
                    <Icon className="w-5 h-5 text-amber-600" />
                  </div>
                </div>

                {/* 3 Metric Rows: Non-Bold Labels, Sharp Tabular Figures */}
                <div className="grid grid-cols-3 gap-2.5 pt-4">
                  
                  {/* 1. TOTAL TRANSACTION (Distinct Participant Count) */}
                  <div className="bg-slate-50/80 rounded-xl p-2.5 sm:p-3 border border-slate-100">
                    <p className="font-normal text-[11.5px] sm:text-[12px] text-slate-600 tracking-tight leading-tight">
                      Total Transaction
                    </p>
                    <p className="font-normal text-[10.5px] text-slate-400">
                      Distinct Mechanics
                    </p>
                    <div className="text-[24px] sm:text-[26.5px] font-semibold text-slate-900 tracking-tight leading-none mt-1.5 tabular-nums">
                      {totalTransactions.toLocaleString('en-IN')}
                    </div>
                  </div>

                  {/* 2. TOTAL ACTIVATION (Active MSRs count) */}
                  <div className="bg-slate-50/80 rounded-xl p-2.5 sm:p-3 border border-slate-100">
                    <p className="font-normal text-[11.5px] sm:text-[12px] text-slate-600 tracking-tight leading-tight">
                      Total Activation
                    </p>
                    <p className="font-normal text-[10.5px] text-slate-400">
                      Active Leads
                    </p>
                    <div className="text-[24px] sm:text-[26.5px] font-semibold text-slate-900 tracking-tight leading-none mt-1.5 tabular-nums flex items-baseline gap-1">
                      <span>{totalActivation}</span>
                      <span className="text-[12px] font-normal text-slate-400">/ {totalMSRCount}</span>
                    </div>
                  </div>

                  {/* 3. TOTAL POINT CONSUMPTION (Sum of PointsEarned) */}
                  <div className="bg-slate-50/80 rounded-xl p-2.5 sm:p-3 border border-slate-100">
                    <p className="font-normal text-[11.5px] sm:text-[12px] text-slate-600 tracking-tight leading-tight">
                      Point Consumption
                    </p>
                    <p className="font-normal text-[10.5px] text-slate-400">
                      Sum of Points
                    </p>
                    <div className="text-[24px] sm:text-[26.5px] font-semibold text-slate-900 tracking-tight leading-none mt-1.5 tabular-nums">
                      {totalPoints.toLocaleString('en-IN')}
                    </div>
                  </div>

                </div>

                {/* Footer Insight Pill */}
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11.5px] text-slate-500">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    <span>Activation rule: &ge;300 pts & &ge;5 mechanics</span>
                  </span>
                  <span className="font-medium text-slate-700">
                    {totalActivation > 0 ? `${totalActivation} Active` : 'No Activations'}
                  </span>
                </div>

              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
