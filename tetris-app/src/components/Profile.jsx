import { useState, useRef, useEffect } from 'react'
import Header from './Header'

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
        <div className="scores-container" style={{paddingTop: 40}}>
          <h2>Profil</h2>
          <p>Du bist nicht eingeloggt.</p>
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
        throw new Error(data.error || 'Fehler beim Speichern!')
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
      <div className="scores-container" style={{paddingTop: 40, maxWidth: 500}}>
        <h2>Profil</h2>
        <div style={{display: 'flex', alignItems: 'stretch', marginBottom: 24}}>
          <img
            ref={avatarRef}
            src={user.user_metadata?.avatar_url || '/avatar.svg'}
            alt="Avatar"
            style={{height: avatarHeight, width: avatarHeight, borderRadius: '50%', marginRight: 24, objectFit: 'cover', transition: 'height 0.2s'}}
          />
          <div ref={infoBoxRef} style={{flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center'}}>
            <div><strong>E-Mail:</strong> {user.email}</div>
            <div style={{marginTop: 12, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', width: '100%'}}>
              <div style={{display: 'flex', alignItems: 'center', width: '100%'}}>
                <strong style={{marginRight: 8}}>Username:</strong>
                <input
                  type="text"
                  value={username}
                  onChange={e => setUsername(e.target.value)}
                  style={{
                    padding: 0,
                    fontSize: 18,
                    fontWeight: 'bold',
                    border: 'none',
                    background: 'transparent',
                    outline: 'none',
                    width: '100%'
                  }}
                  disabled={saving}
                />
              </div>
              <button
                onClick={handleSave}
                disabled={saving || !username.trim()}
                style={{padding: '6px 18px', marginTop: 10}}
              >
                {saving ? 'Speichern...' : 'Speichern'}
              </button>
              {success && <span style={{color: 'green', marginLeft: 8}}>Gespeichert!</span>}
              {error && <span style={{color: 'red', marginLeft: 8}}>{error}</span>}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Profile 