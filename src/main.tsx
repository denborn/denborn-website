import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import { sound } from './sound/sound'
import './ui/styles.css'
import './app/base.css'

const root = document.getElementById('root')
if (root === null) throw new Error('Missing #root element')

// Sound listens for the first tap or key from here on; nothing plays before it (decision 440).
sound.start()

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
