/**
 * @fileoverview Main entry point for the Tetris multiplayer React application.
 * Sets up the React root, routing, and renders the main App component with necessary providers.
 * 
 * @author Adrian, Marco and Shukanand
 * @version 1.0.0
 */

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { BrowserRouter as Router } from 'react-router-dom'

/**
 * Initialize and render the React application.
 * Creates the React root and renders the app with StrictMode and Router providers.
 * 
 * @description
 * - StrictMode: Enables additional development checks and warnings
 * - BrowserRouter: Provides client-side routing capabilities
 * - App: Main application component containing all routes and logic
 * 
 * @example
 * // The application is automatically rendered when this file is imported
 * // Root element must exist in index.html with id="root"
 */
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Router>
      <App />
    </Router>
  </StrictMode>,
)
