import express from 'express'
import { supabase } from '../lib/supabase.js'

const router = express.Router()

// Get all active lobbies
router.get('/', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('lobbies')
      .select('*')
      .eq('is_active', true)
      .order('created_at', { ascending: false })

    if (error) throw error
    res.json(data || [])
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Create a new lobby
router.post('/', async (req, res) => {
  const { name, password, hostId } = req.body
  console.log('Received lobby creation request:', { name, password, hostId })

  try {
    const { data, error } = await supabase
      .from('lobbies')
      .insert([
        {
          name,
          password,
          host_id: hostId,
          is_active: true
        }
      ])
      .select()
      .single()

    if (error) {
      console.error('Supabase error:', error)
      throw error
    }
    console.log('Created lobby:', data)
    res.status(201).json(data)
  } catch (error) {
    console.error('Error creating lobby:', error)
    res.status(500).json({ error: error.message })
  }
})

export default router 