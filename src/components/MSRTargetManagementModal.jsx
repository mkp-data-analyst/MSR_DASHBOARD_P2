import React, { useState, useEffect } from 'react'
import {
  ShieldCheck,
  Save,
  X,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  Loader2,
} from 'lucide-react'
import {
  SEGMENTS,
  DEFAULT_BENCHMARK_TARGETS,
  fetchMSRTargetsMap,
  saveAllMSRTargetsBatch,
} from '../services/msrPerformanceService'

export function MSRTargetManagementModal({
  isOpen,
  onClose,
  availableMSRs = [],
  onTargetsUpdated,
}) {
  const [currentTargets, setCurrentTargets] = useState({})
  const [selectedMSR, setSelectedMSR] = useState(availableMSRs[0] || '')
  const [selectedSegment, setSelectedSegment] = useState(SEGMENTS.PG_PART)
  const [isLoading, setIsLoading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [saveSuccess, setSaveSuccess] = useState(false)
  const [errorMsg, setErrorMsg] = useState(null)

  useEffect(() => {
    if (!isOpen) return
    if (availableMSRs.length > 0 && !selectedMSR) {
      setSelectedMSR(availableMSRs[0])
    }

    let cancelled = false
    async function loadTargets() {
      setIsLoading(true)
      setErrorMsg(null)
      try {
        const dbMap = await fetchMSRTargetsMap()
        if (cancelled) return
        const populated = { ...dbMap }
        availableMSRs.forEach((msr) => {
          const key = String(msr || '').replace(/[\r\n\s]+/g, ' ').trim().toUpperCase()
          if (!populated[key]) populated[key] = {}
          ;[SEGMENTS.PG_PART, SEGMENTS.PG6, SEGMENTS.TMGO].forEach((seg) => {
            if (!populated[key][seg]) {
              populated[key][seg] = { ...DEFAULT_BENCHMARK_TARGETS[seg] }
            }
          })
        })
        setCurrentTargets(populated)
      } catch (err) {
        if (!cancelled) setErrorMsg(err.message || 'Failed to load targets from database.')
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    loadTargets()
    return () => { cancelled = true }
  }, [isOpen, availableMSRs])

  if (!isOpen) return null

  const normalizedSelectedMSR = String(selectedMSR || availableMSRs[0] || '')
    .replace(/[\r\n\s]+/g, ' ')
    .trim()
    .toUpperCase()

  const activeTarget =
    currentTargets[normalizedSelectedMSR]?.[selectedSegment] ||
    DEFAULT_BENCHMARK_TARGETS[selectedSegment]

  const handleFieldChange = (field, value) => {
    const num = Math.max(0, parseInt(value, 10) || 0)
    setCurrentTargets((prev) => ({
      ...prev,
      [normalizedSelectedMSR]: {
        ...(prev[normalizedSelectedMSR] || {}),
        [selectedSegment]: {
          ...(prev[normalizedSelectedMSR]?.[selectedSegment] || DEFAULT_BENCHMARK_TARGETS[selectedSegment]),
          [field]: num,
        },
      },
    }))
  }

  const handleSave = async () => {
    setIsSaving(true)
    setErrorMsg(null)
    try {
      await saveAllMSRTargetsBatch(currentTargets)
      setSaveSuccess(true)
      if (onTargetsUpdated) await onTargetsUpdated()
      setTimeout(() => {
        setSaveSuccess(false)
        onClose()
      }, 900)
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save targets.')
    } finally {
      setIsSaving(false)
    }
  }

  const handleResetDefaults = () => {
    const reset = {}
    availableMSRs.forEach((msr) => {
      const key = String(msr || '').replace(/[\r\n\s]+/g, ' ').trim().toUpperCase()
      reset[key] = {
        [SEGMENTS.PG_PART]: { ...DEFAULT_BENCHMARK_TARGETS[SEGMENTS.PG_PART] },
        [SEGMENTS.PG6]: { ...DEFAULT_BENCHMARK_TARGETS[SEGMENTS.PG6] },
        [SEGMENTS.TMGO]: { ...DEFAULT_BENCHMARK_TARGETS[SEGMENTS.TMGO] },
      }
    })
    setCurrentTargets(reset)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs font-sans">
      <div className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-6 max-w-2xl w-full border border-slate-200 shadow-2xl space-y-4 sm:space-y-5 max-h-[92vh] overflow-y-auto">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-amber-500 text-slate-950 font-bold shadow-xs shrink-0">
              <ShieldCheck className="w-5 h-5 text-slate-950" />
            </span>
            <div>
              <h3 className="text-sm sm:text-base font-semibold text-slate-900 tracking-tight">
                Admin Target Management Console
              </h3>
              <p className="text-[11px] sm:text-xs text-slate-500">
                Persist Transaction, Active Gurus, and Points quotas to msr_targets
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {isLoading ? (
          <div className="py-10 flex items-center justify-center gap-2 text-slate-500 text-xs">
            <Loader2 className="w-4 h-4 animate-spin text-amber-600" />
            <span>Loading saved targets from database...</span>
          </div>
        ) : (
          <>
            {/* MSR Selector Tabs */}
            <div>
              <label className="block text-[11.5px] font-medium text-slate-600 uppercase tracking-wider mb-1.5">
                1. Select MSR Representative
              </label>
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none py-1">
                {availableMSRs.map((name) => {
                  const norm = name.replace(/[\r\n\s]+/g, ' ').trim().toUpperCase()
                  return (
                    <button
                      type="button"
                      key={name}
                      onClick={() => setSelectedMSR(name)}
                      className={`px-3 py-1.5 rounded-lg text-[12px] whitespace-nowrap transition-all cursor-pointer ${
                        normalizedSelectedMSR === norm
                          ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white font-medium shadow-xs'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-600 font-normal'
                      }`}
                    >
                      {name}
                    </button>
                  )
                })}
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
                    type="button"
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
            <div className="bg-slate-50/80 p-3.5 sm:p-4 rounded-2xl border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-2">
                <span className="text-xs font-semibold text-slate-900">
                  Editing: <span className="text-amber-800">{normalizedSelectedMSR}</span> • Segment: <span className="text-amber-800">{selectedSegment}</span>
                </span>
                <span className="text-[11px] text-slate-400">Saved in Supabase</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-[11.5px] font-normal text-slate-600 mb-1">
                    Transaction Target (Count)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={activeTarget?.transactionTarget ?? 0}
                    onChange={(e) => handleFieldChange('transactionTarget', e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 font-semibold tabular-nums text-slate-900"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">Distinct participant purchases</p>
                </div>

                <div>
                  <label className="block text-[11.5px] font-normal text-slate-600 mb-1">
                    Activation Target (Active Gurus)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={activeTarget?.activationTarget ?? 0}
                    onChange={(e) => handleFieldChange('activationTarget', e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 font-semibold tabular-nums text-slate-900"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">Active Gurus (≥300 pts & ≥5 tx)</p>
                </div>

                <div>
                  <label className="block text-[11.5px] font-normal text-slate-600 mb-1">
                    Point Consumption Target
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="50"
                    value={activeTarget?.pointConsumptionTarget ?? 0}
                    onChange={(e) => handleFieldChange('pointConsumptionTarget', e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 font-semibold tabular-nums text-slate-900"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">Points quota benchmark</p>
                </div>
              </div>
            </div>
          </>
        )}

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <button
            type="button"
            onClick={handleResetDefaults}
            disabled={isLoading || isSaving}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-normal text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-40"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Standard Defaults</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="px-4 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isLoading || isSaving || availableMSRs.length === 0}
              className="flex items-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white text-xs font-semibold shadow-xs cursor-pointer transition-all disabled:opacity-50"
            >
              {saveSuccess ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-200" />
                  <span>Saved Targets!</span>
                </>
              ) : isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Save & Apply</span>
                </>
              )}
            </button>
          </div>
        </div>

      </div>
    </div>
  )
}
