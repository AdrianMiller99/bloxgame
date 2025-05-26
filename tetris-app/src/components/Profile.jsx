/**
 * @fileoverview Profile component for user profile management and settings.
 * Allows authenticated users to view and edit their profile information including
 * username updates with real-time validation and saving functionality.
 * @author Adrian, Marco and Shukanand
 * @version 1.0.0
 */

import { useState, useRef, useEffect } from 'react'
import Header from './Header'
import '../styles/Profile.css'

/**
 * Profile component for managing user profile information
 * @component
 * @param {Object} props - Component props
 * @param {Object|null} props.user - Current authenticated user object
 * @param {string} props.user.id - User's unique identifier
 * @param {string} props.user.email - User's email address
 * @param {Object} props.user.user_metadata - User metadata from authentication provider
 * @param {string} props.user.user_metadata.avatar_url - URL to user's avatar image
 * @returns {JSX.Element} Profile management interface
 * 
 * @description
 * This component provides a user profile management interface with:
 * - User avatar display with fallback
 * - Email display (read-only)
 * - Username editing with validation
 * - Real-time save functionality
 * - Error handling and success feedback
 * - Responsive layout with dynamic avatar sizing
 * 
 * @example
 * // Basic usage with authenticated user
 * <Profile user={{
 *   id: "123",
 *   email: "user@example.com",
 *   user_metadata: { avatar_url: "https://example.com/avatar.jpg" }
 * }} />
 * 
 * // Usage without authentication (shows login prompt)
 * <Profile user={null} />
 */
function Profile({ user }) {
  /** @type {[string, Function]} Username state */
  const [username, setUsername] = useState('')
  
  /** @type {[boolean, Function]} Saving operation state */
  const [saving, setSaving] = useState(false)
  
  /** @type {[boolean, Function]} Success message state */
  const [success, setSuccess] = useState(false)
  
  /** @type {[string, Function]} Error message state */
  const [error, setError] = useState('')
  
  /** @type {React.RefObject} Reference to info box for height calculation */
  const infoBoxRef = useRef(null)
  
  /** @type {React.RefObject} Reference to avatar element */
  const avatarRef = useRef(null)
  
  /** @type {[number, Function]} Dynamic avatar height state */
  const [avatarHeight, setAvatarHeight] = useState(80)

  /**
   * Fetches user data and initializes username field
   * @effect
   * @dependency [user?.id] - Runs when user ID changes
   */
  useEffect(() => {
    if (!user?.id) return;
    const fetchUser = async () => {
      try {
        const res = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:3001'}/api/users/${user.id}`)
        if (res.ok) {
          const data = await res.json()
          setUsername(data.username || user.email?.split('@')[0] || '')
        } else {
          setUsername(user.email?.split('@')[0] || '')
        }
      } catch {
        setUsername(user.email?.split('@')[0] || '')
      }
    }
    fetchUser()
    // eslint-disable-next-line
  }, [user?.id])

  /**
   * Updates avatar height to match info box height for responsive layout
   * @effect
   * @dependency [username, saving] - Runs when content changes affect layout
   */
  useEffect(() => {
    if (infoBoxRef.current) {
      setAvatarHeight(infoBoxRef.current.offsetHeight)
    }
  }, [username, saving])

  // Early return for unauthenticated users
  if (!user) {
    return (
      <div>
        <Header user={null} />
        <div className="profile-container">
          <div className="profile-content">
              <div className="profile-no-user">
              <h2>Profile</h2>
              <p>You're not logged in.</p>
            </div>
          </div>
        </div>
      </div>
    )
  }

  /**
   * Handles saving user profile changes to the backend
   * @async
   * @function handleSave
   * @throws {Error} When save operation fails
   * 
   * @description
   * Validates and saves the username to the backend API. Provides
   * real-time feedback through loading states and error/success messages.
   */
  const handleSave = async () => {
    setSaving(true)
    setError('')
    setSuccess(false)
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:3001'}/api/users`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: user.id, username, email: user.email }),
      })
      if (!res.ok) {
        let data = {}
        try {
          data = await res.json()
        } catch {}
        throw new Error(data.error || 'Saving error	!')
      }
      setSuccess(true)
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <Header user={user} />
      <div className="profile-container">
          <div className="profile-content">
          <h2>Profile</h2>
            <div className="profile-box">
              <div className="profile-main-row">
                <img
                  ref={avatarRef}
                  src={user.user_metadata?.avatar_url || '/avatar.svg'}
                  alt="Avatar"
                  className="profile-avatar"
                />
                <div ref={infoBoxRef} className="profile-info-box">
                  <div className="profile-email"><strong>E-Mail:</strong> {user.email}</div>
                  <div className="profile-username-row">
                    <div className="profile-username-label"><strong>Username:</strong></div>
                    <input
                      type="text"
                      value={username}
                      onChange={e => setUsername(e.target.value)}
                      className="profile-username-input"
                      disabled={saving}
                    />
                  </div>
                  <button
                    onClick={handleSave}
                    disabled={saving || !username.trim()}
                    className="profile-save-btn"
                  >
                    {saving ? 'Saving...' : 'Saving'}
                  </button>
                  <div className="profile-status-row">
                    {success && <span className="profile-success">Saved!</span>}
                    {error && <span className="profile-error">{error}</span>}
                  </div>
                </div>
              </div>
            </div>
          </div>
      </div>
    </div>
  )
}

export default Profile 