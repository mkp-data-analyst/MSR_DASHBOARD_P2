import React, { useState } from 'react'
import {
  FileSpreadsheet,
  Download,
  Shield,
  UserCheck,
  ChevronDown,
  Layers,
  Sparkles,
  RefreshCw,
  LogOut,
  LogIn,
  CheckCircle2,
  AlertCircle,
  BarChart3,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { ROLES, ROLE_LABELS, ROLE_COLORS, DEMO_PROFILES } from '../constants/auth'
import { MSR_DIVISIONS, MSR_MONTHS } from '../constants/msrConstants'

export function Navbar({
  selectedDivision,
  setSelectedDivision,
  selectedMonth,
  setSelectedMonth,
  onOpenExcelModal,
  onExportPDF,
  isExportingPDF,
  onOpenAuthModal,
  supabaseConnected,
  onRefreshData,
  isRefreshing,
}) {
  const { user, role, switchDemoRole, signOut, isDemoMode } = useAuth()
  const [showRoleMenu, setShowRoleMenu] = useState(false)

  const currentRoleColor = ROLE_COLORS[role] || ROLE_COLORS[ROLES.SALES_REP]

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          
          {/* Left: Brand Identity */}
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-blue-700 via-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-slate-900 tracking-tight text-base sm:text-lg">
                  MKP GROUP
                </span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-blue-100 text-blue-700 tracking-wide border border-blue-200">
                  MSR P2
                </span>
              </div>
              <p className="text-[11px] text-slate-500 font-medium hidden sm:block">
                Monthly Sales Report & Fleet Distribution Intelligence
              </p>
            </div>
          </div>

          {/* Center: Filters */}
          <div className="hidden md:flex items-center gap-2.5">
            {/* Division Filter */}
            <div className="relative">
              <select
                value={selectedDivision}
                onChange={(e) => setSelectedDivision(e.target.value)}
                className="appearance-none bg-slate-50 hover:bg-slate-100/80 border border-slate-200 text-slate-800 text-xs font-semibold rounded-xl pl-3 pr-8 py-2 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all cursor-pointer"
              >
                {MSR_DIVISIONS.map((div) => (
                  <option key={div.id} value={div.id}>
                    {div.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* Month Filter */}
            <div className="relative">
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="appearance-none bg-slate-50 hover:bg-slate-100/80 border border-slate-200 text-slate-800 text-xs font-semibold rounded-xl pl-3 pr-8 py-2 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all cursor-pointer"
              >
                {MSR_MONTHS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* Refresh */}
            <button
              onClick={onRefreshData}
              disabled={isRefreshing}
              title="Refresh Data & Realtime Sync"
              className="p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 border border-slate-200 transition-all"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-blue-600' : ''}`} />
            </button>
          </div>

          {/* Right: Actions, Role Selector & User */}
          <div className="flex items-center gap-2 sm:gap-3">
            
            {/* Supabase Realtime Health Pill */}
            <div
              className={`hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                supabaseConnected
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border-amber-200'
              }`}
              title={supabaseConnected ? 'Supabase Database Connected & Realtime Active' : 'Supabase In Standby / Offline'}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${supabaseConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
              {supabaseConnected ? 'Supabase Live' : 'Demo Mode'}
            </div>

            {/* Excel Ingestion Action */}
            <button
              onClick={onOpenExcelModal}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-xs hover:shadow-md transition-all"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">Import Excel</span>
            </button>

            {/* PDF Export Action */}
            <button
              onClick={onExportPDF}
              disabled={isExportingPDF}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs hover:shadow-md transition-all disabled:opacity-50"
            >
              <Download className={`w-3.5 h-3.5 ${isExportingPDF ? 'animate-bounce' : ''}`} />
              <span className="hidden sm:inline">
                {isExportingPDF ? 'Exporting...' : 'Export PDF'}
              </span>
            </button>

            {/* Role Switcher & Profile Dropdown */}
            <div className="relative">
              <button
                onClick={() => setShowRoleMenu(!showRoleMenu)}
                className={`flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-xl border text-xs font-semibold transition-all ${currentRoleColor.bg}`}
              >
                <span className={`w-2 h-2 rounded-full ${currentRoleColor.dot}`} />
                <span className="capitalize">{ROLE_LABELS[role] || role}</span>
                <ChevronDown className="w-3 h-3 opacity-60" />
              </button>

              {/* Role Switch Dropdown */}
              {showRoleMenu && (
                <div
                  className="absolute right-0 mt-2 w-72 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50 text-slate-800 animate-in fade-in slide-in-from-top-2 duration-150"
                  onMouseLeave={() => setShowRoleMenu(false)}
                >
                  <div className="px-4 py-2 border-b border-slate-100">
                    <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                      Current Profile
                    </p>
                    <p className="text-xs font-bold text-slate-900 mt-0.5">
                      {user?.display_name || user?.email}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {user?.email}
                    </p>
                  </div>

                  <div className="px-2 py-1.5">
                    <p className="px-2 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      Switch Role (Demo Review)
                    </p>
                    {Object.values(ROLES).map((r) => {
                      const isActive = role === r
                      return (
                        <button
                          key={r}
                          onClick={() => {
                            switchDemoRole(r)
                            setShowRoleMenu(false)
                          }}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-left transition-all ${
                            isActive
                              ? 'bg-blue-50 text-blue-700 font-semibold'
                              : 'hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span className={`w-2 h-2 rounded-full ${ROLE_COLORS[r]?.dot || 'bg-slate-400'}`} />
                            <span>{ROLE_LABELS[r]}</span>
                          </div>
                          {isActive && <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" />}
                        </button>
                      )
                    })}
                  </div>

                  <div className="border-t border-slate-100 px-2 pt-1.5 pb-1">
                    <button
                      onClick={() => {
                        setShowRoleMenu(false)
                        onOpenAuthModal()
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 rounded-xl transition-all"
                    >
                      <Shield className="w-3.5 h-3.5 text-slate-500" />
                      <span>Supabase Auth & OAuth</span>
                    </button>
                    {!isDemoMode && (
                      <button
                        onClick={() => {
                          signOut()
                          setShowRoleMenu(false)
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 rounded-xl transition-all"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Sign Out</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

          </div>

        </div>
      </div>
    </header>
  )
}
