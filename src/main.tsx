import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import './invest.css'
import './cards.css'
import './theme.css'
import './glow.css'
import './scanner.css'
import './vivid.css'
import './share.css'
import './social.css'
import './color.css'
import './money.css'
import './people.css'
import './versions.css'
import App from './App.tsx'
import { startSync } from './lib/sync'
import { startFriends } from './lib/friends'
import { startChat } from './lib/chat'
import { startCalls } from './lib/call'
import { startTilt } from './lib/tilt'

startSync()
startFriends()
startChat()
startCalls()
startTilt()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}) })
}
