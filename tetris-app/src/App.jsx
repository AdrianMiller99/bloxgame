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

function Home({ user }) {
  const navigate = useNavigate();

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

function App() {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  const location = useLocation()

  useEffect(() => {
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

  if (loading) {
    return <div>Loading...</div>
  }

  // Only show header on protected routes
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
