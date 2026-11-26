import { createClient } from '@supabase/supabase-js'

/**
 * MKP Group | MSR_DASHBOARD_P2 Supabase Client Configuration
 * 
 * Configured using Vite environment variables:
 * - VITE_SUPABASE_URL
 * - VITE_SUPABASE_PUBLISHABLE_KEY (with VITE_SUPABASE_ANON_KEY alias fallback)
 */

const rawSupabaseUrl = (
  import.meta.env.VITE_SUPABASE_URL ||
  'https://skcnaoupeqlfjctnsrwq.supabase.co'
).trim()

const rawSupabasePublishableKey = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  'sb_publishable_ouAVUVxLBa04O-d5V8u2xQ_Z8tpa54M'
).trim()

export const isSupabaseConfigured = Boolean(
  rawSupabaseUrl &&
  rawSupabasePublishableKey &&
  !rawSupabaseUrl.includes('your-project')
)

/**
 * Singleton Supabase Client Instance
 */
export const supabase = createClient(rawSupabaseUrl, rawSupabasePublishableKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storageKey: 'msr_p2_auth_token',
  },
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
})

/**
 * Physical Table Names Mapped for MSR Phase 2
 */
export const TABLES = {
  // Phase 2 MSR Domain Tables
  MSR_MONTHLY_REPORTS: 'msr_monthly_reports',
  MSR_SALES_TRANSACTIONS: 'msr_sales_transactions',
  MSR_TARGETS: 'msr_targets',
  MSR_AUDIT_LOGS: 'msr_audit_logs',
  UPLOAD_METADATA: 'upload_metadata',
  PROFILES: 'profiles',

  // Upstream Live DSR Tables from Phase 1 (for reference or federated queries)
  SLCV: 'slcv',
  MHCV: 'mhcv',
  OT_SLCV: 'OT_SLCV',
  OT_MHCV: 'OT_MHCV',
  CHAT_MESSAGES: 'chat_messages',
}

/**
 * Check connection health to Supabase
 */
export async function checkSupabaseHealth() {
  if (!isSupabaseConfigured) {
    return {
      connected: false,
      message: 'Supabase credentials missing or set to placeholder.',
    }
  }

  try {
    const { count, error } = await supabase
      .from(TABLES.PROFILES)
      .select('*', { count: 'exact', head: true })

    if (error && error.code !== 'PGRST116') {
      return {
        connected: false,
        error: error.message,
        url: rawSupabaseUrl,
      }
    }

    return {
      connected: true,
      url: rawSupabaseUrl,
      profilesCount: count || 0,
    }
  } catch (err) {
    return {
      connected: false,
      error: err.message,
      url: rawSupabaseUrl,
    }
  }
}
