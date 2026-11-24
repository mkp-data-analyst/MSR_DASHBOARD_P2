import React, { useState, useEffect } from 'react'
import {
  Menu,
  X,
  Calendar,
  Clock,
  User,
  LogOut,
  Bell,
  Home,
  FileText,
  TrendingUp,
  Flag,
  Layers,
  Sparkles,
  FileSpreadsheet,
  Download,
  ShieldCheck,
  RefreshCw,
  CheckCircle2,
} from 'lucide-react'
import autoXpertsLogo from '../assets/auto-xperts-logo.png'
import tataCvLogo from '../assets/tata-cv-logo.png'
import { useAuth } from '../context/AuthContext'
import { ROLES, ROLE_LABELS, ROLE_COLORS } from '../constants/auth'

export default function Header({
  isSidebarOpen,
  setIsSidebarOpen,
  activeTab,
  setActiveTab,
  tabs = [],
  onOpenExcelModal,
  onExportPDF,
  isExportingPDF,
}) {
  const { profile, role, signOut, switchDemoRole } = useAuth()
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false)
  const [isNotificationOpen, setIsNotificationOpen] = useState(false)

  // Live ticking date and clock
  const [currentDateTime, setCurrentDateTime] = useState(new Date())

  useEffect(() => {
    const timer = setInterval(() => setCurrentDateTime(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  const formattedDate = currentDateTime.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }) // e.g. "23 Nov 2026"

  const formattedTime = currentDateTime.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }) // e.g. "04:22:15 PM"

  return (
    <>
      <header className="sticky top-0 z-40 bg-white border-b border-slate-200/90 shadow-2xs w-full">
        {/* Top Brand Accent Line: Signature Auto Xperts Rich Orange-Yellow */}
        <div className="h-1 w-full bg-gradient-to-r from-amber-400 via-orange-500 to-amber-500" />
        
        {/* ========================================================================= */}
        {/* 1. TOP BRAND & STATUS UTILITY BAR (FULL-WIDTH NO CONSTRAINTS)             */}
        {/* ========================================================================= */}
        <div className="w-full px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between py-2 sm:py-0 sm:h-16 gap-2 sm:gap-4">
            
            {/* Left Column: Hamburger Menu Button + AUTO XPERTS LOGO 1 */}
            <div className="flex items-center justify-between sm:justify-start gap-2.5 sm:gap-3 w-full sm:w-auto shrink-0">
              <div className="flex items-center gap-2 sm:gap-3">
                <button
                  onClick={() => setIsSidebarOpen((prev) => !prev)}
                  className="p-1.5 sm:p-2 -ml-1 sm:-ml-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors focus:outline-none cursor-pointer"
                  aria-label="Toggle Menu Navigation"
                  title={isSidebarOpen ? 'Close Menu Navigation' : 'Open Menu Navigation'}
                >
                  {isSidebarOpen ? (
                    <X className="w-5 h-5 text-slate-700" />
                  ) : (
                    <Menu className="w-5 h-5 text-slate-700" />
                  )}
                </button>

                {/* Auto Xperts Brand Wordmark Logo */}
                <img
                  src={autoXpertsLogo}
                  alt="Auto Xperts | MKP Group"
                  className="h-8 sm:h-9 md:h-10 w-auto max-w-[130px] sm:max-w-none object-contain cursor-pointer transition-opacity hover:opacity-90"
                  onClick={() => setActiveTab('Home')}
                />
              </div>

              {/* Mobile-Only Tata Motors CV Logo */}
              <div className="flex sm:hidden items-center pl-2 border-l border-slate-200 shrink-0">
                <img
                  src={tataCvLogo}
                  alt="Tata Motors Commercial Vehicles"
                  className="h-6 w-auto max-w-[130px] object-contain cursor-pointer"
                />
              </div>
            </div>

            {/* Continuous Ticker / Live Sync Status Band */}
            <div className="flex-1 min-w-0 mx-0 sm:mx-4 overflow-hidden rounded-lg px-2.5 py-1 text-[11.5px] sm:text-[12.5px] font-medium bg-amber-50/40 border border-amber-200/60 text-slate-700 flex items-center shadow-2xs h-7">
              <div className="animate-ticker-band whitespace-nowrap flex items-center gap-6">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span>Data is been updated in real-time from Oracle INSIGHT ERP wholesale ledger</span>
                </span>
                <span className="text-slate-300">•</span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-500" />
                  <span>MSR Phase 2 (Monthly Sales Report) Live Supabase Sync Active</span>
                </span>
                <span className="text-slate-300">•</span>
                <span>November 2026 Fleet Target Benchmark: ₹2,28,00,000 (Consolidated)</span>
              </div>
            </div>

            {/* Right Status Controls: Live Clock & Date Badge + TATA LOGO 1 */}
            <div className="flex items-center justify-between sm:justify-end gap-2 sm:gap-3 shrink-0">
              
              {/* Date & Live Clock Pill */}
              <div className="flex items-center gap-1.5 sm:gap-2.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg bg-slate-100/90 border border-slate-200 text-[11.5px] sm:text-[12.5px] font-normal text-slate-700 shadow-2xs shrink-0">
                <div className="flex items-center gap-1 sm:gap-1.5 text-slate-600">
                  <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <span className="whitespace-nowrap font-normal">{formattedDate}</span>
                </div>
                <span className="text-slate-300">|</span>
                <div className="flex items-center gap-1 sm:gap-1.5 text-slate-800 font-mono font-medium">
                  <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span className="whitespace-nowrap">{formattedTime}</span>
                </div>
              </div>

              {/* TATA LOGO 1 (Extreme Right of Desktop Header) */}
              <div className="hidden sm:flex items-center pl-2.5 border-l border-slate-200 shrink-0">
                <img
                  src={tataCvLogo}
                  alt="Tata Motors Commercial Vehicles | Better Always"
                  className="h-8 sm:h-9 w-auto object-contain cursor-pointer transition-opacity hover:opacity-90"
                />
              </div>
            </div>

          </div>
        </div>

        {/* ========================================================================= */}
        {/* 2. SECONDARY NAVIGATION BAR (EXACT REFERENCE BUTTON COLORS & WHITE TEXT)   */}
        {/* ========================================================================= */}
        <div className="w-full px-4 sm:px-6 border-t border-slate-200/80 flex items-center justify-between gap-2 sm:gap-3 py-1.5 bg-white">
          
          {/* Navigation Pill Tabs */}
          <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto scrollbar-none py-0.5 flex-1 min-w-0">
            {tabs.map((tab) => {
              const Icon = tab.icon
              const isActive = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 sm:gap-2 px-3.5 py-1.5 rounded-lg text-[12.5px] sm:text-[13.5px] transition-all whitespace-nowrap cursor-pointer shrink-0 tracking-tight ${
                    isActive
                      ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-xs font-medium'
                      : 'text-slate-600 hover:text-amber-700 hover:bg-amber-50/60 font-normal'
                  }`}
                >
                  {Icon && (
                    <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                  )}
                  <span>{tab.label}</span>
                </button>
              )
            })}
          </div>

          {/* Extreme Right: Notification Bell, User Role Badge Chip, Logout Button */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 pl-2 sm:pl-3 border-l border-slate-200">
            
            {/* Notification Bell */}
            <div className="relative">
              <button
                onClick={() => setIsNotificationOpen(!isNotificationOpen)}
                className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200/90 transition-all cursor-pointer relative shadow-2xs"
                title="Notifications"
              >
                <Bell className="w-4 h-4 text-slate-600" />
                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-orange-500 ring-2 ring-white" />
              </button>

              {isNotificationOpen && (
                <div
                  className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border border-slate-200 p-3.5 z-50 text-slate-800"
                  onMouseLeave={() => setIsNotificationOpen(false)}
                >
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <span className="text-[12.5px] font-semibold text-slate-900">Notifications & Alerts</span>
                    <span className="text-[10.5px] bg-amber-50 text-amber-900 border border-amber-200/80 px-1.5 py-0.2 rounded font-semibold">
                      2 New
                    </span>
                  </div>
                  <div className="mt-2 space-y-2 text-xs">
                    <div className="p-2 bg-amber-50/40 rounded-xl border border-amber-200/60">
                      <p className="font-semibold text-slate-900">Diwali Fleet Blitz Scheme Live</p>
                      <p className="text-[11.5px] text-slate-600 mt-0.5">
                        SLCV incentives active for 25+ unit dealers. 1.25x payout.
                      </p>
                    </div>
                    <div className="p-2 bg-slate-50 rounded-xl border border-slate-200">
                      <p className="font-semibold text-slate-900">Oracle Ingestion Completed</p>
                      <p className="text-[11.5px] text-slate-600 mt-0.5">
                        217,919 SLCV ledger records synced with Supabase.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* User Role Badge Chip: Exact reference layout [Icon MKP Admin ADMIN] */}
            <button
              onClick={() => setIsProfileModalOpen(true)}
              className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-lg border border-slate-200/90 bg-white hover:bg-amber-50/40 text-slate-700 transition-all text-[12.5px] font-medium cursor-pointer shadow-2xs group"
              title="Click to switch personas or view profile"
            >
              <div className="w-4 h-4 text-slate-500 flex items-center justify-center shrink-0">
                <User className="w-3.5 h-3.5" />
              </div>
              <span className="font-medium text-slate-800 text-[12.5px] tracking-tight">
                {profile?.display_name || 'MKP Admin'}
              </span>
              <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[10.5px] font-semibold uppercase tracking-wider bg-amber-50 text-amber-900 border border-amber-200/80 shrink-0">
                {role || 'ADMIN'}
              </span>
            </button>

            {/* Logout Button */}
            <button
              onClick={signOut}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border border-slate-200/90 hover:border-rose-300 bg-white hover:bg-rose-50 text-slate-700 hover:text-rose-700 transition-all text-[12.5px] font-medium cursor-pointer shadow-2xs shrink-0 tracking-tight"
              title="Sign out to Login Screen"
            >
              <LogOut className="w-3.5 h-3.5 text-rose-500" />
              <span>Logout</span>
            </button>

          </div>

        </div>
      </header>

      {/* Role Switcher & Profile Modal */}
      {isProfileModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-slate-200 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-xl bg-amber-100 text-amber-900">
                  <ShieldCheck className="w-5 h-5 text-amber-700" />
                </span>
                <h3 className="text-base font-semibold text-slate-900 tracking-tight">User Profile & Roles</h3>
              </div>
              <button
                onClick={() => setIsProfileModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                ✕
              </button>
            </div>

            <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200">
              <p className="text-xs font-semibold text-slate-900">{profile?.display_name}</p>
              <p className="text-[11px] text-slate-500">{profile?.email}</p>
              <div className="mt-2 flex items-center gap-2">
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-2xs">
                  {role?.toUpperCase()}
                </span>
                <span className="text-xs text-slate-600">{profile?.department}</span>
              </div>
            </div>

            <div>
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">
                Switch Test Role Persona (4 Enterprise Roles)
              </p>
              <div className="space-y-2">
                {[ROLES.ADMIN, ROLES.MANAGER, ROLES.MSR, ROLES.GUEST].map((r) => {
                  const isActive = role === r
                  return (
                    <button
                      key={r}
                      onClick={() => {
                        switchDemoRole(r)
                        setIsProfileModalOpen(false)
                      }}
                      className={`w-full flex items-center justify-between p-3 rounded-xl border text-xs font-medium transition-all cursor-pointer ${
                        isActive
                          ? 'border-amber-500 bg-amber-50 text-amber-950 font-semibold shadow-2xs'
                          : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <div className="flex flex-col text-left">
                        <span className="font-semibold text-slate-900">{ROLE_LABELS[r]}</span>
                        <span className="text-[11px] text-slate-500 font-normal">
                          {r === ROLES.ADMIN
                            ? 'Full database access + Can manage targets'
                            : r === ROLES.MANAGER
                            ? 'Operations view of all MSRs (Read-Only)'
                            : r === ROLES.MSR
                            ? 'Field sales - Locked strictly to own mapped mechanics'
                            : 'Guest observer - Read-only view of all data'}
                        </span>
                      </div>
                      {isActive && <CheckCircle2 className="w-4 h-4 text-amber-600 shrink-0" />}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setIsProfileModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-medium"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
