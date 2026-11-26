import React, { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Home,
  FileText,
  TrendingUp,
  Flag,
  Layers,
  Sparkles,
  Loader2,
  CheckCircle2,
} from 'lucide-react'
import { AuthProvider, useAuth } from './context/AuthContext'
import LoginPage from './components/LoginPage'
import Header from './components/Header'
import { CollapsibleSidebar } from './components/CollapsibleSidebar'
import { BannerGrid } from './components/BannerGrid'
import { KPIMetricGrid } from './components/KPIMetricGrid'
import { SalesPerformanceTable } from './components/SalesPerformanceTable'
import { ExcelImportModal } from './components/ExcelImportModal'
import { HomePerformanceDashboard } from './views/HomePerformanceDashboard'
import { ExecutiveOverviewView } from './views/ExecutiveOverviewView'
import { MSRMonthlyReportsView } from './views/MSRMonthlyReportsView'
import { IngestionLedgerView } from './views/IngestionLedgerView'
import { SchemesAndTargetsView } from './views/SchemesAndTargetsView'
import { RepsAndFleetNetworkView } from './views/RepsAndFleetNetworkView'
import { SupabaseHealthView } from './views/SupabaseHealthView'
import { DataManagementView } from './views/DataManagementView'
import { SettingsView } from './views/SettingsView'
import { ErrorBoundary } from './components/ErrorBoundary'
import { ROLES } from './constants/auth'
import {
  fetchMSRMonthlyReports,
  fetchMSRTransactions,
  getExecutiveKPISummary,
} from './services/msrDataService'
import { exportDashboardToPDF } from './services/pdfExportService'

const NAVIGATION_TABS = [
  { id: 'Home', label: 'Home', icon: Home },
  { id: 'Daily Sales Report', label: 'Daily Sales Report', icon: FileText },
  { id: 'Stride Report', label: 'Stride Report', icon: TrendingUp },
  { id: 'Milestone Report', label: 'Milestone Report', icon: Flag },
  { id: 'Summary Report', label: 'Summary Report', icon: Layers },
  { id: 'All Schemes', label: 'All Schemes', icon: Sparkles },
]

function MainDashboard() {
  const { user, profile, role, isAuthenticated, loading: authLoading } = useAuth()

  // Navigation & Drawer
  const [activeTab, setActiveTab] = useState('Home')
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)

  // Data & Refresh
  const [reports, setReports] = useState([])
  const [transactions, setTransactions] = useState([])
  const [summary, setSummary] = useState(null)
  const [isLoadingSales, setIsLoadingSales] = useState(false)

  // Modals & Export
  const [isExcelModalOpen, setIsExcelModalOpen] = useState(false)
  const [isExportingPDF, setIsExportingPDF] = useState(false)
  const [pdfStatus, setPdfStatus] = useState('')
  const [pdfSuccessMessage, setPdfSuccessMessage] = useState(null)

  // Load live data
  const loadLiveData = async () => {
    setIsLoadingSales(true)
    try {
      const [reportsData, txData] = await Promise.all([
        fetchMSRMonthlyReports(),
        fetchMSRTransactions(100),
      ])
      setReports(reportsData)
      setTransactions(txData)
      const kpis = await getExecutiveKPISummary(reportsData)
      setSummary(kpis)
    } catch (err) {
      console.warn('[MainDashboard] Load error:', err)
    } finally {
      setIsLoadingSales(false)
    }
  }

  useEffect(() => {
    document.title = 'AUTO XPERTS 𝗠𝗦𝗥 BI'
    loadLiveData()
  }, [])

  // PDF Export
  const handleExportPDF = async () => {
    setIsExportingPDF(true)
    setPdfStatus('Capturing high-DPI dashboard snapshot...')
    try {
      const res = await exportDashboardToPDF('msr-main-container', {
        filename: `AutoXperts_MSR_Report_${new Date().toISOString().slice(0, 10)}.pdf`,
        title: 'Auto Xperts | MKP Group - Monthly Sales Report (MSR)',
        user,
        onStatusChange: (status) => setPdfStatus(status),
      })
      setPdfSuccessMessage(`Saved ${res.filename}`)
      setTimeout(() => setPdfSuccessMessage(null), 4000)
    } catch (err) {
      alert(`PDF export failed: ${err.message}`)
    } finally {
      setIsExportingPDF(false)
      setPdfStatus('')
    }
  }

  // Handle Newly Ingested Rows
  const handleImportCompleted = (newRows) => {
    if (newRows && newRows.length > 0) {
      setTransactions((prev) => [...newRows.slice(0, 20), ...prev])
      loadLiveData()
    }
  }

  // 1. Unauthenticated Gate: Show Login Screen by default if logged out
  if (!isAuthenticated && !authLoading) {
    return <LoginPage />
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 antialiased flex flex-col font-sans selection:bg-amber-500 selection:text-white">
      
      {/* Collapsible Left Sidebar (Opened via hamburger menu) */}
      <CollapsibleSidebar
        isOpen={isSidebarOpen}
        setIsOpen={setIsSidebarOpen}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
      />

      {/* Top Brand Utility Bar & Secondary Navigation Bar (Full Width) */}
      <Header
        isSidebarOpen={isSidebarOpen}
        setIsSidebarOpen={setIsSidebarOpen}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        tabs={NAVIGATION_TABS}
        onOpenExcelModal={() => setIsExcelModalOpen(true)}
        onExportPDF={handleExportPDF}
        isExportingPDF={isExportingPDF}
      />

      {/* PDF Export Progress Floating Pill */}
      {isExportingPDF && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-950 text-white px-5 py-3.5 rounded-2xl shadow-2xl flex items-center gap-3 border border-slate-700 animate-in fade-in slide-in-from-bottom-3">
          <Loader2 className="w-5 h-5 text-blue-400 animate-spin" />
          <div>
            <p className="text-xs font-bold text-white">Generating Executive PDF</p>
            <p className="text-[11px] text-slate-300">{pdfStatus}</p>
          </div>
        </div>
      )}

      {pdfSuccessMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-emerald-950 text-white px-5 py-3.5 rounded-2xl shadow-2xl flex items-center gap-3 border border-emerald-600 animate-in fade-in slide-in-from-bottom-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-400" />
          <div>
            <p className="text-xs font-bold">PDF Ready</p>
            <p className="text-[11px] text-emerald-300">{pdfSuccessMessage}</p>
          </div>
        </div>
      )}

      {/* Main Content Area (Mobile-First Edge-to-Edge, Zero Unwanted Overflow) */}
      <main
        id="msr-main-container"
        className="w-full px-2.5 sm:px-4 md:px-6 py-2.5 sm:py-4 flex-1 flex flex-col gap-3.5 sm:gap-5 overflow-x-hidden"
      >
        <ErrorBoundary onReset={() => setActiveTab('Home')}>
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
              className="w-full flex flex-col gap-5"
            >
              {/* 1. HOME DASHBOARD (MSR Performance Dashboard & Reporting System) */}
              {activeTab === 'Home' && (
                <HomePerformanceDashboard
                  onExportPDF={handleExportPDF}
                  isExportingPDF={isExportingPDF}
                />
              )}

              {/* 2. DAILY SALES REPORT (Granular Ingestion Ledger) */}
              {activeTab === 'Daily Sales Report' && (
                <IngestionLedgerView
                  transactions={transactions}
                  onOpenExcelModal={() => setIsExcelModalOpen(true)}
                />
              )}

              {/* 3. STRIDE REPORT (Field Representative & Territory Matrix) */}
              {activeTab === 'Stride Report' && <RepsAndFleetNetworkView />}

              {/* 4. MILESTONE REPORT (Targets Allocation & Minimum Margin Rules) */}
              {activeTab === 'Milestone Report' && <SchemesAndTargetsView />}

              {/* 5. SUMMARY REPORT (Recharts Visual Charts & Pacing Run-Rate) */}
              {activeTab === 'Summary Report' && (
                <ExecutiveOverviewView
                  reports={reports}
                  summary={summary}
                  transactions={transactions}
                  selectedDivision="ALL"
                />
              )}

              {/* 6. ALL SCHEMES (Commercial Schemes & Payout Multipliers) */}
              {activeTab === 'All Schemes' && <SchemesAndTargetsView />}

              {/* 7. DATA MANAGEMENT (MSR Master & Earn History Management - Admin Only) */}
              {activeTab === 'Data Management' && (
                (role?.toLowerCase() === 'admin' || role === ROLES.ADMIN) ? (
                  <DataManagementView />
                ) : (
                  <div className="p-8 bg-white rounded-2xl border border-slate-200 text-center text-slate-500 shadow-2xs">
                    <p className="text-sm font-semibold text-slate-800">Access Restricted</p>
                    <p className="text-xs text-slate-400 mt-1">Data Management is restricted to Admin administrators.</p>
                  </div>
                )
              )}

              {/* 8. SETTING (Admin Only) */}
              {activeTab === 'Setting' && (
                ((role?.toLowerCase() === 'admin' || role === ROLES.ADMIN) && profile?.is_active !== false) ? (
                  <SettingsView />
                ) : (
                  <div className="p-8 bg-white rounded-2xl border border-slate-200 text-center text-slate-500 shadow-2xs">
                    <p className="text-sm font-semibold text-slate-800">Access Restricted</p>
                    <p className="text-xs text-slate-400 mt-1">Setting is restricted to Admin accounts.</p>
                  </div>
                )
              )}

              {/* 9. SUPABASE HEALTH & RLS */}
              {activeTab === 'Supabase Health' && <SupabaseHealthView />}
            </motion.div>
          </AnimatePresence>
        </ErrorBoundary>
      </main>

      {/* Excel Ingestion Modal */}
      <ExcelImportModal
        isOpen={isExcelModalOpen}
        onClose={() => setIsExcelModalOpen(false)}
        onImportCompleted={handleImportCompleted}
      />

    </div>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <MainDashboard />
    </AuthProvider>
  )
}
