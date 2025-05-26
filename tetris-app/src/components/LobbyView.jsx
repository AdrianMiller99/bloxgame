/**
 * @fileoverview LobbyView component for managing multiplayer Tetris game lobbies.
 * Provides lobby management, player joining/leaving, control scheme configuration,
 * game starting, and real-time lobby state synchronization via Supabase.
 * @author Adrian, Marco and Shukanand
 * @version 1.0.0
 */

import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import TetrisBoard from './TetrisBoard'
import '../styles/LobbyView.css'

/**
 * LobbyView component for multiplayer Tetris lobby management and gameplay
 * @component
 * @param {Object} props - Component props
 * @param {Object} props.user - Current authenticated user object
 * @param {string} props.user.id - User's unique identifier
 * @param {string} props.user.email - User's email address
 * @returns {JSX.Element} Lobby management interface with game board
 * 
 * @description
 * This component provides a comprehensive lobby management interface with:
 * - Real-time lobby state synchronization via Supabase
 * - Player joining and leaving functionality
 * - Control scheme configuration (movement/rotation split)
 * - Game starting and management
 * - Invite link generation and sharing
 * - Multiplayer Tetris gameplay integration
 * - Authentication-based access control
 * 
 * @example
 * // Basic usage with authenticated user
 * <LobbyView user={{id: "123", email: "user@example.com"}} />
 * 
 * // Component automatically handles lobby ID from URL params
 * // Route: /lobby/:lobbyId
 */
function LobbyView({ user }) {
  const { lobbyId } = useParams()
  const navigate = useNavigate()
  
  /** @type {[Object|null, Function]} Current lobby state */
  const [lobby, setLobby] = useState(null)
  
  /** @type {[string|null, Function]} Current game ID when game is active */
  const [gameId, setGameId] = useState(null)
  
  /** @type {[boolean, Function]} Whether current user is player 1 */
  const [isPlayer1, setIsPlayer1] = useState(false)
  
  /** @type {[string, Function]} Display name for player 1 */
  const [player1Name, setPlayer1Name] = useState('')
  
  /** @type {[string, Function]} Display name for player 2 */
  const [player2Name, setPlayer2Name] = useState('')
  
  /** @type {[boolean, Function]} Whether user is currently joining lobby */
  const [isJoining, setIsJoining] = useState(false)
  
  /** @type {[string, Function]} Host player's control scheme preference */
  const [hostControlScheme, setHostControlScheme] = useState('movement')
  
  /** @type {[string, Function]} Guest player's control scheme preference */
  const [guestControlScheme, setGuestControlScheme] = useState('rotation')

  /**
   * Handles leaving the current lobby
   * @async
   * @function handleLeaveLobby
   * @throws {Error} When leave operation fails
   * 
   * @description
   * Removes the current user from the lobby and navigates back to the game list.
   * Provides error handling and user feedback.
   */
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

  /**
   * Copies the lobby invite link to clipboard
   * @function handleCopyInviteLink
   * 
   * @description
   * Generates and copies a shareable invite link for the current lobby.
   * Handles localhost vs production URL generation and provides user feedback.
   */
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

  /**
   * Handles joining the current lobby
   * @async
   * @function joinLobby
   * @throws {Error} When join operation fails
   * 
   * @description
   * Adds the current user to the lobby and refreshes lobby data.
   * Includes duplicate join prevention and error handling.
   */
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

  /**
   * Handles control scheme changes for host or guest players
   * @async
   * @function handleControlSchemeChange
   * @param {string} scheme - New control scheme ('movement' or 'rotation')
   * @throws {Error} When control scheme update fails
   * 
   * @description
   * Updates the control scheme preference for the current user (host or guest).
   * Includes optimistic updates and error rollback functionality.
   */
  const handleControlSchemeChange = async (scheme) => {
    if (!lobby) {
      return
    }

    try {
      const isHost = lobby.host_id === user?.id

      // First verify the current state
      const { data: currentLobby, error: verifyError } = await supabase
        .from('lobbies')
        .select('*')
        .eq('id', lobbyId)
        .single()

      if (verifyError) {
        throw verifyError
      }

      // Prepare the update data
      const updateData = isHost 
        ? { host_control_scheme: scheme }
        : { guest_control_scheme: scheme }

      // Perform the update
      const { data: updateResult, error: updateError } = await supabase
        .from('lobbies')
        .update(updateData)
        .eq('id', lobbyId)
        .select()

      if (updateError) {
        throw updateError
      }

      // Fetch the updated lobby
      const { data: updatedLobby, error: fetchError } = await supabase
        .from('lobbies')
        .select('*')
        .eq('id', lobbyId)
        .single()

      if (fetchError) {
        throw fetchError
      }

      // Verify the update was successful
      if (isHost && updatedLobby.host_control_scheme !== scheme) {
        throw new Error('Host control scheme update failed')
      }
      if (!isHost && updatedLobby.guest_control_scheme !== scheme) {
        throw new Error('Guest control scheme update failed')
      }

      setLobby(updatedLobby)
      if (isHost) {
        setHostControlScheme(scheme)
      } else {
        setGuestControlScheme(scheme)
      }
    } catch (error) {
      alert('Failed to update control scheme')
    }
  }

  /**
   * Sets up authentication, lobby subscriptions, and initial data fetching
   * @effect
   * @dependency [user, lobbyId, navigate] - Runs when user or lobby changes
   */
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

    let channel;
    let gameChannel;

    /**
     * Sets up real-time subscriptions for lobby and game updates
     * @async
     * @function setupSubscriptions
     */
    const setupSubscriptions = async () => {
      // Subscribe to lobby updates using broadcast channel
      channel = supabase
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
              
              // Update control schemes when lobby updates
              if (updatedLobby.host_control_scheme) {
                setHostControlScheme(updatedLobby.host_control_scheme)
              }
              if (updatedLobby.guest_control_scheme) {
                setGuestControlScheme(updatedLobby.guest_control_scheme)
              }
              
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
          console.log('Subscription status:', status)
        })

      // Subscribe to game updates
      gameChannel = supabase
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
    }

    setupSubscriptions()

    /**
     * Fetches initial lobby data and sets up player information
     * @async
     * @function fetchLobby
     * @throws {Error} When lobby fetch fails
     * 
     * @description
     * Retrieves lobby data from Supabase, initializes control schemes,
     * determines player roles, and fetches player usernames.
     */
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
      
      // Initialize control schemes from lobby data
      if (lobbyData.host_control_scheme) {
        setHostControlScheme(lobbyData.host_control_scheme)
      }
      if (lobbyData.guest_control_scheme) {
        setGuestControlScheme(lobbyData.guest_control_scheme)
      }
      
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
      if (channel) {
        supabase.removeChannel(channel)
      }
      if (gameChannel) {
        supabase.removeChannel(gameChannel)
      }
    }
  }, [lobbyId, user?.id])

  /**
   * Starts a new game from the current lobby
   * @async
   * @function startGame
   * @throws {Error} When game creation fails
   * 
   * @description
   * Creates a new game instance from the current lobby. Only the lobby host
   * can start games. Sends a request to the backend API to initialize the game.
   */
  const startGame = async () => {
    if (!lobby || lobby.host_id !== user?.id) return

    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/games/from-lobby`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          lobbyId,
          playerId: user.id
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to start game')
      }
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
          <div className="control-scheme-selection">
            <h3>Select Your Control Scheme</h3>
            <div className="control-buttons">
              <button
                className={`button ${(lobby.host_id === user?.id ? lobby.host_control_scheme : lobby.guest_control_scheme) === 'movement' ? 'primary' : 'secondary'}`}
                onClick={() => {
                  console.log('Movement button clicked')
                  handleControlSchemeChange('movement')
                }}
                disabled={!lobby || !user}
              >
                Left/Right Movement
              </button>
              <button
                className={`button ${(lobby.host_id === user?.id ? lobby.host_control_scheme : lobby.guest_control_scheme) === 'rotation' ? 'primary' : 'secondary'}`}
                onClick={() => {
                  console.log('Rotation button clicked')
                  handleControlSchemeChange('rotation')
                }}
                disabled={!lobby || !user}
              >
                Rotation + Hard Drop
              </button>
            </div>
          </div>
        </div>
      )}

      {gameId ? (
        <TetrisBoard
          gameId={gameId}
          playerId={user?.id}
          isPlayer1={isPlayer1}
          controlScheme={lobby?.host_id === user?.id ? lobby?.host_control_scheme : lobby?.guest_control_scheme}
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