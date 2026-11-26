import React, { useState, useEffect } from 'react'
import {
  X,
  UserCheck,
  Loader2,
  AlertCircle,
} from 'lucide-react'
import { insertSingleMasterRow } from '../services/dataManagementService'

export function MapParticipantModal({
  isOpen,
  onClose,
  participant = null,
  existingMSRs = [],
  onMapped = () => {},
}) {
  const [selectedMSR, setSelectedMSR] = useState('')
  const [isCustomMSR, setIsCustomMSR] = useState(false)
  const [customMSRName, setCustomMSRName] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    if (participant) {
      setSelectedMSR('')
      setIsCustomMSR(false)
      setCustomMSRName('')
      setErrorMessage('')
    }
  }, [participant])

  if (!isOpen || !participant) return null

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrorMessage('')

    const msrName = isCustomMSR ? customMSRName.trim() : selectedMSR.trim()

    if (!msrName) {
      setErrorMessage('Please choose or enter a Sales Representative (MSR).')
      return
    }

    setIsSubmitting(true)
    try {
      await insertSingleMasterRow({
        participantCode: participant.participantCode,
        msrName,
        mechanicName: participant.participantName || '',
        garageName: participant.garageName || '',
      })

      onMapped(participant.participantCode)
      onClose()
    } catch (err) {
      setErrorMessage(err.message || 'Failed to map participant.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-2xl flex flex-col w-full max-w-md overflow-hidden font-sans">
        
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0">
              <UserCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-[15px] sm:text-[16px] font-semibold text-slate-900 tracking-tight">
                Map Participant to MSR
              </h3>
              <p className="text-[11.5px] text-slate-500 font-normal">
                Assign sales representative to unmapped mechanic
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

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
          {errorMessage && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[12px] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Prefilled Participant Summary Card */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-[12px]">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Participant Code:</span>
              <span className="font-mono font-semibold text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200">
                {participant.participantCode}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Mechanic Name:</span>
              <span className="font-medium text-slate-900">
                {participant.participantName || '—'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Garage:</span>
              <span className="font-medium text-slate-900">
                {participant.garageName || '—'}
              </span>
            </div>
          </div>

          {/* Select MSR */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[12px] font-medium text-slate-700">
                Assign to MSR / Sales Rep <span className="text-rose-500">*</span>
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
                placeholder="Type new sales rep name..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
              />
            ) : (
              <select
                required
                value={selectedMSR}
                onChange={(e) => setSelectedMSR(e.target.value)}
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

          {/* Buttons */}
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
              <span>Confirm Mapping</span>
            </button>
          </div>
        </form>

      </div>
    </div>
  )
}
