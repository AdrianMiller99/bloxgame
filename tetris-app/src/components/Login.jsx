/**
 * @fileoverview Login component for user authentication.
 * Provides OAuth login options (Google and GitHub) with redirect handling for invite links.
 * Manages authentication state and error handling during the login process.
 * 
 * @author Adrian, Marco and Shukanand
 * @version 1.0.0
 */

import '../styles/Login.css'
import { supabase } from '../lib/supabase'
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom'
import { useState } from 'react'

/**
 * API URL for backend services.
 * @type {string}
 */
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'

/**
 * Redirect URL for OAuth authentication.
 * Uses environment variable or current origin as fallback.
 * @type {string}
 */
const REDIRECT_URL = import.meta.env.VITE_REDIRECT_URL || window.location.origin

/**
 * Login component for user authentication.
 * Provides OAuth login options with Google and GitHub providers.
 * Handles redirect URLs for invite links and post-login navigation.
 * 
 * @component
 * @returns {JSX.Element} The login page with OAuth options
 * 
 * @description
 * Features:
 * - OAuth authentication with Google and GitHub
 * - Invite link handling with proper redirects
 * - Error state management and display
 * - Automatic logout before new login attempts
 * - Flexible redirect URL handling based on context
 * 
 * @example
 * // Basic login page
 * <Login />
 * 
 * @example
 * // Login with invite link (URL: /login?invite=true&returnTo=/lobby/123)
 * // Automatically handles invite context and redirects appropriately
 */
function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  
  /**
   * Error state for login failures.
   * @type {[string|null, Function]}
   */
  const [error, setError] = useState(null);
  
  /**
   * Determine where to redirect after successful login.
   * Priority: URL params > location state > default (/game)
   * @type {string}
   */
  const returnTo = searchParams.get('returnTo') || location.state?.returnTo || '/game';
  
  /**
   * Check if this login was triggered by an invite link.
   * @type {boolean}
   */
  const isInvite = searchParams.get('invite') === 'true';

  /**
   * Handle OAuth login for any supported provider.
   * Manages logout, redirect URL configuration, and error handling.
   * 
   * @async
   * @function
   * @param {string} provider - OAuth provider name ('google' or 'github')
   * 
   * @throws {Error} Authentication errors from Supabase
   * 
   * @example
   * await handleOAuthLogin('google');
   */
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

      // Clear any existing session before new login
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

  /**
   * Handle Google OAuth login.
   * @function
   */
  const handleGoogleLogin = () => handleOAuthLogin('google');
  
  /**
   * Handle GitHub OAuth login.
   * @function
   */
  const handleGithubLogin = () => handleOAuthLogin('github');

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
        </div>
      </div>
    </div>
  );
}

export default Login; 