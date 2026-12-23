import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { t as tr, tn } from '../lib/i18n'
import { arrange, friendValue, type Friend, type FriendCards, type Group } from '../lib/friendData'
import { friendCards, useBanner, useFriends } from '../lib/friends'
import { useChats } from '../lib/chat'
import { fmt, useCollection, type Owned } from '../lib/store'
import type { Card } from '../lib/types'
import { CallButtons } from './CallHost'
import { CardFace } from './CardFace'
import { Face } from './Face'
import { Cover, Faces, useMembers } from './Groups'
import { IBubble, IPlus, ISwap, IUsers } from './Icons'

type Hand = FriendCards | 'ferme' | 'error'
/** Les cartes déjà lues pendant cette visite : repasser sur un ami est immédiat. */
const hands = new Map<string, Hand>()
/** L'ami ou le groupe choisi, retrouvé en revenant sur la page. */
let last = ''
const url = (c: Card) => `/carte/${c.game}/${encodeURIComponent(c.setId)}/${encodeURIComponent(c.id)}`

/** Mon cercle : ajouter, puis tous les visages, et la personne choisie en grand avec ses cartes. */
export function Circle({ invite, group }: { invite: () => void; group?: () => void }) {
  const s = useFriends(), { chats } = useChats()
  const fresh = (id: string) => chats.find(c => c.room === id)?.fresh ?? 0
  const [pick, setPick] = useState(last)
  const f = s.friends.find(x => x.id === pick), g = s.groups.find(x => x.id === pick)
  const one = f ?? (g ? undefined : s.friends.find(x => fresh(x.id)) ?? s.friends.find(x => x.show) ?? s.friends[0]), band = one ? undefined : g ?? s.groups[0]
  const on = one?.id ?? band?.id, row = useRef<HTMLDivElement>(null)
  const go = (id: string, el: HTMLElement) => {
    last = id; setPick(id)
    const r = row.current
    r?.scrollTo({ left: el.offsetLeft - (r.clientWidth - el.offsetWidth) / 2, behavior: 'smooth' })
  }
  const news = (id: string) => fresh(id) > 0 && <i className="new-n num" role="img" aria-label={tn(fresh(id), '{n} nouveau message', '{n} nouveaux messages')}>{fresh(id) > 9 ? '9+' : fresh(id)}</i>
  return (
    <section className="fr-circle">
      <div className="fr-row" ref={row} role="group" aria-label={tr('Choisir un ami')}>
        <button type="button" className="new" onClick={invite}><span className="fr-pic"><i><IPlus /></i></span><b className="ellipsis">{tr('Ajouter')}</b></button>
        {s.friends.map(x => <button key={x.id} type="button" aria-pressed={x.id === on} onClick={e => go(x.id, e.currentTarget)}><span className="fr-pic"><Face photo={x.photo} name={x.pseudo} size={72} />{news(x.id)}</span><b className="ellipsis">{x.pseudo}</b></button>)}
        {s.groups.map(x => <button key={x.id} type="button" className="g" aria-pressed={x.id === on} onClick={e => go(x.id, e.currentTarget)}><span className="fr-pic"><Cover pic={x.pic} />{news(x.id)}</span><b className="ellipsis">{x.name}</b></button>)}
        {group && <button type="button" className="new g" onClick={group}><span className="fr-pic"><i><IUsers /></i></span><b className="ellipsis">{tr('Nouveau groupe')}</b></button>}
      </div>
      {one ? <OneFriend key={one.id} f={one} /> : band && <OneGroup key={band.id} g={band} />}
    </section>
  )
}

/** Un ami en grand : ses plus belles cartes, ce qu'on peut s'échanger, et de quoi lui parler. */
function OneFriend({ f }: { f: Friend }) {
  const col = useCollection(), chat = useChats().status === 'ok', p = f.pseudo
  const [his, setHis] = useState<Hand | null>(() => hands.get(f.id) ?? null)
  const [again, setAgain] = useState(0), ban = useBanner(f.id)
  useEffect(() => {
    let live = true
    friendCards(f.id).then(r => { if (r !== 'error') hands.set(f.id, r); if (live) setHis(h => (r === 'error' && h ? h : r)) })
    return () => { live = false }
  }, [f.id, f.show, again])
  const open = his && typeof his === 'object' ? his : null
  const deal = useMemo(() => (open ? arrange<Owned>(open, Object.values(col.owned), new Set(Object.keys(col.wish ?? {}))) : { get: [], give: [] }), [open, col.owned, col.wish])
  const top = open?.cards.filter(x => x.card.image).slice(0, 5) ?? [], n = open ? open.cards.reduce((a, c) => a + c.qty, 0) : 0
  // La plus belle au milieu, les suivantes de chaque côté
  const fan = [3, 1, 0, 2, 4].flatMap(i => top[i] ?? [])
  const swap = deal.get.length + deal.give.length > 0
  const side = (l: Card[], title: string) => l.length > 0 && (
    <span><span className="fr-mini" aria-hidden>{l.slice(0, 3).map(c => <i key={c.key}><CardFace card={c} /></i>)}</span><b>{title}</b></span>)
  return (
    <div className={'fr-one' + (ban ? ' has-ban' : '')}>
      {ban && <img className="ban" src={ban} alt="" draggable={false} referrerPolicy="no-referrer" />}
      {!ban && top[0] && <span className="fr-glow" aria-hidden><CardFace card={top[0].card} /></span>}
      <div className="fr-who">
        <h2><Link to={`/amis/${f.id}`}>{p}</Link></h2>
        <p>{open ? [tn(n, '{n} carte', '{n} cartes'), tn(open.wish.length, '{n} envie', '{n} envies')].join(', ') : his === 'ferme' ? tr('Ses cartes sont privées') : his === 'error' ? tr('Pas de connexion') : ' '}</p>
        <div className="fr-do">
          {chat && <Link to={`/amis/${f.id}/discussion`} className="btn primary"><IBubble />{tr('Écrire')}</Link>}
          <Link to={`/echange?ami=${f.id}${swap ? '&arranger=1' : ''}`} className={'btn' + (chat ? '' : ' primary')}><ISwap />{tr('Échanger')}</Link>
          <CallButtons id={f.id} name={p} />
        </div>
        {swap && <Link to={`/echange?ami=${f.id}&arranger=1`} className="fr-deal">
          {side(deal.get.map(x => x.card), tn(deal.get.length, '{p} a {n} carte que tu veux', '{p} a {n} cartes que tu veux', { p }))}
          {side(deal.give.map(o => o.card), tn(deal.give.length, 'Tu as {n} carte que {p} veut', 'Tu as {n} cartes que {p} veut', { p }))}
          {deal.get.length > 0 && deal.give.length > 0 && <ISwap />}
        </Link>}
      </div>
      <div className="fr-stage">
        {his === null ? <div className="fr-fan wait" role="status" aria-label={tr('Chargement…')}>{[-2, -1, 0, 1, 2].map(i => <i key={i} style={{ '--i': i } as CSSProperties} />)}</div>
          : his === 'error' ? <button className="btn" onClick={() => { setHis(null); setAgain(a => a + 1) }}>{tr('Réessayer')}</button>
          : fan.length ? <><div className="fr-fan">{fan.map((x, i) => <Link key={x.card.key} to={url(x.card)} className={x === top[0] ? 'best' : undefined} style={{ '--i': i - (fan.length - 1) / 2, zIndex: 5 - Math.abs(Math.round(i - (fan.length - 1) / 2)) } as CSSProperties} aria-label={x.card.name}><CardFace card={x.card} />{friendValue(x) != null && <b className="num">{fmt(friendValue(x))}</b>}</Link>)}</div>
            <Link to={`/amis/${f.id}`} className="link">{tr('Voir toutes ses cartes')}</Link></>
          : <div className="fr-lone"><Face photo={f.photo} name={p} size={132} /><Link to={`/amis/${f.id}`} className="link">{tr('Voir son profil')}</Link></div>}
      </div>
    </div>
  )
}

/** Un groupe en grand : ses membres, sa discussion et sa page. */
function OneGroup({ g }: { g: Group }) {
  const who = useMembers(g), me = useFriends().me, chat = useChats().status === 'ok'
  const all = [{ id: 'moi', pseudo: me?.pseudo ?? '', photo: me?.photo ?? null }, ...who]
  return (
    <div className="fr-one">
      <div className="fr-who">
        <h2><Link to={`/amis/groupe/${g.id}`}>{g.name}</Link></h2>
        <p>{tn(all.length, '{n} membre', '{n} membres')}</p>
        <div className="fr-do">
          {chat && <Link to={`/amis/groupe/${g.id}/discussion`} className="btn primary"><IBubble />{tr('Discussion')}</Link>}
          <Link to={`/amis/groupe/${g.id}`} className={'btn' + (chat ? '' : ' primary')}>{tr('Qui a quoi ?')}</Link>
        </div>
      </div>
      <div className="fr-stage"><Link to={`/amis/groupe/${g.id}`} className="fr-band" aria-label={g.name}><Cover pic={g.pic} /><Faces people={all} size={56} max={5} /></Link></div>
    </div>
  )
}
