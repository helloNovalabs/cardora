import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { t as tr, tn } from '../lib/i18n'
import { friendValue } from '../lib/friendData'
import { sendTrade, useFriends } from '../lib/friends'
import { findDeals, groupNews, type Deal, type Fresh } from '../lib/friendFeed'
import { FACES, sendMsg, useChats, type FaceId } from '../lib/chat'
import { packTrade } from '../lib/share'
import { draftKey, toLink, total, unit, type Item } from '../lib/trade'
import { fmt, useCollection } from '../lib/store'
import { CardFace } from './CardFace'
import { cardUrl } from './Circle'
import { Face } from './Face'
import { Go } from './Go'
import { ISwap } from './Icons'

/** Un côté de l'échange : les cartes, leur nom et ce qu'elles valent. */
function Side({ title, items, cash, note }: { title: string; items: Item[]; cash: number; note?: string }) {
  const known = items.every(x => unit(x) != null)
  return (
    <div className="fd-side">
      <h3>{title}</h3>
      <div className={'fd-cards n' + items.length}>{items.map(x => <Link key={x.key} to={cardUrl(x.card!)} aria-label={x.card!.name}><CardFace card={x.card!} /></Link>)}</div>
      <p className="fd-n">{items.map(x => x.card!.name).join(', ')}</p>
      <p className="fd-v"><b className="num">{known ? fmt(total(items)) : tr('Prix inconnu')}</b>{cash > 0 && <span className="num">+ {fmt(cash)}</span>}</p>
      {note && <small>{note}</small>}
    </div>
  )
}

/** « Échange trouvé pour toi » : le plus équilibré de tous mes amis, à proposer d'un geste. */
export function Deals() {
  const s = useFriends(), col = useCollection(), nav = useNavigate()
  const [, redraw] = useState(0), shown = useRef('')
  const deals = useMemo(() => (s.feed ? findDeals(s.feed, col.owned, new Set(s.trades.filter(t => t.status === 'new').map(t => t.who))) : []).filter(d => s.friends.some(f => f.id === d.who)), [s.feed, s.trades, s.friends, col.owned])
  if (!s.feed) return null
  if (!deals.length) return Object.keys(col.wish ?? {}).length ? null : (
    <section className="box fd-none"><div><h2>{tr('Quelles cartes cherches-tu ?')}</h2><p>{tr('Note-les dans tes envies : Cardora te dira quel ami les a, et quoi lui proposer.')}</p></div><Link to="/envies" className="btn primary">{tr('Noter mes envies')}</Link></section>)
  // L'ami montré reste le même quand les prix se mettent à jour : rien ne change sous le doigt
  const i = Math.max(0, deals.findIndex(x => x.who === shown.current)), d = deals[i], f = s.friends.find(x => x.id === d.who)!, p = f.pseudo
  shown.current = d.who
  const next = () => { shown.current = deals[(i + 1) % deals.length].who; redraw(n => n + 1) }
  const edit = (x: Deal) => { try { localStorage.setItem(draftKey(x.who), JSON.stringify({ give: x.give, get: x.get, cash: x.cash })) } catch { /* navigation privée */ } nav(`/echange?ami=${x.who}`) }
  return (
    <section className="fd-deal" aria-live="polite">
      <header><h2>{tr('Échange trouvé pour toi')}</h2>{deals.length > 1 && <button type="button" className="link" onClick={next}>{tr('Suivant')}</button>}</header>
      <div className="fd-swap" key={d.who}>
        <Side title={tr('Tu donnes')} items={d.give} cash={Math.max(0, d.cash)} note={d.spare ? tr('Tu l’as en double') : undefined} />
        <ISwap />
        <Side title={tr('{p} te donne', { p })} items={d.get} cash={Math.max(0, -d.cash)} />
      </div>
      {!d.sure && <p className="fd-warn">{tr('Un prix manque : mettez-vous d’accord avant d’échanger.')}</p>}
      <div className="fd-act">
        <Go className="btn primary" key={d.who} run={() => sendTrade(d.who, packTrade({ give: d.give.map(toLink), get: d.get.map(toLink), cash: d.cash }))} ok={tr('Échange envoyé à {p}', { p })}><Face photo={f.photo} name={p} size={26} />{tr('Proposer à {p}', { p })}</Go>
        <button type="button" className="btn" onClick={() => edit(d)}>{tr('Changer')}</button>
      </div>
    </section>
  )
}

const LIKED = 'cardora-reactions'
const liked = (): Record<string, FaceId> => { try { const x = JSON.parse(localStorage.getItem(LIKED) ?? '{}'); return x && typeof x === 'object' && !Array.isArray(x) ? x : {} } catch { return {} } }
function ago(at: number) {
  const h = (Date.now() - at) / 36e5, d = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 864e5)
  return h < 1 ? tr('À l’instant') : d < 1 ? tr('Il y a {n} h', { n: Math.floor(h) }) : d === 1 ? tr('Hier') : tr('Il y a {n} jours', { n: d })
}
const LOOK: FaceId[] = ['coeur', 'feu', 'wow']

function NewsCard({ x }: { x: Fresh }) {
  const s = useFriends(), chat = useChats().status === 'ok', f = s.friends.find(y => y.id === x.who)!, c = x.best.card, v = friendValue(x.best)
  const [mine, setMine] = useState<FaceId | undefined>(() => liked()[x.id])
  const like = async (k: FaceId) => {
    const r = await sendMsg(f.id, false, { card: c, body: FACES[k] })
    if (typeof r === 'string') return r
    setMine(k)
    try { localStorage.setItem(LIKED, JSON.stringify(Object.fromEntries([...Object.entries(liked()), [x.id, k]].slice(-200)))) } catch { /* navigation privée */ }
    return null
  }
  return (
    <li className="fd-new">
      <Link to={`/amis/${f.id}`} className="fd-who"><Face photo={f.photo} name={f.pseudo} size={38} /><span><b className="ellipsis">{f.pseudo}</b><small>{ago(x.at)}</small></span></Link>
      <Link to={cardUrl(c)} className="fd-pic"><CardFace card={c} />{x.n > 1 && <i className="num">{tn(x.n - 1, '+ {n} autre', '+ {n} autres')}</i>}</Link>
      <span className="fd-t"><b className="ellipsis">{c.name}</b><small className="num">{v != null ? fmt(v) : c.setName ?? ' '}</small></span>
      <span className="fd-do">
        {chat && (mine ? <span className="fd-ok">{FACES[mine]} {tr('Envoyé')}</span> : LOOK.map(k => <Go key={k} className="fd-f" run={() => like(k)} ok={tr('Envoyé à {p}', { p: f.pseudo })}>{FACES[k]}</Go>))}
        <Link to={`/echange?ami=${f.id}&prend=${encodeURIComponent(c.key)}`} className="btn sm">{tr('Je la veux')}</Link>
      </span>
    </li>
  )
}

/** « Quoi de neuf » : ce que mes amis ont ajouté ce mois-ci. */
export function News() {
  const s = useFriends()
  const list = useMemo(() => groupNews(s.feed?.news ?? []).filter(x => s.friends.some(f => f.id === x.who)).slice(0, 20), [s.feed, s.friends])
  if (!list.length) return null
  return <section><h2>{tr('Quoi de neuf')}</h2><ul className="fd-rail">{list.map(x => <NewsCard key={x.id} x={x} />)}</ul></section>
}
