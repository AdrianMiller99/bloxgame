/**
 * @fileoverview Supabase client configuration for the Tetris multiplayer frontend application.
 * Sets up the Supabase client with authentication, real-time capabilities, and session management.
 * Configures authentication flow and real-time event handling for multiplayer functionality.
 * 
 * @author Adrian, Marco and Shukanand
 * @version 1.0.0
 */

import { createClient } from '@supabase/supabase-js'

/**
 * Supabase project URL from environment variables.
 * @type {string}
 */
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL

/**
 * Supabase anonymous API key from environment variables.
 * @type {string}
 */
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

/**
 * Current application origin for authentication redirects.
 * Includes protocol, hostname, and port for proper OAuth flow.
 * @type {string}
 */
const currentOrigin = window.location.origin

console.log('Supabase Configuration:', {
  supabaseUrl,
  currentOrigin,
  currentHostname: window.location.hostname
})

/**
 * Configured Supabase client instance for frontend operations.
 * 
 * Features:
 * - Authentication with automatic token refresh and session persistence
 * - Real-time subscriptions for live game updates and lobby changes
 * - Database CRUD operations for games, lobbies, users, and scores
 * - Implicit OAuth flow for seamless authentication
 * - Rate-limited real-time events (10 events per second)
 * 
 * @type {import('@supabase/supabase-js').SupabaseClient}
 * 
 * @example
 * // Authentication
 * const { data, error } = await supabase.auth.signInWithOAuth({
 *   provider: 'google'
 * })
 * 
 * @example
 * // Database query
 * const { data, error } = await supabase
 *   .from('lobbies')
 *   .select('*')
 *   .eq('is_active', true)
 * 
 * @example
 * // Real-time subscription
 * const channel = supabase
 *   .channel('lobby_updates')
 *   .on('broadcast', { event: 'lobby_update' }, (payload) => {
 *     console.log('Lobby updated:', payload)
 *   })
 *   .subscribe()
 */
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
    flowType: 'implicit'
  },
  realtime: {
    params: {
      eventsPerSecond: 10
    }
  }
})