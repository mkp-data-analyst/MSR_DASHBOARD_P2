import React, { useState, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  X,
  Upload,
  FileSpreadsheet,
  AlertTriangle,
  CheckCircle2,
  Database,
  ArrowRight,
  Download,
  Loader2,
  Sparkles,
} from 'lucide-react'
import {
  parseExcelWorkbook,
  validateAndNormalizeRows,
  batchUpsertToSupabase,
} from '../services/excelImportService'
import { useAuth } from '../context/AuthContext'
import * as XLSX from 'xlsx'

export function ExcelImportModal({ isOpen, onClose, onImportCompleted }) {
  const { user } = useAuth()
  const fileInputRef = useRef(null)

  const [step, setStep] = useState('upload') // 'upload' | 'preview' | 'importing' | 'completed'
  const [file, setFile] = useState(null)
  const [parseResult, setParseResult] = useState(null)
  const [validationResult, setValidationResult] = useState(null)
  const [progress, setProgress] = useState({ current: 0, total: 0, percentage: 0, status: '' })
  const [importSummary, setImportSummary] = useState(null)
  const [errorMessage, setErrorMessage] = useState(null)

  if (!isOpen) return null

  const resetState = () => {
    setStep('upload')
    setFile(null)
    setParseResult(null)
    setValidationResult(null)
    setProgress({ current: 0, total: 0, percentage: 0, status: '' })
    setImportSummary(null)
    setErrorMessage(null)
  }

  const handleFileChange = async (selectedFile) => {
    if (!selectedFile) return
    setFile(selectedFile)
    setErrorMessage(null)

    try {
      const parsed = await parseExcelWorkbook(selectedFile)
      setParseResult(parsed)

      const validated = validateAndNormalizeRows(parsed.rawRows)
      setValidationResult(validated)

      setStep('preview')
    } catch (err) {
      setErrorMessage(err.message)
    }
  }

  const handleStartUpsert = async () => {
    if (!validationResult?.validRows?.length) return
    setStep('importing')

    try {
      const result = await batchUpsertToSupabase(validationResult.validRows, {
        batchSize: 150,
        filename: file?.name || 'msr_data.xlsx',
        user,
        onProgress: (prog) => {
          setProgress(prog)
        },
      })

      setImportSummary(result)
      setStep('completed')
      if (onImportCompleted) {
        onImportCompleted(validationResult.validRows)
      }
    } catch (err) {
      setErrorMessage(err.message)
      setStep('preview')
    }
  }

  // Generate and download starter MSR Excel template
  const handleDownloadSampleTemplate = () => {
    const sampleRows = [
      {
        'Invoice Number': 'INV-2026-8801',
        'Invoice Date': '2026-11-23',
        'Customer Code': 'DLR-MUM-901',
        'Customer Name': 'West Coast Fleet Logistics Hub',
        'Division': 'SLCV',
        'Region': 'West Region',
        'Part Number': 'MKP-CHASSIS-410',
        'Part Description': 'Ace Tipper Subframe Assembly',
        'Quantity': 3,
        'Unit Price': 380000,
        'Discount %': 4.0,
        'Tax Amount': 205200,
        'Final Amount': 1345200,
        'Sales Rep': user?.display_name || 'Amit Shinde',
      },
      {
        'Invoice Number': 'INV-2026-8802',
        'Invoice Date': '2026-11-23',
        'Customer Code': 'DLR-PUN-302',
        'Customer Name': 'Deccan Auto Express Spares',
        'Division': 'MHCV',
        'Region': 'West Region',
        'Part Number': 'MKP-ENG-HD6',
        'Part Description': 'Turbocharged Diesel Powerpack',
        'Quantity': 1,
        'Unit Price': 650000,
        'Discount %': 5.0,
        'Tax Amount': 111150,
        'Final Amount': 728650,
        'Sales Rep': user?.display_name || 'Vikram Joshi',
      },
      {
        'Invoice Number': 'INV-2026-8803',
        'Invoice Date': '2026-11-22',
        'Customer Code': 'WKP-DEL-109',
        'Customer Name': 'Guru Mechanic Network Central',
        'Division': 'Spares',
        'Region': 'North Region',
        'Part Number': 'MKP-BRK-DISC9',
        'Part Description': 'Commercial Brake Caliper Set',
        'Quantity': 25,
        'Unit Price': 4200,
        'Discount %': 8.0,
        'Tax Amount': 17400,
        'Final Amount': 114000,
        'Sales Rep': user?.display_name || 'Ravi Ahuja',
      },
    ]

    const worksheet = XLSX.utils.json_to_sheet(sampleRows)
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, 'MSR_Invoices')
    XLSX.writeFile(workbook, 'MKP_MSR_Sample_Template.xlsx')
  }

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
        
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => {
            if (step !== 'importing') onClose()
          }}
          className="absolute inset-0"
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 15 }}
          className="relative bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-2xl w-full overflow-hidden z-10 max-h-[90vh] flex flex-col"
        >
          {/* Header */}
          <div className="bg-gradient-to-r from-slate-900 to-blue-950 p-6 text-white flex items-center justify-between shrink-0">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider">
                  SheetJS Client-Side Engine
                </span>
              </div>
              <h3 className="text-lg font-bold tracking-tight">
                MSR Excel & CSV Batch Ingestion
              </h3>
            </div>
            {step !== 'importing' && (
              <button
                onClick={onClose}
                className="p-1 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>

          <div className="p-6 overflow-y-auto space-y-5">
            {errorMessage && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 mt-0.5 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* STEP 1: UPLOAD */}
            {step === 'upload' && (
              <div className="space-y-4">
                <div
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault()
                    if (e.dataTransfer.files?.[0]) {
                      handleFileChange(e.dataTransfer.files[0])
                    }
                  }}
                  className="border-2 border-dashed border-slate-300 hover:border-amber-500 rounded-3xl p-8 text-center cursor-pointer transition-all bg-slate-50/50 hover:bg-amber-50/30 group"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files?.[0]) handleFileChange(e.target.files[0])
                    }}
                  />
                  <div className="h-14 w-14 rounded-2xl bg-white shadow-xs border border-slate-200 text-amber-600 flex items-center justify-center mx-auto mb-3 group-hover:scale-105 transition-all">
                    <Upload className="w-6 h-6" />
                  </div>
                  <h4 className="text-sm font-bold text-slate-800">
                    Click to upload or drag & drop MSR spreadsheet
                  </h4>
                  <p className="text-xs text-slate-500 mt-1">
                    Accepts .xlsx, .xls, and .csv exports from Oracle INSIGHT ERP
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={handleDownloadSampleTemplate}
                    className="flex items-center gap-1.5 text-xs text-amber-700 hover:text-amber-800 font-semibold transition-all"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Standard MSR Excel Template (.xlsx)</span>
                  </button>
                  <span className="text-[11px] text-slate-400">Zero backend file transmission</span>
                </div>
              </div>
            )}

            {/* STEP 2: PREVIEW */}
            {step === 'preview' && validationResult && (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-3">
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl">
                    <span className="text-[10px] font-bold text-slate-400 uppercase">Total Rows</span>
                    <p className="text-base font-extrabold text-slate-900">{validationResult.summary.total}</p>
                  </div>
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl">
                    <span className="text-[10px] font-bold text-emerald-700 uppercase">Valid Rows</span>
                    <p className="text-base font-extrabold text-emerald-900">{validationResult.summary.valid}</p>
                  </div>
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-2xl">
                    <span className="text-[10px] font-bold text-amber-800 uppercase">Total Net Billed</span>
                    <p className="text-base font-extrabold text-amber-950">
                      ₹{validationResult.summary.totalAmount.toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>

                {validationResult.invalidRows.length > 0 && (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-xs">
                    <p className="font-semibold">
                      {validationResult.invalidRows.length} rows contain validation warnings and will be skipped.
                    </p>
                  </div>
                )}

                {/* Preview Table of Normalized Rows */}
                <div className="border border-slate-200 rounded-2xl overflow-hidden">
                  <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-700">
                    Preview of Normalized Records (First 5 Rows)
                  </div>
                  <div className="overflow-x-auto max-h-48">
                    <table className="w-full text-[11px] text-left">
                      <thead className="bg-slate-100 text-slate-600 sticky top-0">
                        <tr>
                          <th className="p-2">Invoice #</th>
                          <th className="p-2">Date</th>
                          <th className="p-2">Customer</th>
                          <th className="p-2">Division</th>
                          <th className="p-2 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {validationResult.validRows.slice(0, 5).map((row, i) => (
                          <tr key={i} className="hover:bg-slate-50">
                            <td className="p-2 font-mono font-semibold text-slate-800">{row.invoice_number}</td>
                            <td className="p-2 text-slate-600">{row.invoice_date}</td>
                            <td className="p-2 text-slate-800 font-medium truncate max-w-[120px]">{row.customer_name}</td>
                            <td className="p-2 text-slate-600">{row.division}</td>
                            <td className="p-2 text-right font-bold text-slate-900">₹{row.invoice_amount.toLocaleString('en-IN')}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Action buttons */}
                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={resetState}
                    className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900"
                  >
                    Upload Another File
                  </button>
                  <button
                    type="button"
                    onClick={handleStartUpsert}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white text-xs font-semibold shadow-md shadow-amber-500/20 transition-all cursor-pointer"
                  >
                    <span>Commit Batch Upsert ({validationResult.summary.valid} Rows)</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: IMPORTING PROGRESS */}
            {step === 'importing' && (
              <div className="py-8 text-center space-y-4">
                <div className="relative inline-block">
                  <Loader2 className="w-12 h-12 text-amber-600 animate-spin mx-auto" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    Upserting Chunks to Supabase...
                  </h4>
                  <p className="text-xs text-slate-500 mt-1">
                    Batch size 150 rows • Row Level Security & Indices Active
                  </p>
                </div>

                {/* Progress bar */}
                <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden border border-slate-200">
                  <div
                    className="bg-gradient-to-r from-amber-500 to-orange-600 h-full rounded-full transition-all duration-300"
                    style={{ width: `${progress.percentage}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                  <span>{progress.current} of {progress.total} rows processed</span>
                  <span className="font-bold text-blue-600">{progress.percentage}%</span>
                </div>
              </div>
            )}

            {/* STEP 4: COMPLETED */}
            {step === 'completed' && (
              <div className="py-6 text-center space-y-4">
                <div className="h-14 w-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-xs">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-slate-900">
                    Ingestion Successfully Completed!
                  </h4>
                  <p className="text-xs text-slate-600 mt-1">
                    {importSummary?.count || validationResult?.summary?.valid} line items upserted into{' '}
                    <code className="text-blue-600 font-semibold">msr_sales_transactions</code>.
                  </p>
                </div>

                <div className="pt-4 flex justify-center">
                  <button
                    type="button"
                    onClick={() => {
                      resetState()
                      onClose()
                    }}
                    className="px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-xs"
                  >
                    Done & Refresh Dashboard
                  </button>
                </div>
              </div>
            )}
          </div>

        </motion.div>
      </div>
    </AnimatePresence>
  )
}
