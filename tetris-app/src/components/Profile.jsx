import { useState, useRef, useEffect } from 'react'
import Header from './Header'
import '../styles/Profile.css'

function Profile({ user }) {
  const [username, setUsername] = useState('')
  const [saving, setSaving] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')
  const infoBoxRef = useRef(null)
  const avatarRef = useRef(null)
  const [avatarHeight, setAvatarHeight] = useState(80)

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

  useEffect(() => {
    if (infoBoxRef.current) {
      setAvatarHeight(infoBoxRef.current.offsetHeight)
    }
  }, [username, saving])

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