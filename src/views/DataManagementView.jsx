import React, { useState, useEffect, useCallback } from 'react'
import {
  UploadCloud,
  FileSpreadsheet,
  Download,
  Eye,
  Plus,
  Edit2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Search,
  Database,
  Calendar,
  Layers,
  Sparkles,
} from 'lucide-react'
import {
  DATA_TABLES,
  getTableMetadata,
  fetchTableMetadataFromDB,
  parseSpreadsheetFile,
  overwriteTableData,
  exportTableToExcel,
  getUnmappedParticipants,
} from '../services/dataManagementService'
import { getUniqueMSRNames } from '../services/msrPerformanceService'
import { TableDataViewModal } from '../components/TableDataViewModal'
import { AddMasterRowModal } from '../components/AddMasterRowModal'
import { MapParticipantModal } from '../components/MapParticipantModal'

export function DataManagementView() {
  // Table Metadata States
  const [txMeta, setTxMeta] = useState(getTableMetadata(DATA_TABLES.TRANSACTIONS))
  const [masterMeta, setMasterMeta] = useState(getTableMetadata(DATA_TABLES.MASTER))

  // Upload States
  const [txUploading, setTxUploading] = useState(false)
  const [txProgress, setTxProgress] = useState(null)
  const [txError, setTxError] = useState(null)
  const [txSuccess, setTxSuccess] = useState(null)

  const [masterUploading, setMasterUploading] = useState(false)
  const [masterProgress, setMasterProgress] = useState(null)
  const [masterError, setMasterError] = useState(null)
  const [masterSuccess, setMasterSuccess] = useState(null)

  // Unmapped Participants States
  const [unmappedList, setUnmappedList] = useState([])
  const [unmappedSearch, setUnmappedSearch] = useState('')
  const [isLoadingUnmapped, setIsLoadingUnmapped] = useState(false)
  const [unmappedError, setUnmappedError] = useState(null)

  // Modals States
  const [activeViewModal, setActiveViewModal] = useState(null) // { table, title }
  const [isAddMasterModalOpen, setIsAddMasterModalOpen] = useState(false)
  const [mappingParticipant, setMappingParticipant] = useState(null)

  // Available MSR names for dropdowns
  const [existingMSRs, setExistingMSRs] = useState([])

  const refreshAll = useCallback(async () => {
    setIsLoadingUnmapped(true)
    setUnmappedError(null)
    try {
      const [dbTxMeta, dbMasterMeta, unmapped, msrNames] = await Promise.all([
        fetchTableMetadataFromDB(DATA_TABLES.TRANSACTIONS, { forceLive: true }),
        fetchTableMetadataFromDB(DATA_TABLES.MASTER, { forceLive: true }),
        getUnmappedParticipants(),
        getUniqueMSRNames(),
      ])
      setTxMeta(dbTxMeta)
      setMasterMeta(dbMasterMeta)
      setUnmappedList(Array.isArray(unmapped) ? unmapped : [])
      setExistingMSRs(Array.isArray(msrNames) ? msrNames : [])
    } catch (e) {
      console.error('[DataManagementView] Refresh error:', e)
      setUnmappedError(e.message || 'Failed to load unmapped participants.')
      setUnmappedList([])
      try {
        const msrNames = await getUniqueMSRNames()
        setExistingMSRs(Array.isArray(msrNames) ? msrNames : [])
      } catch (e2) {}
    } finally {
      setIsLoadingUnmapped(false)
    }
  }, [])

  useEffect(() => {
    refreshAll()
  }, [refreshAll])

  // Handle Drag & Drop / File Select for Transactions
  const handleTxFileSelect = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    setTxError(null)
    setTxSuccess(null)
    setTxUploading(true)
    setTxProgress({ percentage: 0, status: 'Reading spreadsheet...' })

    try {
      setTxProgress({ percentage: 2, status: 'Validating schema & spreadsheet rows...' })
      const parsed = await parseSpreadsheetFile(file, DATA_TABLES.TRANSACTIONS)
      const result = await overwriteTableData(DATA_TABLES.TRANSACTIONS, parsed, (prog) => {
        setTxProgress(prog)
      })

      if (result?.metadata) {
        setTxMeta(result.metadata)
      }
      const committedRows = result?.rowCount ?? parsed.rowCount
      const commitTimeSec =
        result?.uploadMetrics?.commitServerMs != null
          ? ` (committed in ${(Number(result.uploadMetrics.commitServerMs) / 1000).toFixed(2)}s)`
          : ''
      setTxSuccess(`Successfully replaced ${committedRows.toLocaleString()} transaction rows${commitTimeSec}.`)
      setTimeout(() => setTxSuccess(null), 5000)
      await refreshAll()
    } catch (err) {
      setTxError(err.message || 'File upload failed. Please verify spreadsheet structure.')
    } finally {
      setTxUploading(false)
      e.target.value = ''
    }
  }

  // Handle Drag & Drop / File Select for Master
  const handleMasterFileSelect = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    setMasterError(null)
    setMasterSuccess(null)
    setMasterUploading(true)
    setMasterProgress({ percentage: 0, status: 'Reading spreadsheet...' })

    try {
      setMasterProgress({ percentage: 2, status: 'Validating schema & master rows...' })
      const parsed = await parseSpreadsheetFile(file, DATA_TABLES.MASTER)
      const result = await overwriteTableData(DATA_TABLES.MASTER, parsed, (prog) => {
        setMasterProgress(prog)
      })

      if (result?.metadata) {
        setMasterMeta(result.metadata)
      }
      setMasterSuccess(`Successfully replaced ${parsed.rowCount.toLocaleString()} master mapping rows.`)
      setTimeout(() => setMasterSuccess(null), 5000)
      await refreshAll()
    } catch (err) {
      setMasterError(err.message || 'File upload failed. Please verify spreadsheet structure.')
    } finally {
      setMasterUploading(false)
      e.target.value = ''
    }
  }

  // Handle Export
  const handleExport = async (tableType, label) => {
    try {
      await exportTableToExcel(tableType, `${label}_Export_${new Date().toISOString().slice(0, 10)}.xlsx`)
    } catch (err) {
      alert(`Export failed: ${err.message}`)
    }
  }

  // Filtered Unmapped List
  const safeUnmappedList = Array.isArray(unmappedList) ? unmappedList : []
  const filteredUnmapped = safeUnmappedList.filter((item) => {
    if (!item) return false
    if (!unmappedSearch.trim()) return true
    const q = unmappedSearch.toLowerCase()
    return (
      (item.participantCode || '').toLowerCase().includes(q) ||
      (item.participantName || '').toLowerCase().includes(q) ||
      (item.garageName || '').toLowerCase().includes(q)
    )
  })

  return (
    <div className="w-full flex flex-col gap-4 sm:gap-6 font-sans overflow-x-hidden">
      
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-1 border-b border-slate-200/80">
        <div>
          <h1 className="text-[18px] sm:text-[20px] font-semibold text-slate-900 tracking-tight">
            Data Management
          </h1>
          <p className="text-[12px] sm:text-[12.5px] text-slate-500 font-normal">
            Upload, update, export, and maintain transaction records and MSR participant mapping
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-amber-50 text-amber-900 border border-amber-200">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            Master & Transaction Control
          </span>
        </div>
      </div>

      {/* Grid: 2 Clean Upload Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
        
        {/* ========================================================================= */}
        {/* CARD 1: Category 1 - Overwrite / Replace (Earn History Transactions)       */}
        {/* ========================================================================= */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-4 sm:p-5 flex flex-col justify-between gap-4">
          
          {/* Card Top Header */}
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-[15px] sm:text-[16px] font-semibold text-slate-900 tracking-tight">
                  Earn History Transactions
                </h2>
                <span className="px-2 py-0.5 rounded-md text-[10.5px] font-medium bg-amber-50 text-amber-900 border border-amber-200/80 shrink-0">
                  Overwrite / Replace
                </span>
              </div>
              <p className="text-[11.5px] text-slate-500 font-normal mt-0.5">
                msr_earn_history_data
              </p>
            </div>

            {/* Quick Actions: Export & View */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => handleExport(DATA_TABLES.TRANSACTIONS, 'Earn_History')}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-[11.5px] font-medium transition-colors cursor-pointer"
                title="Export full table to Excel (.xlsx)"
              >
                <Download className="w-3.5 h-3.5 text-slate-500" />
                <span className="hidden sm:inline">Export</span>
              </button>
              <button
                onClick={() =>
                  setActiveViewModal({
                    table: DATA_TABLES.TRANSACTIONS,
                    title: 'Earn History Transactions',
                  })
                }
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-[11.5px] font-medium transition-colors cursor-pointer"
                title="Inspect database records"
              >
                <Eye className="w-3.5 h-3.5 text-slate-500" />
                <span className="hidden sm:inline">View</span>
              </button>
            </div>
          </div>

          {/* Compact Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-xl bg-slate-50/70 border border-slate-200/70">
            <div>
              <span className="block text-[11px] sm:text-[11.5px] text-slate-500 font-normal tracking-tight">
                Shape
              </span>
              <span className="font-semibold text-slate-900 text-[13px] sm:text-[14px] tabular-nums">
                {txMeta?.rowCount ? `${txMeta.rowCount.toLocaleString()} × ${txMeta.colCount || 21}` : '—'}
              </span>
            </div>
            <div>
              <span className="block text-[11px] sm:text-[11.5px] text-slate-500 font-normal tracking-tight">
                Size
              </span>
              <span className="font-semibold text-slate-900 text-[13px] sm:text-[14px] tabular-nums">
                {txMeta?.sizeFormatted || '0 KB'}
              </span>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <span className="block text-[11px] sm:text-[11.5px] text-slate-500 font-normal tracking-tight">
                Last Uploaded
              </span>
              <span className="font-medium text-slate-800 text-[11.5px] sm:text-[12px] truncate block">
                {txMeta?.lastUploaded || 'Never'}
              </span>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <span className="block text-[11px] sm:text-[11.5px] text-slate-500 font-normal tracking-tight">
                Date Range
              </span>
              <span className="font-medium text-slate-800 text-[11.5px] sm:text-[12px] truncate block">
                {txMeta?.minDate && txMeta?.maxDate
                  ? `${txMeta.minDate} to ${txMeta.maxDate}`
                  : '—'}
              </span>
            </div>
          </div>

          {/* Upload Zone (Drag-and-Drop + File Input) */}
          <div className="relative border-2 border-dashed border-amber-200 hover:border-amber-400 bg-amber-50/20 hover:bg-amber-50/40 rounded-xl p-5 text-center transition-all">
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleTxFileSelect}
              disabled={txUploading}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
            />
            <div className="flex flex-col items-center justify-center gap-1.5 pointer-events-none">
              <div className="w-10 h-10 rounded-xl bg-amber-100/80 text-amber-700 flex items-center justify-center mb-0.5">
                <UploadCloud className="w-5 h-5" />
              </div>
              <p className="text-[12.5px] sm:text-[13px] font-medium text-slate-800">
                Drop .xlsx, .xls, or .csv file here, or <span className="text-amber-600 underline">browse</span>
              </p>
              <p className="text-[11px] text-slate-400">
                Uploading replaces all existing records in this table
              </p>
            </div>
          </div>

          {/* Upload Progress Bar */}
          {txUploading && txProgress && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="flex items-center justify-between text-[11.5px]">
                <span className="text-slate-600 font-medium">{txProgress.status}</span>
                <span className="font-mono font-semibold text-amber-600">
                  {txProgress.percentage}%
                </span>
              </div>
              <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 to-orange-600 transition-all duration-200"
                  style={{ width: `${txProgress.percentage}%` }}
                />
              </div>
            </div>
          )}

          {/* Feedback Messages */}
          {txSuccess && (
            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[12px] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{txSuccess}</span>
            </div>
          )}
          {txError && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-[12px] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{txError}</span>
            </div>
          )}

        </div>

        {/* ========================================================================= */}
        {/* CARD 2: Category 2 - Overwrite / Replace + Single Row Entry (MSR Master)   */}
        {/* ========================================================================= */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-4 sm:p-5 flex flex-col justify-between gap-4">
          
          {/* Card Top Header */}
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-[15px] sm:text-[16px] font-semibold text-slate-900 tracking-tight">
                  MSR Participant Mapping Master
                </h2>
                <span className="px-2 py-0.5 rounded-md text-[10.5px] font-medium bg-amber-50 text-amber-900 border border-amber-200/80 shrink-0">
                  Overwrite / Single Entry
                </span>
              </div>
              <p className="text-[11.5px] text-slate-500 font-normal mt-0.5">
                msr_master
              </p>
            </div>

            {/* Quick Actions: Export & View */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => handleExport(DATA_TABLES.MASTER, 'MSR_Master')}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-[11.5px] font-medium transition-colors cursor-pointer"
                title="Export master table to Excel (.xlsx)"
              >
                <Download className="w-3.5 h-3.5 text-slate-500" />
                <span className="hidden sm:inline">Export</span>
              </button>
              <button
                onClick={() =>
                  setActiveViewModal({
                    table: DATA_TABLES.MASTER,
                    title: 'MSR Participant Mapping Master',
                  })
                }
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-[11.5px] font-medium transition-colors cursor-pointer"
                title="Inspect master records"
              >
                <Eye className="w-3.5 h-3.5 text-slate-500" />
                <span className="hidden sm:inline">View</span>
              </button>
            </div>
          </div>

          {/* Compact Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 p-3 rounded-xl bg-slate-50/70 border border-slate-200/70">
            <div>
              <span className="block text-[11px] sm:text-[11.5px] text-slate-500 font-normal tracking-tight">
                Shape
              </span>
              <span className="font-semibold text-slate-900 text-[13px] sm:text-[14px] tabular-nums">
                {masterMeta?.rowCount ? `${masterMeta.rowCount.toLocaleString()} × ${masterMeta.colCount || 4}` : '—'}
              </span>
            </div>
            <div>
              <span className="block text-[11px] sm:text-[11.5px] text-slate-500 font-normal tracking-tight">
                Size
              </span>
              <span className="font-semibold text-slate-900 text-[13px] sm:text-[14px] tabular-nums">
                {masterMeta?.sizeFormatted || '0 KB'}
              </span>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <span className="block text-[11px] sm:text-[11.5px] text-slate-500 font-normal tracking-tight">
                Last Uploaded
              </span>
              <span className="font-medium text-slate-800 text-[11.5px] sm:text-[12px] truncate block">
                {masterMeta?.lastUploaded || 'Never'}
              </span>
            </div>
          </div>

          {/* Upload Zone */}
          <div className="relative border-2 border-dashed border-amber-200 hover:border-amber-400 bg-amber-50/20 hover:bg-amber-50/40 rounded-xl p-5 text-center transition-all">
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleMasterFileSelect}
              disabled={masterUploading}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
            />
            <div className="flex flex-col items-center justify-center gap-1.5 pointer-events-none">
              <div className="w-10 h-10 rounded-xl bg-amber-100/80 text-amber-700 flex items-center justify-center mb-0.5">
                <UploadCloud className="w-5 h-5" />
              </div>
              <p className="text-[12.5px] sm:text-[13px] font-medium text-slate-800">
                Drop master .xlsx, .xls, or .csv file here, or <span className="text-amber-600 underline">browse</span>
              </p>
              <p className="text-[11px] text-slate-400">
                Accepts ParticipantCode, DSR/MSR Name, Mechanic Name, Garage Name
              </p>
            </div>
          </div>

          {/* Bottom Button: + Add Single Row */}
          <div>
            <button
              onClick={() => setIsAddMasterModalOpen(true)}
              className="w-full flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[12.5px] font-medium transition-colors cursor-pointer shadow-2xs"
            >
              <Plus className="w-4 h-4 text-amber-400" />
              <span>+ Add Single Row</span>
            </button>
          </div>

          {/* Upload Progress Bar */}
          {masterUploading && masterProgress && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="flex items-center justify-between text-[11.5px]">
                <span className="text-slate-600 font-medium">{masterProgress.status}</span>
                <span className="font-mono font-semibold text-amber-600">
                  {masterProgress.percentage}%
                </span>
              </div>
              <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 to-orange-600 transition-all duration-200"
                  style={{ width: `${masterProgress.percentage}%` }}
                />
              </div>
            </div>
          )}

          {/* Feedback Messages */}
          {masterSuccess && (
            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[12px] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{masterSuccess}</span>
            </div>
          )}
          {masterError && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-[12px] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{masterError}</span>
            </div>
          )}

        </div>

      </div>

      {/* ========================================================================= */}
      {/* BOTTOM SECTION: Unmapped Participants Table                               */}
      {/* ========================================================================= */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden flex flex-col">
        
        {/* Table Header & Search Filter */}
        <div className="p-4 sm:p-5 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] sm:text-[16px] font-semibold text-slate-900 tracking-tight">
                Unmapped Participants
              </h2>
              <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                safeUnmappedList.length > 0
                  ? 'bg-amber-100 text-amber-900 border border-amber-300'
                  : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              }`}>
                {safeUnmappedList.length} Unmapped
              </span>
            </div>
            <p className="text-[11.5px] text-slate-500 font-normal mt-0.5">
              Participants present in transaction history without an assigned MSR in master mapping
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={unmappedSearch}
              onChange={(e) => setUnmappedSearch(e.target.value)}
              placeholder="Search unmapped code or mechanic..."
              className="w-full pl-9 pr-3.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50/50 text-[12px] text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
            />
          </div>
        </div>

        {/* Table Body */}
        <div className="overflow-x-auto">
          {unmappedError ? (
            <div className="h-44 flex flex-col items-center justify-center gap-2 text-center px-4 text-rose-700">
              <AlertCircle className="w-6 h-6 text-rose-500" />
              <p className="text-[12.5px] font-medium max-w-lg">{unmappedError}</p>
            </div>
          ) : isLoadingUnmapped ? (
            <div className="h-44 flex flex-col items-center justify-center gap-2 text-slate-400">
              <Loader2 className="w-5 h-5 animate-spin text-amber-500" />
              <span className="text-[12px]">Scanning mapping records...</span>
            </div>
          ) : filteredUnmapped.length === 0 ? (
            <div className="h-44 flex flex-col items-center justify-center gap-1.5 text-center px-4">
              <CheckCircle2 className="w-7 h-7 text-emerald-500 mb-0.5" />
              <p className="text-[13px] font-medium text-slate-800">
                {unmappedSearch ? 'No matching unmapped participants found' : 'All participants are mapped'}
              </p>
              <p className="text-[11.5px] text-slate-400">
                {unmappedSearch
                  ? 'Try a different search query.'
                  : 'All transaction codes have been mapped to their respective sales representatives.'}
              </p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 text-[11px] sm:text-[11.5px] font-medium uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-2.5">Participant Code</th>
                  <th className="px-4 py-2.5">Mechanic Name</th>
                  <th className="px-4 py-2.5">Garage Name</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[12.5px] sm:text-[13px] text-slate-700 bg-white">
                {filteredUnmapped.map((item) => (
                  <tr key={item.participantCode} className="hover:bg-amber-50/20 transition-colors">
                    <td className="px-4 py-2.5 font-mono font-medium text-slate-900">
                      {item.participantCode}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-slate-800">
                      {item.participantName || '—'}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">
                      {item.garageName || '—'}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        onClick={() => setMappingParticipant(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-[11.5px] font-medium transition-colors cursor-pointer shadow-2xs"
                        title="Assign to MSR"
                      >
                        <Edit2 className="w-3.5 h-3.5 text-amber-700" />
                        <span>Map</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

      </div>

      {/* ========================================================================= */}
      {/* MODALS                                                                    */}
      {/* ========================================================================= */}
      
      {/* 1. Table Data View Modal */}
      {activeViewModal && (
        <TableDataViewModal
          isOpen={Boolean(activeViewModal)}
          onClose={() => setActiveViewModal(null)}
          tableName={activeViewModal.table}
          tableTitle={activeViewModal.title}
        />
      )}

      {/* 2. Add Master Row Modal */}
      <AddMasterRowModal
        isOpen={isAddMasterModalOpen}
        onClose={() => setIsAddMasterModalOpen(false)}
        onRowAdded={refreshAll}
        existingMSRs={existingMSRs}
      />

      {/* 3. Map Participant Modal */}
      <MapParticipantModal
        isOpen={Boolean(mappingParticipant)}
        onClose={() => setMappingParticipant(null)}
        participant={mappingParticipant}
        existingMSRs={existingMSRs}
        onMapped={() => {
          setMappingParticipant(null)
          refreshAll()
        }}
      />

    </div>
  )
}
