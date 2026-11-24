/**
 * MKP Group | MSR_DASHBOARD_P2 Authentication and Role Constants
 * Defines role definitions, permission matrices, and instant demo test profiles.
 */

export const ROLES = {
  ADMIN: 'admin',
  MANAGER: 'manager',
  MSR: 'msr', // MSR Field Representative (Views own mapped data only)
  DSR: 'dsr', // Alias for MSR
  SALES_REP: 'sales_rep', // Alias for MSR
  GUEST: 'guest', // Guest with read-only access to all MSRs
}

export const ROLE_LABELS = {
  [ROLES.ADMIN]: 'Admin (Full Access & Targets)',
  [ROLES.MANAGER]: 'Manager (Operations - Read Only)',
  [ROLES.MSR]: 'MSR (Field Sales - Own Data)',
  [ROLES.DSR]: 'DSR / Sales Rep',
  [ROLES.SALES_REP]: 'Sales Rep',
  [ROLES.GUEST]: 'Guest (Read Only All MSRs)',
}

export const ROLE_COLORS = {
  [ROLES.ADMIN]: {
    bg: 'bg-amber-100 text-amber-900 border-amber-300',
    dot: 'bg-amber-500',
    badge: 'bg-amber-500 text-slate-950 font-bold',
    chip: 'bg-amber-100 text-amber-900 border-amber-300',
  },
  [ROLES.MANAGER]: {
    bg: 'bg-orange-100 text-orange-900 border-orange-300',
    dot: 'bg-orange-500',
    badge: 'bg-orange-500 text-white font-bold',
    chip: 'bg-orange-100 text-orange-900 border-orange-300',
  },
  [ROLES.MSR]: {
    bg: 'bg-yellow-100 text-yellow-900 border-yellow-300',
    dot: 'bg-yellow-500',
    badge: 'bg-yellow-500 text-slate-950 font-bold',
    chip: 'bg-yellow-100 text-yellow-900 border-yellow-300',
  },
  [ROLES.MSR]: {
    id: 'ac507d15-03ac-487f-b089-1e51241594f8',
    email: 'rahul.khandagle@mkpgroup.com',
    display_name: 'RAHUL KHANDAGLE',
    role: ROLES.MSR,
    personaTitle: 'MSR',
    badgeText: 'Field Sales',
    department: 'MSR Field Outreach',
    region: 'Maharashtra Transit Hub',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
    description: 'MSR Representative - Restricted to own mapped mechanics & transactions',
  },
  [ROLES.GUEST]: {
    id: 'e1234567-89ab-cdef-0123-456789abcdef',
    email: 'guest.analyst@mkpgroup.com',
    display_name: 'Guest Analyst',
    role: ROLES.GUEST,
    personaTitle: 'Guest',
    badgeText: 'Read Only',
    department: 'Audit & Partner Observation',
    region: 'All Regions (Observer)',
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
    description: 'Guest Observer - Read-only access to all MSR metrics, cannot edit targets',
  },
  [ROLES.DSR]: {
    bg: 'bg-yellow-100 text-yellow-900 border-yellow-300',
    dot: 'bg-yellow-500',
    badge: 'bg-yellow-500 text-slate-950 font-bold',
    chip: 'bg-yellow-100 text-yellow-900 border-yellow-300',
  },
  [ROLES.SALES_REP]: {
    bg: 'bg-yellow-100 text-yellow-900 border-yellow-300',
    dot: 'bg-yellow-500',
    badge: 'bg-yellow-500 text-slate-950 font-bold',
    chip: 'bg-yellow-100 text-yellow-900 border-yellow-300',
  },
  [ROLES.GUEST]: {
    bg: 'bg-slate-100 text-slate-800 border-slate-300',
    dot: 'bg-slate-400',
    badge: 'bg-slate-700 text-white font-medium',
    chip: 'bg-slate-100 text-slate-700 border-slate-300',
  },
}

export const PERMISSIONS = {
  VIEW_ALL_REPORTS: 'view_all_reports',
  VIEW_OWN_REPORTS: 'view_own_reports',
  IMPORT_EXCEL: 'import_excel',
  EXPORT_PDF: 'export_pdf',
  EDIT_TARGETS: 'edit_targets',
  APPROVE_REPORTS: 'approve_reports',
  MANAGE_USERS: 'manage_users',
  ACCESS_STORAGE: 'access_storage',
  TRIGGER_EDGE_FUNCTIONS: 'trigger_edge_functions',
}

export const ROLE_PERMISSIONS = {
  [ROLES.ADMIN]: [
    PERMISSIONS.VIEW_ALL_REPORTS,
    PERMISSIONS.VIEW_OWN_REPORTS,
    PERMISSIONS.IMPORT_EXCEL,
    PERMISSIONS.EXPORT_PDF,
    PERMISSIONS.EDIT_TARGETS,
    PERMISSIONS.APPROVE_REPORTS,
    PERMISSIONS.MANAGE_USERS,
    PERMISSIONS.ACCESS_STORAGE,
    PERMISSIONS.TRIGGER_EDGE_FUNCTIONS,
  ],
  [ROLES.MANAGER]: [
    PERMISSIONS.VIEW_ALL_REPORTS,
    PERMISSIONS.VIEW_OWN_REPORTS,
    PERMISSIONS.IMPORT_EXCEL,
    PERMISSIONS.EXPORT_PDF,
    PERMISSIONS.EDIT_TARGETS,
    PERMISSIONS.APPROVE_REPORTS,
    PERMISSIONS.ACCESS_STORAGE,
    PERMISSIONS.TRIGGER_EDGE_FUNCTIONS,
  ],
  [ROLES.DSR]: [
    PERMISSIONS.VIEW_OWN_REPORTS,
    PERMISSIONS.IMPORT_EXCEL,
    PERMISSIONS.EXPORT_PDF,
    PERMISSIONS.ACCESS_STORAGE,
  ],
  [ROLES.SALES_REP]: [
    PERMISSIONS.VIEW_OWN_REPORTS,
    PERMISSIONS.IMPORT_EXCEL,
    PERMISSIONS.EXPORT_PDF,
    PERMISSIONS.ACCESS_STORAGE,
  ],
}

/**
 * 3 Enterprise Personas Matching the Reference Login Screen
 */
export const DEMO_PROFILES = {
  [ROLES.ADMIN]: {
    id: '70b674d6-8ecb-4de1-a4f3-2e3081889e37',
    email: 'suyash.kadu@mkpgroup.com',
    display_name: 'Suyash Kadu',
    role: ROLES.ADMIN,
    personaTitle: 'Admin',
    badgeText: 'Full Access',
    department: 'Commercial Fleet Intelligence',
    region: 'All Regions (Enterprise HQ)',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    description: 'System Administrator - Full Database Inspection, RLS & Partition Access',
  },
  [ROLES.MANAGER]: {
    id: '60169000-77d9-48af-a13b-1b3edcf22ac8',
    email: 'r.sharma@mkpgroup.com',
    display_name: 'R. Sharma',
    role: ROLES.MANAGER,
    personaTitle: 'Manager',
    badgeText: 'Operations',
    department: 'Regional Operations Hub',
    region: 'West Region (MH, GJ, GA)',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    description: 'Regional Operations Manager - Sales Strategy, Allocations & Team Metrics',
  },
  [ROLES.MSR]: {
    id: 'ac507d15-03ac-487f-b089-1e51241594f8',
    email: 'rahul.khandagle@mkpgroup.com',
    display_name: 'RAHUL KHANDAGLE',
    role: ROLES.MSR,
    personaTitle: 'MSR',
    badgeText: 'Field Sales',
    department: 'MSR Field Outreach',
    region: 'Maharashtra Transit Hub',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
    description: 'MSR Representative - Restricted to own mapped mechanics & transactions',
  },
  [ROLES.GUEST]: {
    id: 'e1234567-89ab-cdef-0123-456789abcdef',
    email: 'guest.analyst@mkpgroup.com',
    display_name: 'Guest Analyst',
    role: ROLES.GUEST,
    personaTitle: 'Guest',
    badgeText: 'Read Only',
    department: 'Audit & Partner Observation',
    region: 'All Regions (Observer)',
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
    description: 'Guest Observer - Read-only access to all MSR metrics, cannot edit targets',
  },
  [ROLES.DSR]: {
    id: 'ac507d15-03ac-487f-b089-1e51241594f8',
    email: 'amit.verma@mkpgroup.com',
    display_name: 'Amit Verma',
    role: ROLES.DSR,
    personaTitle: 'DSR',
    badgeText: 'Field Sales',
    department: 'Field Outreach & Dealer Network',
    region: 'Mumbai & Western Transit Hub',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
    description: 'Distributor Sales Representative - Field Invoicing, Guru Network & Schemes',
  },
  [ROLES.SALES_REP]: {
    id: 'ac507d15-03ac-487f-b089-1e51241594f8',
    email: 'amit.verma@mkpgroup.com',
    display_name: 'Amit Verma',
    role: ROLES.DSR,
    personaTitle: 'DSR',
    badgeText: 'Field Sales',
    department: 'Field Outreach & Dealer Network',
    region: 'Mumbai & Western Transit Hub',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
    description: 'Distributor Sales Representative - Field Invoicing, Guru Network & Schemes',
  },
}
