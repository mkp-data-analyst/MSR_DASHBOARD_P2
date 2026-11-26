import React, { useState, useEffect, useCallback, useRef } from 'react'
import { AuthContext } from './authContextInstance'
import { supabase, isSupabaseConfigured } from '../services/supabaseClient'
import { ROLES, ALLOWED_ROLES, ROLE_PERMISSIONS } from '../constants/auth'
export { useAuth } from './useAuth'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [role, setRole] = useState(null)
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [authError, setAuthError] = useState(null)
  const [loginWarning, setLoginWarning] = useState(null)
  const revalidatingRef = useRef(false)
  const lastVisibilityCheckRef = useRef(0)

  /**
   * Validates authenticated user against live 'profiles' table.
   * Enforces role authorization + is_active flag and immediately signs out revoked or DSR accounts.
   */
  const validateAndLoadProfile = useCallback(async (authUser, options = {}) => {
    const { silent = false } = options
    if (!authUser) {
      setUser(null)
      setProfile(null)
      setRole(null)
      setIsAuthenticated(false)
      return { success: false, error: 'No user authenticated.' }
    }

    const cleanEmail = String(authUser.email || '')
      .replace(/[\r\n\s]+/g, '')
      .trim()
      .toLowerCase()
    const authId = authUser.id

    try {
      // 1. Query profiles table by id first
      let profileRecord = null
      const { data: byId, error: errId } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authId)
        .maybeSingle()

      if (byId) {
        profileRecord = byId
      } else {
        // 2. Query own profile / directory by normalized email (handles newlines/spaces & mismatched UUIDs)
        const { data: allProfiles, error: errAll } = await supabase
          .from('profiles')
          .select('*')

        if (errAll) {
          throw errAll
        }

        if (allProfiles && allProfiles.length > 0) {
          profileRecord = allProfiles.find((p) => {
            const pEmail = String(p.email || '')
              .replace(/[\r\n\s]+/g, '')
              .trim()
              .toLowerCase()
            return pEmail === cleanEmail
          })
        } else if (errId && !profileRecord) {
          throw errId
        }
      }

      // If user does not exist in profiles table: deny access immediately
      if (!profileRecord) {
        await supabase.auth.signOut()
        setSession(null)
        setUser(null)
        setProfile(null)
        setRole(null)
        setIsAuthenticated(false)
        const msg = `Access Denied: The account "${cleanEmail}" does not exist in the authorized user profiles. Please contact your system administrator.`
        setLoginWarning(msg)
        return { success: false, error: msg }
      }

      const rawRole = String(profileRecord.role || '').trim()
      const roleLower = rawRole.toLowerCase()

      // Specifically check for DSR (Blocked in MSR Portal)
      if (roleLower === 'dsr') {
        await supabase.auth.signOut()
        setSession(null)
        setUser(null)
        setProfile(null)
        setRole(null)
        setIsAuthenticated(false)
        const msg = 'This is the MSR Portal, you are not allowed to access this portal'
        setLoginWarning(msg)
        return { success: false, isDSR: true, error: msg }
      }

      // Allowed roles ONLY: MSR, Manager, Admin, and Guest
      const VALID_ROLE_MAP = {
        'admin': ROLES.ADMIN,
        'manager': ROLES.MANAGER,
        'msr': ROLES.MSR,
        'guest': ROLES.GUEST,
      }

      const normalizedRole = VALID_ROLE_MAP[roleLower]
      if (!normalizedRole) {
        await supabase.auth.signOut()
        setSession(null)
        setUser(null)
        setProfile(null)
        setRole(null)
        setIsAuthenticated(false)
        const msg = `Access Denied: Role "${rawRole}" is not authorized for the MSR Portal.`
        setLoginWarning(msg)
        return { success: false, error: msg }
      }

      // Enforce live Access Control active status (blocks login, restore, and active sessions)
      if (profileRecord.is_active === false) {
        await supabase.auth.signOut()
        setSession(null)
        setUser(null)
        setProfile(null)
        setRole(null)
        setIsAuthenticated(false)
        const msg = 'Your access to the MSR Portal has been disabled. Please contact the administrator.'
        setLoginWarning(msg)
        return { success: false, isRevoked: true, error: msg }
      }

      // Sanitize profile strings (strip newlines and extra spaces)
      const sanitizedProfile = {
        ...profileRecord,
        email: String(profileRecord.email || authUser.email || '')
          .replace(/[\r\n\s]+/g, '')
          .trim()
          .toLowerCase(),
        display_name: String(profileRecord.display_name || authUser.email?.split('@')[0] || '')
          .replace(/[\r\n\s]+/g, ' ')
          .trim(),
        role: normalizedRole,
        is_active: profileRecord.is_active !== false,
      }

      setUser(authUser)
      setProfile(sanitizedProfile)
      setRole(normalizedRole)
      setIsAuthenticated(true)
      setLoginWarning(null)
      return { success: true, profile: sanitizedProfile, role: normalizedRole }
    } catch (err) {
      const errMsg = String(err?.message || '').toLowerCase()
      const isAuthFailure =
        err?.status === 401 ||
        err?.status === 403 ||
        errMsg.includes('jwt') ||
        errMsg.includes('expired') ||
        errMsg.includes('disabled')

      if (silent && !isAuthFailure) {
        console.warn('[AuthContext] Transient background access check warning:', err?.message)
        return { success: true, transientError: true }
      }

      console.error('[AuthContext] Profile validation exception:', err)
      await supabase.auth.signOut()
      setSession(null)
      setUser(null)
      setProfile(null)
      setRole(null)
      setIsAuthenticated(false)
      const msg = errMsg.includes('disabled')
        ? 'Your access to the MSR Portal has been disabled. Please contact the administrator.'
        : 'An error occurred during account verification. Please try again.'
      setLoginWarning(msg)
      return { success: false, error: msg }
    }
  }, [])

  // Listen to Auth state changes & restore active session
  useEffect(() => {
    let mounted = true

    async function initAuth() {
      setLoading(true)
      try {
        if (!isSupabaseConfigured) {
          setIsAuthenticated(false)
          setLoading(false)
          return
        }

        const { data: { session: initialSession }, error } = await supabase.auth.getSession()
        if (error) {
          console.warn('[AuthContext] Session retrieval error:', error.message)
        }

        if (initialSession?.user && mounted) {
          setSession(initialSession)
          await validateAndLoadProfile(initialSession.user)
        } else if (mounted) {
          setIsAuthenticated(false)
          setUser(null)
          setProfile(null)
          setRole(null)
        }
      } catch (err) {
        console.warn('[AuthContext] Auth init warning:', err.message)
      } finally {
        if (mounted) setLoading(false)
      }
    }

    initAuth()

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, newSession) => {
        if (!mounted) return
        if (newSession?.user) {
          setSession(newSession)
          await validateAndLoadProfile(newSession.user)
        } else if (event === 'SIGNED_OUT' || !newSession) {
          setSession(null)
          setUser(null)
          setProfile(null)
          setRole(null)
          setIsAuthenticated(false)
        }
      }
    )

    return () => {
      mounted = false
      subscription?.unsubscribe()
    }
  }, [validateAndLoadProfile])

  // Re-check live access every 5 minutes (and when returning to tab) for already-open sessions
  useEffect(() => {
    if (!isSupabaseConfigured || !isAuthenticated || !user) return undefined

    let active = true

    const checkLiveAccess = async () => {
      if (!active || revalidatingRef.current) return
      revalidatingRef.current = true
      try {
        const { data: { session: liveSession } } = await supabase.auth.getSession()
        if (!liveSession?.user) {
          if (active) {
            setSession(null)
            setUser(null)
            setProfile(null)
            setRole(null)
            setIsAuthenticated(false)
          }
          return
        }

        const { data: { user: freshUser }, error: userErr } = await supabase.auth.getUser()
        if (userErr || !freshUser) {
          const msg = String(userErr?.message || '').toLowerCase()
          const isSessionDead =
            !freshUser &&
            (userErr?.status === 401 ||
              userErr?.status === 403 ||
              msg.includes('jwt') ||
              msg.includes('user from sub claim') ||
              msg.includes('session'))
          if (isSessionDead && active) {
            await supabase.auth.signOut()
            setSession(null)
            setUser(null)
            setProfile(null)
            setRole(null)
            setIsAuthenticated(false)
          }
          return
        }

        if (active) {
          await validateAndLoadProfile(freshUser, { silent: true })
        }
      } finally {
        revalidatingRef.current = false
      }
    }

    const intervalId = window.setInterval(checkLiveAccess, 5 * 60 * 1000)

    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return
      const now = Date.now()
      if (now - lastVisibilityCheckRef.current < 15000) return
      lastVisibilityCheckRef.current = now
      checkLiveAccess()
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      active = false
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [isAuthenticated, user, validateAndLoadProfile])

  /**
   * Email/Password Sign-In
   */
  async function signInWithPassword(email, password) {
    setAuthError(null)
    setLoginWarning(null)
    setLoading(true)
    try {
      const cleanEmail = String(email || '').trim()
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      })

      if (error) throw error

      const validation = await validateAndLoadProfile(data.user)
      if (!validation.success) {
        return {
          success: false,
          error: validation.error,
          isDSR: validation.isDSR,
        }
      }

      return { success: true, user: data.user }
    } catch (err) {
      const msg = err.message || 'Authentication failed. Please verify credentials.'
      setAuthError(msg)
      return { success: false, error: msg }
    } finally {
      setLoading(false)
    }
  }

  /**
   * Google / Gmail OAuth 2.0 Sign-In Flow
   */
  async function signInWithGoogle() {
    setAuthError(null)
    setLoginWarning(null)
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}`,
          queryParams: { access_type: 'offline', prompt: 'consent' },
        },
      })
      if (error) throw error
      return { success: true, data }
    } catch (err) {
      setAuthError(err.message)
      return { success: false, error: err.message }
    }
  }

  /**
   * Sign Out
   */
  async function signOut() {
    try {
      await supabase.auth.signOut()
    } catch (e) {
      // Non-blocking
    }
    setSession(null)
    setUser(null)
    setProfile(null)
    setRole(null)
    setIsAuthenticated(false)
  }

  function hasRole(allowedRoles) {
    if (!role || profile?.is_active === false) return false
    if (!allowedRoles || allowedRoles.length === 0) return true
    const rolesArray = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles]
    return rolesArray.includes(role)
  }

  function hasPermission(permission) {
    if (!role || profile?.is_active === false) return false
    const userPermissions = ROLE_PERMISSIONS[role] || []
    return userPermissions.includes(permission)
  }

  const value = {
    user,
    profile,
    role,
    session,
    loading,
    isAuthenticated,
    authError,
    loginWarning,
    setLoginWarning,
    signInWithPassword,
    signInWithGoogle,
    signOut,
    hasRole,
    hasPermission,
    setIsAuthenticated,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
