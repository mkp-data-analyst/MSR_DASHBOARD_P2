import React from 'react'
import { AlertTriangle, RefreshCw, Home } from 'lucide-react'

/**
 * Auto Xperts MSR BI - ErrorBoundary
 * Catches JavaScript runtime errors in child components and renders a friendly,
 * responsive fallback card in the brand Orange-Yellow theme instead of a blank white screen.
 */
export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, errorInfo) {
    console.error('[ErrorBoundary] Caught error in view:', error, errorInfo)
    this.setState({ errorInfo })
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null })
    if (this.props.onReset) {
      this.props.onReset()
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full min-h-[400px] flex items-center justify-center p-4 sm:p-6 font-sans">
          <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-200/90 shadow-xl p-6 sm:p-8 flex flex-col items-center text-center">
            {/* Warning Icon Badge */}
            <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mb-4 shadow-2xs">
              <AlertTriangle className="w-7 h-7 text-amber-600" />
            </div>

            {/* Error Titles */}
            <h2 className="text-[17px] sm:text-[18.5px] font-semibold text-slate-900 tracking-tight leading-snug">
              Unable to display this view
            </h2>
            <p className="font-normal text-[12px] sm:text-[12.5px] text-slate-600 tracking-tight mt-1 max-w-md">
              A temporary issue occurred while rendering this tab. You can retry loading or return to the main dashboard.
            </p>

            {/* Error Details (Sanitized) */}
            {this.state.error && (
              <div className="w-full mt-4 p-3 rounded-xl bg-slate-50 border border-slate-200 text-left">
                <p className="text-[11px] font-mono text-rose-700 font-medium break-all">
                  {String(this.state.error.message || this.state.error)}
                </p>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center gap-2.5 mt-6 w-full sm:w-auto">
              <button
                type="button"
                onClick={this.handleReset}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 text-white font-medium text-[12.5px] sm:text-[13px] shadow-xs hover:brightness-105 active:scale-98 transition-all cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reload View</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  this.handleReset()
                  if (typeof window !== 'undefined') {
                    window.location.hash = ''
                  }
                }}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium text-[12.5px] sm:text-[13px] shadow-2xs transition-all cursor-pointer"
              >
                <Home className="w-3.5 h-3.5 text-slate-500" />
                <span>Return to Home</span>
              </button>
            </div>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
