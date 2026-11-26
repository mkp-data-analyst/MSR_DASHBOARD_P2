import React, { useState } from 'react'
import {
  X,
  UserPlus,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react'
import { insertSingleMasterRow } from '../services/dataManagementService'

export function AddMasterRowModal({
  isOpen,
  onClose,
  onRowAdded,
  existingMSRs = [],
}) {
  const [participantCode, setParticipantCode] = useState('')
  const [msrName, setMsrName] = useState('')
  const [isCustomMSR, setIsCustomMSR] = useState(false)
  const [customMSRName, setCustomMSRName] = useState('')
  const [mechanicName, setMechanicName] = useState('')
  const [garageName, setGarageName] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  if (!isOpen) return null

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrorMessage('')

    const code = participantCode.trim()
    const finalMSR = isCustomMSR ? customMSRName.trim() : msrName.trim()

    if (!code) {
      setErrorMessage('Participant Code is required.')
      return
    }

    if (!finalMSR) {
      setErrorMessage('Please select or specify a DSR/MSR Name.')
      return
    }

    setIsSubmitting(true)
    try {
      await insertSingleMasterRow({
        participantCode: code,
        msrName: finalMSR,
        mechanicName: mechanicName.trim(),
        garageName: garageName.trim(),
      })

      // Reset form
      setParticipantCode('')
      setMsrName('')
      setCustomMSRName('')
      setIsCustomMSR(false)
      setMechanicName('')
      setGarageName('')

      if (onRowAdded) onRowAdded()
      onClose()
    } catch (err) {
      setErrorMessage(err.message || 'Failed to save record.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-2xl flex flex-col w-full max-w-lg overflow-hidden font-sans">
        
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0">
              <UserPlus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-[15px] sm:text-[16px] font-semibold text-slate-900 tracking-tight">
                Add Single Participant Mapping
              </h3>
              <p className="text-[11.5px] text-slate-500 font-normal">
                Direct entry for MSR master mapping table
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
          {errorMessage && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[12px] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Participant Code */}
          <div>
            <label className="block text-[12px] font-medium text-slate-700 mb-1">
              Participant Code <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={participantCode}
              onChange={(e) => setParticipantCode(e.target.value)}
              placeholder="e.g. MH004921"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 font-mono"
            />
          </div>

          {/* DSR / MSR Name */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[12px] font-medium text-slate-700">
                Assigned DSR/MSR Name <span className="text-rose-500">*</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  setIsCustomMSR(!isCustomMSR)
                  if (!isCustomMSR) setCustomMSRName('')
                }}
                className="text-[11px] text-amber-600 hover:text-amber-700 font-medium cursor-pointer"
              >
                {isCustomMSR ? 'Select from existing MSRs' : '+ Enter new MSR'}
              </button>
            </div>

            {isCustomMSR ? (
              <input
                type="text"
                required
                value={customMSRName}
                onChange={(e) => setCustomMSRName(e.target.value)}
                placeholder="Enter new sales representative name..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
              />
            ) : (
              <select
                required
                value={msrName}
                onChange={(e) => setMsrName(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-[13px] text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 cursor-pointer"
              >
                <option value="">-- Choose Sales Representative --</option>
                {existingMSRs.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Mechanic Name */}
          <div>
            <label className="block text-[12px] font-medium text-slate-700 mb-1">
              Mechanic Name
            </label>
            <input
              type="text"
              value={mechanicName}
              onChange={(e) => setMechanicName(e.target.value)}
              placeholder="e.g. Ramesh Patil"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
            />
          </div>

          {/* Mechanic Garage Name */}
          <div>
            <label className="block text-[12px] font-medium text-slate-700 mb-1">
              Garage / Workshop Name
            </label>
            <input
              type="text"
              value={garageName}
              onChange={(e) => setGarageName(e.target.value)}
              placeholder="e.g. Patil Auto Garage"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
            />
          </div>

          {/* Action Buttons */}
          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-[12.5px] font-medium transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 text-white text-[12.5px] font-medium shadow-xs hover:from-amber-600 hover:to-orange-700 disabled:opacity-50 transition-all cursor-pointer"
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Save Record</span>
            </button>
          </div>
        </form>

      </div>
    </div>
  )
}
