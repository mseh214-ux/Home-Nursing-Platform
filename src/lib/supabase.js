import { createClient } from '@supabase/supabase-js'

/* The publishable key is designed to be public: every table is guarded by row
   level security, and the two booking functions only do what they are told.
   Environment variables still win when they are set, so the project can be
   pointed somewhere else without touching the code. */
const FALLBACK_URL = 'https://ddemrmelqrelbikhzoxd.supabase.co'
const FALLBACK_KEY = 'sb_publishable_5REeJUkChR3LNUQSyByrEw_cyLGHTMe'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || FALLBACK_URL
const supabaseKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || FALLBACK_KEY

// Supabase is optional. The public site must render even when nothing is
// configured (for example on a fresh deploy), so the client is only created
// when both values are present.
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey)

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseKey, { db: { schema: 'public' } })
  : null
