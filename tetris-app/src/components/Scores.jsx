import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import Header from './Header'
import '../styles/Scores.css'


const API_URL = import.meta.env.VITE_API_URL

function getDisplayName(user, currentUserId, idFromScore) {
  if ((user && String(user.id) === String(currentUserId)) || String(idFromScore) === String(currentUserId)) {
    return 'Du';
  }
  if (user && user.username) {
    return user.username;
  }
  if (user && user.email) {
    return user.email.split('@')[0];
  }
  if (user && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(user.id)) {
    return 'Gast';
  }
  if (idFromScore && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(idFromScore)) {
    return 'Gast';
  }
  return 'Unbekannt';
}

function formatDate(dateString) {
  const d = new Date(dateString)
  return d.toLocaleDateString('de-DE')
}

function Scores({ user }) {
  const [globalScores, setGlobalScores] = useState([])
  const [userScores, setUserScores] = useState([])
  const [globalTotal, setGlobalTotal] = useState(0)
  const [userTotal, setUserTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('global')
  const [globalPage, setGlobalPage] = useState(1)
  const [userPage, setUserPage] = useState(1)
  const [userMap, setUserMap] = useState({})
  const PAGE_SIZE = 10

  const fetchUserInfos = async (ids) => {
    if (!ids.length) return {}
    const { data, error } = await supabase
      .from('users')
      .select('id, email, username')
      .in('id', ids)
    if (error) {
      console.error('Error fetching user infos:', error)
      return {}
    }
    const map = {}
    data.forEach(u => { 
      map[u.id] = {
        id: u.id,
        email: u.email || '',
        username: u.username || (u.email ? u.email.split('@')[0] : 'Gast')
      }
    })
    return map
  }

  useEffect(() => {
    const fetchScores = async () => {
      setLoading(true)
      const uid = user?.id
      // Fetch global scores
      const globalRes = await fetch(`${API_URL}/api/scores/global?page=${globalPage}&limit=${PAGE_SIZE}`)
      const globalJson = await globalRes.json()
      setGlobalScores(globalJson.data)
      setGlobalTotal(globalJson.total)

      // Fetch user scores if logged in
      let userData = []
      let userTotalCount = 0
      if (uid) {
        const userRes = await fetch(`${API_URL}/api/scores/user/${uid}?page=${userPage}&limit=${PAGE_SIZE}`)
        const userJson = await userRes.json()
        userData = userJson.data
        userTotalCount = userJson.total
        setUserScores(userData)
        setUserTotal(userTotalCount)
      }

      // Alle User-IDs aus beiden Listen sammeln
      const allIds = [
        ...globalJson.data.map(s => s.user1_id),
        ...globalJson.data.map(s => s.user2_id),
        ...userData.map(s => s.user1_id),
        ...userData.map(s => s.user2_id)
      ].filter(Boolean)
      const uniqueIds = Array.from(new Set(allIds))
      let map = await fetchUserInfos(uniqueIds)
      // Eigene User-Info ergänzen, falls nicht vorhanden
      if (uid && user && !map[uid]) {
        map[uid] = { 
          id: uid, 
          email: user.email || '', 
          username: user.email ? user.email.split('@')[0] : 'Gast'
        }
      }
      setUserMap(map)
      setLoading(false)
    }
    fetchScores()
  }, [globalPage, userPage, user])

  // Pagination-Handler
  const handleGlobalPrev = () => setGlobalPage((p) => Math.max(1, p - 1))
  const handleGlobalNext = () => setGlobalPage((p) => p * PAGE_SIZE < globalTotal ? p + 1 : p)
  const handleUserPrev = () => setUserPage((p) => Math.max(1, p - 1))
  const handleUserNext = () => setUserPage((p) => p * PAGE_SIZE < userTotal ? p + 1 : p)

  return (
    <div>
      <Header user={user} />
      <div className="scores-container" style={{paddingTop: 40}}>
        <h2 style={{marginBottom: 16}}>Score Übersicht</h2>
        <div className="tabs">
          <button 
            className={activeTab === 'global' ? 'active' : ''} 
            onClick={() => setActiveTab('global')}
          >
            Global
          </button>
          <button 
            className={activeTab === 'user' ? 'active' : ''} 
            onClick={() => setActiveTab('user')}
          >
            My Scores
          </button>
        </div>
        {loading ? <p>Loading...</p> : (
          <>
            <table className="scores-table">
              <thead>
                <tr>
                  <th>Score</th>
                  <th>Lines Cleared</th>
                  <th>User 1</th>
                  <th>User 2</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {(activeTab === 'global' ? globalScores : userScores).map((score) => (
                  <tr key={score.id}>
                    <td>{score.score}</td>
                    <td>{score.lines_cleared}</td>
                    <td>{getDisplayName(userMap[score.user1_id], user?.id, score.user1_id)}</td>
                    <td>{getDisplayName(userMap[score.user2_id], user?.id, score.user2_id)}</td>
                    <td>{formatDate(score.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="pagination">
              {activeTab === 'global' ? (
                <>
                  <button className="button secondary" onClick={handleGlobalPrev} disabled={globalPage === 1}>Vorherige</button>
                  <span style={{margin: '0 12px'}}>Seite {globalPage} / {Math.ceil(globalTotal / PAGE_SIZE) || 1}</span>
                  <button className="button secondary" onClick={handleGlobalNext} disabled={globalPage * PAGE_SIZE >= globalTotal}>Nächste</button>
                </>
              ) : (
                <>
                  <button className="button secondary" onClick={handleUserPrev} disabled={userPage === 1}>Vorherige</button>
                  <span style={{margin: '0 12px'}}>Seite {userPage} / {Math.ceil(userTotal / PAGE_SIZE) || 1}</span>
                  <button className="button secondary" onClick={handleUserNext} disabled={userPage * PAGE_SIZE >= userTotal}>Nächste</button>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export default Scores 