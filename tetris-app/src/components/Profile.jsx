import Header from './Header'

function Profile({ user }) {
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

  return (
    <div>
      <Header user={user} />
      <div className="scores-container" style={{paddingTop: 40, maxWidth: 500}}>
        <h2>Profil</h2>
        <div style={{display: 'flex', alignItems: 'center', marginBottom: 24}}>
          <img
            src={user.user_metadata?.avatar_url || '/avatar.svg'}
            alt="Avatar"
            style={{width: 80, height: 80, borderRadius: '50%', marginRight: 24, objectFit: 'cover'}}
          />
          <div>
            <div><strong>E-Mail:</strong> {user.email}</div>
            <div><strong>User-ID:</strong> {user.id}</div>
            {user.user_metadata?.name && <div><strong>Name:</strong> {user.user_metadata.name}</div>}
          </div>
        </div>
        <h3>Weitere Informationen</h3>
        <pre style={{background: '#222', color: '#fff', padding: 12, borderRadius: 8, fontSize: 14}}>
          {JSON.stringify(user, null, 2)}
        </pre>
      </div>
    </div>
  )
}

export default Profile 