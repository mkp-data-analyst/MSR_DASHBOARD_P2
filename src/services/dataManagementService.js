/**
 * Auto Xperts | MSR_DASHBOARD_P2 Data Management Service
 *
 * Handles Excel/CSV parsing, live writable-schema discovery, strict column whitelisting
 * (dropping __EMPTY*, blank/unnamed headers, extra unknown columns, and generated columns),
 * complete pre-write validation, DD-MM-YYYY TransactionDate normalization,
 * atomic staged replacement with safe fallback, metadata tracking, single-row inserts,
 * table preview/pagination, full export, and unmapped participant detection.
 */

import * as XLSX from 'xlsx'
import { supabase } from './supabaseClient.js'
import { invalidateMasterCache } from './msrPerformanceService.js'

export const DATA_TABLES = {
  TRANSACTIONS: 'msr_earn_history_data',
  TRANSACTIONS_STAGING: 'msr_earn_history_staging',
  MASTER: 'msr_master',
}

const STORAGE_KEYS = {
  TX_METADATA: 'msr_tx_table_meta_v1',
  MASTER_METADATA: 'msr_master_table_meta_v1',
  TX_CACHE: 'msr_cache_earn_history_data_v1',
  MASTER_CACHE: 'msr_cache_msr_master_v1',
}

const MONTH_NAMES = {
  jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
  jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12',
}

const GENERATED_OR_COMPUTED_COLUMNS = new Set([
  'tx_date',
  'segment',
  'participant_key',
  'id',
  'created_at',
  'updated_at',
])

const NUMERIC_COLUMN_NAMES = new Set([
  'Transaction No',
  'RegisteredDistributorcode',
  'PointsEarned',
])

const REQUIRED_COLUMNS = {
  [DATA_TABLES.TRANSACTIONS]: [
    'TransactionDate',
    'ParticipantCode',
    'PointsEarned',
    'Source',
    'CrossSellDistributorName',
    'ProductCode',
  ],
  [DATA_TABLES.MASTER]: [
    'ParticipantCode',
  ],
}

// Verified table schema fallback (used only when live schema introspection returns empty)
const FALLBACK_WRITABLE_COLUMNS = {
  [DATA_TABLES.TRANSACTIONS]: [
    { name: 'Transaction No', type: 'bigint' },
    { name: 'TransactionDate', type: 'text' },
    { name: 'ParticipantCode', type: 'text' },
    { name: 'Participantname', type: 'text' },
    { name: 'GarageName', type: 'text' },
    { name: 'GarageId', type: 'text' },
    { name: 'City', type: 'text' },
    { name: 'CouponCode', type: 'text' },
    { name: 'ProductCode', type: 'text' },
    { name: 'ProductName', type: 'text' },
    { name: 'RegisteredDistributorcode', type: 'bigint' },
    { name: 'RegisteredDistributorname', type: 'text' },
    { name: 'Distributorcity', type: 'text' },
    { name: 'PointsEarned', type: 'bigint' },
    { name: 'Remarks', type: 'text' },
    { name: 'CrossSellDistributorcode', type: 'text' },
    { name: 'CrossSellDistributorName', type: 'text' },
    { name: 'ChildID', type: 'text' },
    { name: 'Data Upload Date', type: 'text' },
    { name: 'Coupon Claim Date', type: 'text' },
    { name: 'Source', type: 'text' },
  ],
  [DATA_TABLES.MASTER]: [
    { name: 'ParticipantCode', type: 'text' },
    { name: 'DSR/MSR Name', type: 'text' },
    { name: 'MECHANIC NAME', type: 'text' },
    { name: 'MECHANIC GARAGE NAME', type: 'text' },
  ],
}

// Optional secondary aliases matched ONLY after exact/space-normalized schema column matching
const HEADER_ALIASES = {
  [DATA_TABLES.TRANSACTIONS]: {
    'Transaction No': ['transactionnumber', 'txno', 'transaction'],
    'TransactionDate': ['transactiondated', 'date'],
    'ParticipantCode': ['participantid', 'mechaniccode', 'partcode'],
    'Participantname': ['mechanicname', 'customername', 'name'],
    'GarageName': ['workshopname', 'mechanicgaragename', 'garage'],
    'GarageId': ['workshopid'],
    'City': ['town', 'district'],
    'CouponCode': ['coupon', 'code'],
    'ProductCode': ['partnumber', 'partno', 'productid'],
    'ProductName': ['partdescription', 'description', 'product'],
    'RegisteredDistributorcode': ['distributorcode', 'regdistcode'],
    'RegisteredDistributorname': ['distributorname', 'regdistname'],
    'PointsEarned': ['points', 'earnedpoints', 'pts'],
    'Remarks': ['remark', 'comments'],
    'CrossSellDistributorcode': ['crossdistcode'],
    'CrossSellDistributorName': ['crossdistname', 'crossselldistributor'],
    'Data Upload Date': ['uploaddate'],
    'Coupon Claim Date': ['claimdate'],
    'Source': ['channel', 'ordersource'],
  },
  [DATA_TABLES.MASTER]: {
    'ParticipantCode': ['participantid', 'mechaniccode', 'partcode'],
    'DSR/MSR Name': ['dsrmsrname', 'msrname', 'dsrname', 'salesrep', 'salesrepname', 'repname'],
    'MECHANIC NAME': ['participantname', 'name', 'mechanic'],
    'MECHANIC GARAGE NAME': ['garagename', 'workshopname', 'garage'],
  },
}

function isBlankCell(val) {
  return val === null || val === undefined || String(val).trim() === ''
}

function isValidCalendarDate(day, month, year) {
  if (!Number.isInteger(day) || !Number.isInteger(month) || !Number.isInteger(year)) return false
  if (year < 1900 || year > 2100 || month < 1 || month > 12) return false
  const daysInMonth = [31, (year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  return day >= 1 && day <= daysInMonth[month - 1]
}

/**
 * Universal Date Parser
 * Converts Excel serial numbers, string dates, ISO timestamps, and JS Date objects
 * into strict 'DD-MM-YYYY' (e.g. '23-11-2026') with ZERO timezone skew.
 */
export function parseUniversalDateToDDMMYYYY(val) {
  if (isBlankCell(val)) return ''

  // 1. JS Date object
  if (val instanceof Date) {
    if (isNaN(val.getTime())) return ''
    const day = String(val.getDate()).padStart(2, '0')
    const month = String(val.getMonth() + 1).padStart(2, '0')
    const year = val.getFullYear()
    return `${day}-${month}-${year}`
  }

  const str = String(val).trim()
  const strDateOnly =
    /^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}\s+\d{1,2}:\d{2}/.test(str) ? str.split(/\s+/)[0] : str

  // 2. Numeric Excel serial number (e.g., 46113 or 46113.5)
  if (typeof val === 'number' || (/^\d+(\.\d+)?$/.test(strDateOnly))) {
    const num = Math.floor(Number(val))
    if (num > 10000 && num < 100000) {
      const utcDays = num - 25569
      const utcValue = utcDays * 86400 * 1000
      const dateObj = new Date(utcValue)
      const day = String(dateObj.getUTCDate()).padStart(2, '0')
      const month = String(dateObj.getUTCMonth() + 1).padStart(2, '0')
      const year = dateObj.getUTCFullYear()
      return `${day}-${month}-${year}`
    }
  }

  // 3. ISO Timestamp (e.g., '2026-11-23T00:00:00.000Z' or '2026-11-23 00:00:00')
  if (/^\d{4}-\d{1,2}-\d{1,2}[T ]/.test(strDateOnly)) {
    const datePart = strDateOnly.split(/[T ]/)[0]
    const parts = datePart.split('-')
    if (parts.length === 3 && parts[0].length === 4) {
      return `${parts[2].padStart(2, '0')}-${parts[1].padStart(2, '0')}-${parts[0]}`
    }
  }

  // 4. DD-MMM-YYYY (e.g., '23-Nov-2026' or '23-NOV-26')
  const alphaMatch = strDateOnly.match(/^(\d{1,2})[-/ ]([A-Za-z]{3})[-/ ](\d{2,4})$/)
  if (alphaMatch) {
    const day = alphaMatch[1].padStart(2, '0')
    const monthKey = alphaMatch[2].toLowerCase()
    const month = MONTH_NAMES[monthKey]
    if (month) {
      let year = alphaMatch[3]
      if (year.length === 2) year = '20' + year
      return `${day}-${month}-${year}`
    }
  }

  // 5. Standard numeric delimiter split (- or /)
  const delim = strDateOnly.includes('-') ? '-' : strDateOnly.includes('/') ? '/' : null
  if (delim) {
    const parts = strDateOnly.split(delim).map((p) => p.trim())
    if (parts.length === 3 && parts.every((p) => /^\d+$/.test(p))) {
      // YYYY-MM-DD or YYYY/MM/DD
      if (parts[0].length === 4) {
        const year = Number(parts[0])
        const month = Number(parts[1])
        const day = Number(parts[2])
        return `${String(day).padStart(2, '0')}-${String(month).padStart(2, '0')}-${year}`
      }
      // Strict standard Indian/UK format DD-MM-YYYY (or DD/MM/YYYY)
      const day = Number(parts[0])
      const month = Number(parts[1])
      let year = Number(parts[2])
      if (year < 100) year += 2000
      return `${String(day).padStart(2, '0')}-${String(month).padStart(2, '0')}-${year}`
    }
  }

  return str
}

function normalizeStrictTransactionDate(rawVal, excelRowNum) {
  if (isBlankCell(rawVal)) return null
  const normalized = parseUniversalDateToDDMMYYYY(rawVal)
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(normalized)
  if (!match) {
    throw new Error(
      `Invalid date "${String(rawVal).trim()}" in column "TransactionDate" at row ${excelRowNum}. Expected DD-MM-YYYY format.`
    )
  }
  const day = Number(match[1])
  const month = Number(match[2])
  const year = Number(match[3])
  if (!isValidCalendarDate(day, month, year)) {
    throw new Error(
      `Invalid calendar date "${String(rawVal).trim()}" in column "TransactionDate" at row ${excelRowNum}. Expected valid DD-MM-YYYY.`
    )
  }
  return normalized
}

function parseStrictWholeNumber(rawVal, columnName, excelRowNum) {
  if (isBlankCell(rawVal)) return null

  if (typeof rawVal === 'number') {
    if (!Number.isFinite(rawVal) || !Number.isInteger(rawVal)) {
      throw new Error(
        `Invalid numeric value "${rawVal}" in column "${columnName}" at row ${excelRowNum}. Expected a whole number.`
      )
    }
    return rawVal
  }

  if (typeof rawVal === 'string') {
    const trimmed = rawVal.trim()
    if (!/^[+-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?$/.test(trimmed)) {
      throw new Error(
        `Invalid numeric value "${trimmed}" in column "${columnName}" at row ${excelRowNum}. Expected a numeric value.`
      )
    }
    const num = Number(trimmed.replace(/,/g, ''))
    if (!Number.isFinite(num) || !Number.isInteger(num) || !Number.isSafeInteger(num)) {
      throw new Error(
        `Invalid numeric value "${trimmed}" in column "${columnName}" at row ${excelRowNum}. Expected a whole number.`
      )
    }
    return num
  }

  throw new Error(
    `Invalid numeric value "${String(rawVal)}" in column "${columnName}" at row ${excelRowNum}. Expected a number.`
  )
}

function canonSpaceHeader(str) {
  return String(str ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
}

function compactHeader(str) {
  return canonSpaceHeader(str).replace(/[^a-z0-9]/g, '')
}

function isIgnoredOrComputedHeader(rawHeader) {
  if (rawHeader === null || rawHeader === undefined) return true
  const trimmed = String(rawHeader).replace(/[\r\n\t]+/g, ' ').trim()
  if (!trimmed) return true
  if (/^__EMPTY(_\d+)?$/i.test(trimmed)) return true
  return GENERATED_OR_COMPUTED_COLUMNS.has(trimmed.toLowerCase())
}

/**
 * Fetches writable table columns dynamically from the live Postgres schema
 * (via get_table_writable_columns RPC or live table row inspection),
 * explicitly excluding generated/computed columns.
 */
export async function fetchWritableTableColumns(tableType) {
  const fallbackCols = FALLBACK_WRITABLE_COLUMNS[tableType]
  if (!fallbackCols) {
    throw new Error(`Unsupported table type: ${tableType}`)
  }

  const fallbackTypeMap = Object.fromEntries(fallbackCols.map((c) => [c.name, c.type]))

  // 1. Prefer live pg_attribute introspection RPC (excludes attgenerated <> '' and attidentity <> '')
  try {
    const { data, error } = await supabase.rpc('get_table_writable_columns', {
      p_table_name: tableType,
    })
    if (!error && Array.isArray(data) && data.length > 0) {
      const liveCols = data
        .filter((r) => r?.column_name && !GENERATED_OR_COMPUTED_COLUMNS.has(String(r.column_name).toLowerCase()))
        .map((r) => ({
          name: r.column_name,
          type: String(r.data_type || fallbackTypeMap[r.column_name] || 'text').toLowerCase(),
        }))
      if (liveCols.length > 0) return liveCols
    }
  } catch (e) {}

  // 2. Fallback live inspection: read column keys from an actual live row minus computed columns
  try {
    const { data, error } = await supabase.from(tableType).select('*').limit(1)
    if (!error && Array.isArray(data) && data.length > 0 && data[0]) {
      const liveKeys = Object.keys(data[0]).filter(
        (col) => !GENERATED_OR_COMPUTED_COLUMNS.has(col.toLowerCase())
      )
      if (liveKeys.length > 0) {
        return liveKeys.map((col) => ({
          name: col,
          type: fallbackTypeMap[col] || (NUMERIC_COLUMN_NAMES.has(col) ? 'bigint' : 'text'),
        }))
      }
    }
  } catch (e) {}

  // 3. Final schema fallback when table is empty and introspection RPC is absent
  return fallbackCols
}

/**
 * Pure buffer parser & validator using SheetJS + dynamic whitelist columns.
 * Exported so uploads and automated tests share identical strict validation.
 */
export function parseAndValidateWorkbookBuffer(buffer, tableType, schemaCols, { fileName = 'upload.xlsx', fileSize = 0 } = {}) {
  const whitelistCols = (schemaCols && schemaCols.length > 0
    ? schemaCols
    : FALLBACK_WRITABLE_COLUMNS[tableType] || []
  ).filter((c) => c?.name && !GENERATED_OR_COMPUTED_COLUMNS.has(c.name.toLowerCase()))

  const workbook = XLSX.read(buffer, {
    type: 'array',
    cellDates: false,
    raw: true,
  })

  if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
    throw new Error('The uploaded workbook contains no sheets. Existing database records were not modified.')
  }

  const sheetName = workbook.SheetNames[0]
  const sheet = workbook.Sheets[sheetName]
  const matrix = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    defval: null,
    raw: true,
    blankrows: true,
  })

  // Locate first non-empty row as header row
  const headerRowIdx = matrix.findIndex((row) => Array.isArray(row) && row.some((cell) => !isBlankCell(cell)))
  if (headerRowIdx === -1) {
    throw new Error('The selected sheet is empty or contains no valid rows. Existing database records were not modified.')
  }

  const headerRow = matrix[headerRowIdx] || []

  // Build strict whitelist mapping: Pass 1 (trimmed case/space-insensitive schema match), Pass 2 (aliases)
  const canonLookup = new Map()
  const compactLookup = new Map()
  whitelistCols.forEach((col) => {
    canonLookup.set(canonSpaceHeader(col.name), col)
    compactLookup.set(compactHeader(col.name), col)
  })

  const mappedTargets = new Set()
  const colIndexToTarget = new Map()

  // Pass 1: Direct schema name match (trim + case-insensitive + extra-space agnostic)
  headerRow.forEach((rawHeader, colIdx) => {
    if (isIgnoredOrComputedHeader(rawHeader)) return
    const canon = canonSpaceHeader(rawHeader)
    const compact = compactHeader(rawHeader)
    const matchedCol = canonLookup.get(canon) || compactLookup.get(compact)
    if (matchedCol && !mappedTargets.has(matchedCol.name)) {
      mappedTargets.add(matchedCol.name)
      colIndexToTarget.set(colIdx, matchedCol)
    }
  })

  // Pass 2: Aliases only for whitelist columns not already matched in Pass 1
  const aliasTable = HEADER_ALIASES[tableType] || {}
  headerRow.forEach((rawHeader, colIdx) => {
    if (colIndexToTarget.has(colIdx) || isIgnoredOrComputedHeader(rawHeader)) return
    const compact = compactHeader(rawHeader)
    for (const col of whitelistCols) {
      if (mappedTargets.has(col.name)) continue
      const aliases = aliasTable[col.name] || []
      if (aliases.includes(compact)) {
        mappedTargets.add(col.name)
        colIndexToTarget.set(colIdx, col)
        break
      }
    }
  })

  // Validate REQUIRED columns before reading rows or touching database
  const requiredCols = REQUIRED_COLUMNS[tableType] || []
  const missingRequired = requiredCols.filter((reqCol) => !mappedTargets.has(reqCol))
  if (missingRequired.length > 0) {
    throw new Error(
      `Missing required column${missingRequired.length > 1 ? 's' : ''}: ${missingRequired.join(', ')}. Existing database records were not modified.`
    )
  }

  const colMappings = [...colIndexToTarget.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([colIndex, col]) => ({
      colIndex,
      columnName: col.name,
      isNumeric:
        NUMERIC_COLUMN_NAMES.has(col.name) ||
        /\b(bigint|integer|smallint|int|numeric|decimal|real|double)\b/i.test(col.type || ''),
    }))

  // Parse and validate every data row completely before any database write
  const normalizedRows = []
  let minDateStr = null
  let minDateIso = null
  let maxDateStr = null
  let maxDateIso = null

  const toIsoSortKey = (ddmmyyyy) => {
    const p = String(ddmmyyyy || '').split('-')
    return p.length === 3 && p[2].length === 4 ? `${p[2]}-${p[1]}-${p[0]}` : null
  }

  for (let rIdx = headerRowIdx + 1; rIdx < matrix.length; rIdx++) {
    const rawRow = Array.isArray(matrix[rIdx]) ? matrix[rIdx] : []
    // Skip rows that are completely empty (both across whole sheet row and mapped columns)
    if (rawRow.every(isBlankCell) || colMappings.every((m) => isBlankCell(rawRow[m.colIndex]))) {
      continue
    }

    const excelRowNum = rIdx + 1
    const cleanRow = {}

    for (const mapping of colMappings) {
      const rawVal = rawRow[mapping.colIndex]
      const colName = mapping.columnName

      if (mapping.isNumeric) {
        cleanRow[colName] = parseStrictWholeNumber(rawVal, colName, excelRowNum)
      } else if (colName === 'TransactionDate') {
        const normalizedDate = normalizeStrictTransactionDate(rawVal, excelRowNum)
        cleanRow[colName] = normalizedDate
        if (normalizedDate) {
          const isoKey = toIsoSortKey(normalizedDate)
          if (isoKey) {
            if (!minDateIso || isoKey < minDateIso) {
              minDateIso = isoKey
              minDateStr = normalizedDate
            }
            if (!maxDateIso || isoKey > maxDateIso) {
              maxDateIso = isoKey
              maxDateStr = normalizedDate
            }
          }
        }
      } else if (colName === 'Data Upload Date' || colName === 'Coupon Claim Date') {
        if (isBlankCell(rawVal)) {
          cleanRow[colName] = null
        } else if (typeof rawVal === 'number' || rawVal instanceof Date) {
          const d = parseUniversalDateToDDMMYYYY(rawVal)
          cleanRow[colName] = d || null
        } else {
          const s = String(rawVal).trim()
          cleanRow[colName] = s === '' ? null : s
        }
      } else {
        if (isBlankCell(rawVal)) {
          cleanRow[colName] = null
        } else {
          const s = String(rawVal).trim()
          cleanRow[colName] = s === '' ? null : s
        }
      }
    }

    normalizedRows.push(cleanRow)
  }

  if (normalizedRows.length === 0) {
    throw new Error(
      'The selected sheet has valid headers but no non-empty data rows. Existing database records were not modified.'
    )
  }

  return {
    filename: fileName,
    fileSize,
    rowCount: normalizedRows.length,
    colCount: colMappings.length,
    mappedColumns: colMappings.map((m) => m.columnName),
    rows: normalizedRows,
    minDate: minDateStr,
    maxDate: maxDateStr,
  }
}

/**
 * Parses a spreadsheet file (.xlsx, .xls, .csv) in browser using SheetJS
 * after loading live writable schema columns from Supabase.
 */
export async function parseSpreadsheetFile(file, tableType) {
  const schemaCols = await fetchWritableTableColumns(tableType)

  return new Promise((resolve, reject) => {
    const reader = new FileReader()

    reader.onload = (e) => {
      try {
        const parsed = parseAndValidateWorkbookBuffer(e.target.result, tableType, schemaCols, {
          fileName: file.name,
          fileSize: file.size,
        })
        resolve(parsed)
      } catch (err) {
        reject(err)
      }
    }

    reader.onerror = () =>
      reject(new Error('Failed to read file. Existing database records were not modified.'))
    reader.readAsArrayBuffer(file)
  })
}

/**
 * Formats a timestamp string concisely for Data Management cards
 */
export function formatUploadTimestamp(isoOrStr) {
  if (!isoOrStr) return 'Never uploaded'
  const d = new Date(isoOrStr)
  if (isNaN(d.getTime())) return String(isoOrStr)
  return (
    d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) +
    ', ' +
    d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })
  )
}

function formatByteSize(bytes) {
  const b = Number(bytes || 0)
  if (b > 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(1)} MB`
  if (b > 0) return `${Math.round(b / 1024)} KB`
  return '0 KB'
}

/**
 * Persists upload metadata to public.upload_metadata in Supabase (and syncs local cache)
 */
async function persistUploadMetadata({
  tableName,
  rowCount,
  colCount,
  fileSizeBytes,
  minDate,
  maxDate,
}) {
  const nowIso = new Date().toISOString()
  const { data: authData } = await supabase.auth.getUser()
  const payload = {
    table_name: tableName,
    row_count: Number(rowCount || 0),
    col_count: Number(colCount || 0),
    file_size_bytes: Number(fileSizeBytes || 0),
    min_date: minDate || null,
    max_date: maxDate || null,
    last_uploaded_at: nowIso,
    uploaded_by: authData?.user?.id || null,
    uploaded_by_email: authData?.user?.email || null,
  }

  const { error } = await supabase
    .from('upload_metadata')
    .upsert(payload, { onConflict: 'table_name' })

  if (error) {
    throw new Error(`Upload succeeded, but failed to record upload metadata: ${error.message}`)
  }

  const metaObj = {
    rowCount: payload.row_count,
    colCount: payload.col_count,
    fileSizeBytes: payload.file_size_bytes,
    sizeFormatted: formatByteSize(payload.file_size_bytes),
    lastUploaded: formatUploadTimestamp(nowIso),
    minDate: payload.min_date,
    maxDate: payload.max_date,
  }

  const metaKey = tableName === DATA_TABLES.TRANSACTIONS ? STORAGE_KEYS.TX_METADATA : STORAGE_KEYS.MASTER_METADATA
  try {
    localStorage.setItem(metaKey, JSON.stringify(metaObj))
  } catch (e) {}

  return metaObj
}

function isRpcMissingError(error) {
  if (!error) return false
  const msg = String(error.message || '')
  return (
    error.code === 'PGRST202' ||
    msg.includes('Could not find the function') ||
    msg.includes('schema cache')
  )
}

function createBatchUuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

async function verifyUploadAuthAndAdminSession(tableName) {
  const [sessionRes, userRes] = await Promise.all([
    supabase.auth.getSession(),
    supabase.auth.getUser(),
  ])

  let session = sessionRes?.data?.session || null
  let authUser = userRes?.data?.user || null
  let expiresAtMs = session?.expires_at ? session.expires_at * 1000 : null
  let isExpired = !session || !expiresAtMs || expiresAtMs <= Date.now()

  const authLog = {
    table: tableName,
    getUser: {
      id: authUser?.id || null,
      email: authUser?.email || null,
      error: userRes?.error?.message || null,
    },
    getSession: {
      hasSession: Boolean(session),
      userId: session?.user?.id || null,
      email: session?.user?.email || null,
      expiresAt: expiresAtMs ? new Date(expiresAtMs).toISOString() : null,
      isExpired,
      error: sessionRes?.error?.message || null,
    },
  }
  console.log('[DataManagement Upload Auth Check]', authLog)

  // Refresh if access token is expired or within 60s of expiring while refresh token exists
  if (session && (isExpired || expiresAtMs - Date.now() < 60000 || !authUser)) {
    const { data: refreshed, error: refreshErr } = await supabase.auth.refreshSession()
    if (!refreshErr && refreshed?.session) {
      session = refreshed.session
      const reUserRes = await supabase.auth.getUser()
      authUser = reUserRes?.data?.user || refreshed.user || authUser
      expiresAtMs = session?.expires_at ? session.expires_at * 1000 : null
      isExpired = !expiresAtMs || expiresAtMs <= Date.now()
      console.log('[DataManagement Upload Session Refreshed]', {
        userId: authUser?.id || session?.user?.id || null,
        email: authUser?.email || session?.user?.email || null,
        expiresAt: expiresAtMs ? new Date(expiresAtMs).toISOString() : null,
        isExpired,
      })
    }
  }

  const effectiveUserId = authUser?.id || session?.user?.id || null
  const effectiveEmail = authUser?.email || session?.user?.email || null

  if (!session || !authUser || isExpired) {
    throw new Error(
      `Upload aborted before modifying ${tableName}: no valid active session found (userId=${effectiveUserId || 'none'}, email=${effectiveEmail || 'none'}, expired=${isExpired}). Existing records remain completely intact. Please sign out and sign in again.`
    )
  }

  const { data: isAdminResult, error: isAdminErr } = await supabase.rpc('is_admin')
  console.log('[DataManagement Upload is_admin() Check]', {
    userId: effectiveUserId,
    email: effectiveEmail,
    isExpired,
    isAdminResult,
    error: isAdminErr?.message || null,
  })

  if (isAdminErr) {
    throw new Error(
      `Upload aborted before modifying ${tableName}: failed checking is_admin() (${isAdminErr.message}) for ${effectiveEmail} (${effectiveUserId}, expired=${isExpired}). Existing records remain completely intact.`
    )
  }

  if (isAdminResult !== true) {
    throw new Error(
      `Upload aborted before modifying ${tableName}: supabase.rpc('is_admin') returned ${String(isAdminResult)} for ${effectiveEmail} (${effectiveUserId}, expired=${isExpired}). Existing records remain completely intact.`
    )
  }

  return {
    userId: effectiveUserId,
    email: effectiveEmail,
    expiresAt: expiresAtMs ? new Date(expiresAtMs).toISOString() : null,
    isExpired,
    isAdmin: true,
  }
}

function sanitizeRowsForUpload(rows, tableName, mappedColumns = null) {
  const allowedSourceCols =
    Array.isArray(mappedColumns) && mappedColumns.length > 0
      ? mappedColumns
      : (FALLBACK_WRITABLE_COLUMNS[tableName] || []).map((c) => c.name)
  const allowedCols = new Set(
    allowedSourceCols.filter((name) => !GENERATED_OR_COMPUTED_COLUMNS.has(String(name).toLowerCase()))
  )
  return rows.map((row) => {
    const clean = {}
    for (const key of Object.keys(row || {})) {
      if (!GENERATED_OR_COMPUTED_COLUMNS.has(key.toLowerCase()) && allowedCols.has(key)) {
        clean[key] = row[key]
      }
    }
    return clean
  })
}

async function atomicStagedOverwrite(tableName, rows, onProgress) {
  const batchId = createBatchUuid()
  const total = rows.length
  const chunkSize = 500
  let stagedCount = 0

  onProgress({
    current: 0,
    total,
    percentage: 8,
    status: 'Staging validated rows safely (existing data untouched)...',
  })

  for (let i = 0, chunkIdx = 0; i < total; i += chunkSize, chunkIdx++) {
    const chunk = rows.slice(i, i + chunkSize)
    const { error } = await supabase.rpc('stage_upload_batch', {
      p_batch_id: batchId,
      p_table_name: tableName,
      p_chunk_index: chunkIdx,
      p_rows: chunk,
    })

    if (error) {
      if (isRpcMissingError(error)) {
        throw new Error(
          `Upload aborted before modifying ${tableName}: atomic upload RPC "stage_upload_batch" is not yet installed in Supabase (${error.message}). Please run supabase/migrations/20261125_data_management_atomic_upload.sql in the Supabase SQL Editor. Existing records remain completely intact.`
        )
      }
      try {
        await supabase.rpc('abort_upload_batch', { p_batch_id: batchId })
      } catch (cleanupErr) {}
      throw new Error(
        `Upload aborted while staging chunk ${chunkIdx + 1}: ${error.message}. Your existing records in ${tableName} were not modified and remain completely intact.`
      )
    }

    stagedCount += chunk.length
    const pct = Math.min(84, Math.max(10, Math.round((stagedCount / total) * 84)))
    onProgress({
      current: stagedCount,
      total,
      percentage: pct,
      status: `Staging rows ${stagedCount.toLocaleString()} of ${total.toLocaleString()}...`,
    })
  }

  onProgress({
    current: total,
    total,
    percentage: 90,
    status: `Replacing ${tableName} in a single atomic transaction...`,
  })

  const { error: commitErr } = await supabase.rpc('commit_upload_batch', {
    p_batch_id: batchId,
    p_table_name: tableName,
  })

  if (commitErr) {
    try {
      await supabase.rpc('abort_upload_batch', { p_batch_id: batchId })
    } catch (cleanupErr) {}
    if (isRpcMissingError(commitErr)) {
      throw new Error(
        `Upload aborted before modifying ${tableName}: atomic upload RPC "commit_upload_batch" is not yet installed in Supabase (${commitErr.message}). Please run supabase/migrations/20261125_data_management_atomic_upload.sql in the Supabase SQL Editor. Existing records remain completely intact.`
      )
    }
    throw new Error(
      `Atomic table replacement failed (${commitErr.message}). The database transaction was rolled back, so your existing records in ${tableName} remain completely intact.`
    )
  }
}

async function insertChunkWithRetry(tableName, chunk, batchNumber, totalBatches, maxRetries = 2) {
  let lastError = null
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const startMs = Date.now()
    const { error } = await supabase.from(tableName).insert(chunk)
    const elapsedMs = Date.now() - startMs

    if (!error) {
      console.log(
        `[DataManagement Staging Batch ${batchNumber}/${totalBatches}] inserted ${chunk.length} rows in ${elapsedMs} ms (attempt ${attempt + 1})`
      )
      return { batchNumber, rows: chunk.length, elapsedMs, attempts: attempt + 1 }
    }

    lastError = error
    console.warn(
      `[DataManagement Staging Batch ${batchNumber}/${totalBatches}] attempt ${attempt + 1} failed (${elapsedMs} ms): ${error.message}`
    )
    if (attempt < maxRetries) {
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)))
    }
  }
  throw lastError
}

async function stagedEarnHistoryUpload(sanitizedRows, { colCount, fileSize }, onProgress) {
  const total = sanitizedRows.length
  const chunkSize = 2500
  const totalBatches = Math.ceil(total / chunkSize)
  const batchTimings = []
  let stagedCount = 0

  onProgress({
    current: 0,
    total,
    percentage: 6,
    status: 'Clearing staging table (live table untouched)...',
  })

  const { error: clearErr } = await supabase.rpc('clear_earn_history_staging')
  if (clearErr) {
    if (isRpcMissingError(clearErr)) {
      throw new Error(
        `Upload aborted: staged upload RPC "clear_earn_history_staging" is not installed in Supabase (${clearErr.message}). Run supabase/migrations/20261125_staged_earn_history_upload.sql in the Supabase SQL Editor. Your live msr_earn_history_data table is unchanged.`
      )
    }
    throw new Error(
      `Upload aborted while clearing staging (${clearErr.message}). Your live msr_earn_history_data table is unchanged.`
    )
  }

  for (let i = 0, batchIdx = 0; i < total; i += chunkSize, batchIdx++) {
    const chunk = sanitizedRows.slice(i, i + chunkSize)
    const batchNumber = batchIdx + 1

    try {
      const timing = await insertChunkWithRetry(
        DATA_TABLES.TRANSACTIONS_STAGING,
        chunk,
        batchNumber,
        totalBatches,
        2
      )
      batchTimings.push(timing)
    } catch (chunkErr) {
      try {
        await supabase.rpc('clear_earn_history_staging')
      } catch (cleanupErr) {}
      throw new Error(
        `Staging batch ${batchNumber}/${totalBatches} failed after 3 attempts (${chunkErr.message}). Staging was cleared cleanly; your live msr_earn_history_data table is completely unchanged.`
      )
    }

    stagedCount += chunk.length
    const pct = Math.min(86, Math.max(10, Math.round((stagedCount / total) * 86)))
    onProgress({
      current: stagedCount,
      total,
      percentage: pct,
      status: `Staged ${stagedCount.toLocaleString()} of ${total.toLocaleString()} rows (batch ${batchNumber}/${totalBatches})...`,
    })
  }

  onProgress({
    current: total,
    total,
    percentage: 92,
    status: 'Committing all staged rows to live table in one transaction...',
  })

  const commitClientStart = Date.now()
  const { data: commitData, error: commitErr } = await supabase.rpc('commit_earn_history_upload', {
    p_col_count: colCount,
    p_file_size_bytes: fileSize || 0,
  })
  const commitRoundTripMs = Date.now() - commitClientStart

  if (commitErr) {
    try {
      await supabase.rpc('clear_earn_history_staging')
    } catch (cleanupErr) {}
    if (isRpcMissingError(commitErr)) {
      throw new Error(
        `Upload aborted: "commit_earn_history_upload" RPC is not installed in Supabase (${commitErr.message}). Run supabase/migrations/20261125_staged_earn_history_upload.sql in the Supabase SQL Editor. Your live msr_earn_history_data table is unchanged.`
      )
    }
    throw new Error(
      `Atomic commit failed and was rolled back (${commitErr.message}). Your live msr_earn_history_data table is completely unchanged.`
    )
  }

  const commitRow = Array.isArray(commitData) ? commitData[0] : commitData
  console.log('[DataManagement Commit Complete]', {
    insertedRows: commitRow?.inserted_rows ?? total,
    commitServerMs: commitRow?.commit_ms ?? null,
    commitRoundTripMs,
    minDate: commitRow?.min_date ?? null,
    maxDate: commitRow?.max_date ?? null,
    batchTimings,
  })

  return {
    batchTimings,
    commitServerMs: commitRow?.commit_ms ?? null,
    commitRoundTripMs,
  }
}

/**
 * Executes an atomic single-transaction overwrite of the target table.
 * Verifies live auth session & is_admin() BEFORE staging/committing (no non-transactional fallback).
 */
export async function overwriteTableData(tableType, parsedData, onProgress = () => {}) {
  const { rows, fileSize, minDate, maxDate } = parsedData || {}
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error('No validated rows supplied for upload. Existing database records are completely intact.')
  }

  const tableName = tableType
  const sanitizedRows = sanitizeRowsForUpload(rows, tableName, parsedData?.mappedColumns)
  const total = sanitizedRows.length
  const colCount = parsedData.colCount || (sanitizedRows.length > 0 ? Object.keys(sanitizedRows[0]).length : tableType === DATA_TABLES.TRANSACTIONS ? 21 : 4)

  onProgress({
    current: 0,
    total,
    percentage: 4,
    status: 'Verifying Admin session & database authorization...',
  })

  const authCheck = await verifyUploadAuthAndAdminSession(tableName)
  let uploadMetrics = null

  if (tableName === DATA_TABLES.TRANSACTIONS) {
    uploadMetrics = await stagedEarnHistoryUpload(
      sanitizedRows,
      { colCount, fileSize },
      onProgress
    )
  } else {
    await atomicStagedOverwrite(tableName, sanitizedRows, onProgress)
    await persistUploadMetadata({
      tableName,
      rowCount: total,
      colCount,
      fileSizeBytes: fileSize || 0,
      minDate,
      maxDate,
    })
  }

  // Always refresh card metadata directly from live database table, never stale saved metadata
  const liveMeta = await fetchTableMetadataFromDB(tableName, { forceLive: true })

  if (tableType === DATA_TABLES.MASTER) {
    invalidateMasterCache()
  }

  onProgress({
    current: total,
    total,
    percentage: 100,
    status: 'Completed successfully',
  })

  return {
    success: true,
    dbSuccess: true,
    atomicTransaction: true,
    authCheck,
    uploadMetrics,
    rowCount: liveMeta.rowCount || total,
    metadata: liveMeta,
  }
}

/**
 * Inserts a single record into msr_master and updates upload_metadata
 */
export async function insertSingleMasterRow({
  participantCode,
  msrName,
  mechanicName,
  garageName,
}) {
  const code = (participantCode || '').trim()
  const msr = (msrName || '').trim()
  const mechanic = (mechanicName || '').trim()
  const garage = (garageName || '').trim()

  if (!code) throw new Error('Participant Code is required.')
  if (!msr) throw new Error('DSR/MSR Name is required.')

  const record = {
    'ParticipantCode': code,
    'DSR/MSR Name': msr,
    'MECHANIC NAME': mechanic || null,
    'MECHANIC GARAGE NAME': garage || null,
  }

  const { error } = await supabase.from(DATA_TABLES.MASTER).insert([record])
  if (error) {
    throw new Error(`Failed saving record to msr_master: ${error.message}`)
  }

  const { count } = await supabase
    .from(DATA_TABLES.MASTER)
    .select('ParticipantCode', { count: 'exact', head: true })

  const existingMeta = await fetchTableMetadataFromDB(DATA_TABLES.MASTER)
  await persistUploadMetadata({
    tableName: DATA_TABLES.MASTER,
    rowCount: count ?? (existingMeta.rowCount || 0) + 1,
    colCount: existingMeta.colCount || 4,
    fileSizeBytes: existingMeta.fileSizeBytes || 0,
    minDate: null,
    maxDate: null,
  })

  invalidateMasterCache()
  return { success: true, record }
}

/**
 * Retrieves live table metadata directly from Postgres (via get_table_live_metadata RPC
 * backed by live row counts & date ranges, with upload_metadata fallback).
 */
export async function fetchTableMetadataFromDB(tableType, { forceLive = false } = {}) {
  try {
    const { data: liveData, error: liveErr } = await supabase.rpc('get_table_live_metadata', {
      p_table_name: tableType,
    })

    if (!liveErr && liveData) {
      const row = Array.isArray(liveData) ? liveData[0] : liveData
      if (row) {
        const metaObj = {
          rowCount: Number(row.row_count || 0),
          colCount: Number(row.col_count || (tableType === DATA_TABLES.TRANSACTIONS ? 21 : 4)),
          fileSizeBytes: Number(row.file_size_bytes || 0),
          sizeFormatted: formatByteSize(row.file_size_bytes),
          lastUploaded: formatUploadTimestamp(row.last_uploaded_at),
          minDate: row.min_date || null,
          maxDate: row.max_date || null,
        }
        const metaKey =
          tableType === DATA_TABLES.TRANSACTIONS
            ? STORAGE_KEYS.TX_METADATA
            : STORAGE_KEYS.MASTER_METADATA
        try {
          localStorage.setItem(metaKey, JSON.stringify(metaObj))
        } catch (e) {}
        return metaObj
      }
    }
  } catch (e) {}

  const { data, error } = await supabase
    .from('upload_metadata')
    .select('*')
    .eq('table_name', tableType)
    .maybeSingle()

  if (error) {
    console.warn(`[dataManagementService] upload_metadata query warning for ${tableType}:`, error.message)
    if (forceLive) throw new Error(`Failed reading live metadata for ${tableType}: ${error.message}`)
    return getTableMetadata(tableType)
  }

  if (data) {
    return {
      rowCount: Number(data.row_count || 0),
      colCount: Number(data.col_count || (tableType === DATA_TABLES.TRANSACTIONS ? 21 : 4)),
      fileSizeBytes: Number(data.file_size_bytes || 0),
      sizeFormatted: formatByteSize(data.file_size_bytes),
      lastUploaded: formatUploadTimestamp(data.last_uploaded_at),
      minDate: data.min_date || null,
      maxDate: data.max_date || null,
    }
  }

  return getTableMetadata(tableType)
}

/**
 * Synchronous local fallback reader for initial render state
 */
export function getTableMetadata(tableType) {
  const metaKey = tableType === DATA_TABLES.TRANSACTIONS ? STORAGE_KEYS.TX_METADATA : STORAGE_KEYS.MASTER_METADATA
  try {
    const saved = localStorage.getItem(metaKey)
    if (saved) {
      const data = JSON.parse(saved)
      return {
        ...data,
        sizeFormatted: formatByteSize(data.fileSizeBytes),
      }
    }
  } catch (e) {}

  return {
    rowCount: 0,
    colCount: tableType === DATA_TABLES.TRANSACTIONS ? 21 : 4,
    fileSizeBytes: 0,
    sizeFormatted: '0 KB',
    lastUploaded: 'Never uploaded',
    minDate: null,
    maxDate: null,
  }
}

/**
 * Fetches paginated rows for the View modal with server-side search support
 */
export async function fetchPaginatedTableData(tableType, { page = 1, pageSize = 25, search = '' } = {}) {
  const from = (page - 1) * pageSize
  const to = from + pageSize - 1
  let query = supabase.from(tableType).select('*', { count: 'estimated' })

  if (search.trim()) {
    const s = search.trim()
    if (tableType === DATA_TABLES.MASTER) {
      query = query.or(`"ParticipantCode".ilike.%${s}%,"MECHANIC NAME".ilike.%${s}%,"DSR/MSR Name".ilike.%${s}%`)
    } else {
      query = query.or(`"ParticipantCode".ilike.%${s}%,"Participantname".ilike.%${s}%,"ProductName".ilike.%${s}%`)
    }
  }

  const { data, count, error } = await query.range(from, to)
  if (error) {
    throw new Error(`Failed loading ${tableType} rows: ${error.message}`)
  }

  return {
    rows: data || [],
    totalRows: count || (data ? data.length : 0),
    totalPages: Math.max(1, Math.ceil((count || (data ? data.length : 0)) / pageSize)),
    page,
    pageSize,
  }
}

/**
 * Exports entire table data directly to an Excel (.xlsx) file via paginated chunks (no limit cap)
 */
export async function exportTableToExcel(tableType, filename) {
  const allRows = []
  const pageSize = 1000
  for (let page = 0; ; page++) {
    const from = page * pageSize
    const to = from + pageSize - 1
    const { data, error } = await supabase
      .from(tableType)
      .select('*')
      .range(from, to)
    if (error) {
      throw new Error(`Export failed on page ${page + 1}: ${error.message}`)
    }
    if (!data || data.length === 0) break
    allRows.push(...data)
    if (data.length < pageSize) break
  }

  if (allRows.length === 0) {
    throw new Error('No records available to export.')
  }

  const worksheet = XLSX.utils.json_to_sheet(allRows)
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, tableType.slice(0, 31))

  const exportName =
    filename || `${tableType}_Export_${new Date().toISOString().slice(0, 10)}.xlsx`
  XLSX.writeFile(workbook, exportName)

  return { success: true, count: allRows.length, filename: exportName }
}

/**
 * Identifies unique participants in msr_earn_history_data not mapped in msr_master via server RPC
 */
export async function getUnmappedParticipants() {
  const { data, error } = await supabase.rpc('get_unmapped_participants')
  if (error) {
    throw new Error(`Failed checking unmapped participants: ${error.message}`)
  }
  return (data || []).map((row) => ({
    participantCode: row.participant_code,
    participantName: row.participant_name || 'Unknown Mechanic',
    garageName: row.garage_name || 'Unknown Garage',
    transactionCount: Number(row.transaction_count || 0),
  }))
}
