import React, { useState } from 'react'
import {
  Crosshair,
  Award,
  Sparkles,
  TrendingUp,
  Percent,
  Plus,
  Shield,
  Save,
  CheckCircle2,
} from 'lucide-react'
import { RoleGate } from '../components/RoleGate'
import { ROLES } from '../constants/auth'
import { MSR_DIVISIONS } from '../constants/msrConstants'

const INITIAL_SCHEMES = [
  {
    id: 'scm-01',
    title: 'SLCV Diwali Fleet Blitz Scheme',
    division: 'SLCV',
    minVolume: 25,
    rewardPerUnit: 15000,
    multiplier: '1.25x',
    activeUntil: '2026-12-15',
    status: 'Active',
  },
  {
    id: 'scm-02',
    title: 'MHCV Long-Haul Chassis Incentive',
    division: 'MHCV',
    minVolume: 10,
    rewardPerUnit: 45000,
    multiplier: '1.50x',
    activeUntil: '2026-11-30',
    status: 'Active',
  },
  {
    id: 'scm-03',
    title: 'Guru Mechanic Network Spares Surge',
    division: 'Spares',
    minVolume: 150,
    rewardPerUnit: 400,
    multiplier: '1.10x',
    activeUntil: '2026-12-31',
    status: 'Active',
  },
]

export function SchemesAndTargetsView() {
  const [schemes, setSchemes] = useState(INITIAL_SCHEMES)
  const [targetPeriod, setTargetPeriod] = useState('2026-11')
  const [saveSuccess, setSaveSuccess] = useState(false)

  const handleSaveTargets = () => {
    setSaveSuccess(true)
    setTimeout(() => setSaveSuccess(false), 2500)
  }

  return (
    <div className="space-y-6">
      
      {/* Manager / Admin Role Gate */}
      <RoleGate allowedRoles={[ROLES.ADMIN, ROLES.MANAGER]} showNotice={true}>
        
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="p-1 rounded-md bg-purple-100 text-purple-700">
                <Crosshair className="w-4 h-4" />
              </span>
              <span className="text-xs font-bold text-purple-700 uppercase tracking-wider">
                Executive Governance
              </span>
            </div>
            <h2 className="text-base font-bold text-slate-900">
              MSR Targets Allocation & Commercial Incentive Schemes
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Configure baseline quotas and guru mechanic incentives for distributors and MSR field leads
            </p>
          </div>

          <button
            onClick={handleSaveTargets}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white text-xs font-semibold shadow-xs transition-all cursor-pointer"
          >
            {saveSuccess ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                <span>Saved & Propagated</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>Save Targets Matrix</span>
              </>
            )}
          </button>
        </div>

        {/* Incentive Schemes Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {schemes.map((scheme) => (
            <div
              key={scheme.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-50 text-amber-900 border border-amber-200">
                    {scheme.division}
                  </span>
                  <span className="text-[11px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                    {scheme.status}
                  </span>
                </div>
                <h4 className="text-sm font-bold text-slate-900 tracking-tight">
                  {scheme.title}
                </h4>
                <p className="text-xs text-slate-500 mt-1">
                  Active until {scheme.activeUntil}
                </p>
              </div>

              <div className="pt-4 border-t border-slate-100 mt-4 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Min Threshold:</span>
                  <span className="font-bold text-slate-900">{scheme.minVolume} Units</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Incentive / Unit:</span>
                  <span className="font-bold text-slate-900">₹{scheme.rewardPerUnit.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Payout Multiplier:</span>
                  <span className="font-bold text-purple-600">{scheme.multiplier}</span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Division Quota Allocation Table */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900 mb-3">
            November 2026 Division Target Benchmarks
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] font-bold border-b border-slate-200">
                <tr>
                  <th className="p-3">Segment</th>
                  <th className="p-3">Monthly Target (INR)</th>
                  <th className="p-3">Min Margin %</th>
                  <th className="p-3">Assigned Lead</th>
                  <th className="p-3">Fleet Hub</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="p-3 font-bold text-slate-900">SLCV Commercial</td>
                  <td className="p-3 font-mono font-semibold">₹45,00,000</td>
                  <td className="p-3 font-semibold text-emerald-600">14.5%</td>
                  <td className="p-3 text-slate-700">Amit Shinde</td>
                  <td className="p-3 text-slate-500">Maharashtra / Goa</td>
                </tr>
                <tr>
                  <td className="p-3 font-bold text-slate-900">MHCV Heavy Chassis</td>
                  <td className="p-3 font-mono font-semibold">₹85,00,000</td>
                  <td className="p-3 font-semibold text-emerald-600">13.0%</td>
                  <td className="p-3 text-slate-700">Vikram Joshi</td>
                  <td className="p-3 text-slate-500">Western Corridor</td>
                </tr>
                <tr>
                  <td className="p-3 font-bold text-slate-900">Genuine Spares</td>
                  <td className="p-3 font-mono font-semibold">₹32,00,000</td>
                  <td className="p-3 font-semibold text-emerald-600">18.0%</td>
                  <td className="p-3 text-slate-700">Ravi Ahuja</td>
                  <td className="p-3 text-slate-500">North NCR Hub</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

      </RoleGate>

    </div>
  )
}
