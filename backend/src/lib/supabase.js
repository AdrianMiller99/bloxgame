/**
 * @fileoverview Supabase client configuration for the Tetris multiplayer application.
 * Sets up the Supabase client with authentication, database access, and real-time capabilities.
 * Configures connection parameters and real-time event handling for multiplayer functionality.
 * 
 * @author Adrian, Marco and Shukanand
 * @version 1.0.0
 */

import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'

// Load environment variables from .env file
dotenv.config()

console.log('Supabase URL:', process.env.SUPABASE_URL)
console.log('Supabase Anon Key:', process.env.SUPABASE_ANON_KEY)
console.log('Supabase Service Role Key:', process.env.SUPABASE_SERVICE_ROLE_KEY)

/**
 * Supabase project URL from environment variables.
 * @type {string}
 */
const supabaseUrl = process.env.SUPABASE_URL

/**
 * Supabase API key with preference for service role key over anonymous key.
 * Service role key provides elevated permissions for server-side operations.
 * @type {string}
 */
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY

/**
 * Configured Supabase client instance for database operations and real-time features.
 * 
 * Features:
 * - Database CRUD operations
 * - Real-time subscriptions for live game updates
 * - Authentication and user management
 * - File storage capabilities
 * - Rate-limited real-time events (10 events per second)
 * 
 * @type {import('@supabase/supabase-js').SupabaseClient}
 * 
 * @example
 * // Database query
 * const { data, error } = await supabase
 *   .from('games')
 *   .select('*')
 *   .eq('id', gameId)
 * 
 * @example
 * // Real-time subscription
 * const channel = supabase
 *   .channel('game_updates')
 *   .on('broadcast', { event: 'game_update' }, (payload) => {
 *     console.log('Game updated:', payload)
 *   })
 *   .subscribe()
 */
export const supabase = createClient(supabaseUrl, supabaseKey, {
  realtime: {
    params: {
      eventsPerSecond: 10
    }
  }
}) 