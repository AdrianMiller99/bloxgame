/**
 * @fileoverview Game component for the main lobby listing and management interface.
 * Provides lobby browsing, creation, joining, and deletion functionality with
 * real-time updates and user authentication integration.
 * @author Adrian, Marco and Shukanand
 * @version 1.0.0
 */

import {useEffect, useState, useRef} from 'react'
import {useNavigate, useLocation} from 'react-router-dom'
import Header from './Header'
import CreateLobbyModal from './CreateLobbyModal'
import {supabase} from '../lib/supabase'
import '../styles/Game.css'
import {v4 as uuidv4} from 'uuid'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'

/**
 * Game component for lobby management and game navigation
 * @component
 * @param {Object} props - Component props
 * @param {Object} props.user - Current authenticated user object
 * @param {string} props.user.id - User's unique identifier
 * @param {string} props.user.email - User's email address
 * @param {Object} props.user.user_metadata - User metadata from authentication provider
 * @param {string} props.user.user_metadata.name - User's display name
 * @returns {JSX.Element} Game lobby management interface
 * 
 * @description
 * This component provides the main game interface with:
 * - Lobby listing with real-time updates
 * - Lobby creation modal integration
 * - Lobby joining and deletion functionality
 * - User authentication and account creation
 * - Game state management and subscriptions
 * - Navigation to individual lobby views
 * 
 * @example
 * // Basic usage with authenticated user
 * <Game user={{
 *   id: "123",
 *   email: "user@example.com",
 *   user_metadata: { name: "John Doe" }
 * }} />
 * 
 * // Usage without authentication (redirects to login)
 * <Game user={null} />
 */
function Game({ user }) {
    const navigate = useNavigate()
    const location = useLocation()
    
    /** @type {[boolean, Function]} Create lobby modal visibility state */
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
    
    /** @type {[Array, Function]} List of available lobbies */
    const [lobbies, setLobbies] = useState([])
    
    /** @type {[boolean, Function]} Loading state for lobby fetching */
    const [loading, setLoading] = useState(true)
    
    /** @type {[string|null, Function]} Current game ID if in a game */
    const [gameId, setGameId] = useState(null)
    
    /** @type {[boolean, Function]} Whether user record has been created in API */
    const [userCreated, setUserCreated] = useState(false)

    /**
     * Handles user authentication and account creation
     * @effect
     * @dependency [user, userCreated] - Runs when user or creation status changes
     */
    useEffect(() => {
        console.log('Game component mounted with user:', user);
        
        // If no user, redirect to login page
        if (!user) {
            navigate('/login');
            return;
        }

        // Check if user exists in API
        if (user && !userCreated) {
            fetch(`${API_URL}/api/users/${user.id}`)
                .then(res => {
                    if (res.status === 404) {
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
    }, [user, userCreated]);

    /**
     * Sets up lobby fetching and polling for updates
     * @effect
     * @dependency [] - Runs once on component mount
     */
    useEffect(() => {
        fetchLobbies()

        // Set up polling for lobby updates
        const interval = setInterval(fetchLobbies, 5000)
        return () => clearInterval(interval)
    }, [])

    /**
     * Sets up game update subscriptions via Supabase
     * @effect
     * @dependency [gameId, user] - Runs when game ID or user changes
     */
    useEffect(() => {
        // Subscribe to game updates only if we have a gameId and a session
        if (gameId && user) {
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
    }, [gameId, user])

    /**
     * Fetches the list of available lobbies from the API
     * @async
     * @function fetchLobbies
     * @throws {Error} When lobby fetch fails
     * 
     * @description
     * Retrieves all available lobbies from the backend API and updates
     * the component state. Handles loading states and error logging.
     */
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

    /**
     * Handles creating a new lobby
     * @async
     * @function handleCreateLobby
     * @param {Object} lobbyData - Lobby creation data
     * @param {string} lobbyData.name - Name of the lobby
     * @param {string} [lobbyData.password] - Optional lobby password
     * @throws {Error} When lobby creation fails
     * 
     * @description
     * Creates a new lobby via the backend API and navigates to the lobby view.
     * Includes error handling and user feedback.
     */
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

    /**
     * Handles joining an existing lobby
     * @async
     * @function handleJoinLobby
     * @param {string} lobbyId - ID of the lobby to join
     * @param {boolean} hasPassword - Whether the lobby requires a password
     * @throws {Error} When lobby join fails
     * 
     * @description
     * Joins an existing lobby and navigates to the lobby view.
     * Includes authentication checks and error handling.
     */
    const handleJoinLobby = async (lobbyId, hasPassword) => {
        if (!user) {
            alert('Please log in to join a lobby');
            return;
        }

        try {
            const response = await fetch(`${API_URL}/api/lobbies/${lobbyId}/join`, {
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

            // Navigate to the lobby
            navigate(`/lobby/${lobbyId}`)
        } catch (error) {
            console.error('Error joining lobby:', error)
            alert(error.message)
        }
    }

    /**
     * Handles deleting a lobby (host only)
     * @async
     * @function handleDeleteLobby
     * @param {string} lobbyId - ID of the lobby to delete
     * @throws {Error} When lobby deletion fails
     * 
     * @description
     * Deletes a lobby if the current user is the host. Includes confirmation
     * dialog and refreshes the lobby list after successful deletion.
     */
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
                        <div className="create-lobby-wrapper">
                            <button
                                className="button primary"
                                onClick={() => setIsCreateModalOpen(true)}
                            >
                                Create Lobby
                            </button>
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