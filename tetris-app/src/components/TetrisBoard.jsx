/**
 * @fileoverview TetrisBoard component for rendering and controlling the game board.
 * Handles real-time game state updates, player input, and game visualization.
 * Manages multiplayer controls based on control schemes and player roles.
 * 
 * @author Adrian, Marco and Shukanand
 * @version 1.0.0
 */

import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useNavigate } from 'react-router-dom'
import '../styles/TetrisBoard.css'
import GameOverModal from './GameOverModal'

/**
 * TetrisBoard component for multiplayer Tetris gameplay.
 * Renders the game board, handles player input, and manages real-time updates.
 * Supports cooperative multiplayer with split control schemes.
 * 
 * @component
 * @param {Object} props - Component props
 * @param {string} props.gameId - Unique identifier for the game session
 * @param {string} props.playerId - UUID of the current player
 * @param {boolean} props.isPlayer1 - Whether this player is the original host
 * @param {string} props.controlScheme - Control scheme ('movement' or 'rotation')
 * 
 * @returns {JSX.Element} The game board with controls and UI
 * 
 * @description
 * Features:
 * - Real-time game state synchronization via Supabase
 * - Keyboard input handling for piece movement and rotation
 * - Split control schemes for cooperative gameplay
 * - Visual board rendering with current and next pieces
 * - Game over detection and modal display
 * - Graceful game leaving and cleanup
 * 
 * @example
 * // Host player with movement controls
 * <TetrisBoard 
 *   gameId="123e4567-e89b-12d3-a456-426614174000"
 *   playerId="456e7890-e89b-12d3-a456-426614174001"
 *   isPlayer1={true}
 *   controlScheme="movement"
 * />
 * 
 * @example
 * // Guest player with rotation controls
 * <TetrisBoard 
 *   gameId="123e4567-e89b-12d3-a456-426614174000"
 *   playerId="789e0123-e89b-12d3-a456-426614174002"
 *   isPlayer1={false}
 *   controlScheme="rotation"
 * />
 */
function TetrisBoard({ gameId, playerId, isPlayer1, controlScheme }) {
  /**
   * Current game state from the backend.
   * @type {[Object|null, Function]}
   */
  const [gameState, setGameState] = useState(null)
  
  /**
   * Navigation hook for routing.
   * @type {Function}
   */
  const navigate = useNavigate()

  /**
   * Set up real-time game state subscription and fetch initial state.
   * Subscribes to game updates via Supabase real-time and fetches initial game data.
   * 
   * @effect
   * @dependency [gameId] - Re-runs when gameId changes
   */
  useEffect(() => {
    // Set up Supabase real-time subscription
    const channel = supabase
      .channel(`game_${gameId}`)
      .on('broadcast', { event: 'game_update' }, (payload) => {
        console.log('Received game update:', payload)
        if (payload.payload) {
          setGameState(payload.payload)
          // If the fall speed has changed, we need to restart the fall interval
          if (payload.payload.fall_speed !== gameState?.fall_speed) {
            console.log('Fall speed changed:', payload.payload.fall_speed)
            // The backend will handle the interval restart
          }
        }
      })
      .subscribe((status) => {
        console.log('Subscription status:', status)
      })

    /**
     * Fetch the initial game state from the API.
     * Called once when the component mounts to get the current game state.
     * 
     * @async
     * @function
     */
    const fetchGameState = async () => {
      try {
        const response = await fetch(`${import.meta.env.VITE_API_URL}/api/games/${gameId}`)
        if (!response.ok) {
          throw new Error('Failed to fetch game state')
        }
        const data = await response.json()
        console.log('Initial game state:', data)
        setGameState(data)
      } catch (error) {
        console.error('Error fetching game state:', error)
      }
    }

    fetchGameState()

    return () => {
      console.log('Cleaning up subscription')
      channel.unsubscribe()
    }
  }, [gameId])

  /**
   * Set up keyboard event listeners for game controls.
   * Handles arrow keys for movement/rotation and spacebar for hard drop.
   * Control permissions are based on the control scheme and player role.
   * 
   * @effect
   * @dependency [gameState, playerId, isPlayer1] - Re-runs when dependencies change
   */
  useEffect(() => {
    /**
     * Handle keyboard input for game controls.
     * Determines control permissions based on control scheme and executes actions.
     * 
     * @async
     * @function
     * @param {KeyboardEvent} event - Keyboard event object
     */
    const handleKeyPress = async (event) => {
      if (!gameState || gameState.status !== 'playing') return

      // Determine which controls to use based on control scheme and player role
      const isMovementPlayer = (gameState.control_scheme === 'movement' && gameState.original_host_id === playerId) ||
                             (gameState.control_scheme === 'rotation' && gameState.original_guest_id === playerId)
      const isRotationPlayer = (gameState.control_scheme === 'rotation' && gameState.original_host_id === playerId) ||
                             (gameState.control_scheme === 'movement' && gameState.original_guest_id === playerId)

      console.log('Control state:', {
        controlScheme: gameState.control_scheme,
        isPlayer1,
        isMovementPlayer,
        isRotationPlayer,
        playerId,
        gameState: {
          originalHostId: gameState.original_host_id,
          originalGuestId: gameState.original_guest_id,
          currentPlayerId: gameState.current_player_id
        }
      })

      switch (event.key) {
        case 'ArrowLeft':
          if (isMovementPlayer) {
            event.preventDefault()
            await movePiece('left')
          }
          break
        case 'ArrowRight':
          if (isMovementPlayer) {
            event.preventDefault()
            await movePiece('right')
          }
          break
        case 'ArrowUp':
          if (isRotationPlayer) {
            event.preventDefault()
            await rotatePiece()
          }
          break
        case ' ':
          if (isRotationPlayer) {
            event.preventDefault()
            await hardDrop()
          }
          break
        default:
          break
      }
    }

    window.addEventListener('keydown', handleKeyPress)
    return () => window.removeEventListener('keydown', handleKeyPress)
  }, [gameState, playerId, isPlayer1])

  /**
   * Handle leaving the game gracefully.
   * Sends an end game request to the backend and navigates back to the lobby browser.
   * 
   * @async
   * @function
   * 
   * @throws {Error} When the API request fails
   * 
   * @example
   * await handleLeaveGame();
   * // Game is ended and user is redirected to /game
   */
  const handleLeaveGame = async () => {
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/games/${gameId}/end`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          playerId
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to leave game')
      }

      // Navigate back to the game page
      navigate('/game')
    } catch (error) {
      console.error('Error leaving game:', error)
      alert(error.message)
    }
  }

  /**
   * Move the current piece horizontally.
   * Sends a move request to the backend with the specified direction.
   * 
   * @async
   * @function
   * @param {string} direction - Direction to move ('left' or 'right')
   * 
   * @throws {Error} When the API request fails
   * 
   * @example
   * await movePiece('left');
   * // Piece moves left if valid
   */
  const movePiece = async (direction) => {
    try {
      console.log('Attempting to move piece:', {
        direction,
        playerId,
        isPlayer1,
        controlScheme,
        gameState: {
          originalHostId: gameState.original_host_id,
          originalGuestId: gameState.original_guest_id,
          currentPlayerId: gameState.current_player_id
        }
      })

      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/games/${gameId}/move`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          playerId,
          direction
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to move piece')
      }
    } catch (error) {
      console.error('Error moving piece:', error)
    }
  }

  /**
   * Rotate the current piece clockwise.
   * Sends a rotation request to the backend.
   * 
   * @async
   * @function
   * 
   * @throws {Error} When the API request fails
   * 
   * @example
   * await rotatePiece();
   * // Piece rotates clockwise if valid
   */
  const rotatePiece = async () => {
    try {
      console.log('Attempting to rotate piece:', {
        playerId,
        isPlayer1,
        controlScheme,
        gameState: {
          originalHostId: gameState.original_host_id,
          originalGuestId: gameState.original_guest_id,
          currentPlayerId: gameState.current_player_id
        }
      })

      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/games/${gameId}/rotate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          playerId
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to rotate piece')
      }
    } catch (error) {
      console.error('Error rotating piece:', error)
    }
  }

  /**
   * Instantly drop the current piece to the bottom.
   * Sends a hard drop request to the backend.
   * 
   * @async
   * @function
   * 
   * @throws {Error} When the API request fails
   * 
   * @example
   * await hardDrop();
   * // Piece drops to the bottom instantly
   */
  const hardDrop = async () => {
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/games/${gameId}/hard-drop`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          playerId
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to hard drop piece')
      }
    } catch (error) {
      console.error('Error hard dropping piece:', error)
    }
  }

  /**
   * Set up browser beforeunload event handling.
   * Attempts to gracefully end the game when the user closes the browser.
   * 
   * @effect
   * @dependency [gameState] - Re-runs when gameState changes
   */
  useEffect(() => {
    /**
     * Handle browser close/refresh events.
     * Shows confirmation dialog and attempts to end the game gracefully.
     * 
     * @async
     * @function
     * @param {BeforeUnloadEvent} e - Browser beforeunload event
     */
    const handleBeforeUnload = async (e) => {
      // If game is active, show confirmation dialog
      if (gameState && gameState.status === 'playing') {
        e.preventDefault();
        e.returnValue = '';
        
        // Try to end the game gracefully
        try {
          await handleLeaveGame();
        } catch (error) {
          console.error('Error handling browser close:', error);
        }
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [gameState]);

  // Show loading state while game state is being fetched
  if (!gameState) return <div className="loading">Loading game...</div>

  console.log('Rendering with game state:', gameState)
  console.log('Player ID:', playerId)
  console.log('Original host ID:', gameState.original_host_id)
  console.log('Original guest ID:', gameState.original_guest_id)

  const isOriginalHost = gameState.original_host_id === playerId
  const isOriginalGuest = gameState.original_guest_id === playerId

  console.log('Is original host:', isOriginalHost)
  console.log('Is original guest:', isOriginalGuest)

  /**
   * Render the game board with the current piece overlaid.
   * Creates a visual representation of the board state including the active piece.
   * 
   * @function
   * @returns {Array<Array<string|null>>} 2D array representing the board with colors
   * 
   * @example
   * const boardWithPiece = renderBoard();
   * // Returns board array with current piece rendered on top
   */
  const renderBoard = () => {
    const board = JSON.parse(JSON.stringify(gameState.board))
    const currentPiece = gameState.current_piece

    // Add the current piece to the board
    if (currentPiece) {
      const { shape, x, y } = currentPiece
      
      shape.forEach((row, i) => {
        row.forEach((cell, j) => {
          if (cell) {
            const boardY = y + i
            const boardX = x + j
            if (boardY >= 0 && boardY < board.length && boardX >= 0 && boardX < board[0].length) {
              board[boardY][boardX] = currentPiece.color
            }
          }
        })
      })
    }

    return board
  }

  const isGameOver = gameState && gameState.status === 'ended'

  /**
   * Handle returning to the lobby browser.
   * Navigates the user back to the main game page.
   * 
   * @function
   */
  const handleReturnToLobbyBrowser = () => {
    navigate('/game')
  }

  return (
    <div className="tetris-board">
      <div className="game-board-container">
        <div className="board">
          {renderBoard().map((row, y) => (
            <div key={y} className="row">
              {row.map((cell, x) => (
                <div
                  key={`${x}-${y}`}
                  className={`cell ${cell ? 'filled' : ''}`}
                  style={{
                    backgroundColor: cell || 'transparent'
                  }}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="game-sidebar">
        <div className="next-piece">
          <h3>Next Piece</h3>
          <div className="next-piece-display">
            {gameState.next_piece && (
              <div className="next-piece-grid">
                {gameState.next_piece.shape.map((row, y) => (
                  <div key={y} className="next-piece-row">
                    {row.map((cell, x) => (
                      <div
                        key={`${x}-${y}`}
                        className={`next-piece-cell ${cell ? 'filled' : ''}`}
                        style={{
                          backgroundColor: cell ? gameState.next_piece.color : 'transparent'
                        }}
                      />
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="game-info">
          <div className="score">Score: {gameState.score}</div>
          <div className="player-info">
            {(() => {
              if (!gameState) return null;
              const isHost = gameState.original_host_id === playerId;
              const isGuest = gameState.original_guest_id === playerId;
              if (isHost) {
                return gameState.control_scheme === 'movement'
                  ? "You control movement (←/→)"
                  : "You control rotation (↑) and hard drop (Space)";
              }
              if (isGuest) {
                return gameState.control_scheme === 'movement'
                  ? "You control rotation (↑) and hard drop (Space)"
                  : "You control movement (←/→)";
              }
              return null;
            })()}
          </div>
          <button 
            className="button danger"
            onClick={handleLeaveGame}
          >
            Leave Game
          </button>
        </div>
      </div>
      {isGameOver && (
        <GameOverModal
          score={gameState.score}
          onReturn={handleReturnToLobbyBrowser}
          reason={gameState.end_reason}
        />
      )}
    </div>
  )
}

export default TetrisBoard
