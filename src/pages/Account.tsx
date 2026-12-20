import { AppLangPicker } from '../components/AppLang'
import { t as tr } from '../lib/i18n'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { deleteAccount, saveProfile, signOut, useAccount, type Profile } from '../lib/sync'
import { AuthScreen } from '../components/AuthScreen'
import { fmt, replaceState, totals, useCollection } from '../lib/store'
import { COUNTRIES, countryName } from '../lib/countries'
import { ThemeToggle } from '../components/ThemeToggle'
import { MiniPage } from '../components/MiniPage'
import { MyGames } from '../components/GamePick'
import { EmailAlerts, exportCsv } from '../components/InvestTools'
import { IBox, IChart, IChevron, IReceipt, IStar } from '../components/Icons'

const STATUS = {
  off: '',
  sync: 'Enregistrement en cours…',
  ok: 'Ta collection est à jour sur tous tes appareils',
  error: 'Pas pu enregistrer (pas de réseau ?). Tes cartes restent sur cet appareil, on réessaie au prochain changement.',
}

export default function Account() {
  const acc = useAccount()
  const col = useCollection()
  const nb = Object.values(col.owned).reduce((n, o) => n + o.qty, 0)
  const creating = useSearchParams()[0].has('creer')

  if (acc.email) {
    const p = acc.profile
    const name = [p.first, p.last].filter(Boolean).join(' ')
    const value = totals(col).total
    const since = acc.since ? new Date(acc.since).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }) : null
    const sealedN = (col.sealed ?? []).reduce((n, x) => n + x.qty, 0)
    return (
      <div className="fade-in acc">
        <h1>{tr('Mon compte')}</h1>

        <aside className="acc-side">
          <section className="acc-card">
            <div className="acc-top">
              <span className="avatar acc-av">{(p.first || acc.email)[0].toUpperCase()}</span>
              <div className="acc-id">
                <p className="acc-name">{name || acc.email}</p>
                <p className="small acc-sub">{[p.pseudo ? '@' + p.pseudo : '', countryName(p.country) ? tr(countryName(p.country)!) : ''].filter(Boolean).join(', ')}</p>
                {name && <p className="small acc-sub">{acc.email}</p>}
              </div>
            </div>
            <div className="acc-mid">
              <div className="acc-v">
                <span>{tr('Ma collection')}</span>
                <b className="num">{fmt(value)}</b>
                {since && <small>{tr('membre depuis {d}', { d: since })}</small>}
              </div>
              <MiniPage mine={Object.values(col.owned)} />
            </div>
            <div className="acc-nums">
              <Link to="/collection"><b className="num">{nb}</b><span>{tr('Cartes')}</span></Link>
              <Link to="/classeurs"><b className="num">{col.followed.length}</b><span>{tr('Classeurs suivis')}</span></Link>
              <Link to="/envies"><b className="num">{Object.keys(col.wish ?? {}).length}</b><span>{tr('Envies')}</span></Link>
            </div>
            {acc.status !== 'off' && <p className={'acc-sync ' + acc.status} role="status"><i aria-hidden />{tr(STATUS[acc.status])}</p>}
          </section>

          <nav className="acc-links" aria-label={tr('Raccourcis')}>
            <Link to="/stats"><IChart /><span>{tr('Mes statistiques')}</span><IChevron /></Link>
            <Link to="/investir/scelle"><IBox /><span>{tr('Mon scellé')}</span><em className="num">{sealedN}</em><IChevron /></Link>
            <Link to="/investir/journal"><IReceipt /><span>{tr('Achats et ventes')}</span><IChevron /></Link>
            <Link to="/nouveautes"><IStar /><span>{tr('Nouveautés de Cardora')}</span><IChevron /></Link>
          </nav>
        </aside>

        <div className="acc-main">
          <MyInfo />

          <MyGames />

          <section className="stack" style={{ gap: 10 }}>
            <h2>{tr('Réglages')}</h2>
            <div className="box acc-set">
              <div className="acc-row"><span><b>{tr('Langue de l’appli')}</b></span><AppLangPicker /></div>
              <div className="acc-row"><span><b>{tr('Apparence')}</b></span><ThemeToggle withLabel /></div>
              <EmailAlerts />
            </div>
          </section>

          <section className="stack" style={{ gap: 10 }}>
            <h2>{tr('Mes données')}</h2>
            <div className="box stack" style={{ gap: 10 }}>
              <p className="small muted">{tr('Ta collection t’appartient : télécharge-la dans un fichier pour Excel ou Numbers, ou ajoute des cartes depuis un fichier d’une autre appli.')}</p>
              <div className="row wrap" style={{ gap: 8 }}>
                <button className="btn sm primary" onClick={() => exportCsv(col)} disabled={!nb && !(col.sealed ?? []).length}>{tr('Télécharger ma collection')}</button>
                <Link to="/ajouter" className="btn sm">{tr('Importer un fichier')}</Link>
              </div>
              <p className="tiny muted">{tr('Sur un autre appareil (ordinateur, nouveau téléphone), ouvre Cardora, va dans « Mon compte » et connecte-toi avec la même adresse : tu retrouves tout.')}</p>
            </div>
          </section>
        </div>

        <section className="acc-out">
          <button className="btn" onClick={() => signOut()}>{tr('Se déconnecter')}</button>
          <p className="small muted">{tr('Te déconnecter ne supprime rien : tes cartes restent aussi sur cet appareil.')}</p>
          <DeleteAccount />
        </section>
      </div>
    )
  }

  return <AuthScreen creating={creating} nb={nb} />
}

/** Prénom, nom, pseudo, pays : modifiables, enregistrés dans le compte. */
function MyInfo() {
  const acc = useAccount()
  const [f, setF] = useState<Profile>(acc.profile)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const changed = (['first', 'last', 'pseudo', 'country'] as const).some(k => (f[k] ?? '') !== (acc.profile[k] ?? ''))
  const put = (k: keyof Profile) => (e: { target: { value: string } }) => { setF(x => ({ ...x, [k]: e.target.value })); setMsg(null) }
  const save = async () => {
    setBusy(true)
    const e = await saveProfile(f)
    setBusy(false)
    setMsg(e ?? 'Enregistré ✓')
  }
  return (
    <section className="stack" style={{ gap: 10 }}>
      <h2>{tr('Mes infos')}</h2>
      <form className="box acc-form" onSubmit={e => { e.preventDefault(); save() }}>
        <label><span>{tr('Prénom')}</span><input className="field" autoComplete="given-name" maxLength={40} value={f.first ?? ''} onChange={put('first')} /></label>
        <label><span>{tr('Nom')}</span><input className="field" autoComplete="family-name" maxLength={40} value={f.last ?? ''} onChange={put('last')} /></label>
        <label><span>{tr('Pseudo')}</span><input className="field" autoComplete="nickname" maxLength={30} placeholder={tr('(si tu veux)')} value={f.pseudo ?? ''} onChange={put('pseudo')} /></label>
        <label><span>{tr('Pays')}</span><select className="field" autoComplete="country" value={f.country ?? ''} onChange={put('country')}>
          <option value="">{tr('Choisir')}</option>
          {COUNTRIES.map(([c, n]) => <option key={c} value={c}>{tr(n)}</option>)}
        </select></label>
        <div className="row wrap acc-save" style={{ gap: 10 }}>
          <button className="btn sm primary" disabled={!changed || busy}>{busy ? tr('Enregistrement…') : tr('Enregistrer')}</button>
          {msg && <span className={'small ' + (msg.endsWith('✓') ? 'up' : '')} style={msg.endsWith('✓') ? undefined : { color: 'var(--down)' }}>{tr(msg)}</span>}
        </div>
      </form>
    </section>
  )
}

/** Supprimer son compte : deux étapes pour éviter un clic par erreur. */
function DeleteAccount() {
  const [open, setOpen] = useState(false)
  const [wipe, setWipe] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  if (done) return <p className="small lav">{tr('Compte supprimé.')}</p>
  if (!open) {
    return (
      <button type="button" className="btn danger-link" onClick={() => setOpen(true)}>{tr('Supprimer mon compte')}</button>
    )
  }
  const go = async () => {
    setBusy(true); setErr(null)
    const e = await deleteAccount()
    setBusy(false)
    if (e) { setErr(e); return }
    if (wipe) replaceState({ owned: {}, followed: [] })
    setDone(true)
  }
  return (
    <div className="panel stack danger-box" role="alertdialog" aria-labelledby="del-t">
      <h2 id="del-t" style={{ fontSize: 20 }}>{tr('Supprimer ton compte ?')}</h2>
      <p className="small">{tr('Ton compte et la collection enregistrée en ligne sont effacés')} <b>{tr('pour de bon')}</b>. {tr('On ne peut pas les récupérer.')}</p>
      <label className="row small" style={{ gap: 10, alignItems: 'flex-start' }}>
        <input type="checkbox" checked={wipe} onChange={e => setWipe(e.target.checked)} style={{ marginTop: 3 }} />
        <span>{tr('Effacer aussi les cartes gardées sur cet appareil (sinon elles restent ici, sans compte).')}</span>
      </label>
      <button type="button" className="btn danger" disabled={busy} onClick={go}>{busy ? tr('Suppression…') : tr('Oui, supprimer mon compte')}</button>
      <button type="button" className="btn" disabled={busy} onClick={() => { setOpen(false); setErr(null) }}>{tr('Annuler')}</button>
      {err && <p className="small" style={{ color: 'var(--down)' }}>{tr(err)}</p>}
    </div>
  )
}
