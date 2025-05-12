import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'

dotenv.config()

console.log('Supabase URL:', process.env.SUPABASE_URL)
console.log('Supabase Anon Key:', process.env.SUPABASE_ANON_KEY)
console.log('Supabase Service Role Key:', process.env.SUPABASE_SERVICE_ROLE_KEY)

const supabaseUrl = process.env.SUPABASE_URL
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY

export const supabase = createClient(supabaseUrl, supabaseKey, {
  realtime: {
    params: {
      eventsPerSecond: 10
    }
  }
}) 