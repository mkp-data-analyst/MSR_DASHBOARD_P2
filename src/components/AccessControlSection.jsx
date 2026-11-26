import React, { useState, useEffect, useCallback, useMemo } from 'react'
import {
  Search,
  RefreshCw,
  ShieldCheck,
  ShieldOff,
  AlertCircle,
  Loader2,
  X,
  UserCheck,
  UserX,
} from 'lucide-react'
import {
  fetchAccessControlUsers,
  updateUserAccess,
} from '../services/accessControlService'

const ROLE_FILTERS = ['All', 'Admin', 'Manager', 'MSR', 'Guest']
const STATUS_FILTERS = ['All', 'Active', 'Revoked']

const ROLE_BADGE_STYLES = {
  Admin: 'bg-amber-50 text-amber-900 border-amber-200',
  Manager: 'bg-orange-50 text-orange-800 border-orange-200',
  MSR: 'bg-sky-50 text-sky-800 border-sky-200',
  Guest: 'bg-slate-100 text-slate-700 border-slate-200',
}

function formatTimestamp(isoString) {
  if (!isoString) return '—'
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function AccessSwitch({ checked, disabled, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors focus:outline-none focus:ring-2 focus:ring-amber-500/25 ${
        disabled
          ? 'cursor-not-allowed opacity-50 bg-slate-200 border-slate-300'
          : checked
          ? 'cursor-pointer bg-gradient-to-r from-amber-500 to-orange-600 border-orange-600'
          : 'cursor-pointer bg-slate-200 border-slate-300 hover:bg-slate-300'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  )
}

export function AccessControlSection() {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [feedback, setFeedback] = useState(null)

  const [searchQuery, setSearchQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState('All')
  const [statusFilter, setStatusFilter] = useState('All')

  // Confirmation modal state
  const [confirmState, setConfirmState] = useState(null) // { user, targetActive }
  const [reasonNote, setReasonNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [modalError, setModalError] = useState(null)

  const loadUsers = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const list = await fetchAccessControlUsers()
      setUsers(list)
    } catch (err) {
      setError(err.message || 'Unable to load portal user accounts.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadUsers()
  }, [loadUsers])

  const activeAdminCount = useMemo(
    () => users.filter((u) => u.role === 'Admin' && u.isActive).length,
    [users]
  )

  const summary = useMemo(() => {
    const total = users.length
    const active = users.filter((u) => u.isActive).length
    return {
      total,
      active,
      revoked: total - active,
    }
  }, [users])

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return users.filter((u) => {
      if (roleFilter !== 'All' && u.role !== roleFilter) return false
      if (statusFilter === 'Active' && !u.isActive) return false
      if (statusFilter === 'Revoked' && u.isActive) return false
      if (q) {
        const matchName = u.displayName.toLowerCase().includes(q)
        const matchEmail = u.email.toLowerCase().includes(q)
        if (!matchName && !matchEmail) return false
      }
      return true
    })
  }, [users, searchQuery, roleFilter, statusFilter])

  const getLockReason = useCallback(
    (user) => {
      if (!user.isActive) return null
      if (user.isCurrentUser) return 'Current Admin session'
      if (user.role === 'Admin' && activeAdminCount <= 1) return 'Last active Admin'
      return null
    },
    [activeAdminCount]
  )

  const handleRequestToggle = (user) => {
    if (getLockReason(user)) return
    setFeedback(null)
    setModalError(null)
    setReasonNote('')
    setConfirmState({
      user,
      targetActive: !user.isActive,
    })
  }

  const handleCloseModal = () => {
    if (submitting) return
    setConfirmState(null)
    setReasonNote('')
    setModalError(null)
  }

  const handleConfirmToggle = async (e) => {
    e.preventDefault()
    if (!confirmState?.user) return

    setSubmitting(true)
    setModalError(null)
    try {
      await updateUserAccess({
        userId: confirmState.user.id,
        isActive: confirmState.targetActive,
        note: confirmState.targetActive ? '' : reasonNote,
      })

      const actionText = confirmState.targetActive ? 'restored' : 'revoked'
      setFeedback({
        type: 'success',
        message: `Access ${actionText} for ${confirmState.user.displayName}.`,
      })
      setConfirmState(null)
      setReasonNote('')
      await loadUsers()
    } catch (err) {
      setModalError(err.message || 'Unable to update access status.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-4">
      {/* Compact Summary Cards (Non-bold metric labels per design rules) */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-3 sm:p-4 shadow-2xs">
          <div className="font-normal text-[12px] sm:text-[12.5px] text-slate-600 tracking-tight">
            Portal Accounts
          </div>
          <div className="font-semibold text-[26.5px] sm:text-[28.5px] text-slate-900 tracking-tight leading-none mt-1.5 mb-1 tabular-nums">
            {loading ? '—' : summary.total}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-3 sm:p-4 shadow-2xs">
          <div className="font-normal text-[12px] sm:text-[12.5px] text-slate-600 tracking-tight">
            Active Access
          </div>
          <div className="font-semibold text-[26.5px] sm:text-[28.5px] text-emerald-700 tracking-tight leading-none mt-1.5 mb-1 tabular-nums">
            {loading ? '—' : summary.active}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-3 sm:p-4 shadow-2xs">
          <div className="font-normal text-[12px] sm:text-[12.5px] text-slate-600 tracking-tight">
            Revoked
          </div>
          <div className="font-semibold text-[26.5px] sm:text-[28.5px] text-rose-700 tracking-tight leading-none mt-1.5 mb-1 tabular-nums">
            {loading ? '—' : summary.revoked}
          </div>
        </div>
      </div>

      {/* Filters & Actions Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 sm:p-4 shadow-2xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          {/* Search Input */}
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name or email..."
              className="w-full pl-9 pr-3 py-2 text-[12.5px] sm:text-[13px] text-slate-800 placeholder:text-slate-400 bg-slate-50/70 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all"
            />
          </div>

          {/* Dropdown Filters + Refresh */}
          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
            <select
              aria-label="Filter by role"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="px-3 py-2 text-[12.5px] text-slate-700 bg-slate-50/70 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 cursor-pointer"
            >
              {ROLE_FILTERS.map((r) => (
                <option key={r} value={r}>
                  {r === 'All' ? 'All Roles' : r}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-[12.5px] text-slate-700 bg-slate-50/70 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 cursor-pointer"
            >
              {STATUS_FILTERS.map((s) => (
                <option key={s} value={s}>
                  {s === 'All' ? 'All Status' : s}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={loadUsers}
              disabled={loading}
              className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-[12.5px] font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-amber-50/60 hover:text-amber-800 hover:border-amber-200 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Status / Error Banner */}
        {feedback && (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-[12px]">
            <div className="flex items-center gap-2 min-w-0">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="truncate font-medium">{feedback.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-emerald-700 hover:text-emerald-900 cursor-pointer p-0.5"
              aria-label="Dismiss message"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-900 text-[12px]">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="font-medium">{error}</span>
          </div>
        )}
      </div>

      {/* Content Area: Loading / Empty / Mobile Cards + Desktop Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        {loading && users.length === 0 ? (
          <div className="flex items-center justify-center gap-2.5 py-12 text-slate-500 text-[13px]">
            <Loader2 className="w-4 h-4 animate-spin text-amber-600" />
            <span>Loading portal accounts...</span>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="py-10 px-4 text-center text-slate-500 text-[13px]">
            No matching user accounts found.
          </div>
        ) : (
          <>
            {/* Mobile Compact Cards (360-430px optimized) */}
            <div className="md:hidden divide-y divide-slate-100">
              {filteredUsers.map((u) => {
                const lockReason = getLockReason(u)
                return (
                  <div key={u.id} className="p-3.5 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-medium text-[13px] text-slate-900 truncate">
                            {u.displayName}
                          </span>
                          {u.isCurrentUser && (
                            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-200">
                              You
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-[11.5px] text-slate-500 break-all mt-0.5">
                          {u.email}
                        </div>
                      </div>

                      <AccessSwitch
                        checked={u.isActive}
                        disabled={Boolean(lockReason)}
                        onChange={() => handleRequestToggle(u)}
                        label={`Toggle access for ${u.displayName}`}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2 flex-wrap pt-0.5">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${
                            ROLE_BADGE_STYLES[u.role] || ROLE_BADGE_STYLES.Guest
                          }`}
                        >
                          {u.role}
                        </span>
                        <span
                          className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${
                            u.isActive
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {u.isActive ? 'Active' : 'Revoked'}
                        </span>
                      </div>

                      <span className="font-mono text-[11px] text-slate-400">
                        {formatTimestamp(u.accessChangedAt)}
                      </span>
                    </div>

                    {(u.accessNote || lockReason) && (
                      <div className="text-[11px] text-slate-500 flex items-center justify-between gap-2">
                        {u.accessNote ? (
                          <span className="truncate">Reason: {u.accessNote}</span>
                        ) : (
                          <span />
                        )}
                        {lockReason && (
                          <span className="text-amber-700 shrink-0 font-medium">
                            {lockReason}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="py-3 px-4 text-[11.5px] font-medium text-slate-600 uppercase tracking-wider bg-slate-50">
                      Name
                    </th>
                    <th className="py-3 px-4 text-[11.5px] font-medium text-slate-600 uppercase tracking-wider bg-slate-50">
                      Email
                    </th>
                    <th className="py-3 px-4 text-[11.5px] font-medium text-slate-600 uppercase tracking-wider bg-slate-50">
                      Role
                    </th>
                    <th className="py-3 px-4 text-[11.5px] font-medium text-slate-600 uppercase tracking-wider bg-slate-50">
                      Access Status
                    </th>
                    <th className="py-3 px-4 text-[11.5px] font-medium text-slate-600 uppercase tracking-wider bg-slate-50">
                      Last Changed
                    </th>
                    <th className="py-3 px-4 text-[11.5px] font-medium text-slate-600 uppercase tracking-wider bg-slate-50 text-right">
                      Access
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.map((u) => {
                    const lockReason = getLockReason(u)
                    return (
                      <tr
                        key={u.id}
                        className="hover:bg-amber-50/30 transition-colors"
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-[13px] text-slate-800/90">
                              {u.displayName}
                            </span>
                            {u.isCurrentUser && (
                              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200">
                                You
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono text-[12.5px] text-slate-600">
                          {u.email}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`text-[11px] sm:text-[11.5px] font-medium px-2.5 py-0.5 rounded-full border ${
                              ROLE_BADGE_STYLES[u.role] || ROLE_BADGE_STYLES.Guest
                            }`}
                          >
                            {u.role}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-col items-start gap-1">
                            <span
                              className={`text-[11px] sm:text-[11.5px] font-medium px-2.5 py-0.5 rounded-full border ${
                                u.isActive
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-rose-50 text-rose-700 border-rose-200'
                              }`}
                            >
                              {u.isActive ? 'Active' : 'Revoked'}
                            </span>
                            {u.accessNote && (
                              <span
                                title={u.accessNote}
                                className="text-[11.5px] text-slate-400 font-normal max-w-[220px] truncate"
                              >
                                {u.accessNote}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-mono text-[12px] text-slate-700">
                            {formatTimestamp(u.accessChangedAt)}
                          </div>
                          {u.accessChangedByName && (
                            <div className="text-[11.5px] text-slate-400 font-normal truncate max-w-[200px]">
                              {u.accessChangedByName}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-2 justify-end">
                            {lockReason && (
                              <span className="text-[11px] text-slate-400 font-normal">
                                {lockReason}
                              </span>
                            )}
                            <AccessSwitch
                              checked={u.isActive}
                              disabled={Boolean(lockReason)}
                              onChange={() => handleRequestToggle(u)}
                              label={`Toggle access for ${u.displayName}`}
                            />
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Confirmation Dialog */}
      {confirmState && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="access-confirm-title"
        >
          <form
            onSubmit={handleConfirmToggle}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden"
          >
            <div className="h-1 w-full bg-gradient-to-r from-amber-400 via-orange-500 to-amber-500" />
            <div className="p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center border ${
                      confirmState.targetActive
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-600'
                        : 'bg-rose-50 border-rose-200 text-rose-600'
                    }`}
                  >
                    {confirmState.targetActive ? (
                      <UserCheck className="w-4.5 h-4.5" />
                    ) : (
                      <UserX className="w-4.5 h-4.5" />
                    )}
                  </div>
                  <div>
                    <h3
                      id="access-confirm-title"
                      className="text-[15.5px] font-semibold text-slate-900 leading-tight"
                    >
                      {confirmState.targetActive ? 'Grant Portal Access' : 'Revoke Portal Access'}
                    </h3>
                    <div className="text-[12px] text-slate-500 font-normal mt-0.5">
                      {confirmState.user.displayName} ({confirmState.user.role})
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCloseModal}
                  disabled={submitting}
                  className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
                  aria-label="Close dialog"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[12px] text-slate-600 space-y-1">
                <div className="font-mono text-slate-800 break-all">
                  {confirmState.user.email}
                </div>
                <div className="text-slate-500">
                  {confirmState.targetActive
                    ? 'Account access will be restored immediately.'
                    : 'Account access will be disabled immediately.'}
                </div>
              </div>

              {!confirmState.targetActive && (
                <div>
                  <label
                    htmlFor="revoke-reason-input"
                    className="block text-[12px] font-medium text-slate-700 mb-1.5"
                  >
                    Reason (Optional)
                  </label>
                  <textarea
                    id="revoke-reason-input"
                    rows={2}
                    maxLength={240}
                    value={reasonNote}
                    onChange={(e) => setReasonNote(e.target.value)}
                    placeholder="Optional note for revoking access"
                    className="w-full px-3 py-2 text-[12.5px] text-slate-800 placeholder:text-slate-400 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 resize-none"
                  />
                </div>
              )}

              {modalError && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-900 text-[12px]">
                  <ShieldOff className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{modalError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  disabled={submitting}
                  className="text-[12.5px] font-medium px-3.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`inline-flex items-center gap-1.5 text-[12.5px] font-medium px-3.5 py-1.5 rounded-lg text-white cursor-pointer disabled:opacity-60 ${
                    confirmState.targetActive
                      ? 'bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 shadow-xs'
                      : 'bg-rose-600 hover:bg-rose-700 shadow-xs'
                  }`}
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>
                    {confirmState.targetActive ? 'Confirm Grant' : 'Confirm Revoke'}
                  </span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
