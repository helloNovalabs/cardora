import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Gate } from './components/Gate'
import { gateAtStart } from './lib/gateState'
import { langReady } from './lib/i18n'
import { openApp } from './lib/launch'
import { Crash, Rescue } from './components/Crash'
import { notePanne, watchPannes } from './lib/panne'

const root = createRoot(document.getElementById('root')!)
const full = () => import('./full')
watchPannes()

/** L'écran d'entrée s'affiche seul et tout de suite ; l'appli entière arrive derrière, pendant qu'on le regarde. */
function gate() {
  const go = (to: string) => {
    history.pushState(null, '', to)
    full().then(m => { document.documentElement.classList.remove('gate-boot'); m.mount(root) }).catch(() => location.assign(to))
  }
  root.render(<StrictMode><Rescue whole><Gate go={go} /></Rescue></StrictMode>)
  window.setTimeout(() => { full().catch(() => {}) }, 1200)
}

const atGate = gateAtStart()
if (atGate) langReady.then(gate)
else {
  document.documentElement.classList.remove('gate-boot')
  Promise.all([full(), langReady]).then(([m]) => { m.mount(root); openApp() })
    // L'appli n'a pas pu démarrer : l'écran de secours, au lieu du logo pour toujours
    .catch(e => { notePanne(e); root.render(<Crash error={e} whole />); openApp() })
}

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}) })
}
