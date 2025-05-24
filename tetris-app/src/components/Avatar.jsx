import PropTypes from 'prop-types'

function Avatar({ src, size = 40, isGuest = false }) {
  return (
    <img
      src={src || '/avatar.svg'}
      alt={isGuest ? "Guest Profile" : "Profile"}
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        objectFit: 'cover'
      }}
    />
  )
}

Avatar.propTypes = {
  src: PropTypes.string,
  size: PropTypes.number,
  isGuest: PropTypes.bool
}

export default Avatar 