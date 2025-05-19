import { useState, useRef, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Avatar from './Avatar'
import { supabase } from '../lib/supabase'
import '../styles/Header.css'
import PropTypes from 'prop-types'

function Header({ user }) {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const menuRef = useRef(null)
  const buttonRef = useRef(null)
  const navigate = useNavigate()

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
      const { error } = await supabase.auth.signOut()
      if (error) throw error
      navigate('/')
    } catch (error) {
      console.error('Error logging out:', error.message)
    }
  }

  return (
    <header className="game-header">
      <Link to="/" className="header-title">
        <h1>Blox Game</h1>
      </Link>
      <div className="profile-container">
        <button 
          ref={buttonRef}
          className="profile-button" 
          onClick={() => setIsMenuOpen(!isMenuOpen)}
        >
          <Avatar src={user?.user_metadata?.avatar_url} />
        </button>
        
        {isMenuOpen && (
          <div ref={menuRef} className="profile-menu">
            <Link to="/profile" onClick={() => setIsMenuOpen(false)}>
              Profile
            </Link>
            <Link to="/scores" onClick={() => setIsMenuOpen(false)}>
              Scores
            </Link>
            <Link to="/settings" onClick={() => setIsMenuOpen(false)}>
              Settings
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

Header.propTypes = {
  user: PropTypes.object
}

export default Header 