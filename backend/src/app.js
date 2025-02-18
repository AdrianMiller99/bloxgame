import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import lobbiesRouter from './routes/lobbies.js'

dotenv.config()

const app = express()

app.use(cors())
app.use(express.json())

app.use('/api/lobbies', lobbiesRouter)

// Basic health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok' })
})

export default app 