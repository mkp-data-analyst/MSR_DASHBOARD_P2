import React, { useState, useEffect } from 'react'
import { AuthContext } from './authContextInstance'
import { supabase, isSupabaseConfigured } from '../services/supabaseClient'
import { ROLES, DEMO_PROFILES, ROLE_PERMISSIONS } from '../constants/auth'
export { useAuth } from './useAuth'

export function AuthProvider({ children }) {
  // Default to Demo Admin for immediate interactive review, with option to sign out / sign in
  const [user, setUser] = useState(DEMO_PROFILES[ROLES.ADMIN])
  const [profile, setProfile] = useState(DEMO_PROFILES[ROLES.ADMIN])
  const [role, setRole] = useState(ROLES.ADMIN)
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(false)
  const [isAuthenticated, setIsAuthenticated] = useState(true)
  const [isDemoMode, setIsDemoMode] = useState(true)
  const [authError, setAuthError] = useState(null)

  // Listen to Supabase Auth state changes
  useEffect(() => {
    let mounted = true

    async function initAuth() {
      try {
        if (!isSupabaseConfigured) return

        const { data: { session: initialSession }, error } = await supabase.auth.getSession()
        if (error) {
          console.warn('[AuthContext] Session retrieval error:', error.message)
        }

        if (initialSession && mounted) {
          setSession(initialSession)
          setUser(initialSession.user)
          setIsAuthenticated(true)
          setIsDemoMode(false)
          await loadUserProfile(initialSession.user)
        }
      } catch (err) {
        console.warn('[AuthContext] Auth init warning:', err.message)
      }
    }

    initAuth()

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, newSession) => {
        if (!mounted) return
        setSession(newSession)

        if (newSession?.user) {
          setUser(newSession.user)
          setIsAuthenticated(true)
          setIsDemoMode(false)
          await loadUserProfile(newSession.user)
        } else if (event === 'SIGNED_OUT') {
          setIsAuthenticated(false)
          setUser(null)
          setProfile(null)
        }
      }
    )

    return () => {
      mounted = false
      subscription?.unsubscribe()
    }
  }, [])

  async function loadUserProfile(authUser) {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authUser.id)
        .maybeSingle()

      if (data) {
        setProfile(data)
        setRole(data.role || ROLES.SALES_REP)
      } else {
        const metadataRole = authUser.user_metadata?.role || ROLES.SALES_REP
        const derivedProfile = {
          id: authUser.id,
          email: authUser.email,
          display_name: authUser.user_metadata?.full_name || authUser.email?.split('@')[0],
          role: metadataRole,
          department: 'Automotive Distribution',
          region: 'West',
        }
        setProfile(derivedProfile)
        setRole(metadataRole)
      }
    } catch (err) {
      console.warn('[AuthContext] Profile load exception:', err)
    }
  }

  /**
   * Email/Password Sign-In
   */
  async function signInWithPassword(email, password) {
    setAuthError(null)
    setLoading(true)
    try {
      if (isSupabaseConfigured) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        })
        if (error) {
          // If live credentials reject or fail in dev, check if email matches demo persona
          const matchedRole = Object.keys(DEMO_PROFILES).find(
            (k) => DEMO_PROFILES[k].email.toLowerCase() === email.toLowerCase()
          )
          if (matchedRole) {
            signInAsDemo(matchedRole)
            return { success: true, user: DEMO_PROFILES[matchedRole] }
          }
          throw error
        }
        setIsAuthenticated(true)
        setIsDemoMode(false)
        return { success: true, user: data.user }
      } else {
        // Fallback demo sign-in
        const matchedRole = Object.keys(DEMO_PROFILES).find(
          (k) => DEMO_PROFILES[k].email.toLowerCase() === email.toLowerCase()
        ) || ROLES.ADMIN

        signInAsDemo(matchedRole)
        return { success: true, user: DEMO_PROFILES[matchedRole] }
      }
    } catch (err) {
      setAuthError(err.message)
      return { success: false, error: err.message }
    } finally {
      setLoading(false)
    }
  }

  /**
   * Sign In As Demo Role (Admin, Manager, DSR)
   */
  function signInAsDemo(roleKey) {
    const persona = DEMO_PROFILES[roleKey] || DEMO_PROFILES[ROLES.ADMIN]
    setUser(persona)
    setProfile(persona)
    setRole(persona.role)
    setIsAuthenticated(true)
    setIsDemoMode(true)
    setAuthError(null)
  }

  /**
   * Google OAuth 2.0 Sign-In Flow
   */
  async function signInWithGoogle() {
    setAuthError(null)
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
   * Sign Out: Returns to unauthenticated / login state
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
    setIsAuthenticated(false)
  }

  /**
   * Switch Active Role
   */
  function switchDemoRole(targetRole) {
    signInAsDemo(targetRole)
  }

  function hasRole(allowedRoles) {
    if (!allowedRoles || allowedRoles.length === 0) return true
    const rolesArray = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles]
    return rolesArray.includes(role)
  }

  function hasPermission(permission) {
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
    isDemoMode,
    authError,
    signInWithPassword,
    signInAsDemo,
    signInWithGoogle,
    signOut,
    switchDemoRole,
    hasRole,
    hasPermission,
    setIsAuthenticated,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
