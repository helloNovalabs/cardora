import { Component, useEffect, useState, type ReactNode } from 'react'
import { t as tr } from '../lib/i18n'
import { isLoadError, notePanne } from '../lib/panne'
import '../crash.css'

/** L'écran de secours : une page a planté. Il s'affiche aussi quand rien d'autre n'a pu se charger, donc il ne compte sur rien (ni menu, ni styles de l'appli). */
export function Crash({ error, whole }: { error: unknown; whole?: boolean }) {
  // Un fichier manquant : index.html recharge tout seul en quelques secondes, on ne montre l'écran qu'après
  const missing = isLoadError(error), off = typeof navigator !== 'undefined' && navigator.onLine === false
  const [show, setShow] = useState(!missing || off)
  useEffect(() => {
    if (whole) document.documentElement.classList.remove('gate-boot')
    if (show) return
    const id = window.setTimeout(() => setShow(true), 5000)
    return () => window.clearTimeout(id)
  }, [show, whole])
  if (!show) return whole ? null : <div className="skel" style={{ height: 320 }} />
  return (
    <div className={'crash' + (whole ? ' whole' : '')} role="alert">
      <svg width="64" height="64" viewBox="0 0 32 32" aria-hidden><rect x="4.5" y="6" width="14" height="20" rx="3" transform="rotate(-14 11.5 16)" fill="none" stroke="currentColor" strokeWidth="1.8" /><rect x="12" y="5" width="14" height="20" rx="3" transform="rotate(9 19 15)" fill="currentColor" /></svg>
      <h1>{off ? tr('Pas de connexion') : tr('Cette page a planté')}</h1>
      <p>{off ? tr('Vérifie ton réseau, puis recharge la page.') : tr('Tes cartes sont toujours là. Recharge la page pour continuer.')}</p>
      <button type="button" className="crash-go" onClick={() => location.reload()}>{tr('Recharger')}</button>
      {/* Un vrai lien : il rouvre l'appli de zéro, même si le menu ne répond plus */}
      <a href="/">{tr('Revenir à l’accueil')}</a>
    </div>
  )
}

/** Attrape la panne d'une page. `at` change (autre page) : on réessaie, le menu reste utilisable. */
export class Rescue extends Component<{ children: ReactNode; at?: string; whole?: boolean }, { error: unknown; bad: boolean; at?: string }> {
  state = { error: null as unknown, bad: false, at: this.props.at }
  static getDerivedStateFromProps(p: { at?: string }, s: { at?: string }) { return p.at === s.at ? null : { at: p.at, error: null, bad: false } }
  static getDerivedStateFromError(error: unknown) { return { error, bad: true } }
  componentDidCatch(error: unknown) { notePanne(error) }
  render() { return this.state.bad ? <Crash error={this.state.error} whole={this.props.whole} /> : this.props.children }
}
