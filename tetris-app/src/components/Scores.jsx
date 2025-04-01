import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import Header from './Header.jsx'
import '../styles/Scores.css'

function Score({ user }) {
  const [scores, setScores] = useState([])
  const [filteredScores, setFilteredScores] = useState([])
  const [view, setView] = useState('all')

  useEffect(() => {
    fetchScores()
  }, [])

  useEffect(() => {
    filterScores()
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

  const filterScores = () => {
    console.log(user?.user_metadata?.id)
    console.log(scores)
    if (view === 'my') {
      setFilteredScores(scores.filter(score => score.user1_id === user?.user_metadata?.id || score.user2_id === user?.user_metadata?.id))
    } else {
      setFilteredScores(scores)
    }
    console.log(filteredScores)
  }

  const handleTabClick = (newView) => {
    setView(newView)
  }

  return (
      <div>
        <Header user={user} />
        <main className="main-content">
          <div className="score-container">
            <div className="tabs">
              <button onClick={() => handleTabClick('all')}>All Scores</button>
              <button onClick={() => handleTabClick('my')}>My Scores</button>
            </div>
            <div className="score-table">
              {filteredScores.length === 0 ? (
                  <h5>No scores available</h5>
              ) : (
                  <table>
                    <thead>
                    <tr>
                      <th>Score</th>
                      <th>Lines Cleared</th>
                      <th>Lobby Id</th>
                      <th>User1 Id</th>
                      <th>User2 Id</th>
                    </tr>
                    </thead>
                    <tbody>
                    {filteredScores.map(score => (
                        <tr key={score.id}>
                          <td>{score.score}</td>
                          <td>{score.lines_cleared}</td>
                          <td>{score.lobby_id}</td>
                          <td>{score.user1_id}</td>
                          <td>{score.user2_id}</td>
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

export default Score