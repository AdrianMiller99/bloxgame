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

function Home({ user }) {
  const navigate = useNavigate();

  const handlePlayNow = async () => {
    const { data: { session } } = await supabase.auth.getSession()
    if (session) {
      navigate('/game')
    } else {
      navigate('/login')
    }
  };

  return (
    <div className="landing-page">
      <header className="hero">
        <h1>Blox Game</h1>
        <p>Multiplayer Co-Op Tetris Game</p>
        <button className="cta-button" onClick={handlePlayNow}>Play Now</button>
      </header>
      <section className="blocks-container">
        <div className="tetris-block-wrapper">
          <img src="/block1.svg" alt="Block 1" className="tetris-block" />
        </div>
        <div className="tetris-block-wrapper">
          <img src="/block2.svg" alt="Block 2" className="tetris-block" />
        </div>
        <div className="tetris-block-wrapper">
          <img src="/block3.svg" alt="Block 3" className="tetris-block" />
        </div>
        <div className="tetris-block-wrapper">
          <img src="/block4.svg" alt="Block 4" className="tetris-block" />
        </div>
        <div className="tetris-block-wrapper">
          <img src="/block5.svg" alt="Block 5" className="tetris-block" />
        </div>
        <div className="tetris-block-wrapper">
          <img src="/block6.svg" alt="Block 6" className="tetris-block" />
        </div>
        <div className="tetris-block-wrapper">
          <img src="/block7.svg" alt="Block 7" className="tetris-block" />
        </div>
      </section>
    </div>
  );
}

function App() {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  const location = useLocation();

  useEffect(() => {
    // Log Supabase configuration
    console.log('Supabase URL:', import.meta.env.VITE_SUPABASE_URL)
    console.log('Current origin:', window.location.origin)
    
    // Get initial session
    const initializeSession = async () => {
      try {
        setLoading(true)
        const { data: { session }, error } = await supabase.auth.getSession()
        if (error) {
          console.error('Error getting session:', error);
          return;
        }
        console.log('Initial session:', session)
        if (session) {
          setSession(session)
        }
      } catch (error) {
        console.error('Error in initializeSession:', error)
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

  // Header nur anzeigen, wenn wir auf einer geschützten Route sind und NICHT auf / oder /login
  const isPublicRoute = ['/', '/login'].includes(location.pathname);
  const isProtectedRoute = ['/game', '/lobby', '/scores', '/profile'].some(route => 
    location.pathname.startsWith(route)
  );

  return (
    <>
      {!isPublicRoute && isProtectedRoute && <Header user={session?.user} />}
      <Routes>
        <Route path="/" element={<Home user={session?.user} />} />
        <Route path="/login" element={<Login />} />
        <Route path="/game" element={<Game user={session?.user} />} />
        <Route path="/lobby/:lobbyId" element={<LobbyView user={session?.user} />} />
        <Route path="/scores" element={<Scores user={session?.user} />} />
        <Route path="/profile" element={<Profile user={session?.user} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  )
}

export default App
