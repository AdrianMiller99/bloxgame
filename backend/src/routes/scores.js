/**
 * @fileoverview Express routes for score management in the Tetris multiplayer application.
 * Provides endpoints for retrieving global scores, user-specific scores, and score IDs.
 * Supports pagination for efficient data retrieval and performance optimization.
 * 
 * @author Adrian, Marco and Shukanand
 * @version 1.0.0
 */

import express from 'express'
import { supabase } from '../lib/supabase.js'

/**
 * Express router for score-related endpoints.
 * Provides RESTful API for score retrieval with pagination support.
 * 
 * @type {express.Router}
 */
const router = express.Router()

/**
 * Retrieve paginated global scores sorted by highest score.
 * Returns all game scores across all players with pagination support.
 * 
 * @route GET /api/scores/global
 * @param {number} [req.query.page=1] - Page number for pagination (1-based)
 * @param {number} [req.query.limit=10] - Number of scores per page (max recommended: 50)
 * 
 * @returns {Object} 200 - Paginated scores response
 * @returns {Array<Object>} 200.data - Array of score objects
 * @returns {string} 200.data[].id - Score record unique identifier
 * @returns {string} 200.data[].user1_id - First player UUID
 * @returns {string} 200.data[].user2_id - Second player UUID
 * @returns {number} 200.data[].score - Final game score
 * @returns {number} 200.data[].lines_cleared - Total lines cleared in the game
 * @returns {string} 200.data[].created_at - Score creation timestamp (ISO 8601)
 * @returns {string} 200.data[].lobby_id - Associated lobby UUID
 * @returns {number} 200.total - Total number of scores available
 * 
 * @returns {Object} 500 - Internal server error
 * @returns {string} 500.error - Error message
 * 
 * @example
 * // GET /api/scores/global?page=1&limit=5
 * // Response: { 
 * //   data: [{ id: "score-1", score: 1500, user1_id: "player-1", ... }], 
 * //   total: 42 
 * // }
 */
router.get('/global', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1
    const limit = parseInt(req.query.limit) || 10
    const from = (page - 1) * limit
    const to = from + limit - 1

    const { data, error, count } = await supabase
      .from('game_scores')
      .select('id, user1_id, user2_id, score, lines_cleared, created_at, lobby_id', { count: 'exact' })
      .order('score', { ascending: false })
      .range(from, to)

    if (error) return res.status(500).json({ error: error.message })
    res.json({ data, total: count })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

/**
 * Retrieve paginated scores for a specific user.
 * Returns all game scores where the specified user participated as either player1 or player2.
 * 
 * @route GET /api/scores/user/:userId
 * @param {string} req.params.userId - The UUID of the user to retrieve scores for
 * @param {number} [req.query.page=1] - Page number for pagination (1-based)
 * @param {number} [req.query.limit=10] - Number of scores per page (max recommended: 50)
 * 
 * @returns {Object} 200 - Paginated user scores response
 * @returns {Array<Object>} 200.data - Array of score objects for the user
 * @returns {string} 200.data[].id - Score record unique identifier
 * @returns {string} 200.data[].user1_id - First player UUID
 * @returns {string} 200.data[].user2_id - Second player UUID
 * @returns {number} 200.data[].score - Final game score
 * @returns {number} 200.data[].lines_cleared - Total lines cleared in the game
 * @returns {string} 200.data[].created_at - Score creation timestamp (ISO 8601)
 * @returns {string} 200.data[].lobby_id - Associated lobby UUID
 * @returns {number} 200.total - Total number of scores for this user
 * 
 * @returns {Object} 500 - Internal server error
 * @returns {string} 500.error - Error message
 * 
 * @example
 * // GET /api/scores/user/123e4567-e89b-12d3-a456-426614174000?page=1&limit=10
 * // Response: { 
 * //   data: [{ id: "score-1", score: 800, user1_id: "123e4567...", ... }], 
 * //   total: 15 
 * // }
 */
router.get('/user/:userId', async (req, res) => {
  const { userId } = req.params
  try {
    const page = parseInt(req.query.page) || 1
    const limit = parseInt(req.query.limit) || 10
    const from = (page - 1) * limit
    const to = from + limit - 1

    const { data, error, count } = await supabase
      .from('game_scores')
      .select('id, user1_id, user2_id, score, lines_cleared, created_at, lobby_id', { count: 'exact' })
      .or(`user1_id.eq.${userId},user2_id.eq.${userId}`)
      .order('score', { ascending: false })
      .range(from, to)

    if (error) return res.status(500).json({ error: error.message })
    res.json({ data, total: count })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

/**
 * Retrieve all score IDs sorted by highest score.
 * Returns only the unique identifiers of all scores, useful for efficient score ranking
 * and position lookup without transferring full score data.
 * 
 * @route GET /api/scores/global-ids
 * 
 * @returns {Object} 200 - Score IDs response
 * @returns {Array<string>} 200.ids - Array of score UUIDs sorted by score (descending)
 * 
 * @returns {Object} 500 - Internal server error
 * @returns {string} 500.error - Error message
 * 
 * @example
 * // GET /api/scores/global-ids
 * // Response: { 
 * //   ids: ["score-uuid-1", "score-uuid-2", "score-uuid-3", ...] 
 * // }
 */
router.get('/global-ids', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('game_scores')
      .select('id')
      .order('score', { ascending: false });

    if (error) return res.status(500).json({ error: error.message });
    res.json({ ids: data.map(s => s.id) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router 