/**
 * MKP Group | MSR_DASHBOARD_P2 Business Domain and Schema Constants
 * 
 * Configurable schema mapping DSR (Daily Sales Report / Phase 1) to MSR (Monthly Sales Report / Phase 2)
 * Clear extension points are designated with /* MSR_EXTENSION_POINT * / comments.
 */

export const MSR_DIVISIONS = [
  { id: 'ALL', name: 'All Divisions', color: '#2563eb' },
  { id: 'SLCV', name: 'SLCV (Small & Light Commercial)', color: '#0ea5e9' },
  { id: 'MHCV', name: 'MHCV (Medium & Heavy Commercial)', color: '#8b5cf6' },
  { id: 'Spares', name: 'Genuine Spares & OE Replacement', color: '#10b981' },
  { id: 'Lubricants', name: 'Fluids & Commercial Lubricants', color: '#f59e0b' },
  { id: 'Tires', name: 'Commercial Fleet Tires', color: '#ec4899' },
]

export const MSR_REGIONS = [
  'All Regions',
  'West Region (Maharashtra & Goa)',
  'North Region (Delhi NCR & Punjab)',
  'South Region (Karnataka & Tamil Nadu)',
  'East Region (West Bengal & Odisha)',
  'Central Region (Madhya Pradesh)',
]

export const MSR_MONTHS = [
  { value: '2026-11', label: 'November 2026' },
  { value: '2026-10', label: 'October 2026' },
  { value: '2026-09', label: 'September 2026' },
  { value: '2026-08', label: 'August 2026' },
  { value: '2026-07', label: 'July 2026' },
  { value: '2026-06', label: 'June 2026' },
]

/**
 * ==============================================================================
 * MSR_EXTENSION_POINT: Schema Definitions & Column Mappings
 * ==============================================================================
 * Map upstream ERP / Oracle INSIGHT export columns to standardized MSR fields.
 * Add customer-specific ERP fields, custom taxes, or new vehicle categories here.
 */
export const MSR_INGESTION_COLUMNS = [
  {
    field: 'invoice_number',
    label: 'Invoice Number',
    required: true,
    aliases: ['Invoice Number', 'Invoice #', 'Inv No', 'Bill No', 'INVOICE_NUMBER', 'SAP Invoice #', 'Doc No'],
    type: 'string',
  },
  {
    field: 'invoice_date',
    label: 'Invoice Date',
    required: true,
    aliases: ['Invoice Date', 'Inv Date', 'Bill Date', 'Date', 'INVOICE_DATE'],
    type: 'date',
  },
  {
    field: 'customer_code',
    label: 'Customer / Account Code',
    required: true,
    aliases: ['Account Code', 'Customer Code', 'Cust Code', 'Party Code', 'Payer Code', 'Sold To Party'],
    type: 'string',
  },
  {
    field: 'customer_name',
    label: 'Customer / Account Name',
    required: true,
    aliases: ['Account Name', 'Customer Name', 'Party Name', 'Dealer', 'CUSTOMER_NAME'],
    type: 'string',
  },
  {
    field: 'division',
    label: 'Division / Vehicle Segment',
    required: false,
    default: 'SLCV',
    aliases: ['Division', 'BU', 'Segment', 'CV Product Hierarchy', 'TM Product Group- New', 'PG Group'],
    type: 'string',
  },
  {
    field: 'region',
    label: 'Region / Territory',
    required: false,
    default: 'West',
    aliases: ['Region', 'Zone', 'State', 'Retailer District', 'Territory'],
    type: 'string',
  },
  {
    field: 'part_number',
    label: 'Part / SKU Number',
    required: false,
    aliases: ['Part Number', 'Part No', 'Item Code', 'SKU', 'Material Code'],
    type: 'string',
  },
  {
    field: 'part_description',
    label: 'Part Description',
    required: false,
    aliases: ['Part Description', 'Part Desc', 'Item Description', 'Description', 'Material Desc'],
    type: 'string',
  },
  {
    field: 'quantity',
    label: 'Quantity Billed',
    required: false,
    default: 1,
    aliases: ['Sold Quantity', 'Bill Qty', 'Quantity', 'Qty', 'Units'],
    type: 'number',
  },
  {
    field: 'unit_price',
    label: 'Unit Price / Rate',
    required: false,
    default: 0,
    aliases: ['Rate', 'Unit Price', 'Basic Price', 'MRP'],
    type: 'number',
  },
  {
    field: 'discount_pct',
    label: 'Discount %',
    required: false,
    default: 0,
    aliases: ['Discount %', 'Base Discount %', 'Scheme Discount %', 'Disc %'],
    type: 'number',
  },
  {
    field: 'tax_amount',
    label: 'GST / Tax Amount',
    required: false,
    default: 0,
    aliases: ['Tax Amount', 'Tax Amount After Discount', 'Total Tax amount', 'GST Amount', 'Taxable Amount'],
    type: 'number',
  },
  {
    field: 'invoice_amount',
    label: 'Final Invoice Net Amount',
    required: true,
    aliases: ['Final Amount', 'Invoice Amount', 'Invoice Value', 'Net Amount', 'Value', 'Total Amount', 'Net Total'],
    type: 'number',
  },
  {
    field: 'sales_rep_name',
    label: 'Sales Rep / DSR Name',
    required: false,
    aliases: ['Sales Rep', 'DSR Name', 'Representative', 'Executive', 'MSR Name', 'Created By'],
    type: 'string',
  },
]

/**
 * ==============================================================================
 * MSR_EXTENSION_POINT: KPI Metric Definitions
 * ==============================================================================
 * Define business formulas and thresholds for MSR performance tracking.
 */
export const MSR_KPI_CONFIG = {
  TARGET_ACHIEVEMENT_WARNING: 85, // Below 85% is amber
  TARGET_ACHIEVEMENT_CRITICAL: 70, // Below 70% is red
  MIN_GROSS_MARGIN_BENCHMARK: 14.5, // 14.5% standard margin
  EXECUTIVE_CURRENCY_SYMBOL: '₹',
}
