/**
 * @fileoverview Game over modal component for displaying end game results.
 * Shows the final score and reason for game ending with navigation back to lobby browser.
 * 
 * @author Adrian, Marco and Shukanand
 * @version 1.0.0
 */

import React from 'react';
import '../styles/GameOverModal.css';

/**
 * Game over modal component.
 * Displays when a game ends, showing the final score and reason for ending.
 * Provides a button to return to the lobby browser for starting a new game.
 * 
 * @component
 * @param {Object} props - Component props
 * @param {number} props.score - Final score achieved in the game
 * @param {Function} props.onReturn - Callback function to return to lobby browser
 * @param {string} [props.reason] - Reason for game ending ('player_left', 'game_over', etc.)
 * 
 * @returns {JSX.Element} The game over modal overlay
 * 
 * @example
 * // Game over due to filled board
 * <GameOverModal 
 *   score={1500} 
 *   onReturn={() => navigate('/game')} 
 *   reason="game_over" 
 * />
 * 
 * @example
 * // Game over due to player leaving
 * <GameOverModal 
 *   score={800} 
 *   onReturn={() => navigate('/game')} 
 *   reason="player_left" 
 * />
 */
function GameOverModal({ score, onReturn, reason }) {
  return (
    <div className="game-over-modal-backdrop">
      <div className="game-over-modal">
        <h2>{reason === 'player_left' ? 'Other Player Left' : 'Game Over'}</h2>
        <div className="score-display">Your Score: {score}</div>
        <button className="button primary" onClick={onReturn}>
          Return to Lobby Browser
        </button>
      </div>
    </div>
  );
}

export default GameOverModal;
