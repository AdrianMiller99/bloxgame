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
  
  // Username validation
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
    // Debug: log filter word list and profane check
    console.log('Profanity filter word list:', filter.list)
    console.log('Profanity check for', username, ':', filter.isProfane(username))
    // Check length and allowed chars (letters, numbers, _, -)
    if (!validator.isLength(username, { min: 3, max: 20 }) || !/^[a-zA-Z0-9_-]+$/.test(username)) {
      return res.status(400).json({ error: 'Der Benutzername muss 3-20 Zeichen lang sein und darf nur Buchstaben, Zahlen, _ und - enthalten.' })
    }
    // Check profanity
    if (filter.isProfane(username)) {
      return res.status(400).json({ error: 'Dieser Benutzername ist nicht erlaubt.' })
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
      return res.status(500).json({ error: 'Fehler bei der Prüfung des Benutzernamens.' })
    }
    if (taken) {
      return res.status(400).json({ error: 'Dieser Benutzername ist bereits vergeben.' })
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
      return res.status(500).json({ error: insertError.message })
    }
    
    res.status(201).json({ message: 'User created successfully' })
  } catch (error) {
    console.error('Error managing user:', error)
    res.status(500).json({ error: error.message })
  }
})

// Get user by id
router.get('/:id', async (req, res) => {
  const { id } = req.params
  const { data, error } = await supabase
    .from('users')
    .select('id, email, username')
    .eq('id', id)
    .single()
  if (error) return res.status(500).json({ error: error.message })
  if (!data) return res.status(404).json({ error: 'User not found' })
  res.json(data)
})

export default router 