/**
 * @fileoverview Core game service for managing Tetris multiplayer game logic.
 * Handles game creation, piece movement, rotation, line clearing, scoring, and real-time updates.
 * 
 * @author Tetris Game Team
 * @version 1.0.0
 */

import { v4 as uuidv4 } from 'uuid'
import { supabase } from '../lib/supabase.js'

/**
 * Service class for managing Tetris multiplayer game instances.
 * Provides comprehensive game logic including piece movement, rotation, line clearing,
 * scoring, control schemes, and real-time synchronization with database and clients.
 * 
 * @class GameService
 */
class GameService {
  /**
   * Initialize the GameService with empty game storage and interval tracking.
   * 
   * @constructor
   */
  constructor() {
    /**
     * Map storing active game instances by game ID.
     * @type {Map<string, Object>}
     */
    this.games = new Map()
    
    /**
     * Map storing fall interval timers by game ID for automatic piece dropping.
     * @type {Map<string, NodeJS.Timeout>}
     */
    this.fallIntervals = new Map()
  }

  /**
   * Create a new multiplayer Tetris game instance.
   * Initializes the game board, generates initial pieces, sets up control scheme,
   * and starts the automatic piece falling mechanism.
   * 
   * @param {string} player1Id - UUID of the first player (host)
   * @param {string} player2Id - UUID of the second player (guest)
   * @param {Object} [options={}] - Optional game configuration
   * @param {string} [options.originalHostId] - Original host player ID for role tracking
   * @param {string} [options.originalGuestId] - Original guest player ID for role tracking
   * @param {string} [options.controlScheme='movement'] - Control scheme ('movement' or 'rotation')
   * @param {number} [options.fallSpeed=1000] - Piece fall speed in milliseconds
   * 
   * @returns {Object} The created game object
   * @returns {string} returns.id - Unique game identifier
   * @returns {string} returns.status - Game status ('playing', 'paused', 'ended')
   * @returns {Array<Array<string|null>>} returns.board - 20x10 game board matrix
   * @returns {Object} returns.currentPiece - Currently active falling piece
   * @returns {Object} returns.nextPiece - Next piece to be spawned
   * @returns {number} returns.score - Current game score
   * @returns {string} returns.player1Id - First player UUID
   * @returns {string} returns.player2Id - Second player UUID
   * @returns {string} returns.currentPlayerId - Currently active player UUID
   * @returns {string} returns.controlScheme - Active control scheme
   * @returns {number} returns.fallSpeed - Piece fall interval in milliseconds
   * 
   * @example
   * const game = gameService.createGame('player1-uuid', 'player2-uuid', {
   *   controlScheme: 'rotation',
   *   fallSpeed: 800
   * });
   */
  createGame(player1Id, player2Id, options = {}) {
    const gameId = uuidv4()
    const game = {
      id: gameId,
      status: 'playing',
      board: this.createEmptyBoard(),
      currentPiece: this.generatePiece(),
      nextPiece: this.generatePiece(),
      score: 0,
      player1Id,
      player2Id,
      currentPlayerId: player1Id,
      originalHostId: options.originalHostId || player1Id,
      originalGuestId: options.originalGuestId || player2Id,
      controlScheme: options.controlScheme || 'movement',
      fallSpeed: 1000
    }
    
    this.games.set(gameId, game)
    console.log('Game created:', { gameId, game })
    this.startFallInterval(gameId)
    return game
  }

  /**
   * Start the automatic piece falling mechanism for a game.
   * Creates a timer that moves the current piece down at regular intervals
   * and synchronizes the game state with the database and connected clients.
   * 
   * @param {string} gameId - The unique identifier of the game
   * 
   * @throws {Error} Logs error if game is not found
   * 
   * @example
   * gameService.startFallInterval('game-uuid-123');
   */
  startFallInterval(gameId) {
    // Clear any existing interval
    if (this.fallIntervals.has(gameId)) {
      console.log('Clearing existing fall interval for game:', gameId)
      clearInterval(this.fallIntervals.get(gameId))
    }

    const game = this.games.get(gameId)
    if (!game) {
      console.error('Cannot start fall interval: game not found:', gameId)
      return
    }

    console.log('Starting fall interval for game:', { gameId, fallSpeed: game.fallSpeed })

    const interval = setInterval(async () => {
      try {
        const updatedGame = await this.movePieceDown(gameId)
        if (updatedGame) {
          // Update the game in memory
          this.games.set(gameId, updatedGame)
          console.log('Piece moved down:', { gameId, y: updatedGame.currentPiece.y })
          
          // Update the database and broadcast the change
          await this.updateGameInDatabase(gameId, updatedGame)
        }
      } catch (error) {
        console.error('Error in fall interval:', error)
      }
    }, game.fallSpeed)

    this.fallIntervals.set(gameId, interval)
    console.log('Fall interval started:', { gameId, intervalId: interval })
  }

  /**
   * Update game state in the database and broadcast changes to connected clients.
   * Synchronizes the in-memory game state with the persistent database storage
   * and notifies all connected clients via real-time channels.
   * 
   * @param {string} gameId - The unique identifier of the game
   * @param {Object} game - The game object containing current state
   * 
   * @returns {Promise<void>} Resolves when update and broadcast are complete
   * 
   * @throws {Error} Logs database or broadcast errors but doesn't throw
   * 
   * @example
   * await gameService.updateGameInDatabase('game-uuid-123', gameObject);
   */
  async updateGameInDatabase(gameId, game) {
    try {
      // Update game in database
      const { data, error } = await supabase
        .from('games')
        .update({
          current_piece: game.currentPiece,
          next_piece: game.nextPiece,
          board: game.board,
          score: game.score,
          current_player_id: game.currentPlayerId,
          status: game.status,
          original_host_id: game.originalHostId,
          original_guest_id: game.originalGuestId,
          control_scheme: game.controlScheme,
          fall_speed: game.fallSpeed
        })
        .eq('id', gameId)
        .select()
        .single()
      
      if (error) {
        console.error('Error updating game in database:', error)
        return
      }
      
      console.log('Game updated in database from interval')
      
      // Broadcast the update
      const { error: broadcastError } = await supabase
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
            fall_speed: game.fallSpeed
          }
        })
      
      if (broadcastError) {
        console.error('Error broadcasting update:', broadcastError)
      } else {
        console.log('Update broadcasted successfully')
      }
    } catch (error) {
      console.error('Error updating game:', error)
    }
  }

  /**
   * Move the current piece down by one row.
   * If the piece cannot move down, it locks in place, clears lines,
   * spawns the next piece, and checks for game over conditions.
   * 
   * @param {string} gameId - The unique identifier of the game
   * 
   * @returns {Promise<Object|null>} The updated game object, or null if invalid
   * 
   * @throws {Error} Logs errors but returns null on failure
   * 
   * @example
   * const updatedGame = await gameService.movePieceDown('game-uuid-123');
   * if (updatedGame) {
   *   console.log('Piece moved to Y:', updatedGame.currentPiece.y);
   * }
   */
  async movePieceDown(gameId) {
    const game = this.games.get(gameId)
    if (!game || !game.currentPiece || !game.currentPiece.shape) {
      console.error('Invalid game state:', { gameId, game })
      return null
    }

    if (game.status !== 'playing') {
      console.log('Game is not in playing state:', game.status)
      return null
    }

    console.log('Moving piece down:', { gameId, currentY: game.currentPiece.y })

    const newY = game.currentPiece.y + 1
    if (this.isValidMove(game.board, { ...game.currentPiece, y: newY })) {
      game.currentPiece.y = newY
      game.lastFallTime = Date.now()
      return game
    } else {
      console.log('Piece has landed, locking in place')
      // Piece has landed, lock it in place
      await this.lockPiece(game)
      // Generate new piece
      game.currentPiece = game.nextPiece
      game.nextPiece = this.generatePiece()
      // Check for game over
      if (!this.isValidMove(game.board, game.currentPiece)) {
        console.log('Game over detected')
        game.status = 'ended'
        game.end_reason = 'game_over'
        clearInterval(this.fallIntervals.get(gameId))
        this.fallIntervals.delete(gameId)
        await this.saveScoreForGame(game)
        // Immediately update and broadcast the ended state
        await this.updateGameInDatabase(gameId, game)
      }
      return game
    }
  }

  /**
   * Lock the current piece in place on the game board.
   * Places the piece's blocks on the board, clears completed lines,
   * and updates the database if lines were cleared.
   * 
   * @param {Object} game - The game object containing the current piece and board
   * 
   * @returns {Promise<void>} Resolves when piece is locked and lines are cleared
   * 
   * @example
   * await gameService.lockPiece(gameObject);
   */
  async lockPiece(game) {
    const { shape, x, y, color } = game.currentPiece;
    
    // Add the current piece to the board
    shape.forEach((row, i) => {
      row.forEach((cell, j) => {
        if (cell) {
          const boardY = y + i;
          const boardX = x + j;
          if (boardY >= 0 && boardY < game.board.length && boardX >= 0 && boardX < game.board[0].length) {
            game.board[boardY][boardX] = color;
          }
        }
      });
    });
    
    // Clear any completed lines
    const linesCleared = this.clearLines(game);
    
    // If we cleared lines, make sure the game state is updated in the database
    if (linesCleared > 0 && game.id) {
      await this.updateGameInDatabase(game.id, game);
    }
  }

  /**
   * Clear completed lines from the game board and update score.
   * Identifies full rows, removes them, moves remaining blocks down,
   * awards points, and increases game speed based on score thresholds.
   * 
   * @param {Object} game - The game object containing the board and score
   * 
   * @returns {number} The number of lines that were cleared
   * 
   * @example
   * const linesCleared = gameService.clearLines(gameObject);
   * console.log(`Cleared ${linesCleared} lines`);
   */
  clearLines(game) {
    console.log('Board before line clearing:', JSON.parse(JSON.stringify(game.board)));
    let linesCleared = 0;
    
    // First, identify completed lines
    const completedLines = [];
    for (let y = 0; y < game.board.length; y++) {
      if (game.board[y].every(cell => cell !== null)) {
        completedLines.push(y);
      }
    }
    
    linesCleared = completedLines.length;
    console.log(`Found ${linesCleared} completed lines:`, completedLines);
    
    if (linesCleared > 0) {
      // Create a new board
      const newBoard = Array(20).fill().map(() => Array(10).fill(null));
      
      // Copy non-completed lines to new board, starting from the bottom
      let newBoardRow = 19;
      for (let y = 19; y >= 0; y--) {
        if (!completedLines.includes(y)) {
          newBoard[newBoardRow] = [...game.board[y]];
          newBoardRow--;
        }
      }
      
      // Replace the old board with the new one
      game.board = newBoard;
      
      console.log('Board after line clearing:', game.board);
      
      // Store previous score to check for thresholds
      const previousScore = game.score;
      
      // Update score - exactly 100 points per line cleared
      const pointsPerLine = 100;
      const pointsEarned = linesCleared * pointsPerLine;
      game.score += pointsEarned;
      
      console.log(`Lines cleared: ${linesCleared}, points earned: ${pointsEarned}`);
      
      // Check if we've crossed a 500-point threshold
      const previousThreshold = Math.floor(previousScore / 500);
      const currentThreshold = Math.floor(game.score / 500);
      const thresholdsCrossed = currentThreshold - previousThreshold;
      
      if (thresholdsCrossed > 0) {
        // Calculate the new speed - make it more dramatic (30% increase)
        const speedMultiplier = 0.7;  // 30% faster
        // Apply the multiplier for each threshold crossed
        let newSpeed = game.fallSpeed;
        for (let i = 0; i < thresholdsCrossed; i++) {
          newSpeed = Math.max(100, Math.floor(newSpeed * speedMultiplier));
        }
        
        console.log(`Score thresholds crossed: ${thresholdsCrossed}`);
        console.log(`Score milestone: ${previousThreshold * 500} -> ${currentThreshold * 500}`);
        console.log(`Increasing speed by 30% per threshold: ${game.fallSpeed}ms -> ${newSpeed}ms`);
        
        game.fallSpeed = newSpeed;
        
        // Restart the fall interval with the new speed if we have a game ID
        if (game.id) {
          this.startFallInterval(game.id);
        }
      }
      
      console.log(`Updated score: ${previousScore} -> ${game.score}, fall speed: ${game.fallSpeed}ms`);
    }
    
    return linesCleared;
  }

  /**
   * Move the current piece horizontally (left or right).
   * Validates player permissions based on control scheme before allowing movement.
   * Only players with movement control can use this function.
   * 
   * @param {string} gameId - The unique identifier of the game
   * @param {string} playerId - The UUID of the player attempting the move
   * @param {string} direction - The direction to move ('left' or 'right')
   * 
   * @returns {Promise<Object|null>} The updated game object, or null if invalid
   * 
   * @throws {Error} If player doesn't have movement control permissions
   * 
   * @example
   * const updatedGame = await gameService.movePiece('game-uuid', 'player-uuid', 'left');
   */
  async movePiece(gameId, playerId, direction) {
    const game = this.games.get(gameId)
    if (!game || game.status !== 'playing') return null

    console.log('Move piece request:', {
      gameId,
      playerId,
      direction,
      game: {
        controlScheme: game.controlScheme,
        originalHostId: game.originalHostId,
        originalGuestId: game.originalGuestId
      }
    })

    // Check if player has movement control based on control scheme
    const hasMovementControl = (game.controlScheme === 'movement' && game.originalHostId === playerId) ||
                             (game.controlScheme === 'rotation' && game.originalGuestId === playerId)

    console.log('Movement control check:', {
      hasMovementControl,
      controlScheme: game.controlScheme,
      isHost: game.originalHostId === playerId,
      isGuest: game.originalGuestId === playerId,
      gameControlScheme: game.controlScheme,
      gameOriginalHostId: game.originalHostId,
      gameOriginalGuestId: game.originalGuestId,
      playerId
    })

    if (!hasMovementControl) {
      throw new Error('You do not have movement control')
    }

    const newX = game.currentPiece.x + (direction === 'left' ? -1 : 1)
    if (this.isValidMove(game.board, { ...game.currentPiece, x: newX })) {
      game.currentPiece.x = newX
    }
    
    return game
  }

  /**
   * Rotate the current piece clockwise by 90 degrees.
   * Validates player permissions based on control scheme before allowing rotation.
   * Only players with rotation control can use this function.
   * 
   * @param {string} gameId - The unique identifier of the game
   * @param {string} playerId - The UUID of the player attempting the rotation
   * 
   * @returns {Promise<Object|null>} The updated game object, or null if invalid
   * 
   * @throws {Error} If player doesn't have rotation control permissions
   * 
   * @example
   * const updatedGame = await gameService.rotatePiece('game-uuid', 'player-uuid');
   */
  async rotatePiece(gameId, playerId) {
    const game = this.games.get(gameId)
    if (!game || game.status !== 'playing') return null

    console.log('Rotate piece request:', {
      gameId,
      playerId,
      game: {
        controlScheme: game.controlScheme,
        originalHostId: game.originalHostId,
        originalGuestId: game.originalGuestId
      }
    })

    // Check if player has rotation control based on control scheme
    const hasRotationControl = (game.controlScheme === 'rotation' && game.originalHostId === playerId) ||
                             (game.controlScheme === 'movement' && game.originalGuestId === playerId)

    console.log('Rotation control check:', {
      hasRotationControl,
      controlScheme: game.controlScheme,
      isHost: game.originalHostId === playerId,
      isGuest: game.originalGuestId === playerId
    })

    if (!hasRotationControl) {
      throw new Error('You do not have rotation control')
    }

    const rotated = this.rotateMatrix(game.currentPiece.shape)
    if (this.isValidMove(game.board, { ...game.currentPiece, shape: rotated })) {
      game.currentPiece.shape = rotated
    }
    
    return game
  }

  /**
   * Instantly drop the current piece to the lowest possible position.
   * Validates player permissions based on control scheme before allowing hard drop.
   * Only players with rotation control can use this function.
   * Automatically locks the piece and spawns the next piece.
   * 
   * @param {string} gameId - The unique identifier of the game
   * @param {string} playerId - The UUID of the player attempting the hard drop
   * 
   * @returns {Promise<Object|null>} The updated game object, or null if invalid
   * 
   * @throws {Error} If player doesn't have rotation control permissions
   * 
   * @example
   * const updatedGame = await gameService.hardDrop('game-uuid', 'player-uuid');
   */
  async hardDrop(gameId, playerId) {
    const game = this.games.get(gameId)
    if (!game || game.status !== 'playing') return null

    console.log('Hard drop request:', {
      gameId,
      playerId,
      game: {
        controlScheme: game.controlScheme,
        originalHostId: game.originalHostId,
        originalGuestId: game.originalGuestId
      }
    })

    // Check if player has rotation control based on control scheme
    const hasRotationControl = (game.controlScheme === 'rotation' && game.originalHostId === playerId) ||
                             (game.controlScheme === 'movement' && game.originalGuestId === playerId)

    console.log('Hard drop control check:', {
      hasRotationControl,
      controlScheme: game.controlScheme,
      isHost: game.originalHostId === playerId,
      isGuest: game.originalGuestId === playerId
    })

    if (!hasRotationControl) {
      throw new Error('You do not have rotation control')
    }

    let newY = game.currentPiece.y
    while (this.isValidMove(game.board, { ...game.currentPiece, y: newY + 1 })) {
      newY++
    }
    
    if (newY > game.currentPiece.y) {
      game.currentPiece.y = newY
      await this.lockPiece(game)
      game.currentPiece = game.nextPiece
      game.nextPiece = this.generatePiece()
      
      // Check for game over
      if (!this.isValidMove(game.board, game.currentPiece)) {
        game.status = 'ended'
        game.end_reason = 'game_over'
        clearInterval(this.fallIntervals.get(gameId))
        this.fallIntervals.delete(gameId)
        await this.saveScoreForGame(game)
        // Immediately update and broadcast the ended state
        await this.updateGameInDatabase(gameId, game)
      }
    }
    
    return game
  }

  /**
   * Create an empty 20x10 Tetris game board.
   * Standard Tetris board dimensions with all cells initialized to null.
   * 
   * @returns {Array<Array<null>>} A 20x10 matrix filled with null values
   * 
   * @example
   * const board = gameService.createEmptyBoard();
   * console.log(board.length); // 20 rows
   * console.log(board[0].length); // 10 columns
   */
  createEmptyBoard() {
    return Array(20).fill().map(() => Array(10).fill(null))
  }

  /**
   * Generate a random Tetris piece (tetromino).
   * Selects from the standard 7 Tetris pieces with their classic colors
   * and positions them at the top center of the board.
   * 
   * @returns {Object} A piece object with shape, color, and initial position
   * @returns {Array<Array<number>>} returns.shape - 2D array representing the piece shape
   * @returns {string} returns.color - Hex color code for the piece
   * @returns {number} returns.x - Initial horizontal position (3 = center)
   * @returns {number} returns.y - Initial vertical position (0 = top)
   * 
   * @example
   * const piece = gameService.generatePiece();
   * // Returns: { shape: [[1,1,1,1]], color: '#00f0f0', x: 3, y: 0 } for I-piece
   */
  generatePiece() {
    const pieces = [
      { shape: [[1, 1, 1, 1]], color: '#00f0f0' },    // I
      { shape: [[1, 1], [1, 1]], color: '#f0f000' }, // O
      { shape: [[1, 1, 1], [0, 1, 0]], color: '#a000f0' }, // T
      { shape: [[1, 1, 1], [1, 0, 0]], color: '#f0a000' }, // L
      { shape: [[1, 1, 1], [0, 0, 1]], color: '#0000f0' },   // J
      { shape: [[1, 1, 0], [0, 1, 1]], color: '#00f000' },  // S
      { shape: [[0, 1, 1], [1, 1, 0]], color: '#f00000' }     // Z
    ]
    
    const piece = pieces[Math.floor(Math.random() * pieces.length)]
    return {
      ...piece,
      x: 3,
      y: 0
    }
  }

  /**
   * Check if a piece can be placed at a specific position on the board.
   * Validates that the piece doesn't collide with existing blocks or board boundaries.
   * 
   * @param {Array<Array<string|null>>} board - The game board matrix
   * @param {Object} piece - The piece to validate
   * @param {Array<Array<number>>} piece.shape - 2D array representing the piece shape
   * @param {number} piece.x - Horizontal position to check
   * @param {number} piece.y - Vertical position to check
   * 
   * @returns {boolean} True if the move is valid, false otherwise
   * 
   * @example
   * const isValid = gameService.isValidMove(board, {
   *   shape: [[1,1,1,1]], 
   *   x: 3, 
   *   y: 5
   * });
   */
  isValidMove(board, piece) {
    if (!piece || !piece.shape) {
      console.error('Invalid piece object:', piece)
      return false
    }

    const { shape, x, y } = piece
    
    for (let i = 0; i < shape.length; i++) {
      for (let j = 0; j < shape[i].length; j++) {
        if (shape[i][j]) {
          const boardX = x + j
          const boardY = y + i
          
          if (
            boardX < 0 || 
            boardX >= 10 || 
            boardY >= 20 ||
            (boardY >= 0 && board[boardY][boardX])
          ) {
            return false
          }
        }
      }
    }
    
    return true
  }

  /**
   * Rotate a 2D matrix 90 degrees clockwise.
   * Used for rotating Tetris pieces. Transforms an m×n matrix into an n×m matrix.
   * 
   * @param {Array<Array<number>>} matrix - The 2D matrix to rotate
   * 
   * @returns {Array<Array<number>>} The rotated matrix
   * 
   * @example
   * const original = [[1,1,1], [0,1,0]]; // T-piece
   * const rotated = gameService.rotateMatrix(original);
   * // Returns: [[0,1], [1,1], [0,1]]
   */
  rotateMatrix(matrix) {
    // For a matrix of size rows × cols, the rotated matrix will be of size cols × rows
    const rows = matrix.length
    const cols = matrix[0].length
    
    // Create a new matrix with swapped dimensions
    const rotated = Array(cols).fill().map(() => Array(rows).fill(0))
    
    // Standard 90-degree clockwise rotation logic
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        rotated[j][rows - 1 - i] = matrix[i][j]
      }
    }
    
    console.log('Original shape:', matrix)
    console.log('Rotated shape:', rotated)
    
    return rotated
  }

  /**
   * Save the final game score to the database.
   * Records the game results including player IDs, final score, and lines cleared.
   * 
   * @param {Object} game - The completed game object
   * @param {string} game.player1Id - UUID of the first player
   * @param {string} game.player2Id - UUID of the second player
   * @param {number} game.score - Final game score
   * @param {number} [game.linesCleared=0] - Total lines cleared during the game
   * @param {string} [game.lobbyId] - Associated lobby ID if applicable
   * 
   * @returns {Promise<boolean>} True if save was successful, false otherwise
   * 
   * @example
   * const success = await gameService.saveScoreForGame(completedGame);
   * if (success) console.log('Score saved successfully');
   */
  async saveScoreForGame(game) {
    const { data, error } = await supabase
      .from('game_scores')
      .insert([{
        user1_id: game.player1Id,
        user2_id: game.player2Id,
        score: game.score,
        lines_cleared: game.linesCleared || 0,
        lobby_id: game.lobbyId
      }]);
    if (error) {
      console.error('Fehler beim Speichern des Scores:', error);
      return false;
    }
    return true;
  }
}

/**
 * Singleton instance of the GameService class.
 * Provides a centralized game management system for the entire application.
 * 
 * @type {GameService}
 * @example
 * import { gameService } from './services/gameService.js';
 * const newGame = gameService.createGame('player1-id', 'player2-id');
 */
export const gameService = new GameService()
