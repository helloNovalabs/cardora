/** Toute l'appli (hors écran d'entrée) : chargée à part pour que le premier écran arrive vite. */
import { StrictMode } from 'react'
import type { Root } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import './invest.css'
import './cards.css'
import './theme.css'
import './glow.css'
import './scanner.css'
import './vivid.css'
import './polish.css'
import './share.css'
import './social.css'
import './color.css'
import './money.css'
import './people.css'
import './versions.css'
import './calm.css'
import './progress.css'
import './slabs.css'
import './collection.css'
import './phone.css'
import App from './App.tsx'
import { Rescue } from './components/Crash'
import { startSync } from './lib/sync'
import { startFriends } from './lib/friends'
import { startChat } from './lib/chat'
import { startCalls } from './lib/call'
import { startTilt } from './lib/tilt'

let started = false
export function mount(root: Root) {
  if (!started) { started = true; startSync(); startFriends(); startChat(); startCalls(); startTilt() }
  root.render(<StrictMode><Rescue whole><BrowserRouter><App /></BrowserRouter></Rescue></StrictMode>)
}
