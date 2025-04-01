import { useState } from 'react'
import PropTypes from 'prop-types'
import Modal from './Modal'
import '../styles/CreateLobbyModal.css'
import '../styles/layout.css'

function CreateLobbyModal({ isOpen, onClose, onSubmit }) {
  const [lobbyName, setLobbyName] = useState('')
  const [password, setPassword] = useState('')

  const handleSubmit = (e) => {
    e.preventDefault()
    onSubmit({ name: lobbyName, password })
    setLobbyName('')
    setPassword('')
    onClose()
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose}>
      <form onSubmit={handleSubmit} className="create-lobby-form">
        <h3>Create New Lobby</h3>
        <div className="form-group">
          <label htmlFor="lobbyName">Lobby Name</label>
          <input
            type="text"
            id="lobbyName"
            value={lobbyName}
            onChange={(e) => setLobbyName(e.target.value)}
            placeholder="Enter lobby name"
            autoFocus
          />
        </div>
        <div className="form-group">
          <label htmlFor="password">Password (Optional)</label>
          <input
            type="password"
            id="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter password"
          />
        </div>
        <div className="form-actions">
          <button type="button" className="button secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="button primary" disabled={!lobbyName.trim()}>
            Create
          </button>
        </div>
      </form>
    </Modal>
  )
}

CreateLobbyModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onSubmit: PropTypes.func.isRequired
}

export default CreateLobbyModal 