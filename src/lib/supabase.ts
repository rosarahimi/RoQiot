import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { config, backendConfigured } from './config'

/** null when the backend is not configured: callers MUST show a truthful "unavailable" state. */
export const supabase: SupabaseClient | null = backendConfigured
  ? createClient(config.supabaseUrl, config.supabaseAnonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
    })
  : null
