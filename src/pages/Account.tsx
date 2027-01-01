import { TotalSplit } from '../components/TotalSplit'
import { usePhone } from '../lib/usePhone'
import { PlansStrip } from '../components/PlansStrip'
import { INSTAGRAM } from '../components/Socials'
import { useMemo, useState, type CSSProperties } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getAppLang, t as tr, tn } from '../lib/i18n'
import { gameName } from '../lib/games'
import type { GameId } from '../lib/types'
import { deleteAccount, saveGames, saveProfile, signOut, useAccount, type Profile } from '../lib/sync'
import { fmt, replaceState, setEmailAlerts, totals, unitValue, useCollection, type Owned } from '../lib/store'
import { COUNTRIES, countryName } from '../lib/countries'
import { AppLangPicker } from '../components/AppLang'
import { AuthScreen } from '../components/AuthScreen'
import { CardFace } from '../components/CardFace'
import { GameGrid } from '../components/GamePick'
import { Faces } from '../components/Groups'
import { ICards, IChevron, IDown, IGlobe, IInsta, ILock, IMail, IMoon, IOut, IPlus, IReceipt, IShare, IStar, IUsers } from '../components/Icons'
import { ShowCards, Switch } from '../components/Switch'
import { useExport } from '../components/InvestTools'
import { GameLogo } from '../components/Logos'
import { BannerPanel, PhotoPanel } from '../components/PhotoPanel'
import { knownPseudo, savePerson, useBanner, useFriends } from '../lib/friends'
import { tierIn, usePlus } from '../lib/plus'
import { TIER_NAME } from '../lib/plusInfo'
import { ThemeToggle } from '../components/ThemeToggle'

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

  if (acc.email) return <Me />
  return <AuthScreen creating={creating} nb={nb} />
}

const cardUrl = (o: Owned) => `/carte/${o.card.game}/${encodeURIComponent(o.card.setId)}/${encodeURIComponent(o.card.id)}`

/** Un message court après un enregistrement : vert si c'est fait, rouge sinon. */
const Said = ({ msg }: { msg: string | null }) => msg && <span className="small" role="status" style={{ color: msg.endsWith('✓') ? 'var(--up)' : 'var(--down)' }}>{tr(msg)}</span>

/** Mon profil : la page du collectionneur. Ses cartes d'abord, les réglages rangés en dessous. */
function Me() {
  const acc = useAccount(), col = useCollection(), p = acc.profile
  const plus = usePlus(acc.email), exp = useExport(col)
  const circle = useFriends(), photo = circle.me?.photo ?? null
  const [open, setOpen] = useState<'info' | 'face' | 'ban' | null>(useSearchParams()[0].has('photo') ? 'face' : null)
  const top = useMemo(() => Object.values(col.owned).sort((a, b) => (unitValue(b) ?? 0) - (unitValue(a) ?? 0)), [col.owned])
  const nb = top.reduce((n, o) => n + o.qty, 0), sealedN = (col.sealed ?? []).reduce((n, x) => n + x.qty, 0)
  const name = p.pseudo || [p.first, p.last].filter(Boolean).join(' ') || acc.email!.split('@')[0]
  const country = countryName(p.country)
  const since = acc.since ? new Date(acc.since).toLocaleDateString(getAppLang(), { month: 'long', year: 'numeric' }) : null
  const face = (p.face && col.owned[p.face]?.card) || top[0]?.card
  const fan = top.filter(o => o.card.image).slice(0, 5)
  const fresh = useMemo(() => top.filter(o => o.card.image).sort((a, b) => b.addedAt - a.addedAt).slice(0, 14), [top])
  const ban = useBanner(), phone = usePhone()
  const flip = (k: 'info' | 'face' | 'ban') => setOpen(o => (o === k ? null : k))
  const nums: [string, number, string][] = [['/collection', nb, 'Cartes'], ['/classeurs', col.followed.length, 'Classeurs suivis'], ['/envies', Object.keys(col.wish ?? {}).length, 'Envies'], [phone ? '/collection/scelle' : '/investir/scelle', sealedN, 'Scellé']]
  return (
    <div className="stack fade-in moi">
      <section className={'mo-top' + (ban ? ' has-ban' : '')}>
        {ban && <button type="button" className="ban-b" onClick={() => flip('ban')} aria-label={tr('Changer ma bannière')}><img className="ban" src={ban} alt="" draggable={false} referrerPolicy="no-referrer" /></button>}
        <div className="mo-me">
          <button className={'mo-face' + (photo ? ' real' : '')} onClick={() => flip('face')} aria-expanded={open === 'face'} aria-label={tr('Changer ma photo')}>
            {photo ? <img src={photo} alt="" draggable={false} /> : face ? <CardFace card={face} /> : <b>{name[0].toUpperCase()}</b>}
          </button>
          <div>
            <h1>{name}</h1>
            <p>{[country && tr(country), since && tr('membre depuis {d}', { d: since })].filter(Boolean).join(', ')}</p>
          </div>
        </div>
        {fan.length > 0
          ? <div className="mo-fan">{fan.map((o, i) => <Link key={o.card.key} to={cardUrl(o)} style={{ '--i': i - (fan.length - 1) / 2 } as CSSProperties} aria-label={`${o.card.name}, ${fmt(unitValue(o))}`}><CardFace card={o.card} /><b className="num">{fmt(unitValue(o))}</b></Link>)}</div>
          : <Link to="/ajouter" className="mo-first"><IPlus />{tr('Ajouter ma première carte')}</Link>}
        <div className="mo-act">
          <p><b className="num">{fmt(totals(col).total)}</b><span>{tr('Valeur de ma collection')}</span><TotalSplit s={col} /></p>
          <span>
            {nb > 0 && <Link to="/vitrine" className="btn primary"><IShare />{tr('Montrer mes cartes')}</Link>}
            <button className="btn" aria-expanded={open === 'info'} onClick={() => flip('info')}>{open === 'info' ? tr('Fermer') : tr('Modifier mon profil')}</button>
            {ban !== undefined && <button className="btn" aria-expanded={open === 'ban'} onClick={() => flip('ban')}>{ban ? tr('Changer ma bannière') : tr('Mettre une bannière')}</button>}
          </span>
        </div>
        <nav className="mo-nums" aria-label={tr('Raccourcis')}>{nums.map(([to, n, l]) => <Link key={to} to={to}><b className="num">{n}</b><span>{tr(l)}</span></Link>)}</nav>
      </section>

      {open === 'info' && <MyInfo />}
      {open === 'ban' && <BannerPanel list={top} now={ban ?? null} done={() => setOpen(null)} />}
      {open === 'face' && <PhotoPanel list={top} now={face?.key} photo={photo} done={() => setOpen(null)} />}

      {fresh.length > 3 && <section className="mo-sec">
        <header><h2>{tr('Derniers ajouts')}</h2><Link to="/collection" className="link">{tr('Tout voir')}</Link></header>
        <div className="mo-rail">{fresh.map(o => <Link key={o.card.key} to={cardUrl(o)} title={o.card.name} aria-label={o.card.name}><CardFace card={o.card} /></Link>)}</div>
      </section>}

      <Games owned={top} />

      <PlansStrip />

      <section className="mo-sec">
        <h2>{tr('Réglages')}</h2>
        <div className="mo-sets">
          <div>
            <h3>{tr('L’appli')}</h3>
            <div className="ln"><IGlobe /><span>{tr('Langue')}</span><AppLangPicker /></div>
            <div className="ln"><IMoon /><span>{tr('Apparence')}</span><ThemeToggle withLabel /></div>
            <div className="ln"><IMail /><Switch on={!!col.alerts?.email} set={setEmailAlerts}>{tr('Me prévenir par e-mail')}<small>{tr('Quand une envie ou une de tes cartes atteint ton prix')}</small></Switch></div>
          </div>
          <div>
            <h3>{tr('Mes amis')}</h3>
            <Link to="/amis" className="ln"><IUsers /><span>{circle.friends.length ? tn(circle.friends.length, '{n} ami', '{n} amis') : tr('Ajouter des amis')}</span>{circle.friends.length > 0 && <Faces people={circle.friends} size={32} max={4} />}<IChevron /></Link>
            {circle.status === 'ok' && circle.me?.pseudo && <div className="ln"><ICards /><ShowCards /></div>}
            <Link to="/confidentialite" className="ln"><ILock /><span>{tr('Confidentialité')}</span><IChevron /></Link>
            <Link to="/conditions" className="ln"><IReceipt /><span>{tr('Conditions d’utilisation')}</span><IChevron /></Link>
          </div>
          <div>
            <h3>{tr('Ma collection')}</h3>
            <Link to="/investir/journal" className="ln"><IReceipt /><span>{tr('Achats et ventes')}</span><IChevron /></Link>
            <button className="ln" onClick={exp} disabled={!nb && !sealedN}><IDown /><span>{tr('Télécharger pour Excel')}</span><IChevron /></button>
            <Link to="/ajouter" className="ln"><IShare /><span>{tr('Importer un fichier')}</span><IChevron /></Link>
          </div>
          <div>
            <h3>Cardora</h3>
            <Link to="/formules" className="ln"><IReceipt /><span>{plus?.plus ? tr('Mon abonnement') : tr('Les formules')}<small>{tr(TIER_NAME[tierIn(plus)])}</small></span><IChevron /></Link>
            <a href={INSTAGRAM} target="_blank" rel="noreferrer" className="ln"><IInsta /><span>Instagram<small>@cardoratcg</small></span><IChevron /></a>
            <Link to="/nouveautes" className="ln"><IStar /><span>{tr('Nouveautés')}</span><IChevron /></Link>
            <button className="ln" onClick={() => signOut()}><IOut /><span>{tr('Se déconnecter')}<small>{tr('Tes cartes restent sur cet appareil')}</small></span></button>
          </div>
        </div>
      </section>

      <footer className="mo-end">
        <p className="small muted">{acc.email}{acc.status !== 'off' && <span role="status" className={'mo-sync ' + acc.status}><i aria-hidden />{tr(STATUS[acc.status])}</span>}</p>
        <DeleteAccount />
      </footer>
    </div>
  )
}

/** Mes jeux : ce que je possède dans chacun, en vrais chiffres. Les jeux préférés passent en premier partout. */
function Games({ owned }: { owned: Owned[] }) {
  const saved = useAccount().profile.games ?? []
  const [pick, setPick] = useState<string[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const by = new Map<string, { n: number; v: number }>(saved.map(g => [g, { n: 0, v: 0 }]))
  for (const o of owned) { const x = by.get(o.card.game) ?? { n: 0, v: 0 }; by.set(o.card.game, { n: x.n + o.qty, v: x.v + (unitValue(o) ?? 0) * o.qty }) }
  const rows = [...by].sort((a, b) => b[1].v - a[1].v)
  const best = (g: string) => owned.filter(o => o.card.game === g && o.card.image).slice(0, 3)
  const save = async () => { setBusy(true); const e = await saveGames(pick!); setBusy(false); setMsg(e); if (!e) setPick(null) }
  return (
    <section className="mo-sec">
      <header><h2>{tr('Mes jeux')}</h2><button className="link" onClick={() => { setPick(pick ? null : saved); setMsg(null) }}>{pick ? tr('Annuler') : tr('Changer')}</button></header>
      {pick
        ? <div className="box stack" style={{ gap: 12 }}>
          <p className="small muted">{tr('Les jeux que tu collectionnes passent en premier dans le Catalogue, le Marché et quand tu ajoutes une carte.')}</p>
          <GameGrid value={pick} onChange={setPick} />
          <div className="row wrap" style={{ gap: 10 }}><button className="btn primary" disabled={busy} onClick={save}>{busy ? tr('Enregistrement…') : tr('Enregistrer')}</button><Said msg={msg} /></div>
        </div>
        : rows.length
          ? <div className={'mo-games n' + Math.min(4, rows.length)}>{rows.map(([g, x]) => { const l = best(g); return <Link key={g} to={`/jeux/${g}`}><span className={'mo-hand n' + l.length} aria-hidden>{l.length ? l.map((o, i) => <i key={o.card.key} style={{ '--i': i - (l.length - 1) / 2 } as CSSProperties}><CardFace card={o.card} /></i>) : <GameLogo game={g} />}</span><span className="mo-gn">{l.length ? <GameLogo game={g} name={gameName(g as GameId)} /> : <b>{gameName(g as GameId)}</b>}<span>{x.n > 0 && <b className="num">{fmt(x.v)}</b>}<small>{x.n > 1 ? tr('{n} cartes', { n: x.n }) : x.n ? tr('1 carte') : tr('Pas encore de carte')}</small></span></span></Link> })}</div>
          : <button className="mo-first" onClick={() => setPick([])}>{tr('Choisir mes jeux')}</button>}
    </section>
  )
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
    // L'identifiant est réservé dans la base : il doit être libre et sans espace, même sans avoir encore d'amis
    const next = f.pseudo?.trim() ?? '', known = next !== (acc.profile.pseudo ?? '') ? await knownPseudo() : null
    const e = ((next || known) && next !== (acc.profile.pseudo ?? '') && next !== known ? await savePerson({ pseudo: next }) : null) ?? await saveProfile(known ? { ...f, pseudo: next || known } : f)
    setBusy(false)
    setMsg(e ?? 'Enregistré ✓')
  }
  return (
      <form className="box acc-form" onSubmit={e => { e.preventDefault(); save() }}>
        <label><span>{tr('Prénom')}</span><input className="field" autoComplete="given-name" maxLength={40} value={f.first ?? ''} onChange={put('first')} /></label>
        <label><span>{tr('Nom')}</span><input className="field" autoComplete="family-name" maxLength={40} value={f.last ?? ''} onChange={put('last')} /></label>
        <label><span>{tr('Identifiant')}</span><input className="field" autoComplete="nickname" maxLength={30} placeholder={tr('(si tu veux)')} value={f.pseudo ?? ''} onChange={put('pseudo')} /></label>
        <label><span>{tr('Pays')}</span><select className="field" autoComplete="country" value={f.country ?? ''} onChange={put('country')}>
          <option value="">{tr('Choisir')}</option>
          {COUNTRIES.map(([c, n]) => <option key={c} value={c}>{tr(n)}</option>)}
        </select></label>
        <div className="row wrap acc-save" style={{ gap: 10 }}>
          <button className="btn sm primary" disabled={!changed || busy}>{busy ? tr('Enregistrement…') : tr('Enregistrer')}</button>
          <Said msg={msg} />
        </div>
      </form>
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
