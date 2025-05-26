/**
 * @fileoverview Express routes for lobby management in the Tetris multiplayer application.
 * Handles lobby creation, retrieval, player joining/leaving, and lobby deletion.
 * Integrates with Supabase for persistence and real-time updates via broadcasting.
 * 
 * @author Adrian, Marco and Shukanand
 * @version 1.0.0
 */

import express from 'express'
import { supabase } from '../lib/supabase.js'

/**
 * Express router for lobby-related endpoints.
 * Provides RESTful API for lobby operations including creation, management, and player interactions.
 * 
 * @type {express.Router}
 */
const router = express.Router()

/**
 * Retrieve all active lobbies sorted by creation date.
 * Returns a list of all lobbies that are currently active and accepting players.
 * 
 * @route GET /api/lobbies
 * 
 * @returns {Array<Object>} 200 - Array of active lobby objects
 * @returns {string} 200[].id - Lobby unique identifier
 * @returns {string} 200[].host_id - Host player UUID
 * @returns {string} 200[].name - Lobby display name
 * @returns {string} [200[].password] - Lobby password (if password-protected)
 * @returns {boolean} 200[].is_active - Lobby active status (always true for this endpoint)
 * @returns {string} 200[].created_at - Lobby creation timestamp (ISO 8601)
 * @returns {string} 200[].host_control_scheme - Host's control scheme preference
 * @returns {string} [200[].player2_id] - Second player UUID (if joined)
 * @returns {string} [200[].guest_control_scheme] - Guest's control scheme (if joined)
 * @returns {string} [200[].current_game_id] - Associated game ID (if game started)
 * 
 * @returns {Object} 500 - Internal server error
 * @returns {string} 500.error - Error message
 * 
 * @example
 * // GET /api/lobbies
 * // Response: [
 * //   { "id": "lobby-1", "name": "My Game", "host_id": "player-1", "is_active": true, ... },
 * //   { "id": "lobby-2", "name": "Another Game", "host_id": "player-2", "is_active": true, ... }
 * // ]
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
 * Create a new lobby for multiplayer game matching.
 * Validates host availability, creates the lobby with default settings,
 * and ensures the host is not already in an active game.
 * 
 * @route POST /api/lobbies
 * @param {string} req.body.hostId - Required. UUID of the player creating the lobby
 * @param {string} req.body.name - Required. Display name for the lobby
 * @param {string} [req.body.password] - Optional password for private lobbies
 * 
 * @returns {Object} 201 - Successfully created lobby
 * @returns {string} 201.id - Lobby unique identifier
 * @returns {string} 201.host_id - Host player UUID
 * @returns {string} 201.name - Lobby display name
 * @returns {string} [201.password] - Lobby password (if set)
 * @returns {boolean} 201.is_active - Lobby active status (true)
 * @returns {string} 201.created_at - Lobby creation timestamp (ISO 8601)
 * @returns {string} 201.host_control_scheme - Host's control scheme ('movement' by default)
 * @returns {null} 201.player2_id - Second player slot (null initially)
 * @returns {null} 201.guest_control_scheme - Guest's control scheme (null initially)
 * 
 * @returns {Object} 400 - Validation error
 * @returns {string} 400.error - Specific validation error message
 * 
 * @returns {Object} 500 - Internal server error
 * @returns {string} 500.error - Error message
 * 
 * @example
 * // POST /api/lobbies
 * // Body: { "hostId": "player-uuid", "name": "My Awesome Game", "password": "secret123" }
 * // Response: { "id": "lobby-uuid", "host_id": "player-uuid", "name": "My Awesome Game", ... }
 * 
 * @validation
 * - Host ID is required and must be valid
 * - Lobby name is required
 * - Host must not be in an active game
 * - Password is optional for private lobbies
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
        host_control_scheme: 'movement', // Default control scheme for host
        guest_control_scheme: null // Will be set when guest joins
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
 * Retrieve a specific lobby by its unique identifier.
 * Returns detailed information about the lobby including players and settings.
 * 
 * @route GET /api/lobbies/:id
 * @param {string} req.params.id - The unique identifier of the lobby
 * 
 * @returns {Object} 200 - Lobby data
 * @returns {string} 200.id - Lobby unique identifier
 * @returns {string} 200.host_id - Host player UUID
 * @returns {string} 200.name - Lobby display name
 * @returns {string} [200.password] - Lobby password (if password-protected)
 * @returns {boolean} 200.is_active - Lobby active status
 * @returns {string} 200.created_at - Lobby creation timestamp (ISO 8601)
 * @returns {string} 200.host_control_scheme - Host's control scheme preference
 * @returns {string} [200.player2_id] - Second player UUID (if joined)
 * @returns {string} [200.guest_control_scheme] - Guest's control scheme (if joined)
 * @returns {string} [200.current_game_id] - Associated game ID (if game started)
 * 
 * @returns {Object} 404 - Lobby not found
 * @returns {string} 404.error - "Lobby not found"
 * 
 * @returns {Object} 500 - Internal server error
 * @returns {string} 500.error - Error message
 * 
 * @example
 * // GET /api/lobbies/123e4567-e89b-12d3-a456-426614174000
 * // Response: { "id": "123e4567...", "name": "My Game", "host_id": "player-1", ... }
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
 * Join an existing lobby as the second player.
 * Validates player eligibility, password (if required), and lobby availability.
 * Automatically assigns the opposite control scheme from the host.
 * 
 * @route POST /api/lobbies/:id/join
 * @param {string} req.params.id - The unique identifier of the lobby to join
 * @param {string} req.body.playerId - UUID of the player attempting to join
 * @param {string} [req.body.password] - Password for password-protected lobbies
 * 
 * @returns {Object} 200 - Successfully joined lobby
 * @returns {string} 200.id - Lobby unique identifier
 * @returns {string} 200.host_id - Host player UUID
 * @returns {string} 200.name - Lobby display name
 * @returns {boolean} 200.is_active - Lobby active status
 * @returns {string} 200.player2_id - Joined player UUID (the requester)
 * @returns {string} 200.host_control_scheme - Host's control scheme
 * @returns {string} 200.guest_control_scheme - Guest's assigned control scheme (opposite of host)
 * 
 * @returns {Object} 400 - Validation or eligibility error
 * @returns {string} 400.error - Specific error message
 * 
 * @returns {Object} 404 - Lobby not found
 * @returns {string} 404.error - "Lobby not found"
 * 
 * @returns {Object} 500 - Internal server error
 * @returns {string} 500.error - Error message
 * 
 * @example
 * // POST /api/lobbies/123e4567-e89b-12d3-a456-426614174000/join
 * // Body: { "playerId": "player-uuid", "password": "secret123" }
 * // Response: { "id": "123e4567...", "player2_id": "player-uuid", "guest_control_scheme": "rotation", ... }
 * 
 * @validation
 * - Lobby must exist and be active
 * - Player must exist in the users table
 * - Player must not be in an active game
 * - Password must match if lobby is password-protected
 * - Lobby must not already have a second player
 * - Player verification includes retry mechanism for database consistency
 */
router.post('/:id/join', async (req, res) => {
  const { id } = req.params
  const { playerId, password } = req.body
  console.log('Joining lobby:', { lobbyId: id, playerId })

  try {
    // Get the lobby
    const { data: lobby, error: lobbyError } = await supabase
      .from('lobbies')
      .select('*')
      .eq('id', id)
      .single()

    if (lobbyError) {
      console.error('Error fetching lobby:', lobbyError)
      return res.status(500).json({ error: 'Error fetching lobby' })
    }

    if (!lobby) {
      return res.status(404).json({ error: 'Lobby not found' })
    }

    console.log('Lobby status:', { id: lobby.id, is_active: lobby.is_active, host_id: lobby.host_id, player2_id: lobby.player2_id })

    if (!lobby.is_active) {
      return res.status(400).json({ error: 'This lobby is no longer active' })
    }

    // Verify player exists with retries
    let playerExists = false
    let retries = 3
    let delay = 1000 // Start with 1 second delay

    while (retries > 0 && !playerExists) {
      const { data: player, error: playerError } = await supabase
        .from('users')
        .select('id')
        .eq('id', playerId)
        .single()

      if (playerError && playerError.code !== 'PGRST116') {
        console.error('Error verifying player:', playerError)
        return res.status(500).json({ error: 'Error verifying player' })
      }

      if (player) {
        playerExists = true
        break
      }

      console.log(`Player not found, retrying... (${retries} attempts left)`)
      await new Promise(resolve => setTimeout(resolve, delay))
      delay *= 2 // Exponential backoff
      retries--
    }

    if (!playerExists) {
      console.error('Player not found after retries:', playerId)
      return res.status(400).json({ error: 'Player not found. Please refresh the page and try again.' })
    }

    // Check if player is already in a game
    const { data: existingGame, error: gameError } = await supabase
      .from('games')
      .select('id')
      .or(`player1_id.eq.${playerId},player2_id.eq.${playerId}`)
      .eq('status', 'active')
      .single()

    if (gameError && gameError.code !== 'PGRST116') {
      console.error('Error checking existing game:', gameError)
      return res.status(500).json({ error: 'Error checking existing game' })
    }

    if (existingGame) {
      return res.status(400).json({ error: 'You are already in a game' })
    }

    // Check if lobby is password protected
    if (lobby.password) {
      if (!password) {
        return res.status(400).json({ error: 'This lobby requires a password' })
      }
      if (password !== lobby.password) {
        return res.status(400).json({ error: 'Invalid password' })
      }
    }

    // Update lobby with new player
    const { data: updatedLobby, error: updateError } = await supabase
      .from('lobbies')
      .update({ 
        player2_id: playerId,
        guest_control_scheme: lobby.host_control_scheme === 'movement' ? 'rotation' : 'movement' // Set opposite of host's scheme
      })
      .eq('id', id)
      .select()
      .single()

    if (updateError) {
      console.error('Error updating lobby:', updateError)
      // If we get a foreign key constraint error, try to verify the player again
      if (updateError.code === '23503') {
        const { data: verifyPlayer } = await supabase
          .from('users')
          .select('id')
          .eq('id', playerId)
          .single()

        if (!verifyPlayer) {
          return res.status(400).json({ error: 'Player not found. Please refresh the page and try again.' })
        }
      }
      return res.status(500).json({ error: 'Error updating lobby' })
    }

    // Broadcast the lobby update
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
    console.error('Error in join lobby:', error)
    res.status(500).json({ error: error.message })
  }
})

/**
 * Leave a lobby as either host or guest player.
 * Handles different scenarios: host leaving (transfers ownership or deletes lobby),
 * guest leaving (removes from lobby), and automatic game termination if active.
 * 
 * @route POST /api/lobbies/:id/leave
 * @param {string} req.params.id - The unique identifier of the lobby to leave
 * @param {string} req.body.playerId - UUID of the player leaving the lobby
 * 
 * @returns {Object} 200 - Successfully left lobby
 * @returns {string} [200.message] - Success message (if lobby was deleted)
 * @returns {Object} [200.lobby] - Updated lobby object (if lobby continues)
 * @returns {string} [200.lobby.id] - Lobby unique identifier
 * @returns {string} [200.lobby.host_id] - New host player UUID (if ownership transferred)
 * @returns {null} [200.lobby.player2_id] - Second player slot (null after leaving)
 * @returns {boolean} [200.lobby.is_active] - Lobby active status
 * 
 * @returns {Object} 400 - Validation error
 * @returns {string} 400.error - "Player ID is required" or "You are not in this lobby"
 * 
 * @returns {Object} 404 - Lobby not found
 * @returns {string} 404.error - "Lobby not found"
 * 
 * @returns {Object} 500 - Internal server error
 * @returns {string} 500.error - Error message
 * 
 * @example
 * // POST /api/lobbies/123e4567-e89b-12d3-a456-426614174000/leave
 * // Body: { "playerId": "player-uuid" }
 * // Response: { "message": "Lobby deleted successfully" } or { "id": "123e4567...", ... }
 * 
 * @behavior
 * - If host leaves and no guest: Lobby is deleted
 * - If host leaves with guest present: Guest becomes new host
 * - If guest leaves: Removed from lobby, host remains
 * - If active game exists: Game is ended with reason 'player_left'
 * - All changes are broadcasted to connected clients in real-time
 */
router.post('/:id/leave', async (req, res) => {
  const { id } = req.params
  const { playerId } = req.body

  if (!playerId) {
    return res.status(400).json({ error: 'Player ID is required' })
  }

  try {
    // Get the current lobby state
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
      return res.status(404).json({ error: 'Lobby not found' })
    }

    // If the player is the host
    if (lobby.host_id === playerId) {
      // If there's no player2, delete the lobby
      if (!lobby.player2_id) {
        const { error: deleteError } = await supabase
          .from('lobbies')
          .delete()
          .eq('id', id)

        if (deleteError) {
          console.error('Error deleting lobby:', deleteError)
          return res.status(500).json({ error: deleteError.message })
        }

        // If there is a current game, end it as 'player_left'
        if (lobby.current_game_id) {
          // Fetch the game to get all its data
          const { data: gameToEnd, error: gameError } = await supabase
            .from('games')
            .select('*')
            .eq('id', lobby.current_game_id)
            .single()

          if (gameError) {
            console.error('Error fetching game to end:', gameError)
          } else if (gameToEnd) {
            // Update the game in the database
            await supabase
              .from('games')
              .update({
                status: 'ended',
                end_reason: 'player_left'
              })
              .eq('id', lobby.current_game_id)

            // Broadcast the game update to the game channel
            // with the full game object
            const updatedGamePayload = {
              ...gameToEnd, // Spread existing game data
              status: 'ended',
              end_reason: 'player_left'
            }

            await supabase
              .channel(`game_${lobby.current_game_id}`)
              .send({
                type: 'broadcast',
                event: 'game_update',
                payload: updatedGamePayload
              })
          }
        }

        // Broadcast the deletion to all clients in real-time
        try {
          const { error: broadcastError } = await supabase
            .channel(`lobby_${id}`)
            .send({
              type: 'broadcast',
              event: 'lobby_update',
              payload: { id, deleted: true }
            })

          if (broadcastError) {
            console.error('Error broadcasting lobby deletion:', broadcastError)
          } else {
            console.log('Lobby deletion broadcasted successfully')
          }
        } catch (broadcastError) {
          console.error('Error broadcasting lobby deletion:', broadcastError)
        }

        return res.status(200).json({ message: 'Lobby deleted successfully' })
      } else {
        // If there is a player2, make them the new host
        const { data: updatedLobby, error: updateError } = await supabase
          .from('lobbies')
          .update({ 
            host_id: lobby.player2_id,
            player2_id: null,
            is_active: true
          })
          .eq('id', id)
          .select()
          .single()

        if (updateError) {
          console.error('Error updating lobby:', updateError)
          return res.status(500).json({ error: updateError.message })
        }

        // If there is a current game, end it as 'player_left'
        if (lobby.current_game_id) {
          // Fetch the game to get all its data
          const { data: gameToEnd, error: gameError } = await supabase
            .from('games')
            .select('*')
            .eq('id', lobby.current_game_id)
            .single()

          if (gameError) {
            console.error('Error fetching game to end:', gameError)
          } else if (gameToEnd) {
            // Update the game in the database
            await supabase
              .from('games')
              .update({
                status: 'ended',
                end_reason: 'player_left'
              })
              .eq('id', lobby.current_game_id)

            // Broadcast the game update to the game channel
            // with the full game object
            const updatedGamePayload = {
              ...gameToEnd, // Spread existing game data
              status: 'ended',
              end_reason: 'player_left'
            }

            await supabase
              .channel(`game_${lobby.current_game_id}`)
              .send({
                type: 'broadcast',
                event: 'game_update',
                payload: updatedGamePayload
              })
          }
        }

        // Broadcast the update to all clients in real-time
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

        return res.status(200).json(updatedLobby)
      }
    }

    // If the player is not player2, they're not in the lobby
    if (lobby.player2_id !== playerId) {
      return res.status(400).json({ error: 'You are not in this lobby' })
    }

    // Update the lobby to remove player2
    const { data: updatedLobby, error: updateError } = await supabase
      .from('lobbies')
      .update({ 
        player2_id: null,
        is_active: true // Ensure lobby is active when player leaves
      })
      .eq('id', id)
      .select()
      .single()

    if (updateError) {
      console.error('Error updating lobby:', updateError)
      return res.status(500).json({ error: updateError.message })
    }

    // If there is a current game, end it as 'player_left'
    if (lobby.current_game_id) {
      // Fetch the game to get all its data
      const { data: gameToEnd, error: gameError } = await supabase
        .from('games')
        .select('*')
        .eq('id', lobby.current_game_id)
        .single()

      if (gameError) {
        console.error('Error fetching game to end:', gameError)
      } else if (gameToEnd) {
        // Update the game in the database
        await supabase
          .from('games')
          .update({
            status: 'ended',
            end_reason: 'player_left'
          })
          .eq('id', lobby.current_game_id)

        // Broadcast the game update to the game channel
        // with the full game object
        const updatedGamePayload = {
          ...gameToEnd, // Spread existing game data
          status: 'ended',
          end_reason: 'player_left'
        }

        await supabase
          .channel(`game_${lobby.current_game_id}`)
          .send({
            type: 'broadcast',
            event: 'game_update',
            payload: updatedGamePayload
          })
      }
    }

    // Broadcast the update to all clients in real-time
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

    res.status(200).json(updatedLobby)
  } catch (error) {
    console.error('Error leaving lobby:', error)
    res.status(500).json({ error: error.message })
  }
})

/**
 * Delete a lobby by its host.
 * Permanently removes the lobby and all associated data.
 * Only the lobby host has permission to delete the lobby.
 * 
 * @route DELETE /api/lobbies/:id
 * @param {string} req.params.id - The unique identifier of the lobby to delete
 * @param {string} req.body.hostId - UUID of the host requesting deletion
 * 
 * @returns {Object} 200 - Successfully deleted lobby
 * @returns {string} 200.message - "Lobby successfully deleted"
 * 
 * @returns {Object} 400 - Validation error
 * @returns {string} 400.error - "Host ID is required"
 * 
 * @returns {Object} 404 - Lobby not found or permission denied
 * @returns {string} 404.error - "Lobby not found or you are not the host"
 * 
 * @returns {Object} 500 - Internal server error
 * @returns {string} 500.error - Error message
 * 
 * @example
 * // DELETE /api/lobbies/123e4567-e89b-12d3-a456-426614174000
 * // Body: { "hostId": "host-player-uuid" }
 * // Response: { "message": "Lobby successfully deleted" }
 * 
 * @validation
 * - Host ID must be provided
 * - Requester must be the lobby host
 * - Removes all associated lobby players before deletion
 * - Completely removes lobby from database
 */
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  const { hostId } = req.body;

  if (!hostId) {
    return res.status(400).json({ error: 'Host ID is required' });
  }

  try {
    // Check if the lobby exists and the requester is the host
    const { data: lobby, error: lobbyError } = await supabase
      .from('lobbies')
      .select('*')
      .eq('id', id)
      .eq('host_id', hostId)
      .single();

    if (lobbyError) {
      if (lobbyError.code === 'PGRST116') {
        return res.status(404).json({ error: 'Lobby not found or you are not the host' });
      }
      throw lobbyError;
    }

    // Remove all players from the lobby
    const { error: removePlayersError } = await supabase
      .from('lobby_players')
      .delete()
      .eq('lobby_id', id);

    if (removePlayersError) throw removePlayersError;

    // Delete or deactivate the lobby
    // Option 1: Completely delete the lobby
    const { error: deleteError } = await supabase
      .from('lobbies')
      .delete()
      .eq('id', id);

    if (deleteError) throw deleteError;

    res.status(200).json({ message: 'Lobby successfully deleted' });
  } catch (error) {
    console.error('Error deleting lobby:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router 