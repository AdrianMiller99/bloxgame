/**
 * @fileoverview Express routes for game management in the Tetris multiplayer application.
 * Handles game creation, retrieval, player actions (move, rotate, hard drop), and game termination.
 * Integrates with the GameService for game logic and Supabase for persistence and real-time updates.
 * 
 * @author Adrian, Marco and Shukanand
 * @version 1.0.0
 */

import express from 'express'
import { gameService } from '../services/gameService.js'
import { supabase } from '../lib/supabase.js'

/**
 * Express router for game-related endpoints.
 * Provides RESTful API for game operations including creation, state management, and player actions.
 * 
 * @type {express.Router}
 */
const router = express.Router()

/**
 * Retrieve a specific game by its unique identifier.
 * Fetches game data from the database and ensures the game exists in memory.
 * If the game is not in memory, it recreates the game state from database data.
 * 
 * @route GET /api/games/:id
 * @param {string} req.params.id - The unique game identifier (UUID)
 * 
 * @returns {Object} 200 - Game data object
 * @returns {string} 200.id - Game unique identifier
 * @returns {string} 200.status - Current game status ('playing', 'paused', 'ended')
 * @returns {Array<Array<string|null>>} 200.board - Game board state (20x10 matrix)
 * @returns {Object} 200.current_piece - Currently active piece
 * @returns {Object} 200.next_piece - Next piece to be spawned
 * @returns {number} 200.score - Current game score
 * @returns {string} 200.player1_id - First player UUID
 * @returns {string} 200.player2_id - Second player UUID
 * @returns {string} 200.current_player_id - Currently active player UUID
 * @returns {string} 200.control_scheme - Game control scheme ('movement' or 'rotation')
 * 
 * @returns {Object} 404 - Game not found
 * @returns {string} 404.error - Error message
 * 
 * @returns {Object} 500 - Internal server error
 * @returns {string} 500.error - Error message
 * 
 * @example
 * // GET /api/games/123e4567-e89b-12d3-a456-426614174000
 * // Response: { id: "123e4567...", status: "playing", board: [...], ... }
 */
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

/**
 * Create a new game from an existing lobby.
 * Validates lobby state, player permissions, and control scheme compatibility
 * before creating a game instance and updating the lobby status.
 * 
 * @route POST /api/games/from-lobby
 * @param {string} req.body.lobbyId - The unique identifier of the lobby to convert
 * @param {string} req.body.playerId - The UUID of the player requesting game creation (must be host)
 * 
 * @returns {Object} 201 - Successfully created game
 * @returns {string} 201.id - Game unique identifier
 * @returns {string} 201.status - Game status ('playing')
 * @returns {Array<Array<string|null>>} 201.board - Initial game board state
 * @returns {Object} 201.current_piece - Initial current piece
 * @returns {Object} 201.next_piece - Initial next piece
 * @returns {number} 201.score - Initial score (0)
 * @returns {string} 201.player1_id - Host player UUID
 * @returns {string} 201.player2_id - Guest player UUID
 * @returns {string} 201.current_player_id - Currently active player UUID
 * @returns {string} 201.original_host_id - Original lobby host UUID
 * @returns {string} 201.original_guest_id - Original lobby guest UUID
 * @returns {string} 201.lobby_id - Source lobby UUID
 * @returns {string} 201.control_scheme - Game control scheme
 * @returns {number} 201.fall_speed - Piece fall speed in milliseconds
 * 
 * @returns {Object} 400 - Validation error
 * @returns {string} 400.error - Specific validation error message
 * 
 * @returns {Object} 403 - Permission denied
 * @returns {string} 403.error - "Only the host can start the game"
 * 
 * @returns {Object} 404 - Lobby not found
 * @returns {string} 404.error - "Lobby not found"
 * 
 * @returns {Object} 500 - Internal server error
 * @returns {string} 500.error - Error message
 * 
 * @example
 * // POST /api/games/from-lobby
 * // Body: { "lobbyId": "lobby-uuid-123", "playerId": "host-uuid-456" }
 * // Response: { "id": "game-uuid-789", "status": "playing", ... }
 * 
 * @validation
 * - Lobby must exist and be active
 * - Player must be the lobby host
 * - Lobby must have both players (host and guest)
 * - Players must have different control schemes
 */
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

/**
 * Broadcast game state updates to all connected clients via real-time channels.
 * Sends comprehensive game state information to clients subscribed to the game channel.
 * Used for real-time synchronization of game state across all connected players.
 * 
 * @async
 * @function broadcastGameUpdate
 * @param {string} gameId - The unique identifier of the game to broadcast
 * @param {Object} game - The game object containing current state
 * @param {string} game.id - Game unique identifier
 * @param {string} game.status - Current game status
 * @param {Object} game.currentPiece - Currently active piece
 * @param {Object} game.nextPiece - Next piece to be spawned
 * @param {Array<Array<string|null>>} game.board - Current board state
 * @param {number} game.score - Current game score
 * @param {string} game.player1Id - First player UUID
 * @param {string} game.player2Id - Second player UUID
 * @param {string} game.currentPlayerId - Currently active player UUID
 * @param {string} game.originalHostId - Original host player UUID
 * @param {string} game.originalGuestId - Original guest player UUID
 * @param {string} game.controlScheme - Game control scheme
 * @param {string} [game.end_reason] - Reason for game ending (if applicable)
 * 
 * @returns {Promise<void>} Resolves when broadcast is complete
 * 
 * @throws {Error} Logs broadcast errors but doesn't throw
 * 
 * @example
 * await broadcastGameUpdate('game-uuid-123', gameObject);
 * // Broadcasts to channel: game_game-uuid-123
 * // Event: game_update
 */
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

/**
 * Move the current piece horizontally (left or right).
 * Validates player permissions based on control scheme and applies the movement
 * if valid. Updates the game state in database and broadcasts changes.
 * 
 * @route POST /api/games/:id/move
 * @param {string} req.params.id - The unique game identifier
 * @param {string} req.body.playerId - The UUID of the player attempting the move
 * @param {string} req.body.direction - The direction to move ('left' or 'right')
 * 
 * @returns {Object} 200 - Successfully moved piece
 * @returns {string} 200.id - Game unique identifier
 * @returns {Object} 200.current_piece - Updated current piece position
 * @returns {Object} 200.next_piece - Next piece (unchanged)
 * @returns {Array<Array<string|null>>} 200.board - Current board state
 * @returns {number} 200.score - Current game score
 * @returns {string} 200.current_player_id - Currently active player UUID
 * @returns {string} 200.status - Current game status
 * 
 * @returns {Object} 400 - Validation or permission error
 * @returns {string} 400.error - Specific error message
 * 
 * @returns {Object} 404 - Game not found
 * @returns {string} 404.error - "Game not found"
 * 
 * @returns {Object} 500 - Internal server error
 * @returns {string} 500.error - Error message
 * 
 * @example
 * // POST /api/games/123e4567-e89b-12d3-a456-426614174000/move
 * // Body: { "playerId": "player-uuid", "direction": "left" }
 * // Response: { "id": "123e4567...", "current_piece": { "x": 2, ... }, ... }
 * 
 * @validation
 * - Player must have movement control permissions based on control scheme
 * - Direction must be 'left' or 'right'
 * - Game must be in 'playing' status
 * - Move must not cause collision with board boundaries or existing pieces
 */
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

/**
 * Rotate the current piece clockwise by 90 degrees.
 * Validates player permissions based on control scheme and applies the rotation
 * if valid. Updates the game state in database and broadcasts changes.
 * 
 * @route POST /api/games/:id/rotate
 * @param {string} req.params.id - The unique game identifier
 * @param {string} req.body.playerId - The UUID of the player attempting the rotation
 * 
 * @returns {Object} 200 - Successfully rotated piece
 * @returns {string} 200.id - Game unique identifier
 * @returns {Object} 200.current_piece - Updated current piece with rotated shape
 * @returns {Array<Array<string|null>>} 200.board - Current board state
 * @returns {number} 200.score - Current game score
 * @returns {string} 200.status - Current game status
 * @returns {string} 200.current_player_id - Currently active player UUID
 * 
 * @returns {Object} 400 - Permission error
 * @returns {string} 400.error - "You do not have rotation control"
 * 
 * @returns {Object} 404 - Game not found
 * @returns {string} 404.error - "Game not found"
 * 
 * @returns {Object} 500 - Internal server error
 * @returns {string} 500.error - Error message
 * 
 * @example
 * // POST /api/games/123e4567-e89b-12d3-a456-426614174000/rotate
 * // Body: { "playerId": "player-uuid" }
 * // Response: { "id": "123e4567...", "current_piece": { "shape": [[...]], ... }, ... }
 * 
 * @validation
 * - Player must have rotation control permissions based on control scheme
 * - Game must be in 'playing' status
 * - Rotation must not cause collision with board boundaries or existing pieces
 */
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

/**
 * Instantly drop the current piece to the lowest possible position.
 * Validates player permissions based on control scheme, drops the piece,
 * locks it in place, and spawns the next piece. Updates database and broadcasts changes.
 * 
 * @route POST /api/games/:id/hard-drop
 * @param {string} req.params.id - The unique game identifier
 * @param {string} req.body.playerId - The UUID of the player attempting the hard drop
 * 
 * @returns {Object} 200 - Successfully hard dropped piece
 * @returns {string} 200.id - Game unique identifier
 * @returns {Object} 200.current_piece - New current piece (was next piece)
 * @returns {Object} 200.next_piece - Newly generated next piece
 * @returns {Array<Array<string|null>>} 200.board - Updated board with locked piece
 * @returns {number} 200.score - Updated game score (may include line clear points)
 * @returns {string} 200.status - Current game status (may be 'ended' if game over)
 * 
 * @returns {Object} 400 - Permission error
 * @returns {string} 400.error - "You do not have rotation control" or "Player ID is required"
 * 
 * @returns {Object} 404 - Game not found
 * @returns {string} 404.error - "Game not found"
 * 
 * @returns {Object} 500 - Internal server error
 * @returns {string} 500.error - Error message
 * 
 * @example
 * // POST /api/games/123e4567-e89b-12d3-a456-426614174000/hard-drop
 * // Body: { "playerId": "player-uuid" }
 * // Response: { "id": "123e4567...", "current_piece": {...}, "board": [...], ... }
 * 
 * @validation
 * - Player must have rotation control permissions based on control scheme
 * - Game must be in 'playing' status
 * - Automatically handles line clearing and game over detection
 */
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

/**
 * Manually end a game by player request.
 * Sets the game status to 'ended' with reason 'player_left', clears fall intervals,
 * and broadcasts the game end to all connected clients.
 * 
 * @route POST /api/games/:id/end
 * @param {string} req.params.id - The unique game identifier
 * @param {string} req.body.playerId - The UUID of the player ending the game
 * 
 * @returns {Object} 200 - Successfully ended game
 * @returns {string} 200.id - Game unique identifier
 * @returns {string} 200.status - Game status ('ended')
 * @returns {string} 200.end_reason - Reason for ending ('player_left')
 * @returns {Array<Array<string|null>>} 200.board - Final board state
 * @returns {number} 200.score - Final game score
 * @returns {Object} 200.current_piece - Final current piece state
 * @returns {Object} 200.next_piece - Final next piece state
 * 
 * @returns {Object} 400 - Validation error
 * @returns {string} 400.error - "Player ID is required"
 * 
 * @returns {Object} 404 - Game not found
 * @returns {string} 404.error - "Game not found"
 * 
 * @returns {Object} 500 - Internal server error
 * @returns {string} 500.error - Error message
 * 
 * @example
 * // POST /api/games/123e4567-e89b-12d3-a456-426614174000/end
 * // Body: { "playerId": "player-uuid" }
 * // Response: { "id": "123e4567...", "status": "ended", "end_reason": "player_left", ... }
 * 
 * @validation
 * - Player ID must be provided
 * - Game must exist in database
 * - Automatically clears fall intervals and broadcasts end state
 */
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
