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

// Get a specific lobby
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

// Join a lobby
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

// Leave a lobby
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

// Delete a lobby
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