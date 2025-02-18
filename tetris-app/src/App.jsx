import { BrowserRouter as Router, Routes, Route, useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'
import './App.css'
import Login from './components/Login'

function Home() {
  const navigate = useNavigate();

  const handlePlayNow = () => {
    navigate('/login');
  };

  return (
    <div className="landing-page">
      <header className="hero">
        <h1>Block Duel</h1>
        <p>Multiplayer PvP Tetris Game</p>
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
      </section>
    </div>
  );
}

function App() {
  const [session, setSession] = useState(null)

  useEffect(() => {
    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
    })

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
    })

    return () => subscription.unsubscribe()
  }, [])

  return (
    <Router>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        {/* Add protected routes here */}
      </Routes>
    </Router>
  )
}

export default App
