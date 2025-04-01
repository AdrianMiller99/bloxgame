import { useState, useRef, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Avatar from './Avatar'
import { supabase } from '../lib/supabase'
import '../styles/Header.css'
import '../styles/layout.css'
import PropTypes from 'prop-types'
import Score from "./Scores.jsx";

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
    <header className="header">
      <Link to="/">
        <h1 className={"headerTitle"}>Block Duel</h1>
      </Link>
      <div className="avatar-container">
        <button 
          ref={buttonRef}
          className="avatar-button"
          onClick={() => setIsMenuOpen(!isMenuOpen)}
        >
          <Avatar src={user?.user_metadata?.avatar_url} />
        </button>
        
        {isMenuOpen && (
          <div ref={menuRef} className="dropdown-menu">
            <Link to="/score" onClick={() => setIsMenuOpen(false)}>
              High Scores
            </Link> {<Score />}
            <Link to="/profile" onClick={() => setIsMenuOpen(false)}>
              Profile
            </Link>
            <Link to="/settings" onClick={() => setIsMenuOpen(false)}>
              Settings
            </Link>
            <Link to="/" onClick={handleLogout => setIsMenuOpen(false)}>
              Logout
            </Link>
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