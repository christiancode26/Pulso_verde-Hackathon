import { createClient } from '@supabase/supabase-js'
import { resolveAuthMode } from './authMode'

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim()
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim()

export const authMode = resolveAuthMode(supabaseUrl, supabaseAnonKey)
export const isSupabaseConfigured = authMode === 'supabase'
export const isDemoMode = authMode === 'demo'

// Não inicializar o SDK com URLs ou chaves de demonstração.
export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null
