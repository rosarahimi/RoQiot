import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { config, backendConfigured } from './config'
import { readEmailReturn } from './email-auth'

export const emailReturn = typeof window === 'undefined' ? null
  : readEmailReturn(new URL(window.location.href), import.meta.env.BASE_URL)

// Supabase returns PKCE links at the deployed site root. Keep the credential
// out of the visible URL and put React Router on the sign-in screen before mounting.
if (emailReturn) window.history.replaceState(window.history.state, '', emailReturn.cleanPath)

/** null when the backend is not configured: callers MUST show a truthful "unavailable" state. */
export const supabase: SupabaseClient | null = backendConfigured
  ? createClient(config.supabaseUrl, config.supabaseAnonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
    })
  : null

export const emailExchange = emailReturn?.code && !emailReturn.error && supabase
  ? supabase.auth.exchangeCodeForSession(emailReturn.code, { flowId: emailReturn.flowId })
  : null
