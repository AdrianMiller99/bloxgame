import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import '../styles/TetrisBoard.css'

function TetrisBoard({ gameId, playerId, isPlayer1 }) {
  const [gameState, setGameState] = useState(null)

  useEffect(() => {
    // Set up Supabase real-time subscription
    const channel = supabase
      .channel(`game_${gameId}`)
      .on('broadcast', { event: 'game_update' }, (payload) => {
        console.log('Received game update:', payload)
        setGameState(payload.payload)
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
    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowRight':
        if (isPlayer1) {
          // Only player 1 can move left/right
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
        if (!isPlayer1) {
          // Only player 2 can rotate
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
        if (!isPlayer1) {
          // Only player 2 can hard drop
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
  }, [isPlayer1])

  if (!gameState) return <div className="loading">Loading game...</div>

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
      <div className="game-info">
        <div className="score">Score: {gameState.score}</div>
        <div className="player-info">
          {isPlayer1 ? "You control movement (←/→)" : "You control rotation (↑)"}
        </div>
      </div>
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
    </div>
  )
}

export default TetrisBoard
