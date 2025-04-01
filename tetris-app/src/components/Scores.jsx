import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import Header from './Header.jsx'
import '../styles/Scores.css'
import '../styles/layout.css'
import PropTypes from 'prop-types'

function Score({ user }) {
  const [scores, setScores] = useState([])
  const [filteredScores, setFilteredScores] = useState([])
  const [view, setView] = useState('all')
  const [personalHighScore, setPersonalHighScore] = useState(0)
  const [maxLinesCleared, setMaxLinesCleared] = useState(0)
  const [totalGamesPlayed, setTotalGamesPlayed] = useState(0)
  const [users, setUsers] = useState({})
  const [lobbies, setLobbies] = useState({})

  useEffect(() => {
    fetchScores()
    fetchUsers()
    fetchLobbies()
  }, [])

  useEffect(() => {
    filterScores()
    calculatePersonalHighScore()
  }, [view, scores])

  const fetchScores = async () => {
    let query = supabase
        .from('game_scores')
        .select('*')

    const { data, error } = await query

    if (error) {
      console.error('Error fetching scores:', error)
    } else {
      setScores(data)
    }
  }

  const fetchUsers = async () => {
    const { data, error } = await supabase
        .from('users')
        .select('id, username')

    if (error) {
      console.error('Error fetching users:', error)
    } else {
      const usersMap = data.reduce((acc, user) => {
        acc[user.id] = user.username
        return acc
      }, {})
      setUsers(usersMap)
    }
  }

  const fetchLobbies = async () => {
    const { data, error } = await supabase
        .from('lobbies')
        .select('id, name')

    if (error) {
      console.error('Error fetching lobbies:', error)
    } else {
      const lobbiesMap = data.reduce((acc, lobby) => {
        acc[lobby.id] = lobby.name
        return acc
      }, {})
      setLobbies(lobbiesMap)
    }
  }

  const filterScores = () => {
    let filtered = scores
    if (view === 'my') {
      filtered = scores.filter(score => score.user1_id === user?.id || score.user2_id === user?.id)
    } else {
      filtered.sort((a, b) => b.score - a.score)
      filtered = filtered.slice(0, 10) // Get the top 10 scores
    }
    setFilteredScores(filtered)
  }

  const calculatePersonalHighScore = () => {
    const personalScores = scores.filter(score => score.user1_id === user?.id || score.user2_id === user?.id)
    const highScore = Math.max(...personalScores.map(score => score.score), 0)
    const maxLines = Math.max(...personalScores.map(score => score.lines_cleared), 0)
    setPersonalHighScore(highScore)
    setMaxLinesCleared(maxLines)
    setTotalGamesPlayed(personalScores.length)
  }

  const handleTabClick = (newView) => {
    setView(newView)
  }

  return (
      <div>
        <Header user={user} />
        <main className="main-content">
          <div className="score-container">
            <div className="personal-highscore">
              <h5>High Score: {personalHighScore}</h5>
              <h5>Max Lines: {maxLinesCleared}</h5>
              <h5>Total Games: {totalGamesPlayed}</h5>
            </div>
            <div className="tabs">
              <button
                  className={`button tab ${view === 'all' ? 'active' : ''}`}
                  onClick={() => handleTabClick('all')}
              >
                Global 10
              </button>
              <button
                  className={`button tab ${view === 'my' ? 'active' : ''}`}
                  onClick={() => handleTabClick('my')}
              >
                My Scores
              </button>
            </div>
            <div className="score-table">
              {filteredScores.length === 0 ? (
                  <h5 className="score-table-empty">No scores available</h5>
              ) : (
                  <table>
                    <thead>
                    <tr>
                      <th><h5>#</h5></th>
                      <th><h5>User 1</h5></th>
                      <th><h5>User 2</h5></th>
                      <th><h5>Lobby</h5></th>
                      <th><h5>Lines</h5></th>
                      <th><h5>Score</h5></th>
                    </tr>
                    </thead>
                    <tbody>
                    {filteredScores.map((score, index) => (
                        <tr key={score.id}>
                          <td><p>{index + 1}</p></td>
                          <td><p>{users[score.user1_id] || 'unknown'}</p></td>
                          <td><p>{users[score.user2_id] || 'unknown'}</p></td>
                          <td><p>{lobbies[score.lobby_id] || score.lobby_id}</p></td>
                          <td><p>{score.lines_cleared}</p></td>
                          <td><p>{score.score}</p></td>
                        </tr>
                    ))}
                    </tbody>
                  </table>
              )}
            </div>
          </div>
        </main>
      </div>
  )
}

Score.propTypes = {
  user: PropTypes.object.isRequired
}

export default Score