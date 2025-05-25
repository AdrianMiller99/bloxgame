import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import TetrisBoard from './TetrisBoard'
import '../styles/LobbyView.css'

function LobbyView({ user }) {
  const { lobbyId } = useParams()
  const navigate = useNavigate()
  const [lobby, setLobby] = useState(null)
  const [gameId, setGameId] = useState(null)
  const [isPlayer1, setIsPlayer1] = useState(false)
  const [player1Name, setPlayer1Name] = useState('')
  const [player2Name, setPlayer2Name] = useState('')
  const [isJoining, setIsJoining] = useState(false)
  const [controlScheme, setControlScheme] = useState('movement') // 'movement' or 'rotation'

  const handleLeaveLobby = async () => {
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/lobbies/${lobbyId}/leave`, {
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
        throw new Error(errorData.error || 'Failed to leave lobby')
      }

      // Navigate back to the game page
      navigate('/game')
    } catch (error) {
      console.error('Error leaving lobby:', error)
      alert(error.message)
    }
  }

  const handleCopyInviteLink = () => {
    // Use the current origin instead of window.location.origin
    const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    const inviteOrigin = isLocalhost ? 'http://localhost:5173' : window.location.origin;
    const inviteUrl = `${inviteOrigin}/lobby/${lobbyId}?invite=true`;
    
    console.log('Copying invite link:', {
      isLocalhost,
      inviteOrigin,
      inviteUrl,
      currentOrigin: window.location.origin
    });

    navigator.clipboard.writeText(inviteUrl)
      .then(() => {
        alert('Invite link copied to clipboard!')
      })
      .catch((error) => {
        console.error('Error copying to clipboard:', error)
        alert('Failed to copy invite link. Please try again.')
      })
  }

  const joinLobby = async () => {
    if (!user?.id || isJoining) return

    try {
      setIsJoining(true)
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/lobbies/${lobbyId}/join`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          playerId: user.id
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to join lobby')
      }

      // Refresh lobby data after joining
      const { data: lobbyData, error } = await supabase
        .from('lobbies')
        .select('*')
        .eq('id', lobbyId)
        .single()

      if (error) throw error
      setLobby(lobbyData)
    } catch (error) {
      console.error('Error joining lobby:', error)
      alert(error.message)
      navigate('/game')
    } finally {
      setIsJoining(false)
    }
  }

  const handleControlSchemeChange = async (scheme) => {
    if (!lobby || lobby.host_id !== user?.id) return

    try {
      const { data: updatedLobby, error } = await supabase
        .from('lobbies')
        .update({ control_scheme: scheme })
        .eq('id', lobbyId)
        .select()
        .single()

      if (error) throw error

      setLobby(updatedLobby)
      setControlScheme(scheme)
    } catch (error) {
      console.error('Error updating control scheme:', error)
      alert('Failed to update control scheme')
    }
  }

  useEffect(() => {
    // Redirect to login if not authenticated
    if (!user) {
      console.log('LobbyView Redirect to Login:', {
        currentPath: location.pathname,
        currentOrigin: window.location.origin,
        currentHostname: window.location.hostname,
        returnTo: location.pathname
      });
      navigate('/login', { 
        state: { returnTo: location.pathname },
        search: `?returnTo=${encodeURIComponent(location.pathname)}`
      });
      return;
    }

    // Subscribe to lobby updates using broadcast channel
    const channel = supabase
      .channel(`lobby_${lobbyId}`)
      .on(
        'broadcast',
        { event: 'lobby_update' },
        async (payload) => {
          console.log('Lobby broadcast update:', payload)
          if (payload.payload) {
            const updatedLobby = payload.payload
            console.log('Lobby state updated:', updatedLobby)
            setLobby(updatedLobby)
            
            // If a game has been created, update the gameId
            if (updatedLobby.current_game_id) {
              setGameId(updatedLobby.current_game_id)
            }
            
            // Fetch player names when lobby updates
            if (updatedLobby.host_id) {
              const { data: hostData } = await supabase
                .from('users')
                .select('username')
                .eq('id', updatedLobby.host_id)
                .single()
              setPlayer1Name(hostData?.username || 'Anonymous')
            }
            
            if (updatedLobby.player2_id) {
              const { data: player2Data } = await supabase
                .from('users')
                .select('username')
                .eq('id', updatedLobby.player2_id)
                .single()
              setPlayer2Name(player2Data?.username || 'Anonymous')
            }
          }
        }
      )
      // Listen for game start broadcasts
      .on(
        'broadcast',
        { event: 'game_start' },
        (payload) => {
          console.log('Game start broadcast received:', payload)
          if (payload.payload && payload.payload.gameId) {
            console.log('Setting game ID from broadcast:', payload.payload.gameId)
            setGameId(payload.payload.gameId)
            
            // Also update the lobby state if available
            if (payload.payload.lobby) {
              setLobby(payload.payload.lobby)
            }
          }
        }
      )
      // Also keep the postgres changes subscription as a fallback
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'lobbies',
          filter: `id=eq.${lobbyId}`
        },
        async (payload) => {
          console.log('Lobby database update:', payload)
          if (payload.new) {
            console.log('Lobby state updated from database:', payload.new)
            setLobby(payload.new)
            
            // If a game has been created, update the gameId
            if (payload.new.current_game_id) {
              setGameId(payload.new.current_game_id)
            }
            
            // Fetch player names when lobby updates
            if (payload.new.host_id) {
              const { data: hostData } = await supabase
                .from('users')
                .select('username')
                .eq('id', payload.new.host_id)
                .single()
              setPlayer1Name(hostData?.username || 'Anonymous')
            }
            
            if (payload.new.player2_id) {
              const { data: player2Data } = await supabase
                .from('users')
                .select('username')
                .eq('id', payload.new.player2_id)
                .single()
              setPlayer2Name(player2Data?.username || 'Anonymous')
            }
          }
        }
      )
      .subscribe((status) => {
        console.log('Lobby subscription status:', status)
      })

    // Subscribe to game updates
    const gameChannel = supabase
      .channel(`game_${lobbyId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'games',
          filter: `lobby_id=eq.${lobbyId}`
        },
        (payload) => {
          console.log('Game update:', payload)
          if (payload.new) {
            setGameId(payload.new.id)
          }
        }
      )
      .subscribe((status) => {
        console.log('Game subscription status:', status)
      })

    // Initial fetch of lobby data
    const fetchLobby = async () => {
      const { data: lobbyData, error } = await supabase
        .from('lobbies')
        .select('*')
        .eq('id', lobbyId)
        .single()
      
      if (error) {
        console.error('Error fetching lobby:', error)
        return
      }
      
      console.log('Initial lobby data:', lobbyData)
      setLobby(lobbyData)
      if (lobbyData.current_game_id) {
        setGameId(lobbyData.current_game_id)
      }
      
      // Set player role
      const isHost = lobbyData.host_id === user?.id
      setIsPlayer1(isHost)
      
      // If user is not the host and not player2, try to join the lobby
      if (!isHost && lobbyData.player2_id !== user?.id) {
        joinLobby()
      }
      
      // Fetch player names
      if (lobbyData.host_id) {
        const { data: hostData } = await supabase
          .from('users')
          .select('username')
          .eq('id', lobbyData.host_id)
          .single()
        setPlayer1Name(hostData?.username || 'Anonymous')
      }
      
      if (lobbyData.player2_id) {
        const { data: player2Data } = await supabase
          .from('users')
          .select('username')
          .eq('id', lobbyData.player2_id)
          .single()
        setPlayer2Name(player2Data?.username || 'Anonymous')
      }
    }
    
    fetchLobby()

    return () => {
      console.log('Cleaning up lobby subscriptions')
      supabase.removeChannel(channel)
      supabase.removeChannel(gameChannel)
    }
  }, [lobbyId, user?.id])

  const startGame = async () => {
    try {
      console.log('Starting game with data:', { lobbyId, playerId: user?.id })
      
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/games/from-lobby`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          lobbyId,
          playerId: user?.id
        }),
      })
      
      console.log('Response status:', response.status)
      const responseText = await response.text()
      console.log('Raw response:', responseText)
      
      if (!response.ok) {
        try {
          const errorData = JSON.parse(responseText)
          throw new Error(errorData.error || 'Failed to start game')
        } catch (parseError) {
          console.error('Error parsing error response:', parseError)
          throw new Error(`Failed to start game: ${responseText}`)
        }
      }
      
      const game = JSON.parse(responseText)
      console.log('Game created:', game)
      setGameId(game.id)
    } catch (error) {
      console.error('Error starting game:', error)
      alert(error.message)
    }
  }

  if (!lobby) return <div>Loading lobby...</div>

  return (
    <div className="lobby-view">
      {!gameId && (
        <div className="lobby-info">
          <div className="lobby-header">
            <h2>{lobby.name}</h2>
            <div className="lobby-actions">
              <button 
                className="button secondary"
                onClick={handleCopyInviteLink}
              >
                Copy Invite Link
              </button>
              <button 
                className="button danger"
                onClick={handleLeaveLobby}
              >
                Leave Lobby
              </button>
            </div>
          </div>
          <div className="players">
            <div className="player">
              <span>Player 1: {lobby.host_id === user?.id ? 'You' : player1Name}</span>
            </div>
            <div className="player">
              <span>Player 2: {lobby.player2_id === user?.id ? 'You' : (lobby.player2_id ? player2Name : 'Waiting...')}</span>
            </div>
          </div>
          {lobby.host_id === user?.id && (
            <div className="control-scheme-selection">
              <h3>Select Control Scheme</h3>
              <div className="control-buttons">
                <button
                  className={`button ${controlScheme === 'movement' ? 'primary' : 'secondary'}`}
                  onClick={() => handleControlSchemeChange('movement')}
                >
                  Left/Right Movement
                </button>
                <button
                  className={`button ${controlScheme === 'rotation' ? 'primary' : 'secondary'}`}
                  onClick={() => handleControlSchemeChange('rotation')}
                >
                  Rotation + Hard Drop
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {gameId ? (
        <TetrisBoard
          gameId={gameId}
          playerId={user?.id}
          isPlayer1={isPlayer1}
          controlScheme={lobby?.control_scheme || 'movement'}
        />
      ) : (
        <div className="game-controls">
          {lobby.host_id === user?.id && (
            <button
              className="button primary"
              onClick={startGame}
              disabled={!lobby.player2_id}
            >
              Start Game
            </button>
          )}
          {!lobby.player2_id && lobby.host_id !== user?.id && (
            <p>Waiting for host to start the game...</p>
          )}
        </div>
      )}
    </div>
  )
}

export default LobbyView 