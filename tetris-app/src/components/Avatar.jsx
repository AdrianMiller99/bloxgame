import PropTypes from 'prop-types'

function Avatar({ src, size = 40 }) {
  return (
    <img
      src={src || '/avatar.svg'}
      alt="Profile"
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
  size: PropTypes.number
}

export default Avatar 