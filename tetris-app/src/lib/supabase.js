import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// Get the current origin, which includes protocol, hostname, and port
const currentOrigin = window.location.origin

console.log('Supabase Configuration:', {
  supabaseUrl,
  currentOrigin,
  currentHostname: window.location.hostname
})

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
    flowType: 'implicit',
    // Use the current origin for redirects, which will handle both development and production
    redirectTo: `${currentOrigin}/login`
  },
  realtime: {
    params: {
      eventsPerSecond: 10
    }
  }
})