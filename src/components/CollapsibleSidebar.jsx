import React from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Menu,
  X,
  LayoutDashboard,
  FileText,
  TableProperties,
  UploadCloud,
  Crosshair,
  Users2,
  Database,
  Activity,
  Fuel,
  SlidersHorizontal,
  Bell,
  HeartPulse,
  Award,
  Sparkles,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { ROLES, ROLE_LABELS } from '../constants/auth'

export function CollapsibleSidebar({
  isOpen,
  setIsOpen,
  activeTab,
  setActiveTab,
}) {
  const { profile, role, hasRole } = useAuth()
  const isAdmin = hasRole([ROLES.ADMIN])
  const isManager = hasRole([ROLES.MANAGER])

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop Overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setIsOpen(false)}
            className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-xs"
            aria-hidden="true"
          />

          {/* Sidebar Drawer Container */}
          <motion.aside
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', damping: 26, stiffness: 280 }}
            className="fixed top-0 left-0 bottom-0 z-50 w-72 sm:w-80 bg-white border-r border-slate-200 shadow-2xl flex flex-col font-sans"
            aria-label="Menu Navigation Sidebar"
          >
            {/* Sidebar Header */}
            <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between bg-slate-50/80">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-md bg-amber-500 flex items-center justify-center text-slate-950 shadow-2xs font-bold">
                  <Menu className="w-4 h-4 text-slate-950" />
                </div>
                <h2 className="text-xs font-bold tracking-wider text-slate-800 uppercase font-mono">
                  MENU NAVIGATION
                </h2>
              </div>
              <button
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer"
                aria-label="Close Menu Navigation"
                title="Close sidebar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Active User Credentials Badge inside Sidebar */}
            <div className="px-5 py-3.5 border-b border-slate-100 bg-amber-50/30 flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-amber-500 text-slate-950 font-black flex items-center justify-center text-xs font-mono shrink-0 shadow-2xs">
                {profile?.display_name?.slice(0, 2).toUpperCase() || 'SK'}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-slate-900 truncate">
                  {profile?.display_name || 'Suyash Kadu'}
                </p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                    {role?.toUpperCase() || 'ADMIN'}
                  </span>
                  <span className="text-[10px] text-slate-400 truncate">
                    {profile?.email}
                  </span>
                </div>
              </div>
            </div>

            {/* Sidebar Content Area */}
            <div className="flex-1 p-4 overflow-y-auto flex flex-col justify-between gap-4">
              <div className="space-y-4">
                
                {/* 1. MAIN NAVIGATION */}
                <div>
                  <div className="px-2 mb-2 flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono">
                      OPERATIONAL VIEWS
                    </span>
                  </div>
                  <div className="space-y-1">
                    {[
                      { id: 'Home', label: 'Home Dashboard', icon: LayoutDashboard },
                      { id: 'Daily Sales Report', label: 'Daily Sales Report', icon: FileText },
                      { id: 'Stride Report', label: 'Stride Report', icon: Award },
                      { id: 'Milestone Report', label: 'Milestone Report', icon: Crosshair },
                      { id: 'Summary Report', label: 'Summary Report', icon: TableProperties },
                      { id: 'All Schemes', label: 'All Schemes & Incentives', icon: Sparkles },
                    ].map((tab) => {
                      const Icon = tab.icon
                      const isActive = activeTab === tab.id
                      return (
                        <button
                          key={tab.id}
                          onClick={() => {
                            setActiveTab(tab.id)
                            setIsOpen(false)
                          }}
                          className={`w-full px-3 py-2 rounded-lg text-[12.5px] font-medium transition-all flex items-center justify-between cursor-pointer ${
                            isActive
                              ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white font-medium shadow-xs'
                              : 'text-slate-600 hover:text-amber-700 hover:bg-amber-50/60'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                            <span>{tab.label}</span>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* 2. ADMINISTRATION MODULES */}
                {isAdmin && (
                  <div>
                    <div className="px-2 mb-2 flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono">
                        ADMINISTRATION
                      </span>
                      <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-300">
                        Admin Only
                      </span>
                    </div>

                    <div className="space-y-1">
                      <button
                        onClick={() => {
                          setActiveTab('Data Management')
                          setIsOpen(false)
                        }}
                        className={`w-full px-3 py-2 rounded-lg text-xs font-medium transition-all flex items-center justify-between cursor-pointer ${
                          activeTab === 'Data Management'
                            ? 'bg-slate-900 text-white font-semibold'
                            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <UploadCloud className="w-4 h-4 text-amber-500" />
                          <span>Data Management (Excel)</span>
                        </div>
                        <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-50 text-amber-800 border border-amber-200">
                          Import
                        </span>
                      </button>

                      <button
                        onClick={() => {
                          setActiveTab('Supabase Health')
                          setIsOpen(false)
                        }}
                        className={`w-full px-3 py-2 rounded-lg text-xs font-medium transition-all flex items-center justify-between cursor-pointer ${
                          activeTab === 'Supabase Health'
                            ? 'bg-slate-900 text-white font-semibold'
                            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <Database className="w-4 h-4 text-emerald-500" />
                          <span>Supabase Health & RLS</span>
                        </div>
                        <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                          Live
                        </span>
                      </button>
                    </div>
                  </div>
                )}

              </div>

              {/* Sidebar Footer Info */}
              <div className="pt-3 border-t border-slate-100 text-[11px] text-slate-400 flex items-center justify-between">
                <span>Auto Xperts Portal</span>
                <span className="font-mono text-[10px] bg-amber-50 px-2 py-0.5 rounded text-amber-900 font-bold border border-amber-200">
                  MSR P2 v1.0
                </span>
              </div>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}
