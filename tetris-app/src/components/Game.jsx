import { useEffect, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import Header from './Header'
import { supabase } from '../lib/supabase'
import '../styles/Game.css'

function Game() {
  const navigate = useNavigate()
  const location = useLocation()
  const [user, setUser] = useState(null)
  const isGuest = location.state?.isGuest

  useEffect(() => {
    // Get current user data
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user && !isGuest) {
        navigate('/login')
      } else if (user) {
        setUser(user)
      }
    })
  }, [navigate, isGuest])

  return (
    <div className="game-container">
      <Header user={user} />
      <main className="game-content">
        {/* Game content will go here */}
        <p>Game content coming soon...</p>
      </main>
    </div>
  )
}

export default Game 