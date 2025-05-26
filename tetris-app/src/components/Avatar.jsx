/**
 * @fileoverview Avatar component for displaying user profile images.
 * Provides fallback handling for failed image loads and customizable sizing.
 * 
 * @author Adrian, Marco and Shukanand
 * @version 1.0.0
 */

import PropTypes from 'prop-types'
import { useState } from 'react'

/**
 * Avatar component for displaying user profile images.
 * Automatically falls back to a default avatar if the provided image fails to load.
 * Renders as a circular image with customizable size.
 * 
 * @component
 * @param {Object} props - Component props
 * @param {string} [props.src] - URL of the avatar image to display
 * @param {number} [props.size=40] - Size of the avatar in pixels (width and height)
 * 
 * @returns {JSX.Element} A circular avatar image element
 * 
 * @example
 * // Basic usage with default size
 * <Avatar src="https://example.com/user-avatar.jpg" />
 * 
 * @example
 * // Custom size avatar
 * <Avatar src="https://example.com/user-avatar.jpg" size={60} />
 * 
 * @example
 * // Avatar without source (uses default)
 * <Avatar size={50} />
 */
function Avatar({ src, size = 40 }) {
  /**
   * State to track if the image failed to load.
   * @type {[boolean, Function]}
   */
  const [imgError, setImgError] = useState(false)

  /**
   * Handle image load errors by switching to the default avatar.
   * Called when the provided image URL fails to load.
   * 
   * @function
   */
  const handleError = () => {
    console.log('Avatar image failed to load, using default')
    setImgError(true)
  }

  return (
    <img
      src={imgError ? '/avatar.svg' : (src || '/avatar.svg')}
      alt="Profile"
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        objectFit: 'cover'
      }}
      onError={handleError}
    />
  )
}

/**
 * PropTypes for the Avatar component.
 * @type {Object}
 */
Avatar.propTypes = {
  /** URL of the avatar image to display */
  src: PropTypes.string,
  /** Size of the avatar in pixels (width and height) */
  size: PropTypes.number
}

export default Avatar 