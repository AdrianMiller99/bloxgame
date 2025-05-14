import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import lobbiesRouter from './routes/lobbies.js'
import gamesRouter from './routes/games.js'
import userRoutes from './routes/users.js'

dotenv.config()

const app = express()

app.use(cors())
app.use(express.json())

app.use('/api/lobbies', lobbiesRouter)
app.use('/api/games', gamesRouter)
app.use('/api/users', userRoutes) 

// Basic health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok' })
})

export default app 