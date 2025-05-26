import React from 'react'

function BlocksContainer() {
  return (
    <div className="blocks-container">
      <div className="tetris-block-wrapper">
        <img src="/block1.svg" alt="Block 1" className="tetris-block" />
      </div>
      <div className="tetris-block-wrapper">
        <img src="/block2.svg" alt="Block 2" className="tetris-block" />
      </div>
      <div className="tetris-block-wrapper">
        <img src="/block3.svg" alt="Block 3" className="tetris-block" />
      </div>
      <div className="tetris-block-wrapper">
        <img src="/block4.svg" alt="Block 4" className="tetris-block" />
      </div>
      <div className="tetris-block-wrapper">
        <img src="/block5.svg" alt="Block 5" className="tetris-block" />
      </div>
      <div className="tetris-block-wrapper">
        <img src="/block6.svg" alt="Block 6" className="tetris-block" />
      </div>
      <div className="tetris-block-wrapper">
        <img src="/block7.svg" alt="Block 7" className="tetris-block" />
      </div>
    </div>
  )
}

export default BlocksContainer 