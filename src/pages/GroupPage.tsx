import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { loc, t as tr, tn } from '../lib/i18n'
import { friendValue, tradeOf, type GroupCard, type GroupData, type GroupTrade, type Person } from '../lib/friendData'
import { editGroup, findInGroup, groupLink, groupPage, inviteGroup, leaveGroup, setGroupPic, showInGroup, useFreshFriends, useFriends } from '../lib/friends'
import { openCard } from '../lib/openLink'
import { isSealed, type LinkCard, type LinkItem } from '../lib/share'
import { fmt } from '../lib/store'
import type { Card } from '../lib/types'
import { toast } from '../lib/toast'
import { CardFace } from '../components/CardFace'
import { Face } from '../components/Face'
import { Go } from '../components/Go'
import { Cover, Faces, PickCover, PickFriends, shareGroup, useMembers } from '../components/Groups'
import { useChats } from '../lib/chat'
import { IBack, IBubble, IChevron, ISearch, IShare, ISwap } from '../components/Icons'
import { Sheet } from '../components/Sheet'

/** Une carte et la personne à qui elle est (ou qui la cherche) : toucher la pose sur la balance avec elle. */
function Tile({ x, who, to }: { x: GroupCard; who?: Person; to: string }) {
  return (
    <Link to={to} className="af-c" aria-label={tr('Échanger {c} avec {p}', { c: x.card.name, p: who?.pseudo ?? '' })}>
      <span className="p"><CardFace card={x.card} /></span>
      <b className="ellipsis">{x.card.name}</b>
      <small className="gr-who">{who && <Face photo={who.photo} name={who.pseudo} size={20} />}<span className="ellipsis">{who?.pseudo}</span></small>
      {friendValue(x) != null ? <small className="num">{fmt(friendValue(x))}</small> : x.tag && <small>{x.tag}</small>}
    </Link>
  )
}

/** Les cartes d'un échange accepté : au plus trois de chaque côté, lues une par une. */
function Pile({ items }: { items: LinkItem[] }) {
  const [cards, setCards] = useState<Card[]>([])
  const first = items.filter((x): x is LinkCard => !isSealed(x)).slice(0, 3)
  useEffect(() => {
    let live = true
    Promise.all(first.map(openCard)).then(r => { if (live) setCards(r.flatMap(x => (x ? [x.card] : []))) })
    return () => { live = false }
  }, [])
  const n = items.reduce((a, x) => a + x.qty, 0)
  return <span className="gr-pile"><span>{first.map((l, i) => <i key={i} title={cards[i]?.name}>{cards.find(c => c.id === l.id) && <CardFace card={cards.find(c => c.id === l.id)!} />}</i>)}</span><small>{n > 0 ? tn(n, 'Donne {n} carte', 'Donne {n} cartes') : tr('Ne donne rien')}</small></span>
}
function Deal({ t, name }: { t: GroupTrade; name: (id: string) => ReactNode }) {
  // Lu du côté de celui qui a proposé
  const x = tradeOf({ id: t.id, mine: true, who: t.to, link: t.link, status: 'yes', at: t.at })
  if (!x) return null
  return (
    <li className="gr-deal">
      <div className="gr-two"><b>{name(t.from)}</b><ISwap /><b>{name(t.to)}</b></div>
      <div className="gr-two"><Pile items={x.give} /><span /><Pile items={x.get} /></div>
      <small className="muted">{new Date(t.at).toLocaleDateString(loc(), { day: 'numeric', month: 'long' })}</small>
    </li>
  )
}

/** « Qui a cette carte ? » : cherche dans les cartes de tout le groupe. */
function Find({ id, who }: { id: string; who: (id: string) => Person | undefined }) {
  const [q, setQ] = useState('')
  const [r, setR] = useState<GroupCard[] | null | 'error'>(null)
  const ok = q.trim().length > 1
  useEffect(() => {
    setR(null)
    if (!ok) return
    let live = true
    const w = window.setTimeout(() => findInGroup(id, q.trim()).then(x => { if (live) setR(x) }), 350)
    return () => { live = false; window.clearTimeout(w) }
  }, [q, id])
  const list = Array.isArray(r) ? r.filter(x => who(x.who)) : []
  return (
    <section className="box gr-find">
      <h2>{tr('Qui a cette carte ?')}</h2>
      <div className="search"><ISearch /><input className="field" value={q} maxLength={60} onChange={e => setQ(e.target.value)} placeholder={tr('Nom de la carte')} aria-label={tr('Nom de la carte')} /></div>
      {ok && (r === null ? <p className="muted" role="status">{tr('Je cherche…')}</p> : r === 'error' ? <p className="muted">{tr('Vérifie ton réseau, puis réessaie.')}</p>
        : list.length ? <div className="af-row">{list.map(x => <Tile key={x.who + x.card.key} x={x} who={who(x.who)} to={`/echange?ami=${x.who}&prend=${encodeURIComponent(x.card.key)}`} />)}</div>
          : <p className="muted" role="status">{tr('Personne n’a cette carte dans le groupe.')}</p>)}
    </section>
  )
}

/** La page d'un groupe : ce qu'on peut s'échanger, qui a quoi, les échanges faits et les membres. */
export default function GroupPage() {
  const { id = '' } = useParams()
  const s = useFriends(), nav = useNavigate(), chat = useChats().status === 'ok'
  const g = s.groups.find(x => x.id === id), others = useMembers(g)
  const [d, setD] = useState<GroupData | 'error' | null>(null)
  const [again, setAgain] = useState(0)
  const [mode, setMode] = useState<'invite' | 'edit' | null>(null)
  const [on, setOn] = useState<Set<string>>(new Set())
  const [name, setName] = useState(''), [pic, setPic] = useState('')
  useFreshFriends()
  const size = g?.members.length
  useEffect(() => {
    if (!size) return
    let live = true
    groupPage(id).then(r => { if (live) setD(r) })
    return () => { live = false }
  }, [id, size, again])

  if (s.status === 'load') return <div className="skel" style={{ height: 260 }} role="status" aria-label={tr('Chargement…')} />
  if (!g || !s.me) return <div className="stack am"><h1>{tr('Groupe introuvable')}</h1><p className="muted">{tr('Il a été supprimé, ou tu n’en fais plus partie.')}</p><div><Link to="/amis" className="btn">{tr('Mes amis')}</Link></div></div>

  const me: Person = { id: 'moi', pseudo: s.me.pseudo ?? '', photo: s.me.photo }, boss = !others.some(p => p.id === g.boss)
  const who = (x: string) => others.find(p => p.id === x)
  const label = (x: string) => who(x)?.pseudo ?? (g.members.includes(x) ? tr('Toi') : tr('Ancien membre'))
  const free = s.friends.filter(f => !g.members.includes(f.id))
  const open = d && d !== 'error' ? d : null, get = open?.get.filter(x => who(x.who)) ?? [], give = open?.give.filter(x => who(x.who)) ?? []
  const out = (p: Promise<string | null>, ok: string) => p.then(e => { if (!e) { nav('/amis', { replace: true }); toast(ok) } return e })
  const close = () => { setMode(null); setOn(new Set()) }

  return (
    <div className="stack fade-in am">
      <Link to="/amis" className="back link"><IBack />{tr('Mes amis')}</Link>
      <section className={'af-top gr-top' + (g.pic ? ' pic' : '')}>
        {g.pic && <Cover pic={g.pic} />}
        <Faces people={[me, ...others]} size={52} max={5} />
        <div className="am-id"><h1>{g.name}</h1><p>{tn(others.length + 1, '{n} membre', '{n} membres')}{g.waiting > 0 && ', ' + tn(g.waiting, '{n} invitation en attente', '{n} invitations en attente')}</p></div>
        <div className="af-do">{chat && <Link to={`/amis/groupe/${g.id}/discussion`} className="btn primary"><IBubble />{tr('Discussion')}</Link>}<button className={'btn' + (chat ? '' : ' primary')} onClick={() => setMode('invite')}>{tr('Inviter')}</button></div>
      </section>

      {mode === 'invite' && <Sheet title={tr('Inviter dans le groupe')} onClose={close} foot={on.size > 0 && <Go className="btn primary" run={async () => { const e = await inviteGroup(g.id, [...on]); if (!e) close(); return e }} ok={tr('Invitation envoyée')}>{tn(on.size, 'Inviter {n} ami', 'Inviter {n} amis')}</Go>}>
        {s.bonus && <div className="gr-link"><p>{tr('Celui qui ouvre ce lien rejoint directement, même s’il n’a pas encore de compte.')}</p><Go className={'btn' + (on.size ? '' : ' primary')} run={() => shareGroup(g, s.me!.code)}><IShare />{tr('Envoyer le lien du groupe')}</Go></div>}
        <section><h3>{tr('Mes amis')}</h3>{free.length > 0 ? <PickFriends list={free} on={on} set={setOn} /> : <p className="muted">{s.friends.length ? tr('Tous tes amis sont déjà dans ce groupe.') : tr('Tu n’as pas encore d’ami dans Cardora.')}</p>}</section>
      </Sheet>}

      {others.length === 0 && <section className="box am-hello"><h2>{tr('Tu es encore seul ici')}</h2><p>{tr('Invite tes amis : dès qu’ils acceptent, tu vois ce qu’ils ont et ce qu’ils cherchent.')}</p>{s.bonus && <div><Go className="btn primary" run={() => shareGroup(g, s.me!.code)}><IShare />{tr('Envoyer le lien du groupe')}</Go></div>}</section>}
      {others.length > 0 && d === null && <div className="skel" style={{ height: 220 }} role="status" aria-label={tr('Chargement…')} />}
      {d === 'error' && <section className="box am-hello"><h2>{tr('Pas de connexion')}</h2><p>{tr('Vérifie ton réseau, puis réessaie.')}</p><div><button className="btn" onClick={() => setAgain(a => a + 1)}>{tr('Réessayer')}</button></div></section>}

      {others.length > 0 && open && <section className="box af-deal">
        <div className="af-two">
          <div><h2>{tr('Ce que tu cherches')}</h2>{get.length > 0 ? <div className="af-row">{get.map(x => <Tile key={x.who + x.card.key} x={x} who={who(x.who)} to={`/echange?ami=${x.who}&prend=${encodeURIComponent(x.card.key)}`} />)}</div>
            : <p className="muted">{tr('Personne n’a tes envies pour l’instant. Ajoute des cartes à tes envies pour les voir arriver ici.')}</p>}</div>
          <div><h2>{tr('Ce qu’ils cherchent chez toi')}</h2>{give.length > 0 ? <div className="af-row">{give.map(x => <Tile key={x.who + x.card.key} x={x} who={who(x.who)} to={`/echange?ami=${x.who}&je=${encodeURIComponent(x.card.key)}`} />)}</div>
            : <p className="muted">{tr('Aucune de tes cartes n’est dans leurs envies.')}</p>}</div>
        </div>
      </section>}

      {others.length > 0 && <Find id={g.id} who={who} />}

      {others.length > 0 && open && <section><h2>{tr('Les échanges du groupe')}</h2>
        {open.trades.length > 0 ? <ul className="gr-deals">{open.trades.map(t => <Deal key={t.id} t={t} name={label} />)}</ul>
          : <p className="muted">{tr('Pas encore d’échange entre membres. Quand deux membres se mettent d’accord, il s’affiche ici.')}</p>}</section>}

      <section>
        <h2>{tr('Membres')}</h2>
        <ul className="am-list">
          <li><Face photo={me.photo} name={me.pseudo} /><span className="am-tx"><b className="ellipsis">{me.pseudo}</b><small>{boss ? tr('Toi, tu gères le groupe') : tr('Toi')}</small></span></li>
          {others.map(p => <li key={p.id}><Link to={`/amis/${p.id}`} className="am-tr"><Face photo={p.photo} name={p.pseudo} /><span className="am-tx"><b className="ellipsis">{p.pseudo}</b><small>{p.id === g.boss ? tr('Gère le groupe') : s.friends.some(f => f.id === p.id) ? tr('Ton ami') : tr('Membre du groupe')}</small></span><IChevron /></Link>
            {boss && <Go className="link gr-out" run={async () => (confirm(tr('Retirer {p} du groupe ?', { p: p.pseudo })) ? editGroup(g.id, { out: p.id }) : null)}>{tr('Retirer')}</Go>}</li>)}
        </ul>
      </section>

      <label className="am-show gr-show"><input type="checkbox" checked={g.show} onChange={e => showInGroup(g.id, e.target.checked).then(x => { if (x) toast(tr(x), { tone: 'down' }) })} /><span>{tr('Le groupe voit mes échanges acceptés')}<small>{tr('Seulement ceux faits avec un membre, si vous avez tous les deux coché cette case.')}</small></span></label>

      {mode === 'edit' && <Sheet title={tr('Modifier le groupe')} onClose={close} foot={<Go className="btn primary" run={async () => {
        if (name.trim().length < 2) return 'Le nom du groupe fait 2 à 40 lettres.'
        const e = (name.trim() !== g.name ? await editGroup(g.id, { name }) : null) ?? (pic !== (g.pic ?? '') ? await setGroupPic(g.id, pic) : null)
        if (!e) close()
        return e
      }}>{tr('Enregistrer')}</Go>}>
        <div className="gr-face"><Cover pic={pic} /><label><span>{tr('Nom du groupe')}</span><input className="field" value={name} maxLength={40} onChange={e => setName(e.target.value)} /></label></div>
        {s.bonus && <section><h3>{tr('Son image')}</h3><PickCover value={pic} set={setPic} /></section>}
      </Sheet>}
      <footer className="af-end">
        {boss && <button className="link" onClick={() => { setName(g.name); setPic(g.pic ?? ''); setMode('edit') }}>{s.bonus ? tr('Changer le nom ou l’image') : tr('Renommer')}</button>}
        {boss && s.bonus && <Go className="link" run={async () => { if (!confirm(tr('Faire un nouveau lien ? L’ancien ne marchera plus.'))) return null; if (!(await groupLink(g.id, true))) return 'Pas pu préparer le lien. Vérifie ta connexion internet et réessaie.'; toast(tr('Nouveau lien prêt. Touche « Inviter » pour l’envoyer.')); return null }}>{tr('Changer le lien')}</Go>}
        <Go className="link" run={async () => (confirm(tr('Quitter « {g} » ?', { g: g.name })) ? out(leaveGroup(g.id), tr('Tu as quitté le groupe')) : null)}>{tr('Quitter le groupe')}</Go>
        {boss && <Go className="link" run={async () => (confirm(tr('Supprimer « {g} » pour tout le monde ? On ne peut pas revenir en arrière.', { g: g.name })) ? out(editGroup(g.id, { del: true }), tr('Groupe supprimé')) : null)}>{tr('Supprimer le groupe')}</Go>}
      </footer>
    </div>
  )
}
