import '../styles/Login.css'
import { supabase } from '../lib/supabase'
import { useNavigate } from 'react-router-dom'

function Login() {
  const navigate = useNavigate();

  const handleGoogleLogin = async () => {
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin
        }
      })
      
      if (error) throw error
    } catch (error) {
      console.error('Error:', error.message)
    }
  }

  const handleGuestLogin = () => {
    // Implement guest login logic
    navigate('/game') // or wherever you want guests to go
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
          <button className="login-button github">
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