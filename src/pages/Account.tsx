import { AppLangPicker } from '../components/AppLang'
import { t as tr } from '../lib/i18n'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { deleteAccount, saveProfile, signOut, useAccount, type Profile } from '../lib/sync'
import { AuthScreen } from '../components/AuthScreen'
import { fmt, replaceState, totals, useCollection } from '../lib/store'
import { COUNTRIES, countryName } from '../lib/countries'
import { ThemeToggle } from '../components/ThemeToggle'
import { MyGames } from '../components/GamePick'
import { EmailAlerts, exportCsv } from '../components/InvestTools'

const STATUS = {
  off: '',
  sync: 'Enregistrement en cours…',
  ok: 'Ta collection est à jour sur tous tes appareils ✓',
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
    return (
      <div className="stack fade-in acc" style={{ gap: 18, maxWidth: 760 }}>
        <div className="row between" style={{ gap: 12 }}><h1>{tr('Mon compte')}</h1><AppLangPicker /></div>

        <section className="panel acc-head">
          <span className="avatar on acc-av">{(p.first || acc.email)[0].toUpperCase()}</span>
          <div className="grow" style={{ minWidth: 0 }}>
            <p className="acc-name">{name || acc.email}</p>
            <p className="small muted acc-sub">
              {[p.pseudo ? '@' + p.pseudo : '', countryName(p.country) ? tr(countryName(p.country)!) : '', since ? tr('membre depuis {d}', { d: since }) : ''].filter(Boolean).join(', ')}
            </p>
            {name && <p className="small" style={{ wordBreak: 'break-all' }}>{acc.email}</p>}
            <p className={'tiny ' + (acc.status === 'error' ? '' : 'muted')} style={acc.status === 'error' ? { color: 'var(--down)' } : undefined}>{tr(STATUS[acc.status])}</p>
          </div>
        </section>

        <section className="stack" style={{ gap: 10 }}>
          <h2>{tr('Ma collection')}</h2>
          <div className="ps-sum">
            <Link to="/collection"><span>{tr('Elle vaut')}</span><b className="num">{fmt(value)}</b></Link>
            <Link to="/collection"><span>{tr('Cartes')}</span><b className="num">{nb}</b></Link>
            <Link to="/classeurs"><span>{tr('Classeurs suivis')}</span><b className="num">{col.followed.length}</b></Link>
            <Link to="/envies"><span>{tr('Envies')}</span><b className="num">{Object.keys(col.wish ?? {}).length}</b></Link>
          </div>
          <div className="row wrap" style={{ gap: 8 }}>
            <Link to="/stats" className="btn sm">{tr('Mes statistiques')}</Link>
            <Link to="/investir/scelle" className="btn sm">{tr('Mon scellé ({n})', { n: (col.sealed ?? []).reduce((n, x) => n + x.qty, 0) })}</Link>
            <Link to="/investir/journal" className="btn sm">{tr('Achats et ventes')}</Link>
          </div>
        </section>

        <MyInfo />

        <MyGames />

        <section className="stack" style={{ gap: 10 }}>
          <h2>{tr('Réglages')}</h2>
          <div className="box stack" style={{ gap: 14 }}>
            <div className="row between wrap" style={{ gap: 10 }}><span className="small"><b>{tr('Langue de l’appli')}</b></span><AppLangPicker /></div>
            <div className="row between wrap" style={{ gap: 10 }}><span className="small"><b>{tr('Apparence')}</b></span><ThemeToggle withLabel /></div>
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

        <button className="btn" onClick={() => signOut()}>{tr('Se déconnecter')}</button>
        <p className="small muted">{tr('Te déconnecter ne supprime rien : tes cartes restent aussi sur cet appareil.')}</p>
        <Link to="/nouveautes" className="link small">{tr('Nouveautés de Cardora')}</Link>
        <DeleteAccount />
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
