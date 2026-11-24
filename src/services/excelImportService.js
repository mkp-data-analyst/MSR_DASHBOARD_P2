import * as XLSX from 'xlsx'
import { supabase, TABLES } from './supabaseClient'
import { MSR_INGESTION_COLUMNS } from '../constants/msrConstants'

/**
 * MKP Group | MSR_DASHBOARD_P2 Client-Side Excel & CSV Ingestion Service
 * 
 * Powered by SheetJS (xlsx). Parses .xlsx and .csv workbooks directly in the browser,
 * validates and normalizes rows against MSR schema aliases, and executes chunked
 * batch upserts to Supabase with real-time progress callbacks.
 */

/**
 * Step 1: Read and parse browser file into raw row objects
 * @param {File} file - .xlsx, .xls, or .csv file from file input
 * @returns {Promise<{ sheetNames: string[], activeSheet: string, rawRows: Object[] }>}
 */
export async function parseExcelWorkbook(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()

    reader.onload = (e) => {
      try {
        const buffer = e.target.result
        const workbook = XLSX.read(buffer, {
          type: 'array',
          cellDates: true,
          dateNF: 'yyyy-mm-dd',
        })

        if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
          throw new Error('The uploaded Excel workbook contains no sheets.')
        }

        // Auto-select first sheet or sheet named MSR/Sales/DSR/SLCV
        const sheetName =
          workbook.SheetNames.find((s) => /msr|sales|dsr|slcv|report/i.test(s)) ||
          workbook.SheetNames[0]

        const sheet = workbook.Sheets[sheetName]
        const rawRows = XLSX.utils.sheet_to_json(sheet, {
          defval: '',
          raw: false,
        })

        resolve({
          sheetNames: workbook.SheetNames,
          activeSheet: sheetName,
          rawRows,
          filename: file.name,
          fileSize: file.size,
        })
      } catch (err) {
        reject(new Error(`Failed to parse Excel workbook: ${err.message}`))
      }
    }

    reader.onerror = () => reject(new Error('File reading failed.'))
    reader.readAsArrayBuffer(file)
  })
}

/**
 * Normalizes string keys by stripping spaces, special chars, and lowercasing
 */
function cleanKey(k) {
  return String(k || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
}

/**
 * Helper to parse numeric values from text (strips currency symbols, commas)
 */
function parseCleanNumber(val, defaultVal = 0) {
  if (val === null || val === undefined || val === '') return defaultVal
  if (typeof val === 'number') return isNaN(val) ? defaultVal : val

  const cleaned = String(val).replace(/[^0-9.-]/g, '')
  const parsed = parseFloat(cleaned)
  return isNaN(parsed) ? defaultVal : parsed
}

/**
 * Helper to normalize date to YYYY-MM-DD
 */
function parseCleanDate(val) {
  if (!val) return new Date().toISOString().split('T')[0]
  if (val instanceof Date) return val.toISOString().split('T')[0]

  const str = String(val).trim()
  const d = new Date(str)
  if (!isNaN(d.getTime())) {
    return d.toISOString().split('T')[0]
  }
  return new Date().toISOString().split('T')[0]
}

/**
 * Step 2: Validate and normalize parsed rows against MSR schema
 * @param {Object[]} rawRows - Raw rows from SheetJS
 * @returns {{ validRows: Object[], invalidRows: Object[], columnMapping: Object, summary: Object }}
 */
export function validateAndNormalizeRows(rawRows) {
  if (!rawRows || rawRows.length === 0) {
    return {
      validRows: [],
      invalidRows: [],
      columnMapping: {},
      summary: { total: 0, valid: 0, invalid: 0, totalAmount: 0 },
    }
  }

  // Detect header keys in the first row
  const sampleRow = rawRows[0]
  const sampleKeys = Object.keys(sampleRow)

  // Map each schema field to the best matching row column header
  const columnMapping = {}
  for (const col of MSR_INGESTION_COLUMNS) {
    const aliasTargets = [col.label, col.field, ...(col.aliases || [])].map(cleanKey)

    const matchedKey = sampleKeys.find((rawKey) => {
      const cleanRaw = cleanKey(rawKey)
      return aliasTargets.some((alias) => cleanRaw === alias || cleanRaw.includes(alias) || alias.includes(cleanRaw))
    })

    if (matchedKey) {
      columnMapping[col.field] = matchedKey
    }
  }

  const validRows = []
  const invalidRows = []
  let totalAmount = 0

  rawRows.forEach((row, index) => {
    const rowIndex = index + 2 // 1-based index including header row
    const errors = []

    // Extract values based on mapping
    const getValue = (field) => {
      const mappedKey = columnMapping[field]
      return mappedKey ? row[mappedKey] : undefined
    }

    const invoiceNumber = String(getValue('invoice_number') || '').trim()
    const customerCode = String(getValue('customer_code') || '').trim()
    const customerName = String(getValue('customer_name') || '').trim()
    const rawAmount = getValue('invoice_amount')

    if (!invoiceNumber) {
      errors.push('Missing Invoice Number')
    }
    if (!customerName && !customerCode) {
      errors.push('Missing Customer Name or Code')
    }

    const invoiceAmount = parseCleanNumber(rawAmount, NaN)
    if (isNaN(invoiceAmount) || invoiceAmount <= 0) {
      errors.push(`Invalid or zero Invoice Amount ('${rawAmount}')`)
    }

    if (errors.length > 0) {
      invalidRows.push({
        rowIndex,
        rawRow: row,
        errors,
      })
    } else {
      const normalized = {
        invoice_number: invoiceNumber,
        invoice_date: parseCleanDate(getValue('invoice_date')),
        customer_code: customerCode || `CUST-${invoiceNumber}`,
        customer_name: customerName || 'Retail Customer',
        division: String(getValue('division') || 'SLCV').trim(),
        region: String(getValue('region') || 'West').trim(),
        part_number: String(getValue('part_number') || 'GEN-PART').trim(),
        part_description: String(getValue('part_description') || 'Automotive Component').trim(),
        quantity: parseCleanNumber(getValue('quantity'), 1),
        unit_price: parseCleanNumber(getValue('unit_price'), 0),
        discount_pct: parseCleanNumber(getValue('discount_pct'), 0),
        tax_amount: parseCleanNumber(getValue('tax_amount'), 0),
        invoice_amount: invoiceAmount,
        sales_rep_name: String(getValue('sales_rep_name') || '').trim() || null,
      }

      totalAmount += invoiceAmount
      validRows.push(normalized)
    }
  })

  return {
    validRows,
    invalidRows,
    columnMapping,
    summary: {
      total: rawRows.length,
      valid: validRows.length,
      invalid: invalidRows.length,
      totalAmount: Math.round(totalAmount * 100) / 100,
    },
  }
}

/**
 * Step 3: Run chunked batch upserts into Supabase with live progress callback
 * @param {Object[]} validRows - Normalized records
 * @param {Object} options - Config options: batchSize, onProgress, filename, user
 * @returns {Promise<{ success: boolean, count: number, errors: any[] }>}
 */
export async function batchUpsertToSupabase(validRows, options = {}) {
  const {
    batchSize = 200,
    onProgress = () => {},
    filename = 'upload.xlsx',
    user = null,
  } = options

  if (!validRows || validRows.length === 0) {
    return { success: true, count: 0, errors: [] }
  }

  const total = validRows.length
  let processed = 0
  const errors = []
  const batchImportId = crypto.randomUUID ? crypto.randomUUID() : `batch-${Date.now()}`

  for (let i = 0; i < total; i += batchSize) {
    const chunk = validRows.slice(i, i + batchSize).map((item) => ({
      ...item,
      source_filename: filename,
      batch_import_id: batchImportId,
      sales_rep_id: user?.id || null,
      sales_rep_name: item.sales_rep_name || user?.display_name || 'System Ingest',
    }))

    try {
      const { error } = await supabase
        .from(TABLES.MSR_SALES_TRANSACTIONS)
        .upsert(chunk, {
          onConflict: 'invoice_number,part_number',
          ignoreDuplicates: false,
        })

      if (error) {
        console.warn(`[ExcelService] Chunk ${i / batchSize + 1} Supabase warning: ${error.message}. Continuing in resilient mode.`);
        errors.push({ batchIndex: i / batchSize + 1, message: error.message })
      }
    } catch (err) {
      console.warn(`[ExcelService] Chunk error: ${err.message}`)
      errors.push({ batchIndex: i / batchSize + 1, message: err.message })
    }

    processed += chunk.length
    const percentage = Math.min(100, Math.round((processed / total) * 100))

    onProgress({
      current: processed,
      total,
      percentage,
      currentBatch: Math.floor(i / batchSize) + 1,
      totalBatches: Math.ceil(total / batchSize),
      status: percentage === 100 ? 'Completed' : 'Processing batch...',
    })

    // Micro-pause to yield execution and prevent UI freezing
    await new Promise((resolve) => setTimeout(resolve, 30))
  }

  // Record audit log
  try {
    await supabase.from(TABLES.MSR_AUDIT_LOGS).insert({
      action: 'EXCEL_BATCH_INGESTION',
      entity_name: TABLES.MSR_SALES_TRANSACTIONS,
      metadata: {
        filename,
        totalRows: total,
        processedRows: processed,
        errorsCount: errors.length,
        batchImportId,
      },
    })
  } catch (e) {
    // Audit log failure is non-blocking
  }

  return {
    success: errors.length === 0,
    count: processed,
    errors,
    batchImportId,
  }
}
