import PropTypes from 'prop-types'
import { useState } from 'react'

function Avatar({ src, size = 40 }) {
  const [imgError, setImgError] = useState(false)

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

Avatar.propTypes = {
  src: PropTypes.string,
  size: PropTypes.number
}

export default Avatar 