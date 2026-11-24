import React, { useState, useEffect } from 'react'
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ShieldCheck,
  AlertCircle,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  X,
  KeyRound,
  Loader2,
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import autoXpertsLogo from '../assets/auto-xperts-logo.png'
import tataCvLogo from '../assets/tata-cv-logo.png'
import loginBg from '../assets/login-bg.jpg'
import { useAuth } from '../context/AuthContext'
import { ROLES, DEMO_PROFILES } from '../constants/auth'
import { supabase } from '../services/supabaseClient'

export default function LoginPage() {
  const { signInWithPassword, signInAsDemo } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    document.title = 'AUTO XPERTS 𝗠𝗦𝗥 BI'
  }, [])

  // Forgot password modal state
  const [isForgotModalOpen, setIsForgotModalOpen] = useState(false)
  const [forgotEmail, setForgotEmail] = useState('')
  const [forgotLoading, setForgotLoading] = useState(false)
  const [forgotMessage, setForgotMessage] = useState('')
  const [forgotError, setForgotError] = useState('')

  // Handle sending password recovery email via Supabase Auth
  const handleSendResetEmail = async (e) => {
    e.preventDefault()
    setForgotError('')
    setForgotMessage('')

    const cleanEmail = (forgotEmail || '').trim()
    if (!cleanEmail) {
      setForgotError('Please enter your work email ID.')
      return
    }

    setForgotLoading(true)
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: `${window.location.origin}/`,
      })
      if (error) throw error
      setForgotMessage(
        `A recovery link has been dispatched to ${cleanEmail}. Check your inbox to reset your password.`
      )
    } catch (err) {
      setForgotError(
        err.message || 'Failed to dispatch recovery email. Please verify your address.'
      )
    } finally {
      setForgotLoading(false)
    }
  }

  // Handle standard email/password submit to Supabase Auth
  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrorMessage('')

    if (!email.trim()) {
      setErrorMessage('Please enter your work email ID.')
      return
    }

    if (!password) {
      setErrorMessage('Please enter your account password.')
      return
    }

    setLoading(true)
    try {
      const res = await signInWithPassword(email, password)
      if (!res.success) {
        setErrorMessage(res.error || 'Authentication failed. Please verify credentials.')
      }
    } catch (err) {
      setErrorMessage(err.message || 'An unexpected error occurred during sign-in.')
    } finally {
      setLoading(false)
    }
  }

  // Quick sign-in / fill for testing distinct roles
  const handleRoleQuickSelect = (roleKey, autoLogin = true) => {
    const demo = DEMO_PROFILES[roleKey]
    if (!demo) return

    setEmail(demo.email)
    setPassword('••••••••••••')
    setErrorMessage('')

    if (autoLogin) {
      signInAsDemo(roleKey)
    }
  }

  return (
    <div
      className="relative min-h-screen w-full bg-cover bg-center bg-no-repeat flex flex-col justify-between py-6 px-4 sm:px-6 lg:px-8 antialiased overflow-x-hidden font-sans"
      style={{ backgroundImage: `url(${loginBg})` }}
    >
      {/* Semi-transparent dark slate / charcoal gradient overlay for atmospheric contrast and readability */}
      <div className="absolute inset-0 bg-gradient-to-b from-slate-950/70 via-slate-900/50 to-slate-950/80 backdrop-blur-[2px] pointer-events-none" />

      {/* Content wrapper sitting directly above the background overlay */}
      <div className="relative z-10 w-full flex flex-col justify-between min-h-[calc(100vh-3rem)]">
        
        {/* Top Bar: AUTO XPERTS LOGO 1 on the left, TATA LOGO 1 on the right */}
        <header className="w-full max-w-5xl mx-auto flex items-center justify-between py-3 px-2 sm:px-4">
          <div className="flex items-center">
            <img
              src={autoXpertsLogo}
              alt="Auto Xperts | MKP Group"
              className="h-9 sm:h-11 w-auto object-contain logo-glow-white filter drop-shadow-[0_0_8px_rgba(255,255,255,0.7)] cursor-pointer transition-opacity hover:opacity-90"
            />
          </div>
          <div className="flex items-center">
            <img
              src={tataCvLogo}
              alt="Tata Motors Commercial Vehicles"
              className="h-8 sm:h-10 w-auto object-contain brightness-0 invert drop-shadow-md cursor-pointer transition-opacity hover:opacity-90"
            />
          </div>
        </header>

        {/* Central Modern Elevated Glassmorphism Login Card */}
        <main className="w-full max-w-md mx-auto my-auto py-6">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="bg-slate-900/50 backdrop-blur-md border border-white/20 rounded-2xl shadow-2xl p-6 sm:p-8 text-white relative"
          >
            {/* Card Header: Orange-Yellow Tinted Security Badge */}
            <div className="text-center pb-6 border-b border-white/10">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-400 mb-3 shadow-inner">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                Sign In
              </h1>
            </div>

            {/* Error Alert */}
            {errorMessage && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="mt-4 p-3 rounded-lg bg-rose-500/20 border border-rose-500/40 text-xs text-rose-200 flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div className="flex-1 leading-relaxed">{errorMessage}</div>
              </motion.div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              
              {/* Email Address */}
              <div>
                <label
                  htmlFor="work-email"
                  className="block text-xs font-semibold text-slate-200 mb-1.5"
                >
                  Email Address
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none z-10 text-slate-400">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    id="work-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@mkpgroup.com"
                    autoComplete="email"
                    required
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-white/15 bg-white/10 backdrop-blur-sm text-white placeholder:text-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/40 focus:border-amber-400 transition-all"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="account-password"
                    className="block text-xs font-semibold text-slate-200"
                  >
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotEmail(email || '')
                      setForgotError('')
                      setForgotMessage('')
                      setIsForgotModalOpen(true)
                    }}
                    className="text-[11px] text-amber-400 hover:text-amber-300 font-medium cursor-pointer transition-colors"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none z-10 text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    id="account-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    required
                    className="w-full pl-10 pr-10 py-2.5 rounded-lg border border-white/15 bg-white/10 backdrop-blur-sm text-white placeholder:text-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/40 focus:border-amber-400 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-white cursor-pointer transition-colors z-10"
                    tabIndex={-1}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Orange-Yellow Primary Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 py-2.5 px-4 rounded-lg bg-gradient-to-r from-amber-500 via-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 active:from-amber-600 active:to-orange-600 text-slate-950 font-bold text-sm shadow-lg shadow-amber-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 text-slate-950 animate-spin" />
                    <span>Authenticating...</span>
                  </>
                ) : (
                  <>
                    <span>Sign In with Work Email</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            {/* TEST SPECIFIC USER ROLES Section */}
            <div className="mt-6 pt-5 border-t border-white/10">
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-[11px] font-semibold tracking-wider text-slate-300 uppercase flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  Test Specific User Roles
                </span>
                <span className="text-[10px] text-slate-400 font-mono">public.profiles</span>
              </div>

              <p className="text-[11px] text-slate-300 mb-3 leading-relaxed">
                Click any role to test module access levels according to the 4 enterprise personas:
              </p>

              {/* 4 Interactive Persona Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                
                {/* 1. Admin Card */}
                <button
                  type="button"
                  onClick={() => handleRoleQuickSelect(ROLES.ADMIN, true)}
                  className="p-2 rounded-lg border border-white/15 bg-white/10 hover:bg-amber-500/20 hover:border-amber-400/50 text-left transition-all cursor-pointer group backdrop-blur-xs"
                >
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="text-[11px] font-bold text-white group-hover:text-amber-300">
                      Admin
                    </span>
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                  </div>
                  <p className="text-[10px] text-slate-300 truncate">Full Access</p>
                  <span className="inline-block mt-1 text-[8.5px] font-mono px-1 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-400/30">
                    Set Targets
                  </span>
                </button>

                {/* 2. Manager Card */}
                <button
                  type="button"
                  onClick={() => handleRoleQuickSelect(ROLES.MANAGER, true)}
                  className="p-2 rounded-lg border border-white/15 bg-white/10 hover:bg-orange-500/20 hover:border-orange-400/50 text-left transition-all cursor-pointer group backdrop-blur-xs"
                >
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="text-[11px] font-bold text-white group-hover:text-orange-300">
                      Manager
                    </span>
                    <span className="w-1.5 h-1.5 rounded-full bg-orange-400"></span>
                  </div>
                  <p className="text-[10px] text-slate-300 truncate">R. Sharma</p>
                  <span className="inline-block mt-1 text-[8.5px] font-mono px-1 py-0.2 rounded bg-orange-500/20 text-orange-300 border border-orange-400/30">
                    Read-Only
                  </span>
                </button>

                {/* 3. MSR Card */}
                <button
                  type="button"
                  onClick={() => handleRoleQuickSelect(ROLES.MSR, true)}
                  className="p-2 rounded-lg border border-white/15 bg-white/10 hover:bg-yellow-500/20 hover:border-yellow-400/50 text-left transition-all cursor-pointer group backdrop-blur-xs"
                >
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="text-[11px] font-bold text-white group-hover:text-yellow-300">
                      MSR
                    </span>
                    <span className="w-1.5 h-1.5 rounded-full bg-yellow-400"></span>
                  </div>
                  <p className="text-[10px] text-slate-300 truncate">Rahul K.</p>
                  <span className="inline-block mt-1 text-[8.5px] font-mono px-1 py-0.2 rounded bg-yellow-500/20 text-yellow-300 border border-yellow-400/30">
                    Own Data
                  </span>
                </button>

                {/* 4. Guest Card */}
                <button
                  type="button"
                  onClick={() => handleRoleQuickSelect(ROLES.GUEST, true)}
                  className="p-2 rounded-lg border border-white/15 bg-white/10 hover:bg-slate-500/20 hover:border-slate-400/50 text-left transition-all cursor-pointer group backdrop-blur-xs"
                >
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="text-[11px] font-bold text-white group-hover:text-slate-200">
                      Guest
                    </span>
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
                  </div>
                  <p className="text-[10px] text-slate-300 truncate">Observer</p>
                  <span className="inline-block mt-1 text-[8.5px] font-mono px-1 py-0.2 rounded bg-slate-500/20 text-slate-300 border border-slate-400/30">
                    Read-Only
                  </span>
                </button>

              </div>
            </div>

          </motion.div>
        </main>

        {/* Footer */}
        <footer className="w-full max-w-5xl mx-auto py-3 px-2 sm:px-4 text-center">
          <p className="text-[11px] text-slate-400">
            MKP Group | Automotive Distribution & Fleet Intelligence • Powered by Supabase & Tata Motors CV
          </p>
        </footer>

      </div>

      {/* Forgot Password Modal */}
      <AnimatePresence>
        {isForgotModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-slate-900 border border-white/20 rounded-2xl p-6 max-w-sm w-full text-white shadow-2xl relative"
            >
              <button
                onClick={() => setIsForgotModalOpen(false)}
                className="absolute top-4 right-4 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-2 mb-2 text-amber-400">
                <KeyRound className="w-5 h-5" />
                <h3 className="font-bold text-sm text-white">Reset Account Password</h3>
              </div>
              <p className="text-xs text-slate-300 mb-4">
                Enter your registered MKP work email. We will send a secure password reset link.
              </p>

              {forgotMessage && (
                <div className="mb-3 p-2.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-xs text-emerald-200">
                  {forgotMessage}
                </div>
              )}
              {forgotError && (
                <div className="mb-3 p-2.5 rounded bg-rose-500/20 border border-rose-500/40 text-xs text-rose-200">
                  {forgotError}
                </div>
              )}

              <form onSubmit={handleSendResetEmail} className="space-y-3">
                <input
                  type="email"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="name@mkpgroup.com"
                  required
                  className="w-full px-3 py-2 text-xs bg-white/10 border border-white/20 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
                <button
                  type="submit"
                  disabled={forgotLoading}
                  className="w-full py-2 bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-bold text-xs rounded-lg hover:from-amber-400 hover:to-orange-400 transition-all flex items-center justify-center gap-2"
                >
                  {forgotLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                  <span>Dispatch Recovery Email</span>
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  )
}
