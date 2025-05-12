import { v4 as uuidv4 } from 'uuid'

class GameService {
  constructor() {
    this.games = new Map()
  }

  createGame(player1Id, player2Id) {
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
      currentPlayerId: player1Id // Host starts first
    }
    
    this.games.set(gameId, game)
    return game
  }

  createEmptyBoard() {
    return Array(20).fill().map(() => Array(10).fill(0))
  }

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

  movePiece(gameId, playerId, direction) {
    console.log('Moving piece:', { gameId, playerId, direction })
    
    const game = this.games.get(gameId)
    if (!game) {
      console.error('Game not found:', gameId)
      throw new Error('Game not found')
    }

    // Only player 1 can move left/right
    if (game.player1Id !== playerId) {
      console.error('Only player 1 can move pieces')
      throw new Error('Only player 1 can move pieces')
    }

    const piece = game.currentPiece
    const newX = piece.x + (direction === 'left' ? -1 : 1)

    console.log('Current piece:', piece)
    console.log('New position:', { x: newX, y: piece.y })

    if (this.isValidMove(game.board, { ...piece, x: newX })) {
      piece.x = newX
      console.log('Move successful')
    } else {
      console.log('Invalid move')
    }

    return game
  }

  rotatePiece(gameId, playerId) {
    console.log('Rotating piece:', { gameId, playerId })
    
    const game = this.games.get(gameId)
    if (!game) {
      console.error('Game not found:', gameId)
      throw new Error('Game not found')
    }

    // Only player 2 can rotate
    if (game.player2Id !== playerId) {
      console.error('Only player 2 can rotate pieces')
      throw new Error('Only player 2 can rotate pieces')
    }

    const piece = game.currentPiece
    const rotatedShape = this.rotateMatrix(piece.shape)

    console.log('Current piece:', piece)
    console.log('Rotated shape:', rotatedShape)

    if (this.isValidMove(game.board, { ...piece, shape: rotatedShape })) {
      piece.shape = rotatedShape
      console.log('Rotation successful')
    } else {
      console.log('Invalid rotation')
    }

    return game
  }

  isValidMove(board, piece) {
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

  rotateMatrix(matrix) {
    const N = matrix.length
    const rotated = Array(N).fill().map(() => Array(N).fill(0))
    
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N; j++) {
        rotated[j][N - 1 - i] = matrix[i][j]
      }
    }
    
    return rotated
  }
}

export const gameService = new GameService()
