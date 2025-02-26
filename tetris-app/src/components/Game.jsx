import { useEffect, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import Header from './Header'
import CreateLobbyModal from './CreateLobbyModal'
import { supabase } from '../lib/supabase'
import '../styles/Game.css'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'

function Game() {
  const navigate = useNavigate()
  const location = useLocation()
  const [user, setUser] = useState(null)
  const isGuest = location.state?.isGuest
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [lobbies, setLobbies] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Get current user data
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user && !isGuest) {
        navigate('/login')
      } else if (user) {
        setUser(user)
        
        // Ensure user record exists
        fetch(`${API_URL}/api/users`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            id: user.id,
            username: user.email || user.user_metadata?.name
          }),
        }).catch(error => {
          console.error('Error ensuring user record exists:', error)
        })
      }
    })
  }, [navigate, isGuest])

  useEffect(() => {
    fetchLobbies()
    
    // Set up polling for lobby updates
    const interval = setInterval(fetchLobbies, 5000)
    
    return () => clearInterval(interval)
  }, [])

  const fetchLobbies = async () => {
    try {
      const response = await fetch(`${API_URL}/api/lobbies`)
      if (!response.ok) throw new Error('Failed to fetch lobbies')
      const data = await response.json()
      setLobbies(data)
    } catch (error) {
      console.error('Error fetching lobbies:', error.message)
    } finally {
      setLoading(false)
    }
  }

  const handleCreateLobby = async (lobbyData) => {
    try {
      console.log('Creating lobby with data:', {
        name: lobbyData.name,
        password: lobbyData.password || null,
        hostId: user?.id
      })

      const response = await fetch(`${API_URL}/api/lobbies`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: lobbyData.name,
          password: lobbyData.password || null,
          hostId: user?.id
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to create lobby')
      }
      
      // Refresh lobbies list
      fetchLobbies()
    } catch (error) {
      console.error('Error creating lobby:', error.message)
    }
  }

  const handleJoinLobby = async (lobbyId, hasPassword) => {
    if (hasPassword) {
      // For simplicity, we're not implementing the password prompt UI in this example
      const password = prompt('Please enter the lobby password:')
      if (!password) return
      
      try {
        const response = await fetch(`${API_URL}/api/lobbies/${lobbyId}/join`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            playerId: user?.id,
            password
          }),
        })
        
        if (!response.ok) {
          const errorData = await response.json()
          alert(errorData.error || 'Failed to join lobby')
          return
        }
        
        navigate(`/lobby/${lobbyId}`)
      } catch (error) {
        console.error('Error joining lobby:', error.message)
      }
    } else {
      try {
        const response = await fetch(`${API_URL}/api/lobbies/${lobbyId}/join`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            playerId: user?.id
          }),
        })
        
        if (!response.ok) {
          const errorData = await response.json()
          alert(errorData.error || 'Failed to join lobby')
          return
        }
        
        navigate(`/lobby/${lobbyId}`)
      } catch (error) {
        console.error('Error joining lobby:', error.message)
      }
    }
  }

  const handleDeleteLobby = async (lobbyId) => {
    if (!confirm('Are you sure you want to delete this lobby?')) return;
    
    try {
      const response = await fetch(`${API_URL}/api/lobbies/${lobbyId}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          hostId: user?.id
        }),
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        alert(errorData.error || 'Failed to delete lobby');
        return;
      }
      
      // Refresh lobbies list
      fetchLobbies();
    } catch (error) {
      console.error('Error deleting lobby:', error.message);
    }
  }

  return (
    <div className="game-container">
      <Header user={user} />
      <main className="game-content">
        <div className="lobby-container">
          <div className="lobby-header">
            <h2>Game Lobbies</h2>
            <button 
              className="button primary" 
              onClick={() => setIsCreateModalOpen(true)}
              disabled={isGuest}
            >
              Create Lobby
            </button>
          </div>
          <div className="lobbies-list">
            {loading ? (
              <p className="no-lobbies">Loading lobbies...</p>
            ) : lobbies.length === 0 ? (
              <p className="no-lobbies">No active lobbies. Create one to get started!</p>
            ) : (
              lobbies.map(lobby => (
                <div key={lobby.id} className="lobby-item">
                  <span className="lobby-name">
                    {lobby.name}
                    {lobby.password && <span className="password-indicator">🔒</span>}
                  </span>
                  <div className="lobby-buttons">
                    <button 
                      className="button secondary"
                      onClick={() => handleJoinLobby(lobby.id, !!lobby.password)}
                      disabled={isGuest}
                    >
                      Join
                    </button>
                    
                    {lobby.host_id === user?.id && (
                      <button 
                        className="button danger"
                        onClick={() => handleDeleteLobby(lobby.id)}
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
        <CreateLobbyModal
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
          onSubmit={handleCreateLobby}
        />
      </main>
    </div>
  )
}

export default Game 