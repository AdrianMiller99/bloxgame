/**
 * @fileoverview Animated blocks container component for the landing page background.
 * Displays decorative Tetris block images that provide visual appeal to the home page.
 * 
 * @author Adrian, Marco and Shukanand
 * @version 1.0.0
 */

import React from 'react'

/**
 * Blocks container component for landing page decoration.
 * Renders a collection of Tetris block images as background decoration.
 * The blocks are styled with CSS animations to create visual interest on the home page.
 * 
 * @component
 * @returns {JSX.Element} Container with animated Tetris block images
 * 
 * @description
 * Features:
 * - Displays 7 different Tetris block shapes (I, O, T, L, J, S, Z pieces)
 * - Each block is wrapped in a container for individual styling and animation
 * - Uses SVG images for crisp rendering at any size
 * - Styled with CSS animations defined in App.css
 * 
 * @example
 * // Used in the Home component for background decoration
 * <BlocksContainer />
 */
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