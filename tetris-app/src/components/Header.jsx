/**
 * @fileoverview Header component for the application navigation.
 * Provides user avatar, dropdown menu, and logout functionality.
 * Manages authentication state and navigation between different sections.
 * 
 * @author Adrian, Marco and Shukanand
 * @version 1.0.0
 */

import { useState, useRef, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Avatar from './Avatar'
import { supabase } from '../lib/supabase'
import '../styles/Header.css'
import PropTypes from 'prop-types'

/**
 * Header component for application navigation.
 * Displays the application title, user avatar, and dropdown menu with navigation options.
 * Manages authentication state and provides logout functionality.
 * 
 * @component
 * @returns {JSX.Element} The header with navigation and user menu
 * 
 * @description
 * Features:
 * - User avatar display with fallback handling
 * - Dropdown menu with profile and scores links
 * - Logout functionality with state cleanup
 * - Click-outside detection for menu closing
 * - Real-time authentication state updates
 * - Responsive design for different screen sizes
 * 
 * @example
 * // Used in App.jsx for protected routes
 * {!isPublicRoute && isProtectedRoute && <Header />}
 */
function Header() {
  /**
   * State for dropdown menu visibility.
   * @type {[boolean, Function]}
   */
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  
  /**
   * Reference to the dropdown menu element for click-outside detection.
   * @type {React.RefObject<HTMLDivElement>}
   */
  const menuRef = useRef(null)
  
  /**
   * Reference to the avatar button element for click-outside detection.
   * @type {React.RefObject<HTMLButtonElement>}
   */
  const buttonRef = useRef(null)
  
  /**
   * Navigation hook for programmatic routing.
   * @type {Function}
   */
  const navigate = useNavigate()
  
  /**
   * Current authenticated user state.
   * @type {[Object|null, Function]}
   */
  const [user, setUser] = useState(null)
  
  /**
   * User's avatar URL from authentication metadata.
   * @type {[string|null, Function]}
   */
  const [avatarUrl, setAvatarUrl] = useState(null)

  /**
   * Initialize user session and set up authentication state listeners.
   * Retrieves current session and subscribes to auth state changes.
   * 
   * @effect
   * @dependency [] - Runs once on component mount
   */
  useEffect(() => {
    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user || null)
      // Set avatar URL from user metadata
      if (session?.user?.user_metadata?.avatar_url) {
        setAvatarUrl(session.user.user_metadata.avatar_url)
      }
    })

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null)
      // Update avatar URL when auth state changes
      if (session?.user?.user_metadata?.avatar_url) {
        setAvatarUrl(session.user.user_metadata.avatar_url)
      } else {
        setAvatarUrl(null)
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  /**
   * Set up click-outside detection for dropdown menu.
   * Closes the menu when clicking outside of the menu or avatar button.
   * 
   * @effect
   * @dependency [] - Runs once on component mount
   */
  useEffect(() => {
    /**
     * Handle clicks outside the dropdown menu.
     * Closes the menu if the click is outside both the menu and button.
     * 
     * @function
     * @param {Event} event - Mouse click event
     */
    const handleClickOutside = (event) => {
      if (
        menuRef.current && 
        !menuRef.current.contains(event.target) &&
        !buttonRef.current.contains(event.target)
      ) {
        setIsMenuOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  /**
   * Handle user logout process.
   * Clears local state, signs out from Supabase, and navigates to landing page.
   * Includes error handling to ensure logout even if Supabase call fails.
   * 
   * @async
   * @function
   * 
   * @example
   * await handleLogout();
   * // User is logged out and redirected to home page
   */
  const handleLogout = async () => {
    try {
      // Clear local state first
      setUser(null)
      setAvatarUrl(null)
      setIsMenuOpen(false)
      
      // Attempt to sign out
      await supabase.auth.signOut()
      
      // Navigate to landing page
      navigate('/')
    } catch (error) {
      console.error('Error during logout:', error)
      // Even if there's an error, ensure we're logged out locally
      setUser(null)
      setAvatarUrl(null)
      setIsMenuOpen(false)
      navigate('/')
    }
  }

  return (
    <header className="game-header">
      <Link to="/" className="header-title">
        <h1>Blox Game</h1>
      </Link>
      <div className="header-container">
        <button 
          ref={buttonRef}
          className="header-button" 
          onClick={() => setIsMenuOpen(!isMenuOpen)}
        >
          <Avatar src={avatarUrl} />
        </button>
        
        {isMenuOpen && (
          <div ref={menuRef} className="header-menu">
            <Link to="/profile" onClick={() => setIsMenuOpen(false)}>
              Profile
            </Link>
            <Link to="/scores" onClick={() => setIsMenuOpen(false)}>
              Scores
            </Link>
            <button className="logout-button" onClick={handleLogout}>
              Logout
            </button>
          </div>
        )}
      </div>
    </header>
  )
}

export default Header 