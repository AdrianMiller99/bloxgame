import {useEffect, useState} from 'react'
import {useNavigate, useLocation} from 'react-router-dom'
import Header from './Header'
import CreateLobbyModal from './CreateLobbyModal'
import {supabase} from '../lib/supabase'
import '../styles/Game.css'
import {v4 as uuidv4} from 'uuid'


const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'

function Game({ user }) {
    const navigate = useNavigate()
    const location = useLocation()
    const [isGuest, setIsGuest] = useState(location.state?.isGuest || false)
    const [guestId, setGuestId] = useState(() => localStorage.getItem('guestId') || null)
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
    const [lobbies, setLobbies] = useState([])
    const [loading, setLoading] = useState(true)
    const [gameId, setGameId] = useState(null)
    const [userCreated, setUserCreated] = useState(false)

    useEffect(() => {
        console.log('Game component mounted with user:', user);
        
        // Wenn kein User und kein Guest, zurück zur Login-Seite
        if (!user && !isGuest) {
            navigate('/login');
            return;
        }

        // User-API nur aufrufen, wenn user wirklich da ist und noch nicht erstellt wurde
        if (user && !userCreated) {
            setIsGuest(false);
            // Prüfe, ob User schon existiert
            fetch(`${API_URL}/api/users/${user.id}`)
                .then(res => {
                    if (res.status === 404) {
                        // Nur dann anlegen!
                        const userData = {
                            id: user.id,
                            email: user.email || user.user_metadata?.email || '',
                            username: user.email ? user.email.split('@')[0] : (user.user_metadata?.name || `User-${user.id.substring(0, 8)}`)
                        };
                        console.log('Creating user in API:', userData);
                        fetch(`${API_URL}/api/users`, {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                            },
                            body: JSON.stringify(userData),
                        })
                        .then(() => setUserCreated(true))
                        .catch(error => {
                            console.error('Error ensuring user record exists:', error)
                        })
                    } else {
                        setUserCreated(true)
                    }
                })
        }

        // Gast-API nur aufrufen, wenn guestId noch nicht gesetzt ist und noch nicht erstellt wurde
        if (isGuest && !userCreated) {
            const storedGuestId = localStorage.getItem('guestId')
            const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

            if (!storedGuestId || !uuidRegex.test(storedGuestId)) {
                const newGuestId = uuidv4()
                localStorage.setItem('guestId', newGuestId)
                setGuestId(newGuestId)

                fetch(`${API_URL}/api/users`, {
                    method: 'POST',
                    headers: {'Content-Type': 'application/json'},
                    body: JSON.stringify({
                        id: newGuestId,
                        email: '',
                        username: `Guest-${Math.floor(Math.random() * 10000)}`
                    }),
                })
                .then(() => setUserCreated(true))
                .catch(error => {
                    console.error('Error creating guest user:', error)
                })
            } else {
                setGuestId(storedGuestId)
                setUserCreated(true)
            }
        }
    }, [user, isGuest, navigate, userCreated])

    useEffect(() => {
        fetchLobbies()

        // Set up polling for lobby updates
        const interval = setInterval(fetchLobbies, 5000)
        return () => clearInterval(interval)
    }, [])

    useEffect(() => {
        // Subscribe to game updates only if we have a gameId and a session
        if (gameId && (user || isGuest)) {
            const channel = supabase
                .channel('game_updates')
                .on(
                    'postgres_changes',
                    {
                        event: '*',
                        schema: 'public',
                        table: 'games',
                        filter: `id=eq.${gameId}`
                    },
                    (payload) => {
                        console.log('Game update:', payload)
                    }
                )
                .subscribe((status) => {
                    console.log('Subscription status:', status)
                })

            return () => {
                supabase.removeChannel(channel)
            }
        }
    }, [gameId, user, isGuest])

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

            // Get the new lobby from the response and redirect
            const newLobby = await response.json()
            navigate(`/lobby/${newLobby.id}`)
        } catch (error) {
            console.error('Error creating lobby:', error.message)
        }
    }

    const currentPlayerId = isGuest ? guestId : user?.id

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
                        playerId: currentPlayerId,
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
                        playerId: currentPlayerId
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
            <Header user={user}/>
            <main className="game-content">
                <div className="lobby-container">
                    <div className="lobby-header">
                        <h2>Game Lobbies</h2>
                        <div className={"create-lobby-wrapper"}>
                            <button
                                className="button primary"
                                onClick={() => setIsCreateModalOpen(true)}
                                disabled={isGuest}
                            >
                                Create Lobby
                            </button>
                            {isGuest && (
                                <span className="tooltip">
                                Als Gast kannst du keine Lobbies erstellen – logge dich ein, um deine eigene Lobby zu kreieren!
                                </span>
                            )}
                        </div>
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
                                        {lobby.host_id === user?.id && (
                                            <button
                                                className="button danger"
                                                onClick={() => handleDeleteLobby(lobby.id)}
                                            >
                                                Delete
                                            </button>
                                        )}
                                        <button
                                            className="button secondary"
                                            onClick={() => handleJoinLobby(lobby.id, !!lobby.password)}
                                        >
                                            Join
                                        </button>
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