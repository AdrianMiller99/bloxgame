import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import lobbiesRouter from './routes/lobbies.js'
import gamesRouter from './routes/games.js'
import userRoutes from './routes/users.js'
import scoresRouter from './routes/scores.js'

dotenv.config()

const app = express()

const corsOptions = {
  origin: ['https://bloxgame.ch', 'http://localhost:5173'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}

app.use(cors(corsOptions))
app.use(express.json())

app.use('/api/lobbies', lobbiesRouter)
app.use('/api/games', gamesRouter)
app.use('/api/users', userRoutes)
app.use('/api/scores', scoresRouter)

// Basic health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok' })
})

export default app 