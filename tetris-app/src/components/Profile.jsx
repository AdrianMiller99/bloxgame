import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import Header from './Header'
import '../styles/Profile.css'

function Profile({ user }) {
    const [profileData, setProfileData] = useState(null)
    const [scores, setScores] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)
    const [showScores, setShowScores] = useState(false)

    useEffect(() => {
        const fetchProfile = async () => {
            try {
                // Hole User-Daten
                let { data: userData, error: userError } = await supabase
                    .from('users')
                    .select('id, username, high_score, total_games_played')
                    .eq('id', user.id)
                    .single()
                if (userError) throw userError

                setProfileData(userData)
            } catch (err) {
                setError(err.message)
            }
        }
        fetchProfile()
    }, [user.id])

    const fetchScores = async () => {
        try {
            setLoading(true)
            // Hole die letzten 10 Scores, sortiert nach Datum (oder Score, je nach Wunsch)
            let { data: gameScores, error: scoresError } = await supabase
                .from('game_scores')
                .select('*')
                .eq('user_id', user.id)
                .order('created_at', { ascending: false })
                .limit(10)
            if (scoresError) throw scoresError

            setScores(gameScores)
        } catch (err) {
            setError(err.message)
        } finally {
            setLoading(false)
        }
    }

    const handleShowScores = () => {
        // Beim Klick auf den Button die Scores abrufen und anzeigen
        fetchScores()
        setShowScores(true)
    }

    if (!user) {
        return <div>Please log in to view your profile.</div>
    }

    return (
        <div className="profile-container">
            <Header user={user} />
            <main className="profile-content">
                <h2>{profileData?.username}'s Profile</h2>
                <div className="stats">
                    <p><strong>High Score:</strong> {profileData?.high_score || 0}</p>
                    <p><strong>Total Games Played:</strong> {profileData?.total_games_played || 0}</p>
                </div>
                <button className="button primary" onClick={handleShowScores}>
                    Show Last 10 Scores
                </button>
                {loading && <p>Loading scores...</p>}
                {error && <p>Error: {error}</p>}
                {showScores && !loading && scores.length > 0 && (
                    <>
                        <h3>Your Latest Scores</h3>
                        <table className="scores-table">
                            <thead>
                            <tr>
                                <th>Score</th>
                                <th>Lines Cleared</th>
                                <th>Date Achieved</th>
                            </tr>
                            </thead>
                            <tbody>
                            {scores.map(scoreEntry => (
                                <tr key={scoreEntry.id}>
                                    <td>{scoreEntry.score}</td>
                                    <td>{scoreEntry.lines_cleared}</td>
                                    <td>{new Date(scoreEntry.created_at).toLocaleDateString()}</td>
                                </tr>
                            ))}
                            </tbody>
                        </table>
                    </>
                )}
            </main>
        </div>
    )
}

export default Profile
