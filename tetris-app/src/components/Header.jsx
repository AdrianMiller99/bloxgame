import { useState, useRef, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Avatar from './Avatar'
import { supabase } from '../lib/supabase'
import '../styles/Header.css'
import PropTypes from 'prop-types'

function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const menuRef = useRef(null)
  const buttonRef = useRef(null)
  const navigate = useNavigate()
  const [user, setUser] = useState(null)
  const [avatarUrl, setAvatarUrl] = useState(null)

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

  useEffect(() => {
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