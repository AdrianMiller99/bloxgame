/**
 * @fileoverview Main application component for the Tetris multiplayer game.
 * Handles routing, authentication state management, and conditional header rendering.
 * Provides protected routes and session management throughout the application.
 * 
 * @author Adrian, Marco and Shukanand
 * @version 1.0.0
 */

import { BrowserRouter as Router, Routes, Route, useNavigate, useLocation, Navigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'
import './App.css'
import Login from './components/Login'
import Game from './components/Game'
import LobbyView from './components/LobbyView'
import Scores from './components/Scores'
import Header from './components/Header'
import Profile from './components/Profile'
import BlocksContainer from './components/BlocksContainer'

/**
 * Home landing page component.
 * Displays the main landing page with hero section and call-to-action.
 * Includes animated background blocks and navigation to login.
 * 
 * @component
 * @param {Object} props - Component props
 * @param {Object} [props.user] - Current authenticated user object
 * @param {string} [props.user.id] - User's unique identifier
 * @param {string} [props.user.email] - User's email address
 * 
 * @returns {JSX.Element} The rendered home page component
 * 
 * @example
 * <Home user={session?.user} />
 */
function Home({ user }) {
  const navigate = useNavigate();

  /**
   * Handle the "Play Now" button click.
   * Navigates the user to the login page to start playing.
   * 
   * @function
   */
  const handlePlayNow = () => {
    navigate('/login');
  };

  return (
    <div className="landing-page">
      <header className="hero">
        <h1>Blox Game</h1>
        <p>Multiplayer Co-Op Tetris Game</p>
        <button className="cta-button" onClick={handlePlayNow}>Play Now</button>
      </header>
      <BlocksContainer />
    </div>
  );
}

/**
 * Main application component.
 * Manages authentication state, routing, and conditional rendering of the header.
 * Provides protected routes that require authentication and handles session management.
 * 
 * @component
 * @returns {JSX.Element} The main application with routing and authentication
 * 
 * @description
 * Features:
 * - Session management with Supabase authentication
 * - Protected routes that require authentication
 * - Conditional header rendering based on route type
 * - Real-time authentication state changes
 * - Loading states during initialization
 * - Automatic redirects for unauthenticated users
 * 
 * @example
 * // Used in main.jsx
 * <App />
 */
function App() {
  /**
   * Current user session state.
   * @type {[Object|null, Function]}
   */
  const [session, setSession] = useState(null)
  
  /**
   * Loading state during session initialization.
   * @type {[boolean, Function]}
   */
  const [loading, setLoading] = useState(true)
  
  /**
   * Current route location object from React Router.
   * @type {Object}
   */
  const location = useLocation()

  /**
   * Initialize session and set up authentication state listeners.
   * Retrieves the current session on component mount and subscribes to auth changes.
   * 
   * @effect
   * @dependency [] - Runs once on component mount
   */
  useEffect(() => {
    /**
     * Initialize the user session from Supabase.
     * Attempts to retrieve existing session and handles any errors.
     * 
     * @async
     * @function
     */
    const initializeSession = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession()
        setSession(session)
      } catch (error) {
        console.error('Error getting session:', error)
      } finally {
        setLoading(false)
      }
    }

    initializeSession()

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      console.log('Auth state changed:', _event, session)
      if (session) {
        setSession(session)
      } else {
        setSession(null)
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  // Show loading spinner during session initialization
  if (loading) {
    return <div>Loading...</div>
  }

  // Determine route types for conditional header rendering
  const isPublicRoute = ['/', '/login'].includes(location.pathname);
  const isProtectedRoute = ['/game', '/lobby', '/scores', '/profile'].some(route => 
    location.pathname.startsWith(route)
  );

  return (
    <>
      {!isPublicRoute && isProtectedRoute && <Header />}
      <Routes>
        <Route path="/" element={<Home user={session?.user} />} />
        <Route path="/login" element={<Login />} />
        <Route 
          path="/game" 
          element={session?.user ? <Game user={session?.user} /> : <Navigate to="/" replace />} 
        />
        <Route 
          path="/lobby/:lobbyId" 
          element={session?.user ? <LobbyView user={session?.user} /> : <Navigate to="/" replace />} 
        />
        <Route 
          path="/scores" 
          element={session?.user ? <Scores user={session?.user} /> : <Navigate to="/" replace />} 
        />
        <Route 
          path="/profile" 
          element={session?.user ? <Profile user={session?.user} /> : <Navigate to="/" replace />} 
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  )
}

export default App
