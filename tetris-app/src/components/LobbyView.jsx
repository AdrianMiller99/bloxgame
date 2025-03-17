import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import PropTypes from 'prop-types'
import Header from './Header'
import TetrisGame from './TetrisGame'
import '../styles/LobbyView.css'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'

function LobbyView({ user }) {
  const { lobbyId } = useParams()
  const navigate = useNavigate()
  const [lobby, setLobby] = useState(null)
  const [players, setPlayers] = useState([])
  const [loading, setLoading] = useState(true)
  const [gameStarted, setGameStarted] = useState(false)
  
  useEffect(() => {
    fetchLobbyDetails()
    
    // Poll for updates every 3 seconds
    const interval = setInterval(fetchLobbyDetails, 3000)
    
    return () => clearInterval(interval)
  }, [lobbyId])
  
  const fetchLobbyDetails = async () => {
    try {
      const response = await fetch(`${API_URL}/api/lobbies/${lobbyId}`)
      
      if (!response.ok) {
        if (response.status === 404) {
          navigate('/game', { replace: true })
          return
        }
        throw new Error('Failed to fetch lobby details')
      }
      
      const data = await response.json()
      setLobby(data.lobby)
      setPlayers(data.players || [])
    } catch (error) {
      console.error('Error fetching lobby details:', error.message)
    } finally {
      setLoading(false)
    }
  }
  
  const startGame = () => {
    setGameStarted(true)
  }
  
  const leaveLobby = async () => {
    try {
      await fetch(`${API_URL}/api/lobbies/${lobbyId}/leave`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ playerId: user?.id }),
      })
      
      if (!user) {
        navigate('/game', { replace: true, state: { isGuest: true } })
      } else {
        navigate('/game', { replace: true })
      }
    } catch (error) {
      console.error('Error leaving lobby:', error.message)
    }
  }
  
  if (gameStarted) {
    return <TetrisGame onExit={() => setGameStarted(false)} />
  }
  
  return (
    <div className="game-container">
      <Header user={user} />
      <main className="game-content">
        <div className="lobby-view-container">
          {loading ? (
            <p className="loading-message">Loading lobby details...</p>
          ) : (
            <>
              <div className="lobby-view-header">
                <h2>{lobby?.name}</h2>
                <div className="lobby-actions">
                  <button className="button primary" onClick={startGame}>
                    Play Game
                  </button>
                  <button className="button secondary" onClick={leaveLobby}>
                    Leave Lobby
                  </button>
                </div>
              </div>
              
              <div className="players-container">
                <h3>Players</h3>
                <div className="players-list">
                  {players.length === 0 ? (
                    <p className="no-players">No other players have joined yet.</p>
                  ) : (
                    players.map(player => (
                      <div key={player.id} className="player-item">
                        <span className="player-name">
                          {player.username || 'Anonymous Player'}
                          {lobby?.host_id === player.id && <span className="host-indicator"> (Host)</span>}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  )
}

LobbyView.propTypes = {
  user: PropTypes.object
}

export default LobbyView 