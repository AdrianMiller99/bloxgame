import express from 'express'
import { supabase } from '../lib/supabase.js'
import validator from 'validator'

const router = express.Router()

/**
 * Create a new user or update an existing user.
 * - Checks username for length, allowed characters, profanity, and uniqueness.
 * - If user exists, updates only the username (if provided).
 * - If user does not exist, creates a new user with email-based username.
 *
 * @route POST /
 * @param {string} req.body.id - User ID (required)
 * @param {string} [req.body.email] - User email (optional)
 * @param {string} [req.body.username] - Username (optional, triggers extra checks)
 * @returns {Object} Success message or error response.
 */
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

      const { error: updateError } = await supabase
          .from('users')
          .update(updateData)
          .eq('id', id)

      if (updateError) throw updateError

      return res.status(200).json({ message: 'User updated successfully' })
    }

    // User doesn't exist, create new with email-based username
    const { error: insertError } = await supabase
        .from('users')
        .insert([{
          id,
          email: email || '',
          username: email ? email.split('@')[0] : `User-${id.substring(0, 8)}`,
        }])

    if (insertError) throw insertError

    res.status(201).json({ message: 'User created successfully' })
  } catch (error) {
    console.error('Error managing user:', error)
    res.status(500).json({ error: error.message })
  }
})

/**
 * Get a user by ID.
 * @route GET /:id
 * @param {string} req.params.id - The user ID.
 * @returns {Object} User data or error response.
 */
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
