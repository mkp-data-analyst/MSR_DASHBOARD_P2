import React from 'react'
import { Swiper, SwiperSlide } from 'swiper/react'
import { Pagination, Autoplay, Navigation } from 'swiper/modules'
import { motion } from 'framer-motion'
import {
  TrendingUp,
  Target,
  Truck,
  Users,
  Percent,
  ChevronRight,
  ArrowUpRight,
  ArrowDownRight,
  ShieldCheck,
} from 'lucide-react'
import { MSR_KPI_CONFIG } from '../constants/msrConstants'

// Swiper core styles
import 'swiper/css'
import 'swiper/css/pagination'
import 'swiper/css/navigation'

export function KPICarousel({ summary, activeDivision = 'ALL' }) {
  const formatCurrency = (val) => {
    if (!val && val !== 0) return '₹0'
    if (val >= 10000000) return `₹${(val / 10000000).toFixed(2)} Cr`
    if (val >= 100000) return `₹${(val / 100000).toFixed(2)} L`
    return `₹${Number(val).toLocaleString('en-IN')}`
  }

  const isAhead = (summary?.totalVariance || 0) >= 0

  const cards = [
    {
      id: 'revenue',
      title: 'Monthly Billed Revenue',
      value: formatCurrency(summary?.totalActual || 0),
      subtitle: `Target: ${formatCurrency(summary?.totalTarget || 0)}`,
      badge: `${summary?.achievementPct || 0}% Achieved`,
      isPositive: (summary?.achievementPct || 0) >= 100,
      icon: TrendingUp,
      gradient: 'from-blue-600 to-indigo-700',
      lightBg: 'bg-blue-50 text-blue-700 border-blue-200',
    },
    {
      id: 'variance',
      title: 'Net Variance vs Target',
      value: `${isAhead ? '+' : ''}${formatCurrency(summary?.totalVariance || 0)}`,
      subtitle: isAhead ? 'Exceeding monthly pace' : 'Requires pipeline acceleration',
      badge: isAhead ? 'Target Surpassed' : 'Under Target',
      isPositive: isAhead,
      icon: Target,
      gradient: isAhead ? 'from-emerald-600 to-teal-700' : 'from-amber-600 to-orange-700',
      lightBg: isAhead ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200',
    },
    {
      id: 'margin',
      title: 'Average Gross Margin',
      value: `${summary?.avgMargin || 0}%`,
      subtitle: `Benchmark: ${MSR_KPI_CONFIG.MIN_GROSS_MARGIN_BENCHMARK}% minimum`,
      badge: (summary?.avgMargin || 0) >= MSR_KPI_CONFIG.MIN_GROSS_MARGIN_BENCHMARK ? 'Healthy Margin' : 'Discount Pressure',
      isPositive: (summary?.avgMargin || 0) >= MSR_KPI_CONFIG.MIN_GROSS_MARGIN_BENCHMARK,
      icon: Percent,
      gradient: 'from-violet-600 to-purple-800',
      lightBg: 'bg-purple-50 text-purple-700 border-purple-200',
    },
    {
      id: 'orders',
      title: 'Commercial Orders Invoiced',
      value: (summary?.totalOrders || 0).toLocaleString('en-IN'),
      subtitle: 'Across SLCV, MHCV & Genuine Spares',
      badge: 'Dispatched to Network',
      isPositive: true,
      icon: Truck,
      gradient: 'from-sky-600 to-cyan-700',
      lightBg: 'bg-sky-50 text-sky-700 border-sky-200',
    },
    {
      id: 'dealers',
      title: 'Active Dealer & DSR Outlets',
      value: (summary?.totalDealers || 0).toLocaleString('en-IN'),
      subtitle: 'Ordering in current billing cycle',
      badge: '94% Coverage',
      isPositive: true,
      icon: Users,
      gradient: 'from-slate-800 to-slate-900',
      lightBg: 'bg-slate-100 text-slate-800 border-slate-300',
    },
  ]

  return (
    <div className="w-full relative py-2">
      <div className="flex items-center justify-between mb-3 px-1">
        <div className="flex items-center gap-2">
          <span className="flex h-2 w-2 rounded-full bg-blue-600 animate-pulse" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Executive KPI Slide Deck • {activeDivision === 'ALL' ? 'Consolidated Enterprise' : activeDivision}
          </h3>
        </div>
        <span className="text-xs text-slate-400 font-medium hidden sm:inline">
          Swipe or drag cards to explore
        </span>
      </div>

      <Swiper
        modules={[Pagination, Autoplay, Navigation]}
        spaceBetween={16}
        slidesPerView={1.15}
        breakpoints={{
          640: { slidesPerView: 2.2 },
          1024: { slidesPerView: 3.2 },
          1280: { slidesPerView: 4 },
        }}
        pagination={{ clickable: true }}
        autoplay={{ delay: 6500, disableOnInteraction: true }}
        className="pb-10 pt-1"
      >
        {cards.map((card, idx) => {
          const Icon = card.icon
          return (
            <SwiperSlide key={card.id}>
              <motion.div
                whileHover={{ y: -4, transition: { duration: 0.2 } }}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:shadow-md transition-all relative overflow-hidden flex flex-col justify-between h-44"
              >
                {/* Decorative background glow */}
                <div className={`absolute -right-6 -top-6 w-24 h-24 rounded-full opacity-10 blur-xl bg-gradient-to-br ${card.gradient}`} />

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                      {card.title}
                    </span>
                    <div className={`p-2 rounded-xl bg-slate-100 text-slate-700`}>
                      <Icon className="w-4 h-4" />
                    </div>
                  </div>

                  <div className="text-2xl font-semibold text-slate-900 tracking-tight mt-1">
                    {card.value}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between mt-auto">
                  <span className="text-xs text-slate-500 truncate max-w-[140px]">
                    {card.subtitle}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border ${card.lightBg}`}
                  >
                    {card.isPositive ? (
                      <ArrowUpRight className="w-3 h-3" />
                    ) : (
                      <ArrowDownRight className="w-3 h-3" />
                    )}
                    {card.badge}
                  </span>
                </div>
              </motion.div>
            </SwiperSlide>
          )
        })}
      </Swiper>
    </div>
  )
}
