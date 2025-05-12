import express from 'express'
import { gameService } from '../services/gameService.js'
import { supabase } from '../lib/supabase.js'

const router = express.Router()

// Get a specific game by ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params
    console.log('Fetching game:', id)

    const { data: game, error } = await supabase
      .from('games')
      .select('*')
      .eq('id', id)
      .single()

    if (error) {
      console.error('Error fetching game:', error)
      return res.status(500).json({ error: error.message })
    }

    if (!game) {
      console.log('Game not found:', id)
      return res.status(404).json({ error: 'Game not found' })
    }

    console.log('Game found:', game)
    res.json(game)
  } catch (error) {
    console.error('Error in GET /games/:id:', error)
    res.status(500).json({ error: error.message })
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

    // Create the game
    const game = gameService.createGame(lobby.host_id, lobby.player2_id)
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
        lobby_id: lobbyId
      }])
      .select()
      .single()

    if (storeError) {
      console.error('Error storing game:', storeError)
      return res.status(500).json({ error: storeError.message })
    }

    console.log('Game stored:', storedGame)

    // Update the lobby status
    const { error: updateError } = await supabase
      .from('lobbies')
      .update({ 
        is_active: false,
        current_game_id: game.id
      })
      .eq('id', lobbyId)

    if (updateError) {
      console.error('Error updating lobby:', updateError)
      return res.status(500).json({ error: updateError.message })
    }

    console.log('Lobby updated to inactive state')
    res.status(201).json(storedGame)
  } catch (error) {
    console.error('Error in POST /games/from-lobby:', error)
    res.status(500).json({ error: error.message })
  }
})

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
      currentPlayerId: gameData.current_player_id
    }
    
    // Store in memory for movePiece to use
    gameService.games.set(id, game)
    
    try {
      // Apply move
      const updatedGame = gameService.movePiece(id, playerId, direction)
      
      console.log('Updated game state:', updatedGame)
      
      // Update game in database with all necessary fields
      const { data, error } = await supabase
        .from('games')
        .update({
          current_piece: updatedGame.currentPiece,
          next_piece: updatedGame.nextPiece,
          board: updatedGame.board,
          score: updatedGame.score,
          current_player_id: updatedGame.currentPlayerId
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
      const { error: broadcastError } = await supabase
        .channel(`game_${id}`)
        .send({
          type: 'broadcast',
          event: 'game_update',
          payload: data
        })
      
      if (broadcastError) {
        console.error('Error broadcasting update:', broadcastError)
      } else {
        console.log('Update broadcasted successfully')
      }
      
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
      currentPlayerId: gameData.current_player_id
    }
    
    // Store in memory for rotatePiece to use
    gameService.games.set(id, game)
    
    // Apply rotation
    const updatedGame = gameService.rotatePiece(id, playerId)
    
    // Update game in database
    const { data, error } = await supabase
      .from('games')
      .update({
        current_piece: updatedGame.currentPiece,
        board: updatedGame.board,
        score: updatedGame.score,
        current_player_id: updatedGame.currentPlayerId
      })
      .eq('id', id)
      .select()
      .single()
    
    if (error) throw error
    
    // Broadcast the update
    const { error: broadcastError } = await supabase
      .channel(`game_${id}`)
      .send({
        type: 'broadcast',
        event: 'game_update',
        payload: data
      })
    
    if (broadcastError) {
      console.error('Error broadcasting update:', broadcastError)
    } else {
      console.log('Update broadcasted successfully')
    }
    
    res.json(data)
  } catch (error) {
    console.error('Error in rotate endpoint:', error)
    res.status(500).json({ error: error.message })
  }
})

export default router
