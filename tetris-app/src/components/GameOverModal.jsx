import React from 'react';
import '../styles/GameOverModal.css';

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
