import express from 'express'
import { supabase } from '../lib/supabase.js'

const router = express.Router()

// Create or update user
router.post('/', async (req, res) => {
  const { id, email, username } = req.body
  console.log('Received user data:', { id, email, username })
  
  if (!id) {
    return res.status(400).json({ error: 'User ID is required' })
  }
  
  try {
    // Check if user already exists
    const { data: existingUser, error: checkError } = await supabase
      .from('users')
      .select('*')
      .eq('id', id)
      .single()
    
    if (checkError && checkError.code !== 'PGRST116') {
      // Error other than "not found"
      throw checkError
    }
    
    if (existingUser) {
      console.log('Updating existing user:', existingUser)
      // User exists, update if needed
      const { error: updateError } = await supabase
        .from('users')
        .update({ 
          email: email || existingUser.email,
          username: username || existingUser.username,
          updated_at: new Date()
        })
        .eq('id', id)
      
      if (updateError) throw updateError
      
      return res.status(200).json({ message: 'User updated successfully' })
    }
    
    console.log('Creating new user')
    // User doesn't exist, create new
    const { error: insertError } = await supabase
      .from('users')
      .insert([{
        id,
        email: email || '', // Leere Email für Gäste
        username: username || (email ? email.split('@')[0] : `Guest-${id.substring(0, 8)}`),
/*         rating: 1000,
        wins: 0,
        losses: 0 */
      }])
    
    if (insertError) {
      console.error('Error inserting user:', insertError)
      throw insertError
    }
    
    res.status(201).json({ message: 'User created successfully' })
  } catch (error) {
    console.error('Error managing user:', error)
    res.status(500).json({ error: error.message })
  }
})

export default router 