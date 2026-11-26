/**
 * MKP Group | MSR_DASHBOARD_P2 Authentication and Role Constants
 * Defines role definitions, permission matrices, and authorized portal access levels.
 */

export const ROLES = {
  ADMIN: 'admin',
  MANAGER: 'manager',
  MSR: 'msr', // MSR Field Representative (Views own mapped data only)
  GUEST: 'guest', // Guest with read-only access to all MSRs
  DSR: 'dsr', // Blocked in MSR Portal
}

export const ALLOWED_ROLES = [
  ROLES.ADMIN,
  ROLES.MANAGER,
  ROLES.MSR,
  ROLES.GUEST,
]

export const ROLE_LABELS = {
  [ROLES.ADMIN]: 'Admin (Full Access & Targets)',
  [ROLES.MANAGER]: 'Manager (Operations - Read Only)',
  [ROLES.MSR]: 'MSR (Field Sales - Own Data)',
  [ROLES.GUEST]: 'Guest (Read Only All MSRs)',
  [ROLES.DSR]: 'DSR (Blocked in MSR Portal)',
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
  [ROLES.GUEST]: {
    bg: 'bg-slate-100 text-slate-800 border-slate-300',
    dot: 'bg-slate-400',
    badge: 'bg-slate-700 text-white font-medium',
    chip: 'bg-slate-100 text-slate-700 border-slate-300',
  },
  [ROLES.DSR]: {
    bg: 'bg-rose-100 text-rose-900 border-rose-300',
    dot: 'bg-rose-500',
    badge: 'bg-rose-500 text-white font-bold',
    chip: 'bg-rose-100 text-rose-900 border-rose-300',
  },
}

export const PERMISSIONS = {
  VIEW_ALL_REPORTS: 'view_all_reports',
  VIEW_OWN_REPORTS: 'view_own_reports',
  EDIT_TARGETS: 'edit_targets',
  ACCESS_DATA_MANAGEMENT: 'access_data_management',
}

export const ROLE_PERMISSIONS = {
  [ROLES.ADMIN]: [
    PERMISSIONS.VIEW_ALL_REPORTS,
    PERMISSIONS.VIEW_OWN_REPORTS,
    PERMISSIONS.EDIT_TARGETS,
    PERMISSIONS.ACCESS_DATA_MANAGEMENT,
  ],
  [ROLES.MANAGER]: [
    PERMISSIONS.VIEW_ALL_REPORTS,
    PERMISSIONS.VIEW_OWN_REPORTS,
  ],
  [ROLES.MSR]: [
    PERMISSIONS.VIEW_OWN_REPORTS,
  ],
  [ROLES.GUEST]: [
    PERMISSIONS.VIEW_ALL_REPORTS,
  ],
  [ROLES.DSR]: [],
}
