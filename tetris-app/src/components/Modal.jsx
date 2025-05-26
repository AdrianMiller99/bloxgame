/**
 * @fileoverview Reusable modal component for displaying overlay content.
 * Provides a backdrop overlay with click-to-close functionality and content area.
 * 
 * @author Adrian, Marco and Shukanand
 * @version 1.0.0
 */

import PropTypes from 'prop-types'
import '../styles/Modal.css'

/**
 * Modal component for displaying overlay content.
 * Creates a backdrop overlay that can be closed by clicking outside the content area.
 * Prevents event propagation on the content area to avoid accidental closes.
 * 
 * @component
 * @param {Object} props - Component props
 * @param {boolean} props.isOpen - Whether the modal is currently open/visible
 * @param {Function} props.onClose - Callback function called when modal should close
 * @param {React.ReactNode} props.children - Content to display inside the modal
 * 
 * @returns {JSX.Element|null} The modal element or null if not open
 * 
 * @example
 * // Basic modal usage
 * <Modal isOpen={showModal} onClose={() => setShowModal(false)}>
 *   <h2>Modal Title</h2>
 *   <p>Modal content goes here</p>
 * </Modal>
 * 
 * @example
 * // Modal with form content
 * <Modal isOpen={isFormOpen} onClose={handleCloseForm}>
 *   <form onSubmit={handleSubmit}>
 *     <input type="text" placeholder="Enter text" />
 *     <button type="submit">Submit</button>
 *   </form>
 * </Modal>
 */
function Modal({ isOpen, onClose, children }) {
  // Don't render anything if modal is not open
  if (!isOpen) return null

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={e => e.stopPropagation()}>
        {children}
      </div>
    </div>
  )
}

/**
 * PropTypes for the Modal component.
 * @type {Object}
 */
Modal.propTypes = {
  /** Whether the modal is currently open/visible */
  isOpen: PropTypes.bool.isRequired,
  /** Callback function called when modal should close */
  onClose: PropTypes.func.isRequired,
  /** Content to display inside the modal */
  children: PropTypes.node.isRequired
}

export default Modal 