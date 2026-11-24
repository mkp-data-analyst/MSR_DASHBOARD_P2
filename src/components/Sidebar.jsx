import React from 'react'
import {
  LayoutDashboard,
  FileText,
  TableProperties,
  UploadCloud,
  Crosshair,
  Users2,
  Database,
  ChevronRight,
  ShieldCheck,
  Building2,
  Workflow,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { ROLES } from '../constants/auth'

export function Sidebar({ currentTab, setCurrentTab }) {
  const { role, hasRole } = useAuth()

  const navItems = [
    {
      id: 'overview',
      label: 'Executive Overview',
      icon: LayoutDashboard,
      badge: 'Live',
    },
    {
      id: 'monthly_reports',
      label: 'MSR Monthly Reports',
      icon: FileText,
      badge: '5 Divisions',
    },
    {
      id: 'transactions',
      label: 'Ingestion Ledger',
      icon: TableProperties,
      badge: 'Raw Line Items',
    },
    {
      id: 'excel_ingest',
      label: 'Batch Data Importer',
      icon: UploadCloud,
      badge: 'SheetJS',
    },
    {
      id: 'schemes_targets',
      label: 'Targets & Schemes',
      icon: Crosshair,
      roles: [ROLES.ADMIN, ROLES.MANAGER],
    },
    {
      id: 'reps_team',
      label: 'Reps & Fleet Network',
      icon: Users2,
    },
    {
      id: 'supabase_health',
      label: 'Supabase RLS & Schema',
      icon: Database,
      badge: 'Security',
      roles: [ROLES.ADMIN, ROLES.MANAGER],
    },
  ]

  return (
    <aside className="w-64 bg-white border-r border-slate-200 hidden md:flex flex-col justify-between shrink-0 h-[calc(100vh-4rem)] sticky top-16">
      
      {/* Navigation Items */}
      <div className="p-4 space-y-1 overflow-y-auto">
        <div className="px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Operations Command
        </div>

        {navItems.map((item) => {
          const Icon = item.icon
          const isActive = currentTab === item.id
          const isPermitted = !item.roles || hasRole(item.roles)

          if (!isPermitted) return null

          return (
            <button
              key={item.id}
              onClick={() => setCurrentTab(item.id)}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all group ${
                isActive
                  ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400 group-hover:text-slate-600'}`} />
                <span>{item.label}</span>
              </div>

              {item.badge && (
                <span
                  className={`text-[10px] font-medium px-2 py-0.5 rounded-md ${
                    isActive
                      ? 'bg-amber-600/40 text-amber-100'
                      : 'bg-slate-100 text-slate-500 group-hover:bg-slate-200/60'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {/* Bottom Footer Info */}
      <div className="p-4 border-t border-slate-100 bg-slate-50/60">
        <div className="bg-white rounded-xl p-3 border border-slate-200/80 shadow-2xs">
          <div className="flex items-center gap-2 mb-1">
            <Building2 className="w-3.5 h-3.5 text-blue-600" />
            <span className="text-[11px] font-bold text-slate-800">
              MKP Group Hub
            </span>
          </div>
          <p className="text-[10px] text-slate-500 leading-relaxed">
            Connected to Oracle INSIGHT ERP & Supabase High-Throughput Ingestion Engine.
          </p>
          <div className="mt-2.5 flex items-center justify-between pt-2 border-t border-slate-100 text-[10px] text-slate-400">
            <span>Phase 2 (MSR)</span>
            <span className="font-semibold text-emerald-600 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              v1.0 Ready
            </span>
          </div>
        </div>
      </div>

    </aside>
  )
}
