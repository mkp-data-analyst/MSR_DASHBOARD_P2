import React from 'react'
import { useAuth } from '../context/AuthContext'
import { ShieldAlert } from 'lucide-react'

/**
 * MKP Group | MSR_DASHBOARD_P2 RoleGate Component
 * 
 * Conditionally renders children only if the authenticated user's active role
 * matches the required roles. Displays an optional fallback or access notice.
 */
export function RoleGate({
  allowedRoles = [],
  fallback = null,
  showNotice = false,
  children,
}) {
  const { hasRole, role } = useAuth()

  const isAllowed = hasRole(allowedRoles)

  if (isAllowed) {
    return <>{children}</>
  }

  if (fallback) {
    return <>{fallback}</>
  }

  if (showNotice) {
    return (
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 text-amber-900 my-4 shadow-xs">
        <div className="flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-amber-600 mt-0.5 shrink-0" />
          <div>
            <h4 className="font-semibold text-sm text-amber-950">
              Access Restricted to {allowedRoles.join(' / ').toUpperCase()}
            </h4>
            <p className="text-xs text-amber-800 mt-1">
              Your current role ({role.toUpperCase()}) does not have permission to view or execute this action.
              Switch roles in the top-right header or contact your MKP Group system administrator.
            </p>
          </div>
        </div>
      </div>
    )
  }

  return null
}
