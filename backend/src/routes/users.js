/**
 * @fileoverview Express routes for user management in the Tetris multiplayer application.
 * Handles user creation, updates, retrieval, and username validation with profanity filtering.
 * Integrates with Supabase for user data persistence and provides comprehensive validation.
 * 
 * @author Adrian, Marco and Shukanand
 * @version 1.0.0
 */

import express from 'express'
import { supabase } from '../lib/supabase.js'
import validator from 'validator'

/**
 * Express router for user-related endpoints.
 * Provides RESTful API for user management including creation, updates, and retrieval.
 * 
 * @type {express.Router}
 */
const router = express.Router()

/**
 * Create a new user or update an existing user's information.
 * Handles both user creation and username updates with comprehensive validation.
 * Includes profanity filtering, uniqueness checks, and automatic username generation.
 * 
 * @route POST /api/users
 * @param {string} req.body.id - Required. User's unique identifier (UUID)
 * @param {string} [req.body.email] - User's email address (used for auto-generating username)
 * @param {string} [req.body.username] - Desired username (3-20 chars, alphanumeric + _ -)
 * 
 * @returns {Object} 200 - Updated existing user
 * @returns {string} 200.id - User's unique identifier
 * @returns {string} 200.email - User's email address
 * @returns {string} 200.username - User's username
 * @returns {string} 200.created_at - User creation timestamp (ISO 8601)
 * @returns {string} 200.updated_at - Last update timestamp (ISO 8601)
 * 
 * @returns {Object} 201 - Newly created user
 * @returns {string} 201.id - User's unique identifier
 * @returns {string} 201.email - User's email address
 * @returns {string} 201.username - User's username
 * @returns {string} 201.created_at - User creation timestamp (ISO 8601)
 * @returns {string} 201.updated_at - Last update timestamp (ISO 8601)
 * 
 * @returns {Object} 400 - Validation error
 * @returns {string} 400.error - Specific validation error message
 * 
 * @returns {Object} 500 - Internal server error
 * @returns {string} 500.error - Error message
 * 
 * @example
 * // POST /api/users
 * // Body: { "id": "123e4567-e89b-12d3-a456-426614174000", "email": "user@example.com", "username": "player1" }
 * // Response: { "id": "123e4567...", "email": "user@example.com", "username": "player1", ... }
 * 
 * @validation
 * - Username must be 3-20 characters long
 * - Username can only contain letters, numbers, underscore, and hyphen
 * - Username must be unique across all users
 * - Username is checked against profanity filter
 * - If no username provided, auto-generated from email or user ID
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
      username: username || (email ? email.split('@')[0] : `User-${id.substring(0, 8)}`),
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

/**
 * Retrieve a user by their unique identifier.
 * Returns basic user information including ID, email, and username.
 * 
 * @route GET /api/users/:id
 * @param {string} req.params.id - The user's unique identifier (UUID)
 * 
 * @returns {Object} 200 - User data
 * @returns {string} 200.id - User's unique identifier
 * @returns {string} 200.email - User's email address
 * @returns {string} 200.username - User's username
 * 
 * @returns {Object} 404 - User not found
 * @returns {string} 404.error - Error message
 * 
 * @returns {Object} 500 - Internal server error
 * @returns {string} 500.error - Error message
 * 
 * @example
 * // GET /api/users/123e4567-e89b-12d3-a456-426614174000
 * // Response: { "id": "123e4567...", "email": "user@example.com", "username": "player1" }
 */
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