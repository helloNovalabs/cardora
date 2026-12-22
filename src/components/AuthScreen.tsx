import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { t as tr, loc } from '../lib/i18n'
import { marketCached, marketCards, type MarketCard } from '../lib/market'
import { fmt } from '../lib/store'
import { imgLarge } from '../lib/games'
import { pctTxt } from '../lib/portfolio'
import { sendCode, verifyCode, type Profile } from '../lib/sync'
import { COUNTRIES } from '../lib/countries'
import { Brand } from './Brand'
import { AppLangPicker } from './AppLang'
import { isMobileApp } from './Gate'
import '../auth.css'

/** La boîte mail de la personne, d'après son adresse : un bouton l'ouvre pour aller chercher le code. */
const MAILS: [RegExp, string, string][] = [
  [/@(gmail|googlemail)\./, 'Gmail', 'https://mail.google.com/'],
  [/@(outlook|hotmail|live|msn)\./, 'Outlook', 'https://outlook.live.com/mail/'],
  [/@(yahoo|ymail)\./, 'Yahoo Mail', 'https://mail.yahoo.com/'],
  [/@(icloud|me|mac)\.com$/, 'iCloud Mail', 'https://www.icloud.com/mail/'],
  [/@(orange|wanadoo)\.fr$/, 'Orange', 'https://messagerie.orange.fr/'],
  [/@(sfr|neuf)\.fr$/, 'SFR Mail', 'https://messagerie.sfr.fr/'],
  [/@laposte\.net$/, 'La Poste', 'https://www.laposte.net/accueil'],
]
const WAIT = 60

/** Le code reçu par e-mail : un seul vrai champ (le collage et le remplissage automatique du téléphone marchent), dessiné en cases.
 *  Supabase envoie 8 chiffres (réglage « Email OTP Length », remis à 8 en décembre) : 8 cases. Un code de 6 ou 7 chiffres
 *  marche aussi : on valide après une pause plus longue, pour ne pas couper quelqu'un qui recopie encore les derniers chiffres. */
const BOXES = 8
function CodeBoxes({ value, onChange, onDone }: { value: string; onChange: (v: string) => void; onDone: (v: string) => void }) {
  const ref = useRef<HTMLInputElement>(null)
  const [focus, setFocus] = useState(true)
  const pause = useRef(0)
  useEffect(() => { ref.current?.focus() }, [])
  useEffect(() => () => window.clearTimeout(pause.current), [])
  const boxes = Math.max(BOXES, Math.min(10, value.length)) // 8 cases ; une de plus seulement si on colle un code plus long
  return (
    <label className="au-code" style={{ '--n': boxes } as CSSProperties} onClick={() => ref.current?.focus()}>
      <input ref={ref} inputMode="numeric" autoComplete="one-time-code" maxLength={10} value={value} aria-label={tr('Code reçu par e-mail')}
        onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
        onChange={e => {
          const v = e.target.value.replace(/\D/g, '').slice(0, 10)
          onChange(v)
          window.clearTimeout(pause.current)
          if (v.length === 10) onDone(v)
          else if (v.length >= BOXES) pause.current = window.setTimeout(() => onDone(v), 700)
          else if (v.length >= 6) pause.current = window.setTimeout(() => onDone(v), 2500)
        }} />
      {Array.from({ length: boxes }, (_, i) => (
        <span key={i} className={'au-box' + (value[i] ? ' full' : '') + (focus && i === Math.min(value.length, boxes - 1) ? ' on' : '')} aria-hidden>{value[i] ?? ''}</span>
      ))}
    </label>
  )
}

/** On garde l'adresse et l'étape « code » quelques minutes : sur iPhone, la page se recharge souvent
 *  quand on revient de l'appli Mail, et il ne faut pas repartir de zéro (un nouveau code annulerait l'ancien). */
const PENDING = 'cardora-code-pending'
const readPending = (): { email: string; at: number; profile?: Profile } | null => {
  try {
    const p = JSON.parse(sessionStorage.getItem(PENDING) ?? localStorage.getItem(PENDING) ?? 'null')
    return p && Date.now() - p.at < 15 * 60_000 ? p : null
  } catch { return null }
}
const savePending = (email: string | null, profile?: Profile) => {
  try {
    if (email) { const v = JSON.stringify({ email, at: Date.now(), profile }); sessionStorage.setItem(PENDING, v); localStorage.setItem(PENDING, v) }
    else { sessionStorage.removeItem(PENDING); localStorage.removeItem(PENDING) }
  } catch { /* stockage plein ou bloqué */ }
}

/** La cote du matin : les cartes les plus chères des dernières extensions, leur prix Cardmarket du jour
 *  et ce qu'il a fait en une semaine. La carte choisie est montrée en grand ; elle suit la souris et prend la lumière
 *  comme une vraie carte qu'on incline. On en change en survolant ou en touchant une ligne. Pas de défilement tout seul. */
function MarketBoard() {
  const [list, setList] = useState<MarketCard[] | null>(() => marketCached())
  const [pick, setPick] = useState(0)
  const card = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (list) return
    let live = true
    marketCards().then(l => { if (live) setList(l) }).catch(() => { if (live) setList([]) })
    return () => { live = false }
  }, [list])
  const rows = (list ?? []).filter(m => m.price.value != null).sort((a, b) => (b.price.value ?? 0) - (a.price.value ?? 0)).slice(0, 7)
  const day = new Date().toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'long' })
  if (list && rows.length === 0) return null
  const cur = rows[Math.min(pick, rows.length - 1)]
  // L'inclinaison : la souris sur la carte la penche (8° au plus) et déplace le reflet
  const tilt = (e: RPointerEvent) => {
    const el = card.current
    if (!el || e.pointerType !== 'mouse') return
    const r = el.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height
    el.style.setProperty('--rx', `${(0.5 - y) * 16}deg`)
    el.style.setProperty('--ry', `${(x - 0.5) * 16}deg`)
    el.style.setProperty('--gx', `${x * 100}%`)
    el.style.setProperty('--gy', `${y * 100}%`)
    el.classList.add('lit')
  }
  const rest = () => { const el = card.current; if (el) { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); el.classList.remove('lit') } }
  return (
    <div className="au-board">
      <div className="au-show" onPointerMove={tilt} onPointerLeave={rest}>
        <div className="au-card" ref={card}>
          {cur ? <img key={cur.card.key} src={imgLarge(cur.card)} alt={cur.card.name} draggable={false} /> : <i />}
          <span className="au-glare" aria-hidden />
        </div>
        {cur && <p className="au-show-cap"><b>{cur.card.name}</b><span>{cur.card.setName}{cur.card.number ? `, ${tr('n° {n}', { n: cur.card.number })}` : ''}</span></p>}
      </div>
      <div className="au-list">
        <h2>{tr('Prix Cardmarket du {d}', { d: day })}</h2>
        <ol>
          {list ? rows.map((m, i) => (
            <li key={m.card.key}>
              <button type="button" className={i === pick ? 'on' : undefined} aria-pressed={i === pick}
                onPointerEnter={e => { if (e.pointerType === 'mouse') setPick(i) }} onFocus={() => setPick(i)} onClick={() => setPick(i)}>
                <img src={m.card.image} alt="" loading="lazy" draggable={false} />
                <span className="au-board-n"><b>{m.card.name}</b><small>{m.card.setName}</small></span>
                <span className="au-board-p"><b>{fmt(m.price.value, m.price.currency)}</b>
                  {m.trend != null && Math.abs(m.trend) >= 0.5 && <small className={m.trend > 0 ? 'up' : 'down'}>{tr('{p} en 7 jours', { p: pctTxt(m.trend) })}</small>}</span>
              </button>
            </li>
          )) : Array.from({ length: 7 }, (_, i) => <li key={i} className="au-board-skel"><i /><span /><span /></li>)}
        </ol>
      </div>
    </div>
  )
}

/**
 * L'écran de connexion et de création de compte, en plein écran, dans le style de la page d'entrée :
 * la cote du matin à gauche (en haut sur téléphone), le formulaire à droite.
 * Pas de mot de passe : un code envoyé par e-mail.
 */
export function AuthScreen({ creating, nb }: { creating: boolean; nb: number }) {
  const nav = useNavigate()
  const [, setParams] = useSearchParams()
  const [email, setEmail] = useState(() => readPending()?.email ?? '')
  const [step, setStep] = useState<'email' | 'code'>(() => (readPending() ? 'code' : 'email'))
  const [code, setCode] = useState('')
  const [me, setMe] = useState<Profile>(() => readPending()?.profile ?? { country: 'FR' })
  const put = (k: keyof Profile) => (e: { target: { value: string } }) => { setMe(p => ({ ...p, [k]: e.target.value })); setErr(null) }
  const [busy, setBusy] = useState(false)
  /** Empêche de vérifier deux fois le même code (pause + bouton) */
  const lock = useRef(false)
  const [err, setErr] = useState<string | null>(null)
  const [left, setLeft] = useState(0)

  useEffect(() => {
    if (left <= 0) return
    const id = window.setTimeout(() => setLeft(l => l - 1), 1000)
    return () => window.clearTimeout(id)
  }, [left])
  useEffect(() => { document.documentElement.classList.add('au-open'); return () => document.documentElement.classList.remove('au-open') }, [])

  const named = !creating || (!!me.first?.trim() && !!me.last?.trim())
  const ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()) && named
  const profile = creating ? me : undefined
  const askCode = async () => {
    if (!ok || busy) return
    setBusy(true); setErr(null)
    const e = await sendCode(email.trim(), profile)
    setBusy(false)
    if (e) setErr(e); else { setStep('code'); setCode(''); setLeft(WAIT); savePending(email.trim(), profile) }
  }
  const check = async (c = code) => {
    if (c.length < 6 || lock.current) return
    lock.current = true; setBusy(true); setErr(null)
    const e = await verifyCode(email.trim(), c, readPending()?.profile ?? profile)
    lock.current = false; setBusy(false)
    if (e) setErr(e); else savePending(null) // on garde les chiffres tapés : on peut corriger ou compléter
  }
  const mode = (c: boolean) => { setErr(null); setParams(c ? { creer: '1' } : {}, { replace: true }) }
  const mail = MAILS.find(m => m[0].test(email.trim().toLowerCase()))
  const back = () => nav(isMobileApp() ? '/' : '/decouvrir')

  return createPortal(
    <div className="au" role="main">
      <section className="au-art" aria-label={tr('Les prix de ce matin')}>
        <MarketBoard />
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
              <h1>{tr(creating ? 'Créer un compte' : 'Connexion')}</h1>
              <p className="au-sub">{tr('Pas de mot de passe : on t’envoie un code par e-mail.')}</p>
              {creating && <>
                <div className="au-two">
                  <div><label className="au-label" htmlFor="au-first">{tr('Prénom')}</label>
                    <input id="au-first" className="au-field" autoComplete="given-name" autoFocus value={me.first ?? ''} onChange={put('first')} maxLength={40} required /></div>
                  <div><label className="au-label" htmlFor="au-last">{tr('Nom')}</label>
                    <input id="au-last" className="au-field" autoComplete="family-name" value={me.last ?? ''} onChange={put('last')} maxLength={40} required /></div>
                </div>
              </>}
              <div className="au-one">
              <label className="au-label" htmlFor="au-mail">{tr('Ton adresse e-mail')}</label>
              <input id="au-mail" className="au-field" type="email" autoComplete="email" inputMode="email" placeholder="toi@exemple.fr" autoFocus={!creating} value={email} onChange={e => { setEmail(e.target.value); setErr(null) }} />
              </div>
              {creating && (
                <div className="au-two">
                  <div><label className="au-label" htmlFor="au-pseudo">{tr('Pseudo')} <span className="au-opt">{tr('(si tu veux)')}</span></label>
                    <input id="au-pseudo" className="au-field" autoComplete="nickname" placeholder="dresseur75" value={me.pseudo ?? ''} onChange={put('pseudo')} maxLength={30} /></div>
                  <div><label className="au-label" htmlFor="au-country">{tr('Pays')}</label>
                    <select id="au-country" className="au-field" autoComplete="country" value={me.country ?? 'FR'} onChange={put('country')}>
                      {COUNTRIES.map(([c, n]) => <option key={c} value={c}>{tr(n)}</option>)}
                    </select></div>
                </div>
              )}
              {err && <p className="au-err" role="alert">{tr(err)}</p>}
              <button className="au-go" disabled={busy || !ok}>{busy ? tr('Envoi…') : tr('Recevoir mon code')}</button>
              {/* Dans un nouvel onglet : ce qui est déjà tapé n'est pas perdu */}
              {creating && <p className="au-fine">{tr('Ce que Cardora garde sur toi et pourquoi :')} <a href="/confidentialite" target="_blank" rel="noreferrer">{tr('Confidentialité')}</a></p>}
              {nb > 0 && <p className="au-note">{tr(nb > 1 ? 'Les {n} cartes déjà sur cet appareil seront ajoutées à ton compte.' : 'La carte déjà sur cet appareil sera ajoutée à ton compte.', { n: nb })}</p>}
              <p className="au-switch">{tr(creating ? 'Déjà un compte ?' : 'Pas encore de compte ?')} <button type="button" onClick={() => mode(!creating)}>{tr(creating ? 'Se connecter' : 'Créer un compte')}</button></p>
            </form>
          ) : (
            <form className="au-form" onSubmit={e => { e.preventDefault(); check() }}>
              <h1>{tr('Regarde tes e-mails')}</h1>
              <p className="au-sub">{tr('On a envoyé un code à')} <b>{email.trim()}</b>. {tr('Il marche 1 heure ; seul le dernier code reçu est valable.')}</p>
              <CodeBoxes value={code} onChange={v => { setCode(v); setErr(null) }} onDone={v => check(v)} />
              {err && <p className="au-err" role="alert">{tr(err)}</p>}
              <button className="au-go" disabled={busy || code.length < 6}>{busy ? tr('Vérification…') : tr('Valider le code')}</button>
              {mail && code.length < 6 && <a className="au-mailbox" href={mail[2]} target="_blank" rel="noreferrer">{tr('Ouvrir {n}', { n: mail[1] })}</a>}
              <div className="au-links">
                <button type="button" disabled={left > 0 || busy} onClick={askCode}>{left > 0 ? tr('Renvoyer le code dans {s} s', { s: left }) : tr('Renvoyer le code')}</button>
                <button type="button" onClick={() => { setStep('email'); setCode(''); setErr(null); savePending(null) }}>{tr('Changer d’adresse')}</button>
              </div>
              <p className="au-fine">{tr("Rien reçu après une minute ? Regarde dans les courriers indésirables. Si l'e-mail contient un lien au lieu d'un code, ouvre-le sur cet appareil.")}</p>
            </form>
          )}
        </div>

        <footer className="au-foot">
          <a href="https://brilva.fr" target="_blank" rel="noreferrer">
            <span>{tr('Un projet de')}</span>
            <img className="l" src="/brand/brilva-labs-noir.png" alt="BRILVA Labs" width={480} height={286} />
            <img className="d" src="/brand/brilva-labs-blanc.png" alt="" aria-hidden width={480} height={286} />
          </a>
        </footer>
      </section>
    </div>,
    document.body,
  )
}
