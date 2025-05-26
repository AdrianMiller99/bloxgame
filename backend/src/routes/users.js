import express from 'express'
import { supabase } from '../lib/supabase.js'
import validator from 'validator'

const router = express.Router()

// Create or update user
router.post('/', async (req, res) => {
  const { id, email, username } = req.body
  console.log('Received user data:', { id, email, username })
  
  if (!id) {
    return res.status(400).json({ error: 'User ID is required' })
  }
  
  // Username validation only if a new username is provided
  if (username) {
    // Dynamically import bad-words and initialize filter
    const mod = await import('bad-words')
    const Filter = mod.default || mod.Filter || mod
    const filter = new Filter()
    filter.addWords('bitch', 'shit', 'arsch', 'fick', 'hurensohn', 'fuck', 'wixer',
       'fotze', 'idiot', 'spast', 'penis', 'vagina', 'dumm', 'schlampe', 'miststück', 
       'scheiße', 'scheiss', 'schwanz', 'gay', 'hure', 'nutte', 'pimmel', 'mongo', 'neger', 
       'nigger', 'hitler', 'nazi', 'vergewaltiger', 'vergewaltigung', 'vergewaltigen', 'vergewaltigt', 
       'vergewaltige', 'vergewaltigerin', 'vergewaltigst', 'vergewaltigte', 'vergewaltigter', 
       'vergewaltigungstäter', 'vergewaltigungsopfer', 'vergewaltigungsversuch', 'vergewaltigungsdelikt', 
       'vergewaltigungsfalll')
    
    // Check length and allowed chars (letters, numbers, _, -)
    if (!validator.isLength(username, { min: 3, max: 20 }) || !/^[a-zA-Z0-9_-]+$/.test(username)) {
      return res.status(400).json({ error: 'Username must be 3-20 characters long and contain only letters, numbers, _ and -.' })
    }
    // Check profanity
    if (filter.isProfane(username)) {
      return res.status(400).json({ error: 'This username is not allowed.' })
    }
    // Check uniqueness (ignore current user)
    const { data: taken, error: takenError } = await supabase
      .from('users')
      .select('id')
      .eq('username', username)
      .neq('id', id)
      .maybeSingle()
    if (takenError) {
      console.error('Error checking username uniqueness:', takenError)
      return res.status(500).json({ error: 'Error checking username uniqueness.' })
    }
    if (taken) {
      return res.status(400).json({ error: 'Username already taken.' })
    }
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
      console.error('Error checking existing user:', checkError)
      throw checkError
    }
    
    if (existingUser) {
      // User exists, only update username if provided
      const updateData = {
        updated_at: new Date()
      }
      
      // Only update username if explicitly provided
      if (username) {
        updateData.username = username
      }
      
      const { data: updatedUser, error: updateError } = await supabase
        .from('users')
        .update(updateData)
        .eq('id', id)
        .select()
        .single()
      
      if (updateError) {
        console.error('Error updating existing user:', updateError)
        throw updateError
      }
      
      console.log('Updated existing user:', updatedUser)
      return res.status(200).json(updatedUser)
    }
    
    // User doesn't exist, create new with email-based username
    const newUserData = {
      id,
      email: email || '',
      username: username || (email ? email.split('@')[0] : `Guest-${Math.floor(Math.random() * 10000)}`),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    }
    
    console.log('Creating new user:', newUserData)
    
    try {
      const { data: newUser, error: insertError } = await supabase
        .from('users')
        .insert([newUserData])
        .select()
        .single()
      
      if (insertError) {
        console.error('Error creating new user:', insertError)
        // If we get a duplicate key error, try to fetch the existing user
        if (insertError.code === '23505') {
          console.log('Duplicate key error, fetching existing user...')
          const { data: existingUser, error: fetchError } = await supabase
            .from('users')
            .select('*')
            .eq('id', id)
            .single()
          
          if (fetchError) {
            console.error('Error fetching user after duplicate key error:', fetchError)
            throw fetchError
          }
          console.log('Found existing user after duplicate key error:', existingUser)
          return res.status(200).json(existingUser)
        }
        throw insertError
      }
      
      console.log('Successfully created new user:', newUser)
      res.status(201).json(newUser)
    } catch (error) {
      console.error('Error in user creation process:', error)
      res.status(500).json({ error: error.message })
    }
  } catch (error) {
    console.error('Error managing user:', error)
    res.status(500).json({ error: error.message })
  }
})

// Get user by id
router.get('/:id', async (req, res) => {
  const { id } = req.params
  try {
    const { data, error } = await supabase
      .from('users')
      .select('id, email, username')
      .eq('id', id)
      .single()

    if (error) {
      console.error('Error fetching user:', error)
      // If the error is "not found", return 404
      if (error.code === 'PGRST116') {
        return res.status(404).json({ error: 'User not found' })
      }
      // For other errors, return 500
      return res.status(500).json({ error: error.message })
    }

    if (!data) {
      return res.status(404).json({ error: 'User not found' })
    }

    res.json(data)
  } catch (error) {
    console.error('Error in GET /users/:id:', error)
    res.status(500).json({ error: error.message })
  }
})

export default router 