import express from 'express'
import { gameService } from '../services/gameService.js'
import { supabase } from '../lib/supabase.js'

const router = express.Router()

// Get a specific game by ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params
    
    // Get game from database
    const { data: gameData, error } = await supabase
      .from('games')
      .select('*')
      .eq('id', id)
      .single()
    
    if (error) {
      console.error('Error fetching game:', error)
      return res.status(500).json({ error: 'Failed to fetch game' })
    }
    
    if (!gameData) {
      return res.status(404).json({ error: 'Game not found' })
    }
    
    console.log('Game found:', gameData)
    
    // If game doesn't exist in memory, create it
    if (!gameService.games.has(id)) {
      const game = gameService.createGame(
        gameData.player1_id,
        gameData.player2_id,
        {
          originalHostId: gameData.original_host_id,
          originalGuestId: gameData.original_guest_id,
          controlScheme: gameData.control_scheme || 'movement',
          fallSpeed: gameData.fall_speed || 1000
        }
      )
      
      // Update game state with current database state
      game.board = gameData.board
      game.currentPiece = gameData.current_piece
      game.nextPiece = gameData.next_piece
      game.score = gameData.score
      game.status = gameData.status
      game.currentPlayerId = gameData.current_player_id
      game.controlScheme = gameData.control_scheme || 'movement'
      
      gameService.games.set(id, game)
    }
    
    res.json(gameData)
  } catch (error) {
    console.error('Error in GET /games/:id:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// Create a game from a lobby
router.post('/from-lobby', async (req, res) => {
  try {
    const { lobbyId, playerId } = req.body
    console.log('Creating game from lobby:', { lobbyId, playerId })

    if (!lobbyId || !playerId) {
      console.error('Missing required fields')
      return res.status(400).json({ error: 'Missing required fields' })
    }

    // Fetch the lobby
    const { data: lobby, error: lobbyError } = await supabase
      .from('lobbies')
      .select('*')
      .eq('id', lobbyId)
      .single()

    if (lobbyError) {
      console.error('Error fetching lobby:', lobbyError)
      return res.status(500).json({ error: lobbyError.message })
    }

    console.log('Lobby found:', lobby)

    if (!lobby) {
      console.error('Lobby not found')
      return res.status(404).json({ error: 'Lobby not found' })
    }

    if (!lobby.is_active) {
      console.error('Lobby is not active')
      return res.status(400).json({ error: 'Lobby is not active' })
    }

    if (lobby.host_id !== playerId) {
      console.error('Only the host can start the game')
      return res.status(403).json({ error: 'Only the host can start the game' })
    }

    if (!lobby.player2_id) {
      console.error('Cannot start game without a second player')
      return res.status(400).json({ error: 'Cannot start game without a second player' })
    }

    // Check if both players have the same control scheme
    if (lobby.host_control_scheme === lobby.guest_control_scheme) {
      console.error('Players cannot have the same control scheme')
      return res.status(400).json({ 
        error: `You can't both have the ${lobby.host_control_scheme} control scheme. Please choose different control schemes.` 
      })
    }

    // Create the game with original roles and control scheme
    const game = gameService.createGame(lobby.host_id, lobby.player2_id, {
      originalHostId: lobby.host_id,
      originalGuestId: lobby.player2_id,
      controlScheme: lobby.host_control_scheme // Use host's control scheme as the game's control scheme
    })
    console.log('Game created:', game)

    // Store the game in the database
    const { data: storedGame, error: storeError } = await supabase
      .from('games')
      .insert([{
        id: game.id,
        status: game.status,
        board: game.board,
        current_piece: game.currentPiece,
        next_piece: game.nextPiece,
        score: game.score,
        player1_id: game.player1Id,
        player2_id: game.player2Id,
        current_player_id: game.currentPlayerId,
        original_host_id: game.originalHostId,
        original_guest_id: game.originalGuestId,
        lobby_id: lobbyId,
        control_scheme: game.controlScheme,
        fall_speed: game.fallSpeed
      }])
      .select()
      .single()

    if (storeError) {
      console.error('Error storing game:', storeError)
      return res.status(500).json({ error: storeError.message })
    }

    console.log('Game stored:', storedGame)

    // Update the lobby status
    const { data: updatedLobby, error: updateError } = await supabase
      .from('lobbies')
      .update({ 
        is_active: false,
        current_game_id: game.id
      })
      .eq('id', lobbyId)
      .select()
      .single()

    if (updateError) {
      console.error('Error updating lobby:', updateError)
      return res.status(500).json({ error: updateError.message })
    }

    console.log('Lobby updated to inactive state')
    
    // Broadcast the game start to all clients in the lobby
    try {
      const { error: broadcastError } = await supabase
        .channel(`lobby_${lobbyId}`)
        .send({
          type: 'broadcast',
          event: 'game_start',
          payload: {
            gameId: game.id,
            lobby: updatedLobby
          }
        })

      if (broadcastError) {
        console.error('Error broadcasting game start:', broadcastError)
      } else {
        console.log('Game start broadcasted successfully')
      }
    } catch (broadcastError) {
      console.error('Error broadcasting game start:', broadcastError)
    }
    
    res.status(201).json(storedGame)
  } catch (error) {
    console.error('Error in POST /games/from-lobby:', error)
    res.status(500).json({ error: error.message })
  }
})

// Helper function to broadcast game updates
async function broadcastGameUpdate(gameId, game) {
  try {
    console.log('Broadcasting game update:', {
      id: game.id,
      status: game.status,
      current_piece: game.currentPiece,
      next_piece: game.nextPiece,
      board: game.board,
      score: game.score,
      player1_id: game.player1Id,
      player2_id: game.player2Id,
      current_player_id: game.currentPlayerId,
      original_host_id: game.originalHostId,
      original_guest_id: game.originalGuestId,
      control_scheme: game.controlScheme,
      end_reason: game.end_reason
    })

    const { error } = await supabase
      .channel(`game_${gameId}`)
      .send({
        type: 'broadcast',
        event: 'game_update',
        payload: {
          id: game.id,
          status: game.status,
          current_piece: game.currentPiece,
          next_piece: game.nextPiece,
          board: game.board,
          score: game.score,
          player1_id: game.player1Id,
          player2_id: game.player2Id,
          current_player_id: game.currentPlayerId,
          original_host_id: game.originalHostId,
          original_guest_id: game.originalGuestId,
          control_scheme: game.controlScheme,
          end_reason: game.end_reason
        }
      })

    if (error) {
      console.error('Error broadcasting game update:', error)
    } else {
      console.log('Game update broadcasted successfully')
    }
  } catch (error) {
    console.error('Error in broadcastGameUpdate:', error)
  }
}

// Move piece
router.post('/:id/move', async (req, res) => {
  try {
    const { id } = req.params
    const { playerId, direction } = req.body
    
    console.log('Move request:', { id, playerId, direction })
    
    if (!playerId || !direction) {
      console.error('Missing required fields:', { playerId, direction })
      return res.status(400).json({ error: 'Missing required fields' })
    }
    
    // Fetch current game state from database
    const { data: gameData, error: fetchError } = await supabase
      .from('games')
      .select('*')
      .eq('id', id)
      .single()
    
    if (fetchError) {
      console.error('Error fetching game:', fetchError)
      return res.status(500).json({ error: fetchError.message })
    }
    if (!gameData) {
      console.error('Game not found:', id)
      return res.status(404).json({ error: 'Game not found' })
    }
    
    console.log('Current game state:', gameData)
    
    // Create game object in memory
    const game = {
      id: gameData.id,
      status: gameData.status,
      board: gameData.board,
      currentPiece: gameData.current_piece,
      nextPiece: gameData.next_piece,
      score: gameData.score,
      player1Id: gameData.player1_id,
      player2Id: gameData.player2_id,
      currentPlayerId: gameData.current_player_id,
      originalHostId: gameData.original_host_id,
      originalGuestId: gameData.original_guest_id,
      controlScheme: gameData.control_scheme || 'movement',
      fallSpeed: gameData.fall_speed || 1000
    }
    
    console.log('Created game object in memory:', {
      id: game.id,
      controlScheme: game.controlScheme,
      originalHostId: game.originalHostId,
      originalGuestId: game.originalGuestId,
      playerId,
      direction
    })
    
    // Store in memory for movePiece to use
    gameService.games.set(id, game)
    
    try {
      // Apply move
      const updatedGame = await gameService.movePiece(id, playerId, direction)
      
      console.log('Updated game state:', updatedGame)
      
      // Update game in database with all necessary fields
      const { data, error } = await supabase
        .from('games')
        .update({
          current_piece: updatedGame.currentPiece,
          next_piece: updatedGame.nextPiece,
          board: updatedGame.board,
          score: updatedGame.score,
          current_player_id: updatedGame.currentPlayerId,
          status: updatedGame.status
        })
        .eq('id', id)
        .select()
        .single()
      
      if (error) {
        console.error('Error updating game:', error)
        return res.status(500).json({ error: error.message })
      }
      
      console.log('Game updated in database:', data)
      
      // Broadcast the update
      await broadcastGameUpdate(id, updatedGame)
      
      res.json(data)
    } catch (moveError) {
      console.error('Error moving piece:', moveError)
      return res.status(400).json({ error: moveError.message })
    }
  } catch (error) {
    console.error('Error in move endpoint:', error)
    res.status(500).json({ error: error.message })
  }
})

// Rotate piece
router.post('/:id/rotate', async (req, res) => {
  try {
    const { id } = req.params
    const { playerId } = req.body
    
    // Fetch current game state from database
    const { data: gameData, error: fetchError } = await supabase
      .from('games')
      .select('*')
      .eq('id', id)
      .single()
    
    if (fetchError) throw fetchError
    if (!gameData) throw new Error('Game not found')
    
    // Create game object in memory
    const game = {
      id: gameData.id,
      status: gameData.status,
      board: gameData.board,
      currentPiece: gameData.current_piece,
      nextPiece: gameData.next_piece,
      score: gameData.score,
      player1Id: gameData.player1_id,
      player2Id: gameData.player2_id,
      currentPlayerId: gameData.current_player_id,
      originalHostId: gameData.original_host_id,
      originalGuestId: gameData.original_guest_id,
      controlScheme: gameData.control_scheme || 'movement',
      fallSpeed: gameData.fall_speed || 1000
    }
    
    // Store in memory for rotatePiece to use
    gameService.games.set(id, game)
    
    // Apply rotation
    const updatedGame = await gameService.rotatePiece(id, playerId)
    
    // Update game in database
    const { data, error } = await supabase
      .from('games')
      .update({
        current_piece: updatedGame.currentPiece,
        board: updatedGame.board,
        score: updatedGame.score,
        status: updatedGame.status,
        current_player_id: updatedGame.currentPlayerId
      })
      .eq('id', id)
      .select()
      .single()
    
    if (error) throw error
    
    // Broadcast the update
    await broadcastGameUpdate(id, updatedGame)
    
    res.json(data)
  } catch (error) {
    console.error('Error in rotate endpoint:', error)
    res.status(500).json({ error: error.message })
  }
})

// Hard drop piece
router.post('/:id/hard-drop', async (req, res) => {
  try {
    const { id } = req.params
    const { playerId } = req.body
    
    console.log('Hard drop request:', { id, playerId })
    
    if (!playerId) {
      console.error('Missing player ID')
      return res.status(400).json({ error: 'Player ID is required' })
    }
    
    // Fetch current game state from database
    const { data: gameData, error: fetchError } = await supabase
      .from('games')
      .select('*')
      .eq('id', id)
      .single()
    
    if (fetchError) {
      console.error('Error fetching game:', fetchError)
      return res.status(500).json({ error: fetchError.message })
    }
    if (!gameData) {
      console.error('Game not found:', id)
      return res.status(404).json({ error: 'Game not found' })
    }
    
    // Create game object in memory
    const game = {
      id: gameData.id,
      status: gameData.status,
      board: gameData.board,
      currentPiece: gameData.current_piece,
      nextPiece: gameData.next_piece,
      score: gameData.score,
      player1Id: gameData.player1_id,
      player2Id: gameData.player2_id,
      currentPlayerId: gameData.current_player_id,
      originalHostId: gameData.original_host_id,
      originalGuestId: gameData.original_guest_id,
      controlScheme: gameData.control_scheme || 'movement',
      fallSpeed: gameData.fall_speed || 1000
    }
    
    // Store in memory for hardDrop to use
    gameService.games.set(id, game)
    
    try {
      // Apply hard drop
      const updatedGame = await gameService.hardDrop(id, playerId)
      
      console.log('Updated game state after hard drop:', updatedGame)
      
      // Update game in database
      const { data, error } = await supabase
        .from('games')
        .update({
          current_piece: updatedGame.currentPiece,
          next_piece: updatedGame.nextPiece,
          board: updatedGame.board,
          score: updatedGame.score,
          status: updatedGame.status
        })
        .eq('id', id)
        .select()
        .single()
      
      if (error) {
        console.error('Error updating game:', error)
        return res.status(500).json({ error: error.message })
      }
      
      // Broadcast the update
      await broadcastGameUpdate(id, updatedGame)
      
      res.json(data)
    } catch (dropError) {
      console.error('Error hard dropping piece:', dropError)
      return res.status(400).json({ error: dropError.message })
    }
  } catch (error) {
    console.error('Error in hard drop endpoint:', error)
    res.status(500).json({ error: error.message })
  }
})

// End game
router.post('/:id/end', async (req, res) => {
  try {
    const { id } = req.params
    const { playerId } = req.body
    
    console.log('Ending game:', { id, playerId })
    
    if (!playerId) {
      console.error('Missing player ID')
      return res.status(400).json({ error: 'Player ID is required' })
    }
    
    // Fetch current game state from database
    const { data: gameData, error: fetchError } = await supabase
      .from('games')
      .select('*')
      .eq('id', id)
      .single()
    
    if (fetchError) {
      console.error('Error fetching game:', fetchError)
      return res.status(500).json({ error: fetchError.message })
    }
    if (!gameData) {
      console.error('Game not found:', id)
      return res.status(404).json({ error: 'Game not found' })
    }
    
    // Create game object in memory
    const game = {
      id: gameData.id,
      status: gameData.status,
      board: gameData.board,
      currentPiece: gameData.current_piece,
      nextPiece: gameData.next_piece,
      score: gameData.score,
      player1Id: gameData.player1_id,
      player2Id: gameData.player2_id,
      currentPlayerId: gameData.current_player_id,
      originalHostId: gameData.original_host_id,
      originalGuestId: gameData.original_guest_id,
      controlScheme: gameData.control_scheme || 'movement',
      fallSpeed: gameData.fall_speed || 1000
    }
    
    // Store in memory
    gameService.games.set(id, game)
    
    // Update game status to ended
    game.status = 'ended'
    game.end_reason = 'player_left'
    
    // Clear any existing fall interval
    if (gameService.fallIntervals.has(id)) {
      clearInterval(gameService.fallIntervals.get(id))
      gameService.fallIntervals.delete(id)
    }
    
    // Update game in database
    const { data, error } = await supabase
      .from('games')
      .update({
        status: 'ended',
        end_reason: 'player_left'
      })
      .eq('id', id)
      .select()
      .single()
    
    if (error) {
      console.error('Error updating game:', error)
      return res.status(500).json({ error: error.message })
    }
    
    // Broadcast the update
    await broadcastGameUpdate(id, game)
    
    res.json(data)
  } catch (error) {
    console.error('Error in end game endpoint:', error)
    res.status(500).json({ error: error.message })
  }
})

export default router
