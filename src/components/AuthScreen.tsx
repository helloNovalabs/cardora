import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { t as tr } from '../lib/i18n'
import { sendCode, verifyCode } from '../lib/sync'
import { Brand } from './Brand'
import { AppLangPicker } from './AppLang'
import { isMobileApp } from './Gate'
import '../auth.css'

/** Captures de la vraie appli sur téléphone (public/shots), pour montrer ce qui attend après la connexion. */
const SHOTS = [
  { src: '/shots/jeux.jpg', label: 'Tous tes jeux', c: '#FDE047' },
  { src: '/shots/card.jpg', label: 'Le vrai prix', c: '#FB7185' },
  { src: '/shots/set.jpg', label: 'Ce qu’il te manque', c: '#2DD4BF' },
]
const WAIT = 30

/** Le code à 6 chiffres : un seul vrai champ (le collage et le remplissage automatique du téléphone marchent), dessiné en 6 cases. */
function CodeBoxes({ value, onChange, onDone }: { value: string; onChange: (v: string) => void; onDone: (v: string) => void }) {
  const ref = useRef<HTMLInputElement>(null)
  const [focus, setFocus] = useState(true)
  useEffect(() => { ref.current?.focus() }, [])
  return (
    <label className="au-code" onClick={() => ref.current?.focus()}>
      <input ref={ref} inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={value} aria-label={tr('Code à 6 chiffres')}
        onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
        onChange={e => { const v = e.target.value.replace(/\D/g, '').slice(0, 6); onChange(v); if (v.length === 6) onDone(v) }} />
      {Array.from({ length: 6 }, (_, i) => (
        <span key={i} className={'au-box' + (value[i] ? ' full' : '') + (focus && i === Math.min(value.length, 5) ? ' on' : '')} aria-hidden>{value[i] ?? ''}</span>
      ))}
    </label>
  )
}

/**
 * L'écran de connexion et de création de compte, en plein écran, dans le style de la page d'entrée :
 * un visuel de vraies cartes à gauche (en haut sur téléphone), le formulaire à droite.
 * Pas de mot de passe : un code à 6 chiffres envoyé par e-mail.
 */
export function AuthScreen({ creating, nb }: { creating: boolean; nb: number }) {
  const nav = useNavigate()
  const [, setParams] = useSearchParams()
  const [email, setEmail] = useState('')
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [left, setLeft] = useState(0)

  useEffect(() => {
    if (left <= 0) return
    const id = window.setTimeout(() => setLeft(l => l - 1), 1000)
    return () => window.clearTimeout(id)
  }, [left])
  useEffect(() => { document.documentElement.classList.add('au-open'); return () => document.documentElement.classList.remove('au-open') }, [])

  const ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())
  const askCode = async () => {
    if (!ok || busy) return
    setBusy(true); setErr(null)
    const e = await sendCode(email.trim())
    setBusy(false)
    if (e) setErr(e); else { setStep('code'); setCode(''); setLeft(WAIT) }
  }
  const check = async (c = code) => {
    if (c.length < 6 || busy) return
    setBusy(true); setErr(null)
    const e = await verifyCode(email.trim(), c)
    setBusy(false)
    if (e) { setErr(e); setCode('') }
  }
  const mode = (c: boolean) => { setErr(null); setParams(c ? { creer: '1' } : {}, { replace: true }) }
  const back = () => nav(isMobileApp() ? '/' : '/decouvrir')

  return createPortal(
    <div className="au" role="main">
      <section className="au-art" aria-hidden>
        <div className="au-aurora"><i /><i /><i /><i /></div>
        <div className="au-phones">
          {SHOTS.map((p, i) => (
            <figure key={p.src} className="au-phone" style={{ '--i': i - 1 } as CSSProperties}>
              <span className="au-screen"><img src={p.src} alt="" draggable={false} /></span>
              <figcaption style={{ '--c': p.c } as CSSProperties}>{tr(p.label)}</figcaption>
            </figure>
          ))}
        </div>
        <div className="au-art-copy">
          <p className="au-quote">{tr('Toutes tes cartes, et ce qu’elles valent vraiment.')}</p>
          <ul>
            <li style={{ '--c': '#FDE047' } as CSSProperties}>{tr('Plus de 35 jeux, chaque extension avec son vrai visuel')}</li>
            <li style={{ '--c': '#FB7185' } as CSSProperties}>{tr('Le prix de chaque carte, mis à jour tous les jours')}</li>
            <li style={{ '--c': '#2DD4BF' } as CSSProperties}>{tr('Ta collection gardée sur tous tes appareils')}</li>
          </ul>
        </div>
      </section>

      <section className="au-side">
        <header className="au-top">
          <button className="au-back" onClick={back}>{tr('Retour')}</button>
          <Brand />
          <AppLangPicker compact />
        </header>

        <div className="au-form-wrap">
          {step === 'email' ? (
            <form className="au-form" onSubmit={e => { e.preventDefault(); askCode() }}>
              <div className="au-seg" role="tablist" aria-label={tr('Connexion ou création de compte')}>
                <button type="button" role="tab" aria-selected={!creating} className={!creating ? 'on' : ''} onClick={() => mode(false)}>{tr('Connexion')}</button>
                <button type="button" role="tab" aria-selected={creating} className={creating ? 'on' : ''} onClick={() => mode(true)}>{tr('Créer un compte')}</button>
              </div>
              <h1>{tr(creating ? 'Crée ton classeur' : 'Content de te revoir')}</h1>
              <p className="au-sub">{tr(creating
                ? 'Ton adresse e-mail suffit. On t’envoie un code à 6 chiffres, sans mot de passe à retenir.'
                : 'Entre ton adresse e-mail, on t’envoie un code à 6 chiffres pour retrouver ta collection.')}</p>
              <label className="au-label" htmlFor="au-mail">{tr('Ton adresse e-mail')}</label>
              <input id="au-mail" className="au-field" type="email" autoComplete="email" inputMode="email" placeholder="toi@exemple.fr" autoFocus value={email} onChange={e => { setEmail(e.target.value); setErr(null) }} />
              {err && <p className="au-err" role="alert">{tr(err)}</p>}
              <button className="au-go" disabled={busy || !ok}>{busy ? tr('Envoi…') : tr('Recevoir mon code')}</button>
              {nb > 0 && <p className="au-note">{tr(nb > 1 ? 'Les {n} cartes déjà sur cet appareil seront ajoutées à ton compte.' : 'La carte déjà sur cet appareil sera ajoutée à ton compte.', { n: nb })}</p>}
              <p className="au-fine">{tr('Gratuit. Aucune carte bancaire demandée. Tu peux supprimer ton compte quand tu veux.')}</p>
            </form>
          ) : (
            <form className="au-form" onSubmit={e => { e.preventDefault(); check() }}>
              <h1>{tr('Regarde tes e-mails')}</h1>
              <p className="au-sub">{tr('On a envoyé un code à 6 chiffres à')} <b>{email.trim()}</b></p>
              <CodeBoxes value={code} onChange={v => { setCode(v); setErr(null) }} onDone={v => check(v)} />
              {err && <p className="au-err" role="alert">{tr(err)}</p>}
              <button className="au-go" disabled={busy || code.length < 6}>{busy ? tr('Vérification…') : tr('Valider le code')}</button>
              <div className="au-links">
                <button type="button" disabled={left > 0 || busy} onClick={askCode}>{left > 0 ? tr('Renvoyer le code dans {s} s', { s: left }) : tr('Renvoyer le code')}</button>
                <button type="button" onClick={() => { setStep('email'); setCode(''); setErr(null) }}>{tr('Changer d’adresse')}</button>
              </div>
              <p className="au-fine">{tr("Rien reçu après une minute ? Regarde dans les courriers indésirables. Si l'e-mail contient un lien au lieu d'un code, ouvre-le sur cet appareil.")}</p>
            </form>
          )}
        </div>

        <footer className="au-foot">
          <span>{tr('Un projet de')}</span>
          <img src="/brand/brilva-labs-blanc.png" alt="BRILVA Labs" width={132} height={79} loading="lazy" />
        </footer>
      </section>
    </div>,
    document.body,
  )
}
