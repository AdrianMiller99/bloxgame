import express from 'express'
import { supabase } from '../lib/supabase.js'

const router = express.Router()

/**
 * Get paginated global scores, ordered by score descending.
 * @route GET /global
 * @param {number} [req.query.page=1] - Page number for pagination.
 * @param {number} [req.query.limit=10] - Number of items per page.
 * @returns {Object} Paginated list of global scores and total count.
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
 * Get paginated scores for a specific user (as user1 or user2), ordered by score descending.
 * @route GET /user/:userId
 * @param {string} req.params.userId - The user ID.
 * @param {number} [req.query.page=1] - Page number for pagination.
 * @param {number} [req.query.limit=10] - Number of items per page.
 * @returns {Object} Paginated list of scores for the user and total count.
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
 * Get all score IDs sorted by score descending.
 * @route GET /global-ids
 * @returns {Object} List of all score IDs sorted by score descending.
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
