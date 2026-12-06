// Client entry point. `index.html` points at this file; everything below
// only wires React to the #root element and enables the global stylesheet.
// StrictMode double-invokes effects in development, which is intentional: it
// surfaces missing cleanup (e.g. the session-restore effect in App.tsx) early.
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
