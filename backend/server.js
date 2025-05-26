/**
 * @fileoverview Server entry point for the Tetris multiplayer game backend.
 * Initializes and starts the Express server with environment-based configuration.
 * 
 * @author Adrian, Marco and Shukanand
 * @version 1.0.0
 */

import dotenv from 'dotenv'
import app from './src/app.js'

// Load environment variables from .env file
dotenv.config()

/**
 * Server port configuration.
 * Uses PORT environment variable if available, otherwise defaults to 3001.
 * 
 * @type {number}
 * @default 3001
 */
const port = process.env.PORT || 3001

/**
 * Start the Express server and listen for incoming connections.
 * Logs the server status to console when successfully started.
 * 
 * @param {number} port - The port number to listen on
 * @param {Function} callback - Callback function executed when server starts
 */
app.listen(port, () => {
  console.log(`Server running on port ${port}`)
})
