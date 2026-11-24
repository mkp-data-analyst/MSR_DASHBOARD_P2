# MKP Group | MSR_DASHBOARD_P2 (Phase 2)
## Monthly Sales Report & Fleet Distribution Command Center

An executive-grade analytics, ingestion, and operational reporting platform engineered for **MKP Group (Automotive Distribution & Parts)**. Backed by **Supabase (PostgreSQL 15+)** with Row-Level Security (RLS) and designed for rapid deployment on **Vercel**.

---

## 1. System Vision & Architecture

Following **DSR_DASHBOARD_P1** (Daily Sales Report & Order Tracking), **MSR_DASHBOARD_P2** addresses the monthly aggregation cycle:
1. **Upstream ERP Integration**: Accepts wholesale monthly exports from Oracle INSIGHT ERP (.xlsx and .csv).
2. **Browser-Side Ingestion**: Zero-backend file transmission powered by SheetJS (`xlsx`). Files are parsed, normalized against schema aliases, and validated locally before running chunked batch upserts to Supabase.
3. **Database & Realtime Layer**: Supabase PostgreSQL with strict Row-Level Security (RLS), triggers, and WebSocket subscriptions for live dashboard synchronisation.
4. **Interactive Dashboard**: Built on React 19 + Vite 6 + Tailwind CSS v4, with interactive charts (Recharts), micro-interactions (Framer Motion), and KPI carousels (Swiper).
5. **High-Fidelity PDF Engine**: Generates executive A4 reports with retina scaling (scale: 2) using `jsPDF` and `html2canvas` without clipping SVG charts or mid-animation elements.

---

## 2. Technology Stack

| Layer | Technology | Purpose |
|---|---|---|
| **Build & Bundler** | Vite 6 | Sub-second HMR & Rollup code-splitting |
| **Framework** | React 19 | Modern functional components, hooks & context |
| **Styling** | Tailwind CSS v4 | Executive palette (`bg-slate-50`, `blue-600`, crisp cards) |
| **Charts** | Recharts | Responsive Area, Bar, and Pie charts |
| **Icons** | Lucide React | Uniform enterprise icon system |
| **Motion** | Framer Motion | Smooth tab transitions, modal entrances & micro-interactions |
| **Carousel** | Swiper | Interactive KPI slide deck |
| **Spreadsheet Ingestion** | SheetJS (`xlsx`) | Client-side workbook parsing & validation |
| **PDF Reporting** | `jsPDF` + `html2canvas` | A4 landscape document generator with branded headers |
| **Backend & Database** | Supabase (`@supabase/supabase-js`) | PostgreSQL with RLS, Storage & Realtime PubSub |
| **Deployment Target** | Vercel | Single-Page Application rewrites (`vercel.json`) |

---

## 3. Project Structure

```
MSR_DASHBOARD_P2/
├── public/                     # Brand icons & logos (MKP Group)
├── src/
│   ├── components/             # Reusable UI components
│   │   ├── AuthModal.jsx       # Supabase Email & Google OAuth modal
│   │   ├── ExcelImportModal.jsx# SheetJS Excel/CSV parsing wizard
│   │   ├── KPICarousel.jsx     # Swiper executive KPI slide deck
│   │   ├── Navbar.jsx          # Header with role switcher & export triggers
│   │   ├── RoleGate.jsx        # Role-based UI gating component
│   │   └── Sidebar.jsx         # Command center navigation drawer
│   ├── constants/
│   │   ├── auth.js             # Roles ('admin', 'manager', 'sales_rep', 'dsr'), permissions & demo profiles
│   │   └── msrConstants.js     # Configurable schema, column aliases & MSR extension points
│   ├── context/
│   │   └── AuthContext.jsx     # Supabase Auth, Google OAuth & Role switcher
│   ├── services/
│   │   ├── edgeFunctionsService.js # Supabase Edge Functions invoker (Deno/JS)
│   │   ├── excelImportService.js   # SheetJS parser, normalizer & batch upserts
│   │   ├── msrDataService.js       # Reports, ledger & KPI metrics aggregation
│   │   ├── pdfExportService.js     # jsPDF & html2canvas print engine
│   │   ├── realtimeService.js      # Supabase WebSocket live subscriptions
│   │   ├── storageService.js       # Supabase Storage uploads, downloads & signed URLs
│   │   └── supabaseClient.js       # Supabase client singleton & health checks
│   ├── views/
│   │   ├── ExecutiveOverviewView.jsx  # Recharts visualizations & leaderboards
│   │   ├── IngestionLedgerView.jsx    # Raw sales transaction line items
│   │   ├── MSRMonthlyReportsView.jsx  # Aggregated monthly reports & approvals
│   │   ├── RepsAndFleetNetworkView.jsx# MSR/DSR field leads & territory hubs
│   │   ├── SchemesAndTargetsView.jsx  # Quotas & incentive multiplier matrix
│   │   └── SupabaseHealthView.jsx     # Live Postgres, RLS & tables inspector
│   ├── App.jsx                 # Main layout & state orchestration
│   ├── index.css               # Tailwind CSS v4 & print style overrides
│   └── main.jsx                # React DOM entrypoint
├── supabase/
│   └── migrations/
│       └── 20261123_msr_initial_schema.sql # Starter PostgreSQL schema with RLS & triggers
├── vercel.json                 # Vercel SPA routing & asset caching rules
├── vite.config.js              # Vite configuration with chunk splitting
└── package.json
```

---

## 4. Role-Based Access Control (RBAC) & Row-Level Security (RLS)

Four primary enterprise roles are enforced both in UI gating (`<RoleGate />`) and at the database layer via PostgreSQL Row-Level Security:

1. **`admin`**: Full access to all divisional reports, raw transaction ledgers, profile management, and database tables.
2. **`manager`**: Regional access to view all reports, approve submitted MSRs, assign quotas, and create commercial incentive schemes.
3. **`sales_rep`**: Access to view divisional metrics, submit monthly sales reports, upload batch spreadsheets, and review own records.
4. **`dsr` (Distributor Sales Representative)**: Field access focused on distributor outreach, mechanic loyalty network incentives, and daily/monthly order tracking.

---

## 5. MSR Extension Points

All MSR-specific schemas, ERP field aliases, and KPI thresholds are centralized in `src/constants/msrConstants.js` with explicit markers:
```javascript
/* MSR_EXTENSION_POINT: Schema Definitions & Column Mappings */
export const MSR_INGESTION_COLUMNS = [ ... ]

/* MSR_EXTENSION_POINT: KPI Metric Definitions */
export const MSR_KPI_CONFIG = { ... }
```

---

## 6. Local Development & Deployment

### Run Locally:
```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build
```

### Environment Configuration (`.env`):
```ini
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
VITE_APP_ENV=development
```

### Deploy to Vercel:
The repository includes `vercel.json` configured for SPA routing. Connect the Git repository to Vercel, supply `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in Project Environment Variables, and deploy.
