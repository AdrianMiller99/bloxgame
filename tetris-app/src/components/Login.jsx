import '../styles/Login.css'
import { supabase } from '../lib/supabase'
import { useNavigate } from 'react-router-dom'
import { useState } from 'react'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'
// Get the production URL from environment or use current origin
const REDIRECT_URL = import.meta.env.VITE_REDIRECT_URL || window.location.origin

function Login() {
  const navigate = useNavigate();
  const [error, setError] = useState(null);

  const handleOAuthLogin = async (provider) => {
    try {
      setError(null);
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${REDIRECT_URL}/game`
        }
      });
      
      if (error) throw error;
    } catch (error) {
      console.error('Error during OAuth login:', error);
      setError(error.message);
    }
  };

  const handleGoogleLogin = () => handleOAuthLogin('google');
  const handleGithubLogin = () => handleOAuthLogin('github');

  const handleGuestLogin = () => {
    navigate('/game', { replace: true, state: { isGuest: true } });
  };

  return (
    <div className="login-container">
      <div className="login-box">
        <h2>Welcome to Blox Game</h2>
        {error && <div className="error-message">{error}</div>}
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
  );
}

export default Login; 