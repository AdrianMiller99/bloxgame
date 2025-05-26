/**
 * @fileoverview Scores component for displaying global and user-specific Tetris game scores
 * with pagination, ranking, and user information. Provides both global leaderboard and 
 * personal score history with real-time user data fetching.
 * @author Adrian, Marco and Shukanand
 * @version 1.0.0
 */

import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import Header from './Header'
import '../styles/Scores.css'

const API_URL = import.meta.env.VITE_API_URL

/**
 * Generates a display name for a user based on available information
 * @function getDisplayName
 * @param {Object} user - User object from database
 * @param {string} currentUserId - ID of the currently logged-in user
 * @param {string} idFromScore - User ID from the score record
 * @returns {string} Display name for the user
 * @example
 * // Returns "Du" for current user
 * getDisplayName(userObj, "123", "123")
 * 
 * // Returns username if available
 * getDisplayName({username: "player1"}, "123", "456")
 * 
 * // Returns "Gast" for guest users
 * getDisplayName(null, "123", "uuid-string")
 */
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

/**
 * Formats a date string to German locale format
 * @function formatDate
 * @param {string} dateString - ISO date string
 * @returns {string} Formatted date in DD.MM.YYYY format
 * @example
 * formatDate("2024-01-15T10:30:00Z") // Returns "15.01.2024"
 */
function formatDate(dateString) {
  const d = new Date(dateString)
  return d.toLocaleDateString('de-DE')
}

/**
 * Calculates the global rank of a score based on all score IDs
 * @function getGlobalRank
 * @param {string} scoreId - ID of the score to rank
 * @param {string[]} allIds - Array of all score IDs in ranking order
 * @returns {number|null} Global rank (1-based) or null if not found
 * @example
 * getGlobalRank("score123", ["score456", "score123", "score789"]) // Returns 2
 */
function getGlobalRank(scoreId, allIds) {
  const idx = allIds.indexOf(scoreId);
  return idx !== -1 ? idx + 1 : null;
}

/**
 * Scores component for displaying Tetris game leaderboards and user statistics
 * @component
 * @param {Object} props - Component props
 * @param {Object} props.user - Current authenticated user object
 * @param {string} props.user.id - User's unique identifier
 * @param {string} props.user.email - User's email address
 * @returns {JSX.Element} Scores page with global and personal leaderboards
 * 
 * @description
 * This component provides a comprehensive score viewing interface with:
 * - Global leaderboard with pagination
 * - Personal score history for authenticated users
 * - Personal highscore display with global ranking
 * - User information fetching and display
 * - Tab-based navigation between global and personal scores
 * 
 * @example
 * // Basic usage with authenticated user
 * <Scores user={{id: "123", email: "user@example.com"}} />
 * 
 * // Usage without authentication (shows only global scores)
 * <Scores user={null} />
 */
function Scores({ user }) {
  // State for global scores and pagination
  const [globalScores, setGlobalScores] = useState([])
  const [userScores, setUserScores] = useState([])
  const [globalTotal, setGlobalTotal] = useState(0)
  const [userTotal, setUserTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('global')
  const [globalPage, setGlobalPage] = useState(1)
  const [userPage, setUserPage] = useState(1)
  const [userMap, setUserMap] = useState({})
  const [allGlobalScoreIds, setAllGlobalScoreIds] = useState([])
  const PAGE_SIZE = 10

  /**
   * Fetches all global score IDs for ranking calculations
   * @effect
   * @dependency [] - Runs once on component mount
   */
  useEffect(() => {
    const fetchAllScoreIds = async () => {
      try {
        const res = await fetch(`${API_URL}/api/scores/global-ids`)
        const json = await res.json()
        setAllGlobalScoreIds(json.ids)
      } catch (e) {
        setAllGlobalScoreIds([])
      }
    }
    fetchAllScoreIds()
  }, [])

  /**
   * Fetches paginated scores and user information
   * @effect
   * @dependency [globalPage, userPage, user] - Runs when pagination or user changes
   */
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

  /**
   * Fetches user information from Supabase for given user IDs
   * @async
   * @function fetchUserInfos
   * @param {string[]} ids - Array of user IDs to fetch information for
   * @returns {Promise<Object>} Map of user ID to user information
   * @throws {Error} When Supabase query fails
   */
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

  /**
   * Handles pagination for global scores
   * @function handleGlobalPrev
   */
  const handleGlobalPrev = () => setGlobalPage((p) => Math.max(1, p - 1))
  
  /**
   * Handles pagination for global scores
   * @function handleGlobalNext
   */
  const handleGlobalNext = () => setGlobalPage((p) => p * PAGE_SIZE < globalTotal ? p + 1 : p)
  
  /**
   * Handles pagination for user scores
   * @function handleUserPrev
   */
  const handleUserPrev = () => setUserPage((p) => Math.max(1, p - 1))
  
  /**
   * Handles pagination for user scores
   * @function handleUserNext
   */
  const handleUserNext = () => setUserPage((p) => p * PAGE_SIZE < userTotal ? p + 1 : p)

  // Globales Ranking des persönlichen Highscores berechnen
  const rank = userScores.length > 0 ? getGlobalRank(userScores[0].id, allGlobalScoreIds) : null

  return (
    <div>
      <Header user={user} />
      <div className="scores-container">
        <div className="scores-content">
          <h2>Score Übersicht</h2>
          {user && userScores.length > 0 && rank && (
            <div className="personal-highscore">
              <span>
                <h4 className="label">Highscore: </h4>
                <h4 className="score">{userScores[0].score}</h4>
              </span>
              <span>
                <h4 className="label">With: </h4>
                <h4 className="score">{getDisplayName(
                  userMap[
                    userScores[0].user1_id === user.id
                      ? userScores[0].user2_id
                      : userScores[0].user1_id
                  ],
                  user.id,
                  userScores[0].user1_id === user.id
                    ? userScores[0].user2_id
                    : userScores[0].user1_id
                )}</h4>
              </span>
              <span>
                <h4 className="rank">Rank {rank} Global</h4>
              </span>
            </div>
          )}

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
              <table className="score-table">
                <thead>
                  <tr>
                    <th>Score</th>
                    <th>User 1</th>
                    <th>User 2</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {(activeTab === 'global' ? globalScores : userScores).map((score) => (
                    <tr key={score.id}>
                      <td>{score.score}</td>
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
                    <button className="button-pages" onClick={handleGlobalPrev} disabled={globalPage === 1}>Previous</button>
                    <span style={{ margin: '0 12px' }}>Page {globalPage} / {Math.ceil(globalTotal / PAGE_SIZE) || 1}</span>
                    <button className="button-pages" onClick={handleGlobalNext} disabled={globalPage * PAGE_SIZE >= globalTotal}>Next</button>
                  </>
                ) : (
                  <>
                    <button className="button-pages" onClick={handleUserPrev} disabled={userPage === 1}>Previous</button>
                    <span style={{ margin: '0 12px' }}>Page {userPage} / {Math.ceil(userTotal / PAGE_SIZE) || 1}</span>
                    <button className="button-pages" onClick={handleUserNext} disabled={userPage * PAGE_SIZE >= userTotal}>Next</button>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export default Scores 