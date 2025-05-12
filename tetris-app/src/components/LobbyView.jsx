import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import TetrisBoard from './TetrisBoard'
import '../styles/LobbyView.css'

function LobbyView({ user }) {
  const { lobbyId } = useParams()
  const navigate = useNavigate()
  const [lobby, setLobby] = useState(null)
  const [gameId, setGameId] = useState(null)
  const [isPlayer1, setIsPlayer1] = useState(false)
  const [player1Name, setPlayer1Name] = useState('')
  const [player2Name, setPlayer2Name] = useState('')

  useEffect(() => {
    // Subscribe to lobby updates
    const channel = supabase
      .channel(`lobby_${lobbyId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'lobbies',
          filter: `id=eq.${lobbyId}`
        },
        async (payload) => {
          console.log('Lobby update:', payload)
          setLobby(payload.new)
          
          // If a game has been created, update the gameId
          if (payload.new.current_game_id) {
            setGameId(payload.new.current_game_id)
          }
          
          // Fetch player names when lobby updates
          if (payload.new.host_id) {
            const { data: hostData } = await supabase
              .from('users')
              .select('username')
              .eq('id', payload.new.host_id)
              .single()
            setPlayer1Name(hostData?.username || 'Anonymous')
          }
          
          if (payload.new.player2_id) {
            const { data: player2Data } = await supabase
              .from('users')
              .select('username')
              .eq('id', payload.new.player2_id)
              .single()
            setPlayer2Name(player2Data?.username || 'Anonymous')
          }
        }
      )
      .subscribe()

    // Subscribe to game updates
    const gameChannel = supabase
      .channel(`game_${lobbyId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'games',
          filter: `lobby_id=eq.${lobbyId}`
        },
        (payload) => {
          console.log('Game update:', payload)
          if (payload.new) {
            setGameId(payload.new.id)
          }
        }
      )
      .subscribe()

    // Initial fetch of lobby data
    const fetchLobby = async () => {
      const { data: lobbyData, error } = await supabase
        .from('lobbies')
        .select('*')
        .eq('id', lobbyId)
        .single()
      
      if (error) {
        console.error('Error fetching lobby:', error)
        return
      }
      
      setLobby(lobbyData)
      if (lobbyData.current_game_id) {
        setGameId(lobbyData.current_game_id)
      }
      
      // Set player role
      setIsPlayer1(lobbyData.host_id === user?.id)
      
      // Fetch player names
      if (lobbyData.host_id) {
        const { data: hostData } = await supabase
          .from('users')
          .select('username')
          .eq('id', lobbyData.host_id)
          .single()
        setPlayer1Name(hostData?.username || 'Anonymous')
      }
      
      if (lobbyData.player2_id) {
        const { data: player2Data } = await supabase
          .from('users')
          .select('username')
          .eq('id', lobbyData.player2_id)
          .single()
        setPlayer2Name(player2Data?.username || 'Anonymous')
      }
    }
    
    fetchLobby()

    return () => {
      supabase.removeChannel(channel)
      supabase.removeChannel(gameChannel)
    }
  }, [lobbyId, user?.id])

  const startGame = async () => {
    try {
      console.log('Starting game with data:', { lobbyId, playerId: user?.id })
      
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/games/from-lobby`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          lobbyId,
          playerId: user?.id
        }),
      })
      
      console.log('Response status:', response.status)
      const responseText = await response.text()
      console.log('Raw response:', responseText)
      
      if (!response.ok) {
        try {
          const errorData = JSON.parse(responseText)
          throw new Error(errorData.error || 'Failed to start game')
        } catch (parseError) {
          console.error('Error parsing error response:', parseError)
          throw new Error(`Failed to start game: ${responseText}`)
        }
      }
      
      const game = JSON.parse(responseText)
      console.log('Game created:', game)
      setGameId(game.id)
    } catch (error) {
      console.error('Error starting game:', error)
      alert(error.message)
    }
  }

  if (!lobby) return <div>Loading lobby...</div>

  return (
    <div className="lobby-view">
      <div className="lobby-info">
        <h2>{lobby.name}</h2>
        <div className="players">
          <div className="player">
            <span>Player 1: {lobby.host_id === user?.id ? 'You' : player1Name}</span>
          </div>
          <div className="player">
            <span>Player 2: {lobby.player2_id === user?.id ? 'You' : (lobby.player2_id ? player2Name : 'Waiting...')}</span>
          </div>
        </div>
      </div>

      {gameId ? (
        <TetrisBoard
          gameId={gameId}
          playerId={user?.id}
          isPlayer1={isPlayer1}
        />
      ) : (
        <div className="game-controls">
          {lobby.host_id === user?.id && (
            <button
              className="button primary"
              onClick={startGame}
              disabled={!lobby.player2_id}
            >
              Start Game
            </button>
          )}
          {!lobby.player2_id && lobby.host_id !== user?.id && (
            <p>Waiting for host to start the game...</p>
          )}
        </div>
      )}
    </div>
  )
}

export default LobbyView 