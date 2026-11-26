import { supabase } from './supabaseClient'

const cleanText = (val) =>
  String(val ?? '')
    .replace(/[\r\n\s]+/g, ' ')
    .trim()

const cleanEmail = (val) =>
  String(val ?? '')
    .replace(/[\r\n\s]+/g, '')
    .trim()
    .toLowerCase()

const ALLOWED_ACCESS_ROLES = new Set(['admin', 'manager', 'msr', 'guest'])

export const normalizePortalRoleLabel = (role) => {
  const lower = String(role || '').trim().toLowerCase()
  if (lower === 'admin') return 'Admin'
  if (lower === 'manager') return 'Manager'
  if (lower === 'msr') return 'MSR'
  if (lower === 'guest') return 'Guest'
  return cleanText(role) || 'Unknown'
}

const formatAccessError = (error, fallbackMessage) => {
  const msg = String(error?.message || '').trim()
  if (!msg) return fallbackMessage
  if (msg.toLowerCase().includes('revoke your own')) {
    return 'You cannot revoke your own Admin access.'
  }
  if (msg.toLowerCase().includes('last active admin')) {
    return 'Cannot revoke the last active Admin account.'
  }
  if (msg.toLowerCase().includes('only active admins')) {
    return 'Admin authorization is required to manage portal access.'
  }
  if (msg.toLowerCase().includes('not found')) {
    return 'The selected user account could not be found.'
  }
  return msg
}

const normalizeUserRow = (row) => {
  const email = cleanEmail(row?.email)
  const displayName = cleanText(row?.display_name) || email.split('@')[0] || 'Unnamed User'
  return {
    id: row?.id,
    displayName,
    email,
    role: normalizePortalRoleLabel(row?.role),
    isActive: row?.is_active !== false,
    accessChangedAt: row?.access_changed_at || null,
    accessChangedBy: row?.access_changed_by || null,
    accessChangedByName: cleanText(row?.access_changed_by_name) || cleanEmail(row?.access_changed_by_email) || null,
    accessNote: cleanText(row?.access_note) || null,
    isCurrentUser: Boolean(row?.is_current_user),
  }
}

/**
 * Fetch all portal accounts eligible for Access Control (MSR, Admin, Manager, Guest).
 * DSR accounts are excluded on both server and client.
 */
export async function fetchAccessControlUsers() {
  const { data, error } = await supabase.rpc('get_access_control_users')

  if (error) {
    throw new Error(formatAccessError(error, 'Unable to load portal user accounts.'))
  }

  const rows = Array.isArray(data) ? data : []
  return rows
    .filter((row) => ALLOWED_ACCESS_ROLES.has(String(row?.role || '').trim().toLowerCase()))
    .map(normalizeUserRow)
}

/**
 * Grant or revoke portal access for a user account (Admin only).
 */
export async function updateUserAccess({ userId, isActive, note = '' }) {
  if (!userId) {
    throw new Error('Missing user identifier.')
  }

  const { data, error } = await supabase.rpc('set_user_access', {
    p_user_id: userId,
    p_active: Boolean(isActive),
    p_note: cleanText(note) || null,
  })

  if (error) {
    throw new Error(formatAccessError(error, 'Unable to update user access.'))
  }

  const record = Array.isArray(data) ? data[0] : data
  return record ? normalizeUserRow(record) : null
}
