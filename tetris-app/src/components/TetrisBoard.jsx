import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useNavigate } from 'react-router-dom'
import '../styles/TetrisBoard.css'

function TetrisBoard({ gameId, playerId, isPlayer1 }) {
  const [gameState, setGameState] = useState(null)
  const navigate = useNavigate()

  useEffect(() => {
    // Set up Supabase real-time subscription
    const channel = supabase
      .channel(`game_${gameId}`)
      .on('broadcast', { event: 'game_update' }, (payload) => {
        console.log('Received game update:', payload)
        if (payload.payload) {
          setGameState(payload.payload)
        }
      })
      .subscribe((status) => {
        console.log('Subscription status:', status)
      })

    // Fetch initial game state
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

  const handleKeyPress = async (event) => {
    if (!gameState) return

    console.log('Current game state:', gameState)
    console.log('Player ID:', playerId)
    console.log('Original host ID:', gameState.original_host_id)
    console.log('Original guest ID:', gameState.original_guest_id)

    const isOriginalHost = gameState.original_host_id === playerId
    const isOriginalGuest = gameState.original_guest_id === playerId

    console.log('Is original host:', isOriginalHost)
    console.log('Is original guest:', isOriginalGuest)

    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowRight':
        if (isOriginalHost) {
          // Only original host can move left/right
          try {
            console.log('Sending move request:', {
              gameId,
              playerId,
              direction: event.key === 'ArrowLeft' ? 'left' : 'right'
            })
            
            const response = await fetch(`${import.meta.env.VITE_API_URL}/api/games/${gameId}/move`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                playerId,
                direction: event.key === 'ArrowLeft' ? 'left' : 'right'
              }),
            })
            
            const responseText = await response.text()
            console.log('Move response:', responseText)
            
            if (!response.ok) {
              try {
                const errorData = JSON.parse(responseText)
                throw new Error(errorData.error || 'Failed to move piece')
              } catch (parseError) {
                console.error('Error parsing error response:', parseError)
                throw new Error(`Failed to move piece: ${responseText}`)
              }
            }
          } catch (error) {
            console.error('Error moving piece:', error)
          }
        }
        break
      case 'ArrowUp':
        if (isOriginalGuest) {
          // Only original guest can rotate
          try {
            console.log('Sending rotate request:', {
              gameId,
              playerId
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
            
            const responseText = await response.text()
            console.log('Rotate response:', responseText)
            
            if (!response.ok) {
              try {
                const errorData = JSON.parse(responseText)
                throw new Error(errorData.error || 'Failed to rotate piece')
              } catch (parseError) {
                console.error('Error parsing error response:', parseError)
                throw new Error(`Failed to rotate piece: ${responseText}`)
              }
            }
          } catch (error) {
            console.error('Error rotating piece:', error)
          }
        }
        break
      case ' ':
        if (isOriginalGuest) {
          // Only original guest can hard drop
          try {
            console.log('Sending hard drop request:', {
              gameId,
              playerId
            })
            
            const response = await fetch(`${import.meta.env.VITE_API_URL}/api/games/${gameId}/hard-drop`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                playerId
              }),
            })
            
            const responseText = await response.text()
            console.log('Hard drop response:', responseText)
            
            if (!response.ok) {
              try {
                const errorData = JSON.parse(responseText)
                throw new Error(errorData.error || 'Failed to hard drop piece')
              } catch (parseError) {
                console.error('Error parsing error response:', parseError)
                throw new Error(`Failed to hard drop piece: ${responseText}`)
              }
            }
          } catch (error) {
            console.error('Error hard dropping piece:', error)
          }
        }
        break
      default:
        break
    }
  }

  useEffect(() => {
    window.addEventListener('keydown', handleKeyPress)
    return () => window.removeEventListener('keydown', handleKeyPress)
  }, [gameState, playerId])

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

  if (!gameState) return <div className="loading">Loading game...</div>

  console.log('Rendering with game state:', gameState)
  console.log('Player ID:', playerId)
  console.log('Original host ID:', gameState.original_host_id)
  console.log('Original guest ID:', gameState.original_guest_id)

  const isOriginalHost = gameState.original_host_id === playerId
  const isOriginalGuest = gameState.original_guest_id === playerId

  console.log('Is original host:', isOriginalHost)
  console.log('Is original guest:', isOriginalGuest)

  // Render the current piece on the board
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
            {isOriginalHost ? "You control movement (←/→)" : isOriginalGuest ? "You control rotation (↑) and hard drop (Space)" : "You have no controls"}
          </div>
          <button 
            className="button danger"
            onClick={handleLeaveGame}
          >
            Leave Game
          </button>
        </div>
      </div>
    </div>
  )
}

export default TetrisBoard
