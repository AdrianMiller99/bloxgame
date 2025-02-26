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

// Get a specific lobby with players
router.get('/:id', async (req, res) => {
  const { id } = req.params

  try {
    // Get the lobby
    const { data: lobby, error: lobbyError } = await supabase
      .from('lobbies')
      .select('*')
      .eq('id', id)
      .single()

    if (lobbyError) {
      if (lobbyError.code === 'PGRST116') {
        return res.status(404).json({ error: 'Lobby not found' })
      }
      throw lobbyError
    }

    // Get the players in the lobby
    const { data: players, error: playersError } = await supabase
      .from('lobby_players')
      .select('player_id, users(id, username)')
      .eq('lobby_id', id)

    if (playersError) throw playersError

    // Format players data
    const formattedPlayers = players.map(player => ({
      id: player.player_id,
      username: player.users?.username || 'Anonymous Player'
    }))

    res.json({
      lobby,
      players: formattedPlayers
    })
  } catch (error) {
    console.error('Error fetching lobby details:', error)
    res.status(500).json({ error: error.message })
  }
})

// Join a lobby
router.post('/:id/join', async (req, res) => {
  const { id } = req.params
  const { playerId, password } = req.body

  if (!playerId) {
    return res.status(400).json({ error: 'Player ID is required' })
  }

  try {
    // Check if lobby exists and is active
    const { data: lobby, error: lobbyError } = await supabase
      .from('lobbies')
      .select('*')
      .eq('id', id)
      .eq('is_active', true)
      .single()

    if (lobbyError) {
      if (lobbyError.code === 'PGRST116') {
        return res.status(404).json({ error: 'Lobby not found' })
      }
      throw lobbyError
    }

    // Check if password is correct
    if (lobby.password && lobby.password !== password) {
      return res.status(403).json({ error: 'Incorrect password' })
    }

    // Check if player already in the lobby
    const { data: existingPlayer, error: playerError } = await supabase
      .from('lobby_players')
      .select('*')
      .eq('lobby_id', id)
      .eq('player_id', playerId)
      .single()

    if (!playerError && existingPlayer) {
      return res.status(200).json({ message: 'Already in the lobby' })
    }

    // Add player to lobby
    const { error: joinError } = await supabase
      .from('lobby_players')
      .insert([
        {
          lobby_id: id,
          player_id: playerId
        }
      ])

    if (joinError) throw joinError

    // After joining, set the lobby to inactive
    const { error: updateError } = await supabase
      .from('lobbies')
      .update({ is_active: false })
      .eq('id', id)

    if (updateError) throw updateError

    res.status(200).json({ message: 'Successfully joined lobby' })
  } catch (error) {
    console.error('Error joining lobby:', error)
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
    // Remove player from lobby
    const { error: leaveError } = await supabase
      .from('lobby_players')
      .delete()
      .eq('lobby_id', id)
      .eq('player_id', playerId)

    if (leaveError) throw leaveError

    // Check if lobby is now empty
    const { data: players, error: playersError } = await supabase
      .from('lobby_players')
      .select('player_id')
      .eq('lobby_id', id)

    if (playersError) throw playersError

    // If the lobby is now empty, set it to active
    if (players.length === 0) {
      const { error: updateError } = await supabase
        .from('lobbies')
        .update({ is_active: true })
        .eq('id', id)

      if (updateError) throw updateError
    }

    res.status(200).json({ message: 'Successfully left lobby' })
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

    // Option 2: Or just deactivate it (uncomment if you prefer this approach)
    // const { error: deleteError } = await supabase
    //   .from('lobbies')
    //   .update({ is_active: false })
    //   .eq('id', id);

    if (deleteError) throw deleteError;

    res.status(200).json({ message: 'Lobby successfully deleted' });
  } catch (error) {
    console.error('Error deleting lobby:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router 