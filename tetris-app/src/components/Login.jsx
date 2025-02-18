import '../styles/Login.css'
import { supabase } from '../lib/supabase'
import { useNavigate } from 'react-router-dom'
import { useEffect } from 'react'

function Login() {
  const navigate = useNavigate();

  useEffect(() => {
    // Check if user is already authenticated
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        navigate('/game')
      }
    })

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        navigate('/game')
      }
    })

    return () => subscription.unsubscribe()
  }, [navigate])

  const handleGoogleLogin = async () => {
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/game`
        }
      })
      
      if (error) throw error
    } catch (error) {
      console.error('Error:', error.message)
    }
  }

  const handleGithubLogin = async () => {
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'github',
        options: {
          redirectTo: `${window.location.origin}/game`
        }
      })
      
      if (error) throw error
    } catch (error) {
      console.error('Error:', error.message)
    }
  }

  const handleGuestLogin = () => {
    navigate('/game', { state: { isGuest: true } })
  }

  return (
    <div className="login-container">
      <div className="login-box">
        <h2>Welcome to Block Duel</h2>
        <div className="login-options">
          <button className="login-button google" onClick={handleGoogleLogin}>
            <img src="/google-icon.svg" alt="Google" />
            Continue with Google
          </button>
          <button className="login-button github" onClick={handleGithubLogin}>
            <img src="/github-icon.svg" alt="GitHub" />
            Continue with GitHub
          </button>
          <div className="divider">
            <span>or</span>
          </div>
          <button className="login-button guest" onClick={handleGuestLogin}>
            Play as Guest
          </button>
        </div>
      </div>
    </div>
  )
}

export default Login 