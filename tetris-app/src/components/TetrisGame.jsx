import { useState, useEffect, useCallback } from 'react'
import PropTypes from 'prop-types'
import '../styles/TetrisGame.css'
import '../styles/layout.css'
import {supabase} from "../lib/supabase.js";

// Tetris piece shapes
const TETROMINOS = {
  I: {
    shape: [
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [0, 0, 0, 0],
      [0, 0, 0, 0]
    ],
    color: '#00f0f0'
  },
  J: {
    shape: [
      [0, 0, 0],
      [2, 2, 2],
      [0, 0, 2]
    ],
    color: '#0000f0'
  },
  L: {
    shape: [
      [0, 0, 0],
      [3, 3, 3],
      [3, 0, 0]
    ],
    color: '#f0a000'
  },
  O: {
    shape: [
      [4, 4],
      [4, 4]
    ],
    color: '#f0f000'
  },
  S: {
    shape: [
      [0, 0, 0],
      [0, 5, 5],
      [5, 5, 0]
    ],
    color: '#00f000'
  },
  T: {
    shape: [
      [0, 0, 0],
      [6, 6, 6],
      [0, 6, 0]
    ],
    color: '#a000f0'
  },
  Z: {
    shape: [
      [0, 0, 0],
      [7, 7, 0],
      [0, 7, 7]
    ],
    color: '#f00000'
  }
}

// Create an empty board
const createBoard = () => {
  return Array.from(Array(20), () => Array(10).fill(0))
}

// Random tetromino generator
const randomTetromino = () => {
  const shapes = Object.keys(TETROMINOS)
  const randShape = shapes[Math.floor(Math.random() * shapes.length)]
  return TETROMINOS[randShape]
}

function TetrisGame({ onExit, user, lobbyId }) {
  const [board, setBoard] = useState(createBoard())
  const [currentPiece, setCurrentPiece] = useState(null)
  const [position, setPosition] = useState({ x: 0, y: 0 })
  const [gameOver, setGameOver] = useState(false)
  const [score, setScore] = useState(0)
  const [dropTime, setDropTime] = useState(1000)
  const [gameActive, setGameActive] = useState(true)
  const [clearedLines, setClearedLines] = useState(0)
  
  // Initialize game
  useEffect(() => {
    resetGame()
  }, [])
  
  const resetGame = () => {
    setBoard(createBoard())
    const newPiece = randomTetromino()
    setCurrentPiece(newPiece)
    setPosition({ x: 4, y: 0 })
    setGameOver(false)
    setScore(0)
    setDropTime(1000)
    setGameActive(true)
  }
  
  // Check for collisions
  const checkCollision = useCallback((piece, pos, board) => {
    for (let y = 0; y < piece.shape.length; y++) {
      for (let x = 0; x < piece.shape[y].length; x++) {
        // Check if piece cell exists and is not empty
        if (piece.shape[y][x] !== 0) {
          // Check if the move is within the game boundaries
          if (
            !board[y + pos.y] ||
            !board[y + pos.y][x + pos.x] === undefined ||
            // Check the cell we're moving to isn't set to clear
            board[y + pos.y][x + pos.x] !== 0
          ) {
            return true
          }
        }
      }
    }
    return false
  }, [])
  
  // Rotate a piece
  const rotate = (piece) => {
    // Transpose matrix
    const rotated = piece.shape.map((_, index) => 
      piece.shape.map(row => row[index])
    )
    // Reverse each row to get a rotated matrix
    return {
      ...piece,
      shape: rotated.map(row => row.reverse())
    }
  }
  
  // Move piece left or right
  const movePiece = (dir) => {
    if (!gameActive || gameOver) return
    
    const newPos = { ...position, x: position.x + dir }
    if (!checkCollision(currentPiece, newPos, board)) {
      setPosition(newPos)
    }
  }
  
  // Rotate the piece
  const rotatePiece = () => {
    if (!gameActive || gameOver) return
    
    const rotatedPiece = rotate(currentPiece)
    if (!checkCollision(rotatedPiece, position, board)) {
      setCurrentPiece(rotatedPiece)
    }
  }
  
  // Drop the piece one row
  const dropPiece = () => {
    if (!gameActive || gameOver) return
    
    const newPos = { ...position, y: position.y + 1 }
    if (!checkCollision(currentPiece, newPos, board)) {
      setPosition(newPos)
    } else {
      // If collision, merge piece with board
      mergePieceWithBoard()
    }
  }
  
  // Hard drop
  const hardDropPiece = () => {
    if (!gameActive || gameOver) return
    
    let newPos = { ...position }
    while (!checkCollision(currentPiece, { ...newPos, y: newPos.y + 1 }, board)) {
      newPos.y += 1
    }
    setPosition(newPos)
    mergePieceWithBoard()
  }
  
  // Merge the piece with the board when it lands
  const mergePieceWithBoard = () => {
    const newBoard = [...board]
    
    currentPiece.shape.forEach((row, y) => {
      row.forEach((value, x) => {
        if (value !== 0) {
          newBoard[y + position.y][x + position.x] = value
        }
      })
    })
    
    // Check for completed rows
    const completedRows = newBoard.reduce((acc, row, index) => {
      if (row.every(cell => cell !== 0)) {
        acc.push(index)
      }
      return acc
    }, [])
    
    // Clear completed rows and add new rows at the top
    if (completedRows.length > 0) {
      let updatedBoard = newBoard.filter((_, index) => !completedRows.includes(index))
      const newRows = Array.from(Array(completedRows.length), () => Array(10).fill(0))
      updatedBoard = [...newRows, ...updatedBoard]
      
      // Update score
      const pointsScored = completedRows.length * 100
      setScore(prevScore => prevScore + pointsScored)
      setClearedLines(prevLines => prevLines + completedRows.length)
      setBoard(updatedBoard)
    } else {
      setBoard(newBoard)
    }
    
    // Generate a new piece
    const newPiece = randomTetromino()
    setCurrentPiece(newPiece)
    setPosition({ x: 4, y: 0 })
    
    // Check if game over
    if (checkCollision(newPiece, { x: 4, y: 0 }, newBoard)) {
      setGameOver(true)
      setGameActive(false)
      saveScore()
    }
  }

  // Save score to the database
  const saveScore = async () => {
    if (user) {
      const { error } = await supabase
          .from('game_scores')
          .insert([
            {
              score: score,
              user1_id: user.id,
              user2_id: user.id, //  temporary the same as user 1
              lines_cleared: clearedLines, // Add the actual lines cleared if available
              lobby_id: lobbyId
            }
          ])
      if (error) {
        console.error('Error saving score:', error)
      }
    }
  }
  
  // Handle key events
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (!gameActive) return
      
      switch(e.keyCode) {
        case 37: // Left arrow
          movePiece(-1)
          break
        case 39: // Right arrow
          movePiece(1)
          break
        case 40: // Down arrow
          dropPiece()
          break
        case 38: // Up arrow
          rotatePiece()
          break
        default:
          break
      }
    }
    
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [gameActive, gameOver, currentPiece, position, board])
  
  // Auto drop piece
  useEffect(() => {
    let dropInterval
    
    if (gameActive && !gameOver) {
      dropInterval = setInterval(() => {
        dropPiece()
      }, dropTime)
    }
    
    return () => {
      clearInterval(dropInterval)
    }
  }, [gameActive, gameOver, dropPiece, dropTime])
  
  // Render the game board with current piece
  const renderBoard = () => {
    // Create a copy of the board
    const display = board.map(row => [...row])
    
    // Add the current piece to the display
    if (currentPiece) {
      currentPiece.shape.forEach((row, y) => {
        row.forEach((value, x) => {
          if (value !== 0) {
            display[y + position.y] && 
            display[y + position.y][x + position.x] !== undefined && 
            (display[y + position.y][x + position.x] = value)
          }
        })
      })
    }
    
    return display
  }
  
  return (
    <div className="tetris-container">
      <div className="tetris-header">
        <h1>Tetris</h1>
        <div className="game-info">
          <h5>Score: {score}</h5>
          {gameOver && <h5 className="game-over">Game Over!</h5>}
        </div>
      </div>
      
      <div className="tetris-game-area">
        <div className="tetris-board">
          {renderBoard().map((row, rowIndex) => (
            <div key={rowIndex} className="row">
              {row.map((cell, cellIndex) => (
                <div
                  key={cellIndex}
                  className={`cell ${cell !== 0 ? 'filled' : ''}`}
                  style={{ backgroundColor: cell !== 0 ? TETROMINOS[Object.keys(TETROMINOS)[cell - 1]].color : 'transparent' }}
                />
              ))}
            </div>
          ))}
        </div>

        <div className="tetris-side-panel">
          <div className="game-controls">
            {gameOver ? (
              <button className="button primary" onClick={resetGame}>
                Play Again
              </button>
            ) : (
              <button className="button secondary" onClick={() => setGameActive(!gameActive)}>
                {gameActive ? 'Pause' : 'Resume'}
              </button>
            )}
            <button className="button secondary" onClick={onExit}>
              Exit Game
            </button>
          </div>
          
          <div className="controls-guide">
            <h3>Controls</h3>
            <h6>Arrow Left/Right: Move</h6>
            <h6>Arrow Up: Rotate</h6>
            <h6>Arrow Down: Speed Up</h6>
          </div>
        </div>
      </div>
    </div>
  )
}

TetrisGame.propTypes = {
  onExit: PropTypes.func.isRequired,
  user: PropTypes.object.isRequired,
  lobbyId: PropTypes.string
}

export default TetrisGame 