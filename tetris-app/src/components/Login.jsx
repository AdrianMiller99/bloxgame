import '../styles/Login.css'
import { supabase } from '../lib/supabase'
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom'
import { useState, useEffect } from 'react'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'
// Get the production URL from environment or use current origin
const REDIRECT_URL = import.meta.env.VITE_REDIRECT_URL || window.location.origin

function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [error, setError] = useState(null);
  
  // Get returnTo from URL params first, then location state, then default to /game
  const returnTo = searchParams.get('returnTo') || location.state?.returnTo || '/game';
  // Check if this login was triggered by an invite link
  const isInvite = searchParams.get('invite') === 'true';

  useEffect(() => {
    // Check if we have a session
    const checkSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        console.log('Session found, redirecting to:', returnTo);
        navigate(returnTo, { replace: true });
      }
    };

    checkSession();
  }, [returnTo, navigate]);

  const handleOAuthLogin = async (provider) => {
    try {
      setError(null);
      
      // For invite links, always use the current origin to ensure proper redirect back
      const effectiveRedirectUrl = isInvite ? window.location.origin : (REDIRECT_URL || window.location.origin);
      
      console.log('Starting OAuth Login:', {
        provider,
        returnTo,
        effectiveRedirectUrl,
        isInvite,
        fullRedirectUrl: `${effectiveRedirectUrl}${returnTo}`
      });

      await supabase.auth.signOut();
      
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          skipBrowserRedirect: false,
          redirectTo: `${effectiveRedirectUrl}${returnTo}`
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
    navigate(returnTo, { replace: true, state: { isGuest: true } });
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