import React, { useState } from 'react'
import { Settings, SlidersHorizontal, Target, Shield } from 'lucide-react'
import { AccessControlSection } from '../components/AccessControlSection'

const SETTING_SECTIONS = [
  {
    id: 'segment_classification',
    label: 'Segment Classification',
    icon: SlidersHorizontal,
    ready: false,
  },
  {
    id: 'achievement_criteria',
    label: 'Achievement Criteria',
    icon: Target,
    ready: false,
  },
  {
    id: 'access_control',
    label: 'Access Control',
    icon: Shield,
    ready: true,
  },
]

export function SettingsView() {
  const [activeSection, setActiveSection] = useState('access_control')

  return (
    <div className="w-full space-y-4">
      {/* Header Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <Settings className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 className="text-[17.5px] sm:text-[18.5px] font-semibold text-slate-900 tracking-tight leading-snug">
                Setting
              </h2>
              <div className="text-[12px] sm:text-[12.5px] text-slate-500 font-normal tracking-tight">
                Admin configuration workspace
              </div>
            </div>
          </div>

          <span className="text-[11px] sm:text-[11.5px] font-medium px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200">
            Admin Only
          </span>
        </div>

        {/* 3 Setting Sections Navigation Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {SETTING_SECTIONS.map((section) => {
            const Icon = section.icon
            const isActive = activeSection === section.id
            return (
              <button
                key={section.id}
                type="button"
                onClick={() => setActiveSection(section.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl whitespace-nowrap transition-all cursor-pointer ${
                  isActive
                    ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-xs font-medium text-[12.5px] sm:text-[13.5px]'
                    : 'text-slate-600 hover:text-amber-700 hover:bg-amber-50/60 font-normal text-[12.5px] sm:text-[13.5px]'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-amber-600'}`} />
                <span>{section.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Active Section Content */}
      {activeSection === 'access_control' && <AccessControlSection />}

      {activeSection === 'achievement_criteria' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-2xs text-center">
          <div className="text-[15px] font-semibold text-slate-800">Achievement Criteria</div>
          <div className="mt-2 inline-flex items-center text-[11px] sm:text-[11.5px] font-medium px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200">
            Scheduled for Phase 2
          </div>
        </div>
      )}

      {activeSection === 'segment_classification' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-2xs text-center">
          <div className="text-[15px] font-semibold text-slate-800">Segment Classification</div>
          <div className="mt-2 inline-flex items-center text-[11px] sm:text-[11.5px] font-medium px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200">
            Scheduled for Phase 3
          </div>
        </div>
      )}
    </div>
  )
}
