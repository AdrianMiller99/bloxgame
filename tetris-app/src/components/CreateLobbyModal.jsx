/**
 * @fileoverview Create lobby modal component for lobby creation.
 * Provides a form interface for creating new game lobbies with name and optional password.
 * 
 * @author Adrian, Marco and Shukanand
 * @version 1.0.0
 */

import { useState } from 'react'
import PropTypes from 'prop-types'
import Modal from './Modal'
import '../styles/CreateLobbyModal.css'

/**
 * Create lobby modal component.
 * Displays a form for creating new game lobbies with validation and state management.
 * Automatically clears form data after successful submission.
 * 
 * @component
 * @param {Object} props - Component props
 * @param {boolean} props.isOpen - Whether the modal is currently open/visible
 * @param {Function} props.onClose - Callback function called when modal should close
 * @param {Function} props.onSubmit - Callback function called when form is submitted
 * 
 * @returns {JSX.Element} The create lobby modal with form
 * 
 * @example
 * // Basic usage
 * <CreateLobbyModal 
 *   isOpen={showCreateModal} 
 *   onClose={() => setShowCreateModal(false)}
 *   onSubmit={handleCreateLobby}
 * />
 * 
 * @example
 * // With submission handler
 * const handleCreateLobby = ({ name, password }) => {
 *   console.log('Creating lobby:', name, password);
 *   // API call to create lobby
 * };
 */
function CreateLobbyModal({ isOpen, onClose, onSubmit }) {
  /**
   * State for the lobby name input.
   * @type {[string, Function]}
   */
  const [lobbyName, setLobbyName] = useState('')
  
  /**
   * State for the optional password input.
   * @type {[string, Function]}
   */
  const [password, setPassword] = useState('')

  /**
   * Handle form submission.
   * Prevents default form behavior, calls onSubmit with form data,
   * clears the form, and closes the modal.
   * 
   * @function
   * @param {Event} e - Form submission event
   * 
   * @example
   * // Form data passed to onSubmit:
   * // { name: "My Lobby", password: "secret123" }
   */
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
        <h2>Create New Lobby</h2>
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

/**
 * PropTypes for the CreateLobbyModal component.
 * @type {Object}
 */
CreateLobbyModal.propTypes = {
  /** Whether the modal is currently open/visible */
  isOpen: PropTypes.bool.isRequired,
  /** Callback function called when modal should close */
  onClose: PropTypes.func.isRequired,
  /** Callback function called when form is submitted with { name, password } */
  onSubmit: PropTypes.func.isRequired
}

export default CreateLobbyModal 