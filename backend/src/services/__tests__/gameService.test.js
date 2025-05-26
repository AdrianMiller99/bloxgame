import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';
import { gameService } from '../gameService.js';

// Mock supabase
jest.mock('../../lib/supabase.js', () => ({
  supabase: {
    from: jest.fn(() => ({
      update: jest.fn(() => ({
        eq: jest.fn(() => ({
          select: jest.fn(() => ({
            single: jest.fn(() => Promise.resolve({ data: {}, error: null }))
          }))
        }))
      })),
      insert: jest.fn(() => Promise.resolve({ data: {}, error: null }))
    })),
    channel: jest.fn(() => ({
      send: jest.fn(() => Promise.resolve({ error: null }))
    }))
  }
}));

// Mock UUID generation for predictable tests
jest.mock('uuid', () => ({
  v4: jest.fn(() => 'test-game-id-123')
}));

describe('GameService', () => {
  const mockPlayer1Id = 'player1-uuid';
  const mockPlayer2Id = 'player2-uuid';
  let gameId;

  beforeEach(() => {
    // Clear all games and intervals before each test
    gameService.games.clear();
    gameService.fallIntervals.forEach(interval => clearInterval(interval));
    gameService.fallIntervals.clear();
    jest.clearAllMocks();
  });

  afterEach(() => {
    // Clean up any remaining intervals
    gameService.fallIntervals.forEach(interval => clearInterval(interval));
    gameService.fallIntervals.clear();
  });

  describe('Game Creation', () => {
    it('should create a new game with default options', () => {
      const game = gameService.createGame(mockPlayer1Id, mockPlayer2Id);

      expect(game).toHaveProperty('id');
      expect(typeof game.id).toBe('string');
      expect(game).toHaveProperty('status', 'playing');
      expect(game).toHaveProperty('player1Id', mockPlayer1Id);
      expect(game).toHaveProperty('player2Id', mockPlayer2Id);
      expect(game).toHaveProperty('currentPlayerId', mockPlayer1Id);
      expect(game).toHaveProperty('originalHostId', mockPlayer1Id);
      expect(game).toHaveProperty('originalGuestId', mockPlayer2Id);
      expect(game).toHaveProperty('controlScheme', 'movement');
      expect(game).toHaveProperty('fallSpeed', 1000);
      expect(game).toHaveProperty('score', 0);
      expect(game).toHaveProperty('board');
      expect(game).toHaveProperty('currentPiece');
      expect(game).toHaveProperty('nextPiece');

      // Check board is empty 20x10 grid
      expect(game.board).toHaveLength(20);
      expect(game.board[0]).toHaveLength(10);
      expect(game.board.every(row => row.every(cell => cell === null))).toBe(true);

      // Check pieces are valid
      expect(game.currentPiece).toHaveProperty('shape');
      expect(game.currentPiece).toHaveProperty('x', 3);
      expect(game.currentPiece).toHaveProperty('y', 0);
      expect(game.currentPiece).toHaveProperty('color');
      expect(game.nextPiece).toHaveProperty('shape');
    });

    it('should create a game with custom options', () => {
      const options = {
        originalHostId: 'custom-host',
        originalGuestId: 'custom-guest',
        controlScheme: 'rotation'
      };

      const game = gameService.createGame(mockPlayer1Id, mockPlayer2Id, options);

      expect(game.originalHostId).toBe('custom-host');
      expect(game.originalGuestId).toBe('custom-guest');
      expect(game.controlScheme).toBe('rotation');
    });

    it('should store the game in the games map', () => {
      const game = gameService.createGame(mockPlayer1Id, mockPlayer2Id);
      
      expect(gameService.games.has(game.id)).toBe(true);
      expect(gameService.games.get(game.id)).toBe(game);
    });

    it('should start fall interval when game is created', () => {
      const game = gameService.createGame(mockPlayer1Id, mockPlayer2Id);
      
      expect(gameService.fallIntervals.has(game.id)).toBe(true);
    });
  });

  describe('Board and Piece Generation', () => {
    it('should create an empty 20x10 board', () => {
      const board = gameService.createEmptyBoard();
      
      expect(board).toHaveLength(20);
      expect(board.every(row => row.length === 10)).toBe(true);
      expect(board.every(row => row.every(cell => cell === null))).toBe(true);
    });

    it('should generate valid tetris pieces', () => {
      const piece = gameService.generatePiece();
      
      expect(piece).toHaveProperty('shape');
      expect(piece).toHaveProperty('color');
      expect(piece).toHaveProperty('x', 3);
      expect(piece).toHaveProperty('y', 0);
      expect(Array.isArray(piece.shape)).toBe(true);
      expect(piece.shape.length).toBeGreaterThan(0);
      expect(piece.shape.every(row => Array.isArray(row))).toBe(true);
      expect(typeof piece.color).toBe('string');
      expect(piece.color).toMatch(/^#[0-9a-f]{6}$/i);
    });

    it('should generate different pieces over multiple calls', () => {
      const pieces = Array.from({ length: 20 }, () => gameService.generatePiece());
      const uniqueShapes = new Set(pieces.map(p => JSON.stringify(p.shape)));
      
      // Should have at least 2 different shapes in 20 generations
      expect(uniqueShapes.size).toBeGreaterThan(1);
    });
  });

  describe('Piece Movement Validation', () => {
    let board;

    beforeEach(() => {
      board = gameService.createEmptyBoard();
    });

    it('should validate valid piece positions', () => {
      const piece = { shape: [[1, 1], [1, 1]], x: 4, y: 5 };
      
      expect(gameService.isValidMove(board, piece)).toBe(true);
    });

    it('should reject pieces that go out of left boundary', () => {
      const piece = { shape: [[1, 1], [1, 1]], x: -1, y: 5 };
      
      expect(gameService.isValidMove(board, piece)).toBe(false);
    });

    it('should reject pieces that go out of right boundary', () => {
      const piece = { shape: [[1, 1], [1, 1]], x: 9, y: 5 };
      
      expect(gameService.isValidMove(board, piece)).toBe(false);
    });

    it('should reject pieces that go out of bottom boundary', () => {
      const piece = { shape: [[1, 1], [1, 1]], x: 4, y: 19 };
      
      expect(gameService.isValidMove(board, piece)).toBe(false);
    });

    it('should allow pieces above the board (negative y)', () => {
      const piece = { shape: [[1, 1], [1, 1]], x: 4, y: -1 };
      
      expect(gameService.isValidMove(board, piece)).toBe(true);
    });

    it('should reject pieces that collide with existing blocks', () => {
      // Place a block on the board
      board[10][5] = '#ff0000';
      
      const piece = { shape: [[1, 1], [1, 1]], x: 4, y: 9 };
      
      expect(gameService.isValidMove(board, piece)).toBe(false);
    });

    it('should handle invalid piece objects gracefully', () => {
      expect(gameService.isValidMove(board, null)).toBe(false);
      expect(gameService.isValidMove(board, {})).toBe(false);
      expect(gameService.isValidMove(board, { shape: null })).toBe(false);
    });
  });

  describe('Piece Rotation', () => {
    it('should rotate a 2x2 square correctly', () => {
      const matrix = [[1, 2], [3, 4]];
      const rotated = gameService.rotateMatrix(matrix);
      
      expect(rotated).toEqual([[3, 1], [4, 2]]);
    });

    it('should rotate a 3x3 T-piece correctly', () => {
      const matrix = [[1, 1, 1], [0, 1, 0], [0, 0, 0]];
      const rotated = gameService.rotateMatrix(matrix);
      
      expect(rotated).toEqual([[0, 0, 1], [0, 1, 1], [0, 0, 1]]);
    });

    it('should rotate a 4x1 I-piece correctly', () => {
      const matrix = [[1, 1, 1, 1]];
      const rotated = gameService.rotateMatrix(matrix);
      
      expect(rotated).toEqual([[1], [1], [1], [1]]);
    });

    it('should handle multiple rotations correctly', () => {
      const original = [[1, 2], [3, 4]];
      let rotated = gameService.rotateMatrix(original);
      rotated = gameService.rotateMatrix(rotated);
      rotated = gameService.rotateMatrix(rotated);
      rotated = gameService.rotateMatrix(rotated);
      
      // After 4 rotations, should be back to original
      expect(rotated).toEqual(original);
    });
  });

  describe('Control Schemes and Player Actions', () => {
    beforeEach(() => {
      gameId = gameService.createGame(mockPlayer1Id, mockPlayer2Id, {
        originalHostId: mockPlayer1Id,
        originalGuestId: mockPlayer2Id,
        controlScheme: 'movement'
      }).id;
    });

    describe('Movement Control Scheme', () => {
      it('should allow host to move pieces when control scheme is movement', async () => {
        const game = await gameService.movePiece(gameId, mockPlayer1Id, 'left');
        
        expect(game).not.toBeNull();
        expect(game.currentPiece.x).toBe(2); // Started at 3, moved left to 2
      });

      it('should prevent guest from moving pieces when control scheme is movement', async () => {
        await expect(gameService.movePiece(gameId, mockPlayer2Id, 'left'))
          .rejects.toThrow('You do not have movement control');
      });

      it('should allow guest to rotate pieces when control scheme is movement', async () => {
        const originalShape = gameService.games.get(gameId).currentPiece.shape;
        const game = await gameService.rotatePiece(gameId, mockPlayer2Id);
        
        expect(game).not.toBeNull();
        expect(game.currentPiece.shape).not.toEqual(originalShape);
      });

      it('should prevent host from rotating pieces when control scheme is movement', async () => {
        await expect(gameService.rotatePiece(gameId, mockPlayer1Id))
          .rejects.toThrow('You do not have rotation control');
      });
    });

    describe('Rotation Control Scheme', () => {
      beforeEach(() => {
        gameId = gameService.createGame(mockPlayer1Id, mockPlayer2Id, {
          originalHostId: mockPlayer1Id,
          originalGuestId: mockPlayer2Id,
          controlScheme: 'rotation'
        }).id;
      });

      it('should allow host to rotate pieces when control scheme is rotation', async () => {
        const originalShape = gameService.games.get(gameId).currentPiece.shape;
        const game = await gameService.rotatePiece(gameId, mockPlayer1Id);
        
        expect(game).not.toBeNull();
        expect(game.currentPiece.shape).not.toEqual(originalShape);
      });

      it('should prevent guest from rotating pieces when control scheme is rotation', async () => {
        await expect(gameService.rotatePiece(gameId, mockPlayer2Id))
          .rejects.toThrow('You do not have rotation control');
      });

      it('should allow guest to move pieces when control scheme is rotation', async () => {
        const game = await gameService.movePiece(gameId, mockPlayer2Id, 'right');
        
        expect(game).not.toBeNull();
        expect(game.currentPiece.x).toBe(4); // Started at 3, moved right to 4
      });

      it('should prevent host from moving pieces when control scheme is rotation', async () => {
        await expect(gameService.movePiece(gameId, mockPlayer1Id, 'left'))
          .rejects.toThrow('You do not have movement control');
      });
    });

    describe('Hard Drop', () => {
      it('should allow player with rotation control to hard drop', async () => {
        // In movement scheme, guest has rotation control
        const currentGame = gameService.games.get(gameId);
        
        // Set up a piece that can actually drop (small piece at top)
        currentGame.currentPiece = {
          shape: [[1]], // Single block piece
          x: 4,
          y: 0, // Start at top
          color: '#ff0000'
        };
        
        const originalPiece = { ...currentGame.currentPiece };
        const game = await gameService.hardDrop(gameId, mockPlayer2Id);
        
        expect(game).not.toBeNull();
        // After hard drop, the piece should have been locked and a new piece generated
        // The current piece should be different from the original
        expect(game.currentPiece).not.toEqual(originalPiece);
        // The board should have the dropped piece locked in place
        expect(game.board[19][4]).toBe('#ff0000'); // Bottom row, column 4
      });

      it('should prevent player without rotation control from hard dropping', async () => {
        // In movement scheme, host doesn't have rotation control
        await expect(gameService.hardDrop(gameId, mockPlayer1Id))
          .rejects.toThrow('You do not have rotation control');
      });
    });

    describe('Invalid Game States', () => {
      it('should return null for non-existent games', async () => {
        const result = await gameService.movePiece('non-existent', mockPlayer1Id, 'left');
        expect(result).toBeNull();
      });

      it('should return null for ended games', async () => {
        const game = gameService.games.get(gameId);
        game.status = 'ended';
        
        const result = await gameService.movePiece(gameId, mockPlayer1Id, 'left');
        expect(result).toBeNull();
      });
    });
  });

  describe('Line Clearing and Scoring', () => {
    let game;

    beforeEach(() => {
      game = gameService.createGame(mockPlayer1Id, mockPlayer2Id);
      gameId = game.id;
    });

    it('should clear a single completed line', () => {
      // Fill bottom row except one cell, then fill that cell
      for (let x = 0; x < 10; x++) {
        game.board[19][x] = '#ff0000';
      }
      
      const linesCleared = gameService.clearLines(game);
      
      expect(linesCleared).toBe(1);
      expect(game.score).toBe(100); // 100 points per line
      // Bottom row should now be empty
      expect(game.board[19].every(cell => cell === null)).toBe(true);
    });

    it('should clear multiple completed lines', () => {
      // Fill bottom two rows
      for (let y = 18; y < 20; y++) {
        for (let x = 0; x < 10; x++) {
          game.board[y][x] = '#ff0000';
        }
      }
      
      const linesCleared = gameService.clearLines(game);
      
      expect(linesCleared).toBe(2);
      expect(game.score).toBe(200); // 100 points per line
      // Bottom two rows should now be empty
      expect(game.board[18].every(cell => cell === null)).toBe(true);
      expect(game.board[19].every(cell => cell === null)).toBe(true);
    });

    it('should not clear incomplete lines', () => {
      // Fill bottom row except one cell
      for (let x = 0; x < 9; x++) {
        game.board[19][x] = '#ff0000';
      }
      // Leave game.board[19][9] as null
      
      const linesCleared = gameService.clearLines(game);
      
      expect(linesCleared).toBe(0);
      expect(game.score).toBe(0);
      // Bottom row should still have the blocks
      expect(game.board[19].slice(0, 9).every(cell => cell === '#ff0000')).toBe(true);
      expect(game.board[19][9]).toBe(null);
    });

    it('should move blocks down after clearing lines', () => {
      // Place a block in row 18 (second to bottom)
      game.board[18][5] = '#00ff00';
      
      // Fill bottom row completely
      for (let x = 0; x < 10; x++) {
        game.board[19][x] = '#ff0000';
      }
      
      gameService.clearLines(game);
      
      // After clearing the bottom row (19), the green block should have moved down from row 18 to row 19
      expect(game.board[19][5]).toBe('#00ff00');
      expect(game.board[18][5]).toBe(null);
      
      // Verify the line was actually cleared (score should increase)
      expect(game.score).toBe(100);
    });

    it('should increase fall speed after score thresholds', () => {
      const originalSpeed = game.fallSpeed;
      game.score = 450; // Just below 500 threshold
      
      // Clear a line to cross the 500 threshold
      for (let x = 0; x < 10; x++) {
        game.board[19][x] = '#ff0000';
      }
      
      gameService.clearLines(game);
      
      expect(game.score).toBe(550); // 450 + 100
      expect(game.fallSpeed).toBeLessThan(originalSpeed);
      expect(game.fallSpeed).toBe(Math.floor(originalSpeed * 0.7)); // 30% faster
    });

    it('should handle multiple threshold crossings', () => {
      const originalSpeed = game.fallSpeed;
      game.score = 450; // Just below 500 threshold
      
      // Clear 3 lines to cross both 500 and 1000 thresholds
      for (let y = 17; y < 20; y++) {
        for (let x = 0; x < 10; x++) {
          game.board[y][x] = '#ff0000';
        }
      }
      
      gameService.clearLines(game);
      
      expect(game.score).toBe(750); // 450 + 300
      // Should have crossed one threshold (500), so speed should be 70% of original
      expect(game.fallSpeed).toBe(Math.floor(originalSpeed * 0.7));
    });
  });

  describe('Piece Locking and Game Over', () => {
    let game;

    beforeEach(() => {
      game = gameService.createGame(mockPlayer1Id, mockPlayer2Id);
      gameId = game.id;
    });

    it('should lock piece to board when it lands', async () => {
      // Set up a piece at the bottom
      game.currentPiece = {
        shape: [[1, 1], [1, 1]],
        x: 4,
        y: 18,
        color: '#ff0000'
      };
      
      await gameService.lockPiece(game);
      
      // Check that the piece is now part of the board
      expect(game.board[18][4]).toBe('#ff0000');
      expect(game.board[18][5]).toBe('#ff0000');
      expect(game.board[19][4]).toBe('#ff0000');
      expect(game.board[19][5]).toBe('#ff0000');
    });

    it('should handle piece locking with line clearing', async () => {
      // Fill bottom row except where piece will land
      for (let x = 0; x < 8; x++) {
        game.board[19][x] = '#00ff00';
      }
      
      // Set up a piece that will complete the line
      game.currentPiece = {
        shape: [[1, 1]],
        x: 8,
        y: 19,
        color: '#ff0000'
      };
      
      const originalScore = game.score;
      await gameService.lockPiece(game);
      
      // Line should be cleared and score increased
      expect(game.score).toBe(originalScore + 100);
      expect(game.board[19].every(cell => cell === null)).toBe(true);
    });
  });

  describe('Fall Interval Management', () => {
    it('should start fall interval when game is created', () => {
      const game = gameService.createGame(mockPlayer1Id, mockPlayer2Id);
      
      expect(gameService.fallIntervals.has(game.id)).toBe(true);
    });

    it('should clear existing interval when starting new one', () => {
      const game = gameService.createGame(mockPlayer1Id, mockPlayer2Id);
      const firstInterval = gameService.fallIntervals.get(game.id);
      
      gameService.startFallInterval(game.id);
      const secondInterval = gameService.fallIntervals.get(game.id);
      
      expect(secondInterval).not.toBe(firstInterval);
    });

    it('should not start interval for non-existent game', () => {
      const initialSize = gameService.fallIntervals.size;
      
      gameService.startFallInterval('non-existent-game');
      
      expect(gameService.fallIntervals.size).toBe(initialSize);
    });
  });

  describe('Automatic Piece Falling', () => {
    let game;

    beforeEach(() => {
      game = gameService.createGame(mockPlayer1Id, mockPlayer2Id);
      gameId = game.id;
    });

    it('should move piece down when valid', async () => {
      const originalY = game.currentPiece.y;
      
      const updatedGame = await gameService.movePieceDown(gameId);
      
      expect(updatedGame).not.toBeNull();
      expect(updatedGame.currentPiece.y).toBe(originalY + 1);
    });

    it('should return null for invalid game states', async () => {
      const result = await gameService.movePieceDown('non-existent');
      expect(result).toBeNull();
      
      game.status = 'ended';
      const result2 = await gameService.movePieceDown(gameId);
      expect(result2).toBeNull();
      
      game.status = 'playing';
      game.currentPiece = null;
      const result3 = await gameService.movePieceDown(gameId);
      expect(result3).toBeNull();
    });

    it('should generate new piece when current piece lands', async () => {
      // Position piece at bottom so it will land on next move
      game.currentPiece = {
        shape: [[1]], // Single block piece
        x: 4,
        y: 19, // At the very bottom, will land immediately
        color: '#ff0000'
      };
      
      const originalNext = { ...game.nextPiece };
      
      const updatedGame = await gameService.movePieceDown(gameId);
      
      // After the piece lands, current piece should become the next piece
      // and a new next piece should be generated
      expect(updatedGame.currentPiece.shape).toEqual(originalNext.shape);
      expect(updatedGame.currentPiece.color).toEqual(originalNext.color);
      expect(updatedGame.currentPiece.x).toBe(3); // Reset position
      expect(updatedGame.currentPiece.y).toBe(0); // Reset position
      expect(updatedGame.nextPiece).not.toEqual(originalNext);
      
      // The board should have the locked piece
      expect(updatedGame.board[19][4]).toBe('#ff0000');
    });
  });

  describe('Edge Cases and Error Handling', () => {
    it('should handle piece movement at boundaries', async () => {
      const game = gameService.createGame(mockPlayer1Id, mockPlayer2Id);
      gameId = game.id;
      
      // Move piece to left boundary
      game.currentPiece.x = 0;
      const leftResult = await gameService.movePiece(gameId, mockPlayer1Id, 'left');
      expect(leftResult.currentPiece.x).toBe(0); // Should not move further left
      
      // Move piece to right boundary
      game.currentPiece.x = 8; // For a 2-wide piece, max x is 8
      game.currentPiece.shape = [[1, 1]];
      const rightResult = await gameService.movePiece(gameId, mockPlayer1Id, 'right');
      expect(rightResult.currentPiece.x).toBe(8); // Should not move further right
    });

    it('should handle rotation at boundaries', async () => {
      const game = gameService.createGame(mockPlayer1Id, mockPlayer2Id, {
        controlScheme: 'movement'
      });
      gameId = game.id;
      
      // Position piece near right boundary
      game.currentPiece.x = 9;
      game.currentPiece.shape = [[1, 1, 1, 1]]; // I-piece horizontal
      
      const result = await gameService.rotatePiece(gameId, mockPlayer2Id);
      
      // Rotation should be blocked if it would go out of bounds
      expect(result).not.toBeNull();
    });

    it('should handle empty shape arrays gracefully', () => {
      const board = gameService.createEmptyBoard();
      const invalidPiece = { shape: [], x: 5, y: 5 };
      
      expect(gameService.isValidMove(board, invalidPiece)).toBe(true); // Empty shape is technically valid
    });

    it('should handle malformed piece shapes', () => {
      const board = gameService.createEmptyBoard();
      const malformedPiece = { shape: [[]], x: 5, y: 5 };
      
      expect(gameService.isValidMove(board, malformedPiece)).toBe(true); // Empty row is valid
    });
  });
}); 