import React, { useState } from 'react'
import {
  ShieldCheck,
  Save,
  X,
  Target,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
} from 'lucide-react'
import {
  SEGMENTS,
  getMSRTargets,
  saveMSRTargets,
  getTargetForMSR,
} from '../services/msrPerformanceService'

export function MSRTargetManagementModal({
  isOpen,
  onClose,
  availableMSRs = [],
  onTargetsUpdated,
}) {
  const [currentTargets, setCurrentTargets] = useState(() => {
    const existing = getMSRTargets()
    const populated = { ...existing }
    availableMSRs.forEach((msr) => {
      if (!populated[msr]) populated[msr] = {}
      ;[SEGMENTS.PG_PART, SEGMENTS.PG6, SEGMENTS.TMGO].forEach((seg) => {
        if (!populated[msr][seg]) {
          populated[msr][seg] = getTargetForMSR(msr, seg)
        }
      })
    })
    return populated
  })

  const [selectedMSR, setSelectedMSR] = useState(availableMSRs[0] || '')
  const [selectedSegment, setSelectedSegment] = useState(SEGMENTS.PG_PART)
  const [saveSuccess, setSaveSuccess] = useState(false)

  if (!isOpen) return null

  const activeTarget =
    currentTargets[selectedMSR]?.[selectedSegment] ||
    getTargetForMSR(selectedMSR, selectedSegment)

  const handleFieldChange = (field, value) => {
    const num = Math.max(0, parseInt(value, 10) || 0)
    setCurrentTargets((prev) => ({
      ...prev,
      [selectedMSR]: {
        ...prev[selectedMSR],
        [selectedSegment]: {
          ...(prev[selectedMSR]?.[selectedSegment] || {}),
          [field]: num,
        },
      },
    }))
  }

  const handleSave = () => {
    saveMSRTargets(currentTargets)
    setSaveSuccess(true)
    onTargetsUpdated && onTargetsUpdated()
    setTimeout(() => {
      setSaveSuccess(false)
      onClose()
    }, 1200)
  }

  const handleResetDefaults = () => {
    const reset = {}
    availableMSRs.forEach((msr) => {
      reset[msr] = {
        [SEGMENTS.PG_PART]: { transactionTarget: 10, activationTarget: 1, pointConsumptionTarget: 1000 },
        [SEGMENTS.PG6]: { transactionTarget: 5, activationTarget: 1, pointConsumptionTarget: 500 },
        [SEGMENTS.TMGO]: { transactionTarget: 5, activationTarget: 1, pointConsumptionTarget: 500 },
      }
    })
    setCurrentTargets(reset)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs font-sans">
      <div className="bg-white rounded-3xl p-6 max-w-2xl w-full border border-slate-200 shadow-2xl space-y-5 animate-in fade-in zoom-in-95">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-amber-500 text-slate-950 font-bold shadow-xs">
              <ShieldCheck className="w-5 h-5 text-slate-950" />
            </span>
            <div>
              <h3 className="text-base font-semibold text-slate-900 tracking-tight">
                Admin Target Management Console
              </h3>
              <p className="text-xs text-slate-500">
                Configure Transaction, Activation, and Point Consumption quotas for MSRs & Segments
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* MSR Selector Tabs */}
        <div>
          <label className="block text-[11.5px] font-medium text-slate-600 uppercase tracking-wider mb-1.5">
            1. Select MSR Representative
          </label>
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none py-1">
            {availableMSRs.map((name) => (
              <button
                key={name}
                onClick={() => setSelectedMSR(name)}
                className={`px-3 py-1.5 rounded-lg text-[12px] whitespace-nowrap transition-all cursor-pointer ${
                  selectedMSR === name
                    ? 'bg-slate-900 text-white font-medium shadow-xs'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-600 font-normal'
                }`}
              >
                {name}
              </button>
            ))}
          </div>
        </div>

        {/* Segment Selector Tabs */}
        <div>
          <label className="block text-[11.5px] font-medium text-slate-600 uppercase tracking-wider mb-1.5">
            2. Select Segment
          </label>
          <div className="grid grid-cols-3 gap-2">
            {[SEGMENTS.PG_PART, SEGMENTS.PG6, SEGMENTS.TMGO].map((seg) => (
              <button
                key={seg}
                onClick={() => setSelectedSegment(seg)}
                className={`py-2 px-3 rounded-xl text-xs transition-all cursor-pointer flex items-center justify-center gap-2 border ${
                  selectedSegment === seg
                    ? 'border-amber-500 bg-amber-50 text-amber-950 font-semibold shadow-2xs'
                    : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-600'
                }`}
              >
                <span>{seg}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Target Editing Inputs */}
        <div className="bg-slate-50/80 p-4 rounded-2xl border border-slate-200 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200/80 pb-2">
            <span className="text-xs font-semibold text-slate-900">
              Editing: <span className="text-amber-800 font-bold">{selectedMSR}</span> • Segment: <span className="text-amber-800 font-bold">{selectedSegment}</span>
            </span>
            <span className="text-[11px] text-slate-400">Target Benchmark</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            
            {/* Transaction Target */}
            <div>
              <label className="block text-[11.5px] font-normal text-slate-600 mb-1">
                Transaction Target (Count)
              </label>
              <input
                type="number"
                min="0"
                value={activeTarget.transactionTarget ?? 10}
                onChange={(e) => handleFieldChange('transactionTarget', e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 font-semibold tabular-nums text-slate-900"
              />
              <p className="text-[10px] text-slate-400 mt-1">Distinct participant purchases</p>
            </div>

            {/* Activation Target */}
            <div>
              <label className="block text-[11.5px] font-normal text-slate-600 mb-1">
                Activation Target
              </label>
              <input
                type="number"
                min="0"
                max="1"
                value={activeTarget.activationTarget ?? 1}
                onChange={(e) => handleFieldChange('activationTarget', e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 font-semibold tabular-nums text-slate-900"
              />
              <p className="text-[10px] text-slate-400 mt-1">1 = Required to be Active</p>
            </div>

            {/* Point Consumption Target */}
            <div>
              <label className="block text-[11.5px] font-normal text-slate-600 mb-1">
                Point Consumption Target
              </label>
              <input
                type="number"
                min="0"
                step="50"
                value={activeTarget.pointConsumptionTarget ?? 1000}
                onChange={(e) => handleFieldChange('pointConsumptionTarget', e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 font-semibold tabular-nums text-slate-900"
              />
              <p className="text-[10px] text-slate-400 mt-1">Points quota benchmark</p>
            </div>

          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-2">
          <button
            onClick={handleResetDefaults}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-normal text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Standard Defaults</span>
          </button>

          <div className="flex items-center gap-2.5">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white text-xs font-semibold shadow-xs cursor-pointer transition-all"
            >
              {saveSuccess ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                  <span>Saved Targets!</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Save & Apply Targets</span>
                </>
              )}
            </button>
          </div>
        </div>

      </div>
    </div>
  )
}
