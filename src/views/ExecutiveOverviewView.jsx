import React from 'react'
import { motion } from 'framer-motion'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'
import {
  TrendingUp,
  Target,
  Award,
  Truck,
  ArrowUpRight,
  ShieldCheck,
  Building,
  Layers,
  ChevronRight,
} from 'lucide-react'
import { KPICarousel } from '../components/KPICarousel'
import { MSR_DIVISIONS, MSR_KPI_CONFIG } from '../constants/msrConstants'

const WEEKLY_TREND_DATA = [
  { week: 'Week 1', target: 5200000, actual: 4900000, variance: -300000 },
  { week: 'Week 2', target: 5200000, actual: 5650000, variance: 450000 },
  { week: 'Week 3', target: 5500000, actual: 6100000, variance: 600000 },
  { week: 'Week 4 (Est)', target: 5500000, actual: 5850000, variance: 350000 },
]

const PIE_COLORS = ['#0ea5e9', '#8b5cf6', '#10b981', '#f59e0b', '#ec4899']

export function ExecutiveOverviewView({
  reports,
  summary,
  transactions,
  selectedDivision,
}) {
  const formatLakhs = (value) => `₹${(value / 100000).toFixed(1)}L`
  const formatCrores = (value) => `₹${(value / 10000000).toFixed(2)}Cr`

  // Division comparison chart data
  const divisionChartData = reports.map((r) => ({
    name: r.division,
    Target: r.monthly_target,
    Actual: r.actual_sales,
    Achievement: r.achievement_pct,
  }))

  // Segment share pie data
  const pieData = reports.map((r) => ({
    name: r.division,
    value: r.actual_sales,
  }))

  return (
    <div id="msr-dashboard-report" className="space-y-6">
      
      {/* 1. Interactive Swiper KPI Carousel */}
      <KPICarousel summary={summary} activeDivision={selectedDivision} />

      {/* 2. Charts Section: Trend & Division Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Trend Area Chart (2 Cols) */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs"
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 tracking-tight">
                Monthly Revenue Run-Rate vs Target Pace
              </h3>
              <p className="text-xs text-slate-500 font-normal">
                Weekly billed commercial invoices across active depots
              </p>
            </div>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
              Pacing +4.8% Ahead
            </span>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={WEEKLY_TREND_DATA} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="actualGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="targetGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#94a3b8" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#94a3b8" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="week" stroke="#94a3b8" fontSize={11} tickLine={false} />
                <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} tickFormatter={formatLakhs} />
                <Tooltip
                  formatter={(value) => [`₹${Number(value).toLocaleString('en-IN')}`, 'Amount']}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: 'none',
                    borderRadius: '12px',
                    color: '#fff',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                <Area
                  type="monotone"
                  dataKey="actual"
                  name="Actual Billed"
                  stroke="#2563eb"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#actualGradient)"
                />
                <Area
                  type="monotone"
                  dataKey="target"
                  name="Paced Target"
                  stroke="#94a3b8"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  fillOpacity={1}
                  fill="url(#targetGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* Division Distribution Pie Chart (1 Col) */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.1 }}
          className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-semibold text-slate-900 tracking-tight">
                Segment Contribution
              </h3>
              <span className="text-[10px] font-medium text-slate-400 uppercase">MSR Shares</span>
            </div>
            <p className="text-xs text-slate-500 font-normal mb-2">
              Revenue distribution across Commercial Fleets & Genuine Spares
            </p>

            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => [`₹${Number(value).toLocaleString('en-IN')}`, 'Billed']}
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderRadius: '12px',
                      color: '#fff',
                      fontSize: '11px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Segment Legend pills */}
          <div className="pt-3 border-t border-slate-100 grid grid-cols-2 gap-1.5 text-[11px]">
            {reports.map((r, i) => (
              <div key={r.id} className="flex items-center gap-1.5 text-slate-600">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }}
                />
                <span className="truncate">{r.division}:</span>
                <span className="font-semibold text-slate-900">{r.achievement_pct}%</span>
              </div>
            ))}
          </div>
        </motion.div>

      </div>

      {/* 3. Bar Chart: Division Performance Comparison */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.15 }}
        className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs"
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 tracking-tight">
              MSR Target vs Actual Billed by Vehicle Segment
            </h3>
            <p className="text-xs text-slate-500 font-normal">
              Comparison across SLCV, MHCV, Genuine Spares, Lubricants, and Fleet Tires
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-medium text-slate-500">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-md bg-gradient-to-r from-amber-500 to-orange-500 shadow-2xs" />
              <span>Actual Billed</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-md bg-slate-300" />
              <span>Target</span>
            </div>
          </div>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={divisionChartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="name" stroke="#64748b" fontSize={11} tickLine={false} />
              <YAxis stroke="#64748b" fontSize={11} tickLine={false} tickFormatter={formatLakhs} />
              <Tooltip
                formatter={(val) => [`₹${Number(val).toLocaleString('en-IN')}`, 'Amount']}
                contentStyle={{
                  backgroundColor: '#0f172a',
                  borderRadius: '12px',
                  color: '#fff',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="Actual" fill="#2563eb" radius={[6, 6, 0, 0]} />
              <Bar dataKey="Target" fill="#cbd5e1" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </motion.div>

      {/* 4. Bottom Grid: Top Performing MSRs & Live Transaction Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Top Performing MSRs */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-500" />
              <h3 className="text-sm font-bold text-slate-900 tracking-tight">
                Top Performing Field Representatives (MSR/DSR)
              </h3>
            </div>
            <span className="text-[10px] font-bold text-slate-400 uppercase">Live Rank</span>
          </div>

          <div className="space-y-3">
            {reports.map((rep, idx) => (
              <div
                key={rep.id}
                className="flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-slate-100/80 border border-slate-200/60 transition-all"
              >
                <div className="flex items-center gap-3">
                  <span className="w-6 h-6 rounded-full bg-slate-200 text-slate-700 font-extrabold text-xs flex items-center justify-center">
                    {idx + 1}
                  </span>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">{rep.sales_rep_name}</h4>
                    <p className="text-[11px] text-slate-500">
                      {rep.division} • {rep.region}
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <p className="text-xs font-bold text-slate-900">
                    ₹{(rep.actual_sales / 100000).toFixed(2)}L
                  </p>
                  <span
                    className={`inline-block text-[10px] font-semibold px-1.5 py-0.2 rounded-md ${
                      rep.achievement_pct >= 100
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {rep.achievement_pct}% Target
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Ingestion Ledger Transactions */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-blue-600" />
              <h3 className="text-sm font-bold text-slate-900 tracking-tight">
                Recent Ingested Commercial Invoices
              </h3>
            </div>
            <span className="text-[10px] font-bold text-slate-400 uppercase">Ledger</span>
          </div>

          <div className="space-y-2.5">
            {transactions.slice(0, 5).map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between p-2.5 rounded-xl border border-slate-100 hover:border-slate-200 hover:bg-slate-50/70 transition-all"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-blue-600">
                      {tx.invoice_number}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600 font-medium">
                      {tx.division}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-700 font-medium truncate max-w-[220px] mt-0.5">
                    {tx.customer_name}
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-xs font-bold text-slate-900">
                    ₹{tx.invoice_amount.toLocaleString('en-IN')}
                  </p>
                  <p className="text-[10px] text-slate-400">{tx.invoice_date}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>

    </div>
  )
}
