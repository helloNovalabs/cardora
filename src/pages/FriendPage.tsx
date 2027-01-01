import { tellOwner } from '../lib/signal'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { t as tr, tn } from '../lib/i18n'
import { arrange, friendValue, type FriendCard, type FriendCards } from '../lib/friendData'
import { askFriend, friendCards, personOf, removeFriend, useBanner, useFreshFriends, useFriends } from '../lib/friends'
import { fmt, unitValue, useCollection, type Owned } from '../lib/store'
import type { Card } from '../lib/types'
import { toast } from '../lib/toast'
import { CardFace } from '../components/CardFace'
import { Face } from '../components/Face'
import { GradeTag } from '../components/Marks'
import { useChats } from '../lib/chat'
import { CallButtons } from '../components/CallHost'
import { IBubble, ISearch, IBack } from '../components/Icons'
import { Go } from '../components/Go'
import { FriendSets } from '../components/FriendSets'
import { cardUrl as url, Fan } from '../components/Circle'

const STEP = 60

function Tile({ card, value, qty = 1, tag }: { card: Card; value: number | null; qty?: number; tag?: string }) {
  return (
    <Link to={url(card)} className="af-c">
      <span className="p"><CardFace card={card} />{qty > 1 && <i className="num">×{qty}</i>}</span>
      <b className="ellipsis">{card.name}</b>
      {tag ? <GradeTag by={tag.split(' ')[0]} g={tag.split(' ').slice(1).join(' ')} size="xs" /> : <small className="num">{value != null ? fmt(value) : ''}</small>}
    </Link>
  )
}

/** La page d'un ami : ce qu'on peut s'échanger d'abord, puis toutes ses cartes et ses envies. */
export default function FriendPage() {
  const { id = '' } = useParams()
  const s = useFriends(), chat = useChats(), col = useCollection(), nav = useNavigate()
  const f = personOf(s, id), friend = s.friends.some(x => x.id === id)
  const [his, setHis] = useState<FriendCards | 'ferme' | 'error' | null>(null)
  const [tab, setTab] = useState<'cards' | 'wish'>('cards')
  const [q, setQ] = useState('')
  const [max, setMax] = useState(STEP)
  const [again, setAgain] = useState(0)
  useFreshFriends()
  useEffect(() => {
    if (!f?.id) return
    let live = true
    setHis(null)
    friendCards(f.id).then(r => { if (live) setHis(r) })
    return () => { live = false }
  }, [f?.id, f?.show, again])
  const ban = useBanner(id)
  const open = his && typeof his === 'object' ? his : null
  const deal = useMemo(() => (open ? arrange<Owned>(open, Object.values(col.owned), new Set(Object.keys(col.wish ?? {}))) : { get: [], give: [] }), [open, col.owned, col.wish])

  if (s.status === 'load') return <div className="skel" style={{ height: 260 }} role="status" aria-label={tr('Chargement…')} />
  if (!f) return <div className="stack am"><h1>{tr('Ami introuvable')}</h1><p className="muted">{tr('Vous n’êtes pas amis, ou plus.')}</p><div><Link to="/amis" className="btn">{tr('Mes amis')}</Link></div></div>

  const has = (x: FriendCard) => x.card.name.toLowerCase().includes(q.trim().toLowerCase())
  const list = open ? open[tab].filter(has) : []
  const n = open ? open.cards.reduce((a, c) => a + c.qty, 0) : 0
  const leave = (opts: { block?: boolean; report?: boolean }, ask: string, ok: string) => async () => {
    if (!confirm(ask)) return null
    const e = await removeFriend(f.id, opts)
    if (!e && opts.report) tellOwner()
    if (!e) { nav('/amis', { replace: true }); toast(ok) }
    return e
  }
  const p = f.pseudo
  return (
    <div className="stack fade-in am">
      <Link to="/amis" className="back link"><IBack />{tr('Mes amis')}</Link>
      <section className={'af-top' + (ban ? ' has-ban' : '')}>
        {ban && <img className="ban" src={ban} alt="" draggable={false} referrerPolicy="no-referrer" />}
        <Face photo={f.photo} name={p} size={96} />
        <div className="am-id"><h1>{p}</h1>{open && <p>{[tn(n, '{n} carte', '{n} cartes'), tn(open.wish.length, '{n} envie', '{n} envies')].join(', ')}</p>}</div>
        <div className="af-do">{friend && chat.status === 'ok' && <><Link to={`/amis/${f.id}/discussion`} className="btn primary"><IBubble />{tr('Écrire')}</Link><CallButtons id={f.id} name={p} /></>}<Link to={`/echange?ami=${f.id}`} className={'btn' + (friend && chat.status === 'ok' ? '' : ' primary')}>{tr('Échanger')}</Link></div>
      </section>

      {open && <Fan cards={open.cards} />}

      {his === null && <div className="skel" style={{ height: 260 }} role="status" aria-label={tr('Chargement…')} />}
      {his === 'error' && <section className="box am-hello"><h2>{tr('Pas de connexion')}</h2><p>{tr('Vérifie ton réseau, puis réessaie.')}</p><div><button className="btn" onClick={() => setAgain(a => a + 1)}>{tr('Réessayer')}</button></div></section>}
      {his === 'ferme' && <section className="box am-hello"><h2>{tr('{p} garde ses cartes en privé', { p })}</h2><p>{tr('Tu peux quand même lui proposer un échange : cherche les cartes par leur nom.')}</p></section>}

      {open && (deal.get.length > 0 || deal.give.length > 0) && (
        <section className="box af-deal">
          <div className="af-dh"><h2>{tr('Vous pouvez vous arranger')}</h2><Link to={`/echange?ami=${f.id}&arranger=1`} className="btn sm">{tr('Poser ces cartes sur la balance')}</Link></div>
          <div className="af-two">
            <div><h3>{deal.get.length > 0 ? tn(deal.get.length, '{p} a {n} carte que tu veux', '{p} a {n} cartes que tu veux', { p }) : tr('{p} n’a aucune de tes envies', { p })}</h3>{deal.get.length > 0 && <div className="af-row">{deal.get.slice(0, 12).map(x => <Tile key={x.card.key} card={x.card} value={friendValue(x)} tag={x.tag} />)}</div>}</div>
            <div><h3>{deal.give.length > 0 ? tn(deal.give.length, 'Tu as {n} carte que {p} veut', 'Tu as {n} cartes que {p} veut', { p }) : tr('Tu n’as aucune de ses envies')}</h3>{deal.give.length > 0 && <div className="af-row">{deal.give.slice(0, 12).map(o => <Tile key={o.card.key} card={o.card} value={unitValue(o)} qty={o.qty} />)}</div>}</div>
          </div>
        </section>
      )}

      {open && <FriendSets f={f} his={open} />}

      {open && (
        <section className="stack" style={{ gap: 14 }}>
          <div className="af-bar">
            <div className="row" style={{ gap: 8 }}>{([['cards', 'Ses cartes', open.cards.length], ['wish', 'Ses envies', open.wish.length]] as const).map(([k, l, c]) => <button key={k} className="chip-btn" aria-pressed={tab === k} onClick={() => { setTab(k); setMax(STEP) }}>{tr(l)} <small>{c}</small></button>)}</div>
            {open[tab].length > 12 && <div className="search"><ISearch /><input className="field" value={q} onChange={e => { setQ(e.target.value); setMax(STEP) }} placeholder={tr('Nom de la carte')} aria-label={tr('Nom de la carte')} /></div>}
          </div>
          {list.length > 0
            ? <div className="af-grid">{list.slice(0, max).map(x => <Tile key={x.card.key} card={x.card} value={friendValue(x)} qty={tab === 'cards' ? x.qty : 1} tag={x.tag} />)}</div>
            : <p className="muted">{q ? tr('Aucune carte ne correspond.') : tab === 'cards' ? tr('{p} n’a pas encore ajouté de carte.', { p }) : tr('{p} n’a pas encore noté d’envie.', { p })}</p>}
          {list.length > max && <button className="btn" style={{ justifySelf: 'center' }} onClick={() => setMax(m => m + STEP * 2)}>{tr('Voir plus de cartes')}</button>}
        </section>
      )}

      <footer className="af-end">
        {!friend && (s.sent.some(x => x.id === f.id) ? <span className="muted">{tr('Demande envoyée')}</span> : <Go className="link" run={async () => { const r = await askFriend({ pseudo: p }); if (r.ok) toast(tr(r.text)); return r.ok ? null : r.text }}>{tr('Demander en ami')}</Go>)}
        {friend && <Go className="link" run={leave({}, tr('Retirer {p} de tes amis ? Vos échanges en cours sont effacés.', { p }), tr('{p} n’est plus dans tes amis', { p }))}>{tr('Retirer de mes amis')}</Go>}
        <Go className="link" run={leave({ block: true }, tr('Bloquer {p} ? Cette personne ne pourra plus te demander en ami.', { p }), tr('{p} ne peut plus te joindre', { p }))}>{tr('Bloquer')}</Go>
        <Go className="link" run={leave({ report: true }, tr('Signaler {p} pour sa photo, son pseudo ou son comportement ? Cette personne sera aussi bloquée.', { p }), tr('Merci, c’est signalé. Cette personne ne peut plus te joindre.'))}>{tr('Signaler')}</Go>
      </footer>
    </div>
  )
}
