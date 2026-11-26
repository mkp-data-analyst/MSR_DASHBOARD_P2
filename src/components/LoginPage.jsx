import React, { useState, useEffect } from 'react'
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ShieldCheck,
  AlertCircle,
  ArrowRight,
  ShieldAlert,
  X,
  KeyRound,
  Loader2,
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import autoXpertsLogo from '../assets/AUTO XPERTS LOGO 1.png'
import tataCvLogo from '../assets/TATA LOGO 1.png'
import loginBg from '../assets/WEB_Back.jpg'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../services/supabaseClient'

export default function LoginPage() {
  const { signInWithPassword, loginWarning, setLoginWarning } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [localError, setLocalError] = useState('')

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

  // Handle standard email/password submit
  const handleSubmit = async (e) => {
    e.preventDefault()
    setLocalError('')
    if (setLoginWarning) setLoginWarning(null)

    const cleanEmail = email.trim()
    if (!cleanEmail) {
      setLocalError('Please enter your work email address.')
      return
    }

    if (!password) {
      setLocalError('Please enter your account password.')
      return
    }

    setLoading(true)
    try {
      const res = await signInWithPassword(cleanEmail, password)
      if (!res.success) {
        setLocalError(res.error || 'Authentication failed. Please verify credentials.')
      }
    } catch (err) {
      setLocalError(err.message || 'An unexpected error occurred during sign-in.')
    } finally {
      setLoading(false)
    }
  }

  const activeAlert = loginWarning || localError
  const isDSRWarning =
    activeAlert &&
    (activeAlert.includes('This is the MSR Portal, you are not allowed to access this portal') ||
      activeAlert.includes('Your access to the MSR Portal has been disabled'))

  return (
    <div
      className="relative min-h-screen w-full bg-cover bg-center bg-no-repeat flex flex-col justify-between py-4 sm:py-6 px-3 sm:px-6 lg:px-8 antialiased overflow-x-hidden font-sans"
      style={{ backgroundImage: `url(${loginBg})` }}
    >
      {/* Semi-transparent dark slate / charcoal gradient overlay for contrast */}
      <div className="absolute inset-0 bg-gradient-to-b from-slate-950/75 via-slate-900/55 to-slate-950/85 backdrop-blur-[2px] pointer-events-none" />

      {/* Content wrapper */}
      <div className="relative z-10 w-full flex flex-col justify-between min-h-[calc(100vh-2rem)]">
        
        {/* Top Bar: AUTO XPERTS LOGO 1 on the left with enhanced white/silver glow, TATA LOGO 1 on the right */}
        <header className="w-full max-w-5xl mx-auto flex items-center justify-between py-2 sm:py-3 px-2">
          <div className="flex items-center">
            <img
              src={autoXpertsLogo}
              alt="Auto Xperts | MKP Group"
              className="h-8 sm:h-11 w-auto object-contain cursor-pointer transition-opacity hover:opacity-95"
              style={{
                filter:
                  'drop-shadow(0 0 3px rgba(255, 255, 255, 1)) drop-shadow(0 0 8px rgba(255, 255, 255, 0.9)) drop-shadow(0 0 18px rgba(226, 232, 240, 0.8)) drop-shadow(0 0 28px rgba(255, 255, 255, 0.6))',
              }}
            />
          </div>
          <div className="flex items-center">
            <img
              src={tataCvLogo}
              alt="Tata Motors Commercial Vehicles"
              className="h-7 sm:h-10 w-auto object-contain brightness-0 invert drop-shadow-md cursor-pointer transition-opacity hover:opacity-90"
            />
          </div>
        </header>

        {/* Central Modern Elevated Glassmorphism Login Card */}
        <main className="w-full max-w-md mx-auto my-auto py-4 sm:py-6">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="bg-slate-900/60 backdrop-blur-md border border-white/20 rounded-2xl sm:rounded-3xl shadow-2xl p-6 sm:p-8 text-white relative"
          >
            {/* Card Header: Orange-Yellow Security Badge */}
            <div className="text-center pb-5 border-b border-white/10">
              <div className="inline-flex items-center justify-center w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-amber-500/20 border border-amber-400/40 text-amber-400 mb-2.5 shadow-inner">
                <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6" />
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                Sign In
              </h1>
              <p className="text-[11.5px] sm:text-[12px] text-slate-300 font-normal mt-1">
                Auto Xperts MSR BI & Fleet Portal
              </p>
            </div>

            {/* Prominent Warning / Error Alert */}
            {activeAlert && (
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                className={`mt-4 p-3.5 rounded-xl border text-[12px] flex items-start gap-2.5 ${
                  isDSRWarning
                    ? 'bg-rose-950/80 border-rose-500/80 text-rose-100 shadow-lg shadow-rose-950/40'
                    : 'bg-amber-950/80 border-amber-500/80 text-amber-100 shadow-lg shadow-amber-950/40'
                }`}
              >
                {isDSRWarning ? (
                  <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                )}
                <div className="flex-1 font-medium leading-relaxed">
                  {activeAlert}
                </div>
              </motion.div>
            )}

            {/* Email/Password Form */}
            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              
              {/* Email Address */}
              <div>
                <label
                  htmlFor="work-email"
                  className="block text-xs font-medium text-slate-200 mb-1.5"
                >
                  Work Email Address
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none z-10 text-slate-400">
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
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-white/15 bg-white/10 backdrop-blur-sm text-white placeholder:text-slate-400 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/40 focus:border-amber-400 transition-all"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="account-password"
                    className="block text-xs font-medium text-slate-200"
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
                    className="text-[11px] text-amber-400 hover:text-amber-300 font-normal cursor-pointer transition-colors"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none z-10 text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    id="account-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your account password"
                    autoComplete="current-password"
                    required
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-white/15 bg-white/10 backdrop-blur-sm text-white placeholder:text-slate-400 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/40 focus:border-amber-400 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-white cursor-pointer transition-colors z-10"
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

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 via-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-semibold text-xs sm:text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 text-slate-950 animate-spin" />
                    <span>Verifying Credentials...</span>
                  </>
                ) : (
                  <>
                    <span>Sign In with Password</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

          </motion.div>
        </main>

        {/* Footer */}
        <footer className="w-full max-w-5xl mx-auto py-2 sm:py-3 px-2 text-center">
          <p className="text-[11px] text-slate-400 font-normal">
            Auto Xperts | MKP Group • Monthly Sales Report & Fleet Intelligence Portal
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
              className="bg-slate-900 border border-white/20 rounded-2xl p-5 sm:p-6 max-w-sm w-full text-white shadow-2xl relative font-sans"
            >
              <button
                onClick={() => setIsForgotModalOpen(false)}
                className="absolute top-4 right-4 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-2 mb-2 text-amber-400">
                <KeyRound className="w-5 h-5" />
                <h3 className="font-semibold text-sm text-white">Reset Account Password</h3>
              </div>
              <p className="text-xs text-slate-300 mb-4 font-normal">
                Enter your registered work email. We will send a secure password recovery link.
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
                  className="w-full px-3 py-2 text-xs bg-white/10 border border-white/20 rounded-xl text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
                <button
                  type="submit"
                  disabled={forgotLoading}
                  className="w-full py-2 bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-semibold text-xs rounded-xl hover:from-amber-400 hover:to-orange-400 transition-all flex items-center justify-center gap-2 cursor-pointer"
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
