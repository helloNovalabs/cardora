import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { t as tr, tn } from '../lib/i18n'
import { friendValue, type FriendCard } from '../lib/friendData'
import { useFriends } from '../lib/friends'
import { useChats } from '../lib/chat'
import { fmt } from '../lib/store'
import type { Card } from '../lib/types'
import { CardFace } from './CardFace'
import { Face } from './Face'
import { Cover } from './Groups'
import { IPlus, IUsers } from './Icons'

export const cardUrl = (c: Card) => `/carte/${c.game}/${encodeURIComponent(c.setId)}/${encodeURIComponent(c.id)}`

/** Mon cercle : ajouter, puis tous les visages. Toucher un visage ouvre sa page. */
export function Circle({ invite, group }: { invite: () => void; group?: () => void }) {
  const s = useFriends(), { chats } = useChats()
  const news = (id: string) => { const n = chats.find(c => c.room === id)?.fresh ?? 0; return n > 0 && <i className="new-n num" role="img" aria-label={tn(n, '{n} nouveau message', '{n} nouveaux messages')}>{n > 9 ? '9+' : n}</i> }
  return (
    <nav className="fr-row" aria-label={tr('Choisir un ami')}>
      <button type="button" className="new" onClick={invite}><span className="fr-pic"><i><IPlus /></i></span><b className="ellipsis">{tr('Ajouter')}</b></button>
      {s.friends.map(x => <Link key={x.id} to={`/amis/${x.id}`}><span className="fr-pic"><Face photo={x.photo} name={x.pseudo} size={72} />{news(x.id)}</span><b className="ellipsis">{x.pseudo}</b></Link>)}
      {s.groups.map(x => <Link key={x.id} to={`/amis/groupe/${x.id}`} className="g"><span className="fr-pic"><Cover pic={x.pic} />{news(x.id)}</span><b className="ellipsis">{x.name}</b></Link>)}
      {group && <button type="button" className="new g" onClick={group}><span className="fr-pic"><i><IUsers /></i></span><b className="ellipsis">{tr('Nouveau groupe')}</b></button>}
    </nav>
  )
}

/** Ses cinq plus belles cartes en éventail : la plus belle au milieu, les suivantes de chaque côté. */
export function Fan({ cards }: { cards: FriendCard[] }) {
  const top = cards.filter(x => x.card.image).slice(0, 5), fan = [3, 1, 0, 2, 4].flatMap(i => top[i] ?? [])
  if (top.length < 3) return null
  return <div className="fr-fan">{fan.map((x, i) => { const at = i - (fan.length - 1) / 2; return (
    <Link key={x.card.key} to={cardUrl(x.card)} className={x === top[0] ? 'best' : undefined} style={{ '--i': at, zIndex: 5 - Math.abs(Math.round(at)) } as CSSProperties} aria-label={x.card.name}><CardFace card={x.card} />{friendValue(x) != null && <b className="num">{fmt(friendValue(x)!)}</b>}</Link>) })}</div>
}
