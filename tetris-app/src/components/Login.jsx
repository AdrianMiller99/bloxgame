import '../styles/Login.css'
import { supabase } from '../lib/supabase'
import { useNavigate } from 'react-router-dom'
import { useEffect } from 'react'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'
// Get the production URL from environment or use current origin
const REDIRECT_URL = import.meta.env.VITE_REDIRECT_URL || window.location.origin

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
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (session) {
        // Create user record in Express backend when user is authenticated
        try {
          const { user } = session
          if (user) {
            // Use email as username or a fallback if no email
            const username = user.email?.split('@')[0] || `user_${user.id.substring(0, 8)}`
            await createUserRecord(user.id, username)
          }
        } catch (error) {
          console.error('Error creating user record during auth change:', error)
        }
        navigate('/game')
      }
    })

    return () => subscription.unsubscribe()
  }, [navigate])

  /* const handleGoogleLogin = async () => {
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
  } */

  const handleGoogleLogin = async () => {
    try {
      console.log('Starting Google login...')
      console.log('Redirect URL:', `${REDIRECT_URL}/game`)
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${REDIRECT_URL}/game`,
          queryParams: {
            access_type: 'offline',
            prompt: 'consent',
          },
        }
      })
      
      if (error) {
        console.error('OAuth error:', error)
        throw error
      }
      console.log('OAuth response:', data)
    } catch (error) {
      console.error('Error:', error.message)
    }
  }

  const handleGithubLogin = async () => {
    try {
      console.log('Starting GitHub login...')
      console.log('Redirect URL:', `${REDIRECT_URL}/game`)
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'github',
        options: {
          redirectTo: `${REDIRECT_URL}/game`,
          queryParams: {
            // Add any additional GitHub OAuth parameters if needed
          },
          skipBrowserRedirect: false,
        }
      })
      
      if (error) {
        console.error('OAuth error:', error)
        throw error
      }
      console.log('OAuth response:', data)
    } catch (error) {
      console.error('Error:', error.message)
    }
  }

  const handleGuestLogin = () => {
    navigate('/game', { state: { isGuest: true } })
  }

  const createUserRecord = async (userId, username) => {
    try {
      await fetch(`${API_URL}/api/users`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          id: userId,
          username: username
        }),
      })
    } catch (error) {
      console.error('Error creating user record:', error)
      // Continue anyway - not critical for the login flow
    }
  }

  return (
    <div className="login-container">
      <div className="login-box">
        <h2>Welcome to Blox Game</h2>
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