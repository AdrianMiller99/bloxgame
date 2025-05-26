/**
 * @fileoverview Main Express application configuration for the Tetris multiplayer game backend.
 * Sets up middleware, CORS, routes, and provides the core application instance.
 * 
 * @author Adrian, Marco and Shukanand
 * @version 1.0.0
 */

import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import lobbiesRouter from './routes/lobbies.js'
import gamesRouter from './routes/games.js'
import userRoutes from './routes/users.js'
import scoresRouter from './routes/scores.js'

// Load environment variables from .env file
dotenv.config()

/**
 * Express application instance configured for the Tetris multiplayer game backend.
 * 
 * Features:
 * - CORS enabled for cross-origin requests
 * - JSON body parsing middleware
 * - RESTful API routes for lobbies, games, users, and scores
 * - Health check endpoint for monitoring
 * 
 * @type {express.Application}
 */
const app = express()

/**
 * CORS configuration options for cross-origin resource sharing.
 * Allows requests from the production frontend and local development server.
 * 
 * @type {Object}
 * @property {string[]} origin - Allowed origins for CORS requests
 * @property {boolean} credentials - Allow credentials in CORS requests
 * @property {string[]} methods - Allowed HTTP methods
 * @property {string[]} allowedHeaders - Allowed request headers
 */
const corsOptions = {
  origin: ['https://bloxgame.ch', 'http://localhost:5173'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}

// Apply middleware
app.use(cors(corsOptions))
app.use(express.json())

// Mount API routes
app.use('/api/lobbies', lobbiesRouter)
app.use('/api/games', gamesRouter)
app.use('/api/users', userRoutes)
app.use('/api/scores', scoresRouter)

/**
 * Health check endpoint for monitoring application status.
 * 
 * @route GET /health
 * @returns {Object} 200 - Health status response
 * @returns {string} 200.status - Always returns "ok" when server is running
 * 
 * @example
 * // GET /health
 * // Response: { "status": "ok" }
 */
app.get('/health', (req, res) => {
  res.json({ status: 'ok' })
})

export default app 