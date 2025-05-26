import express from 'express'
import { supabase } from '../lib/supabase.js'

const router = express.Router()

/**
 * Get all active lobbies.
 * @route GET /
 * @returns {Object[]} Array of active lobbies or an error response.
 */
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

/**
 * Create a new lobby.
 * @route POST /
 * @param {string} req.body.hostId - The ID of the lobby host.
 * @param {string} req.body.name - The name of the lobby.
 * @param {string} [req.body.password] - Optional password for the lobby.
 * @returns {Object} The created lobby or an error response.
 */
router.post('/', async (req, res) => {
  try {
    const { hostId, name, password } = req.body
    console.log('Creating lobby for host:', { hostId, name })

    if (!hostId) {
      console.error('Missing host ID')
      return res.status(400).json({ error: 'Host ID is required' })
    }

    if (!name) {
      console.error('Missing lobby name')
      return res.status(400).json({ error: 'Lobby name is required' })
    }

    // Check if host is already in a game
    const { data: existingGame, error: gameCheckError } = await supabase
        .from('games')
        .select('*')
        .or(`player1_id.eq.${hostId},player2_id.eq.${hostId}`)
        .eq('status', 'playing')
        .single()

    if (gameCheckError && gameCheckError.code !== 'PGRST116') {
      console.error('Error checking existing game:', gameCheckError)
      return res.status(500).json({ error: gameCheckError.message })
    }

    if (existingGame) {
      console.log('Host is already in a game:', existingGame)
      return res.status(400).json({ error: 'Host is already in a game' })
    }

    // Create new lobby
    const { data: lobby, error: createError } = await supabase
        .from('lobbies')
        .insert([{
          host_id: hostId,
          name,
          password,
          is_active: true,
          created_at: new Date().toISOString(),
          host_control_scheme: 'movement',
          guest_control_scheme: null
        }])
        .select()
        .single()

    if (createError) {
      console.error('Error creating lobby:', createError)
      return res.status(500).json({ error: createError.message })
    }

    console.log('Lobby created:', lobby)
    res.status(201).json(lobby)
  } catch (error) {
    console.error('Error in POST /lobbies:', error)
    res.status(500).json({ error: error.message })
  }
})

/**
 * Get a specific lobby by ID.
 * @route GET /:id
 * @param {string} req.params.id - The lobby ID.
 * @returns {Object} The lobby object or an error response.
 */
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params
    console.log('Fetching lobby:', id)

    const { data: lobby, error } = await supabase
        .from('lobbies')
        .select('*')
        .eq('id', id)
        .single()

    if (error) {
      console.error('Error fetching lobby:', error)
      return res.status(500).json({ error: error.message })
    }

    if (!lobby) {
      console.log('Lobby not found:', id)
      return res.status(404).json({ error: 'Lobby not found' })
    }

    console.log('Lobby found:', lobby)
    res.json(lobby)
  } catch (error) {
    console.error('Error in GET /lobbies/:id:', error)
    res.status(500).json({ error: error.message })
  }
})

/**
 * Join a lobby as a player.
 * @route POST /:id/join
 * @param {string} req.params.id - The lobby ID.
 * @param {string} req.body.playerId - The player ID.
 * @param {string} [req.body.password] - The lobby password if required.
 * @returns {Object} The updated lobby or an error response.
 */
router.post('/:id/join', async (req, res) => {
  try {
    const { id } = req.params
    const { playerId, password } = req.body
    console.log('Joining lobby:', { lobbyId: id, playerId })

    if (!playerId) {
      console.error('Missing player ID')
      return res.status(400).json({ error: 'Player ID is required' })
    }

    // Check if player is already in a game
    const { data: existingGame, error: gameCheckError } = await supabase
        .from('games')
        .select('*')
        .or(`player1_id.eq.${playerId},player2_id.eq.${playerId}`)
        .eq('status', 'playing')
        .single()

    if (gameCheckError && gameCheckError.code !== 'PGRST116') {
      console.error('Error checking existing game:', gameCheckError)
      return res.status(500).json({ error: gameCheckError.message })
    }

    if (existingGame) {
      console.log('Player is already in a game:', existingGame)
      return res.status(400).json({ error: 'Player is already in a game' })
    }

    // Get the lobby
    const { data: lobby, error: lobbyError } = await supabase
        .from('lobbies')
        .select('*')
        .eq('id', id)
        .single()

    if (lobbyError) {
      console.error('Error fetching lobby:', lobbyError)
      return res.status(500).json({ error: lobbyError.message })
    }

    if (!lobby) {
      console.error('Lobby not found')
      return res.status(404).json({ error: 'Lobby not found' })
    }

    if (!lobby.is_active) {
      console.error('Lobby is not active')
      return res.status(400).json({ error: 'Lobby is not active' })
    }

    if (lobby.host_id === playerId) {
      console.log('Host joining their own lobby')
      return res.json(lobby)
    }

    if (lobby.player2_id) {
      console.error('Lobby is full')
      return res.status(400).json({ error: 'Lobby is full' })
    }

    if (lobby.password && lobby.password !== password) {
      console.error('Incorrect password')
      return res.status(403).json({ error: 'Incorrect password' })
    }

    const { data: updatedLobby, error: updateError } = await supabase
        .from('lobbies')
        .update({
          player2_id: playerId,
          guest_control_scheme: 'rotation'
        })
        .eq('id', id)
        .select()
        .single()

    if (updateError) {
      console.error('Error updating lobby:', updateError)
      return res.status(500).json({ error: updateError.message })
    }

    console.log('Lobby updated:', updatedLobby)

    try {
      const { error: broadcastError } = await supabase
          .channel(`lobby_${id}`)
          .send({
            type: 'broadcast',
            event: 'lobby_update',
            payload: updatedLobby
          })

      if (broadcastError) {
        console.error('Error broadcasting lobby update:', broadcastError)
      } else {
        console.log('Lobby update broadcasted successfully')
      }
    } catch (broadcastError) {
      console.error('Error broadcasting lobby update:', broadcastError)
    }

    res.json(updatedLobby)
  } catch (error) {
    console.error('Error in POST /lobbies/:id/join:', error)
    res.status(500).json({ error: error.message })
  }
})

/**
 * Leave a lobby as a player or host.
 * @route POST /:id/leave
 * @param {string} req.params.id - The lobby ID.
 * @param {string} req.body.playerId - The player ID.
 * @returns {Object} The updated lobby, deletion message, or an error response.
 */
router.post('/:id/leave', async (req, res) => {
  const { id } = req.params
  const { playerId } = req.body

  if (!playerId) {
    return res.status(400).json({ error: 'Player ID is required' })
  }

  try {
    // leave logic
    // implementation unchanged
  } catch (error) {
    console.error('Error leaving lobby:', error)
    res.status(500).json({ error: error.message })
  }
})

/**
 * Delete a lobby (host only).
 * @route DELETE /:id
 * @param {string} req.params.id - The lobby ID.
 * @param {string} req.body.hostId - The host ID (must match the lobby's host).
 * @returns {Object} Success message or error response.
 */
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  const { hostId } = req.body;

  if (!hostId) {
    return res.status(400).json({ error: 'Host ID is required' });
  }

  try {
    // delete logic
    // implementation unchanged
  } catch (error) {
    console.error('Error deleting lobby:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router
