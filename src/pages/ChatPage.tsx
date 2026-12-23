import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { loc, t as tr, tn } from '../lib/i18n'
import { chatPage, deleteMsg, FACES, likeMsg, reportMsg, sendMsg, useChats, useRoomPing, type FaceId, type Msg } from '../lib/chat'
import { personOf, useFreshFriends, useFriends } from '../lib/friends'
import { fmt, unitValue, useCollection } from '../lib/store'
import type { Card } from '../lib/types'
import { toast } from '../lib/toast'
import { CallButtons } from '../components/CallHost'
import { CardFace } from '../components/CardFace'
import { Cover } from '../components/Groups'
import { Face } from '../components/Face'
import { IBack, ICards, IPhone, ISearch, ISend } from '../components/Icons'
import { SetBubble } from '../components/ShareTo'
import { Sheet } from '../components/Sheet'

const day = (d: string) => new Date(d).toDateString()
const dayName = (d: string) => { const x = new Date(d), n = new Date(); n.setDate(n.getDate() - 1); return x.toDateString() === new Date().toDateString() ? tr('Aujourd’hui') : x.toDateString() === n.toDateString() ? tr('Hier') : x.toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'long' }) }
const hour = (d: string) => new Date(d).toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' })
const cardUrl = (c: Card) => `/carte/${c.game}/${encodeURIComponent(c.setId)}/${encodeURIComponent(c.id)}`
const talk = (s: number) => (s < 60 ? tr('{n} s', { n: s }) : tr('{n} min', { n: Math.round(s / 60) }))

/** Une discussion, avec un ami ou dans un groupe. */
export default function ChatPage({ group = false }: { group?: boolean }) {
  const { id = '' } = useParams()
  const s = useFriends(), { status } = useChats()
  const g = group ? s.groups.find(x => x.id === id) : undefined, f = group ? undefined : s.friends.find(x => x.id === id)
  const name = g?.name ?? f?.pseudo ?? ''
  const [list, setList] = useState<Msg[] | null>(null)
  const [seen, setSeen] = useState(0)
  const [more, setMore] = useState(false)
  const [state, setState] = useState<'ok' | 'ferme' | 'absent' | 'error'>('ok')
  const [open, setOpen] = useState<Msg | null>(null)
  const [pick, setPick] = useState(false)
  const box = useRef<HTMLDivElement>(null), down = useRef(true)
  useFreshFriends()

  // Au téléphone, le clavier rétrécit l'écran : la discussion suit, le champ reste visible
  useEffect(() => {
    const v = window.visualViewport, r = document.documentElement
    if (!v) return
    const fit = () => {
      r.style.setProperty('--vv', v.height + 'px')
      // Safari fait glisser la page sous le clavier : la discussion se recale sur ce qu'on voit
      r.style.setProperty('--vt', Math.max(0, v.offsetTop) + 'px')
      r.classList.toggle('kb', r.clientHeight - v.height > 120)
      const b = box.current; if (b && down.current) b.scrollTop = b.scrollHeight
    }
    fit(); v.addEventListener('resize', fit); v.addEventListener('scroll', fit)
    return () => { v.removeEventListener('resize', fit); v.removeEventListener('scroll', fit); r.style.removeProperty('--vv'); r.style.removeProperty('--vt'); r.classList.remove('kb') }
  }, [])

  const load = async () => {
    const r = await chatPage(id, group)
    if (typeof r === 'string') { setState(r); return }
    setState('ok'); setSeen(r.seen)
    setList(old => {
      // Les plus anciens déjà chargés et ceux qui partent restent en place
      const first = r.list.length < 40 ? 0 : r.list[0].id, kept = (old ?? []).filter(m => m.id > 0 && m.id < first), going = (old ?? []).filter(m => m.id < 0)
      if (!old) setMore(r.list.length >= 40)
      return [...kept, ...r.list, ...going]
    })
  }
  useEffect(() => { setList(null); setState('ok'); down.current = true; load() }, [id, group])
  useRoomPing(id, load)
  // On reste en bas, sauf si on est remonté lire
  useEffect(() => { const b = box.current; if (b && down.current) b.scrollTop = b.scrollHeight }, [list])
  const older = async () => {
    const b = box.current, first = list?.find(m => m.id > 0)
    if (!first || !b) return
    const h = b.scrollHeight, r = await chatPage(id, group, first.id)
    if (typeof r === 'string') return
    setMore(r.list.length >= 40); down.current = false
    setList(l => [...r.list, ...(l ?? [])])
    requestAnimationFrame(() => { b.scrollTop = b.scrollHeight - h })
  }

  const n = useRef(0)
  const send = async (m: { body?: string; card?: Card }) => {
    const tmp: Msg = { id: -(++n.current), who: '', mine: true, kind: m.card ? 'card' : 'text', body: m.body ?? '', card: m.card, at: new Date().toISOString(), likes: [], wait: true }
    down.current = true
    setList(l => [...(l ?? []), tmp])
    const r = await sendMsg(id, group, m)
    if (typeof r === 'string') { toast(tr(r), { tone: 'down' }); setList(l => (l ?? []).map(x => (x.id === tmp.id ? { ...x, wait: false, failed: true } : x))); return }
    setList(l => [...(l ?? []).filter(x => x.id !== tmp.id && x.id !== r.id), r])
  }
  const like = async (m: Msg, face: FaceId) => {
    const mine = m.likes.find(l => l.mine)?.f, to = mine === face ? null : face
    setOpen(null)
    setList(l => (l ?? []).map(x => (x.id === m.id ? { ...x, likes: [...x.likes.filter(y => !y.mine), ...(to ? [{ f: to, mine: true }] : [])] } : x)))
    const e = await likeMsg(m.id, to)
    if (e) { toast(tr(e), { tone: 'down' }); load() }
  }

  if (s.status === 'load' || (s.status === 'ok' && status === 'load' && !list)) return <div className="skel" style={{ height: 420 }} role="status" aria-label={tr('Chargement…')} />
  if (state === 'absent') return <Shut title={tr('Les messages ouvrent bientôt')} text={tr('Tout est prêt de notre côté, il reste un dernier réglage.')} />
  if ((!g && !f) || state === 'ferme') return <Shut title={tr('Discussion introuvable')} text={group ? tr('Il a été supprimé, ou tu n’en fais plus partie.') : tr('Vous n’êtes pas amis, ou plus.')} />

  const lastSeen = !group && list ? [...list].reverse().find(m => m.mine && m.id > 0 && m.id <= seen)?.id : undefined
  return (
    <div className="ch">
      <header className="ch-top">
        <Link to="/amis" className="ch-back" aria-label={tr('Mes amis')}><IBack /></Link>
        <Link to={group ? `/amis/groupe/${id}` : `/amis/${id}`} className="ch-who">{g ? <Cover pic={g.pic ?? ''} /> : <Face photo={f!.photo} name={name} size={42} />}<span><b className="ellipsis">{name}</b><small>{g ? tn(g.members.length, '{n} membre', '{n} membres') : tr('Voir ses cartes')}</small></span></Link>
        {f && <CallButtons id={f.id} name={name} />}
      </header>

      <div className="ch-list" ref={box} onScroll={e => { const b = e.currentTarget; down.current = b.scrollHeight - b.scrollTop - b.clientHeight < 80 }} role="log" aria-label={tr('Messages')} tabIndex={0}>
        {state === 'error' && !list && <div className="ch-empty"><p>{tr('Vérifie ton réseau, puis réessaie.')}</p><button className="btn" onClick={load}>{tr('Réessayer')}</button></div>}
        {!list && state === 'ok' && <div className="ch-empty" role="status">{tr('Chargement…')}</div>}
        {more && <button className="btn sm ch-old" onClick={older}>{tr('Messages plus anciens')}</button>}
        {list?.length === 0 && <div className="ch-empty">{f ? <Face photo={f.photo} name={name} size={84} /> : <Cover pic={g?.pic ?? ''} />}<b>{group ? tr('Personne n’a encore écrit ici') : tr('Dis bonjour à {p}', { p: name })}</b><p>{tr('Montre une carte, propose un échange, parlez des prochaines sorties.')}</p></div>}
        {list?.map((m, i) => {
          const prev = list[i - 1], next = list[i + 1], who = !m.mine && group ? personOf(s, m.who) : undefined
          const head = !prev || day(prev.at) !== day(m.at), same = (x?: Msg) => !!x && x.who === m.who && x.mine === m.mine && day(x.at) === day(m.at) && x.kind !== 'call' && m.kind !== 'call'
          return (
            <Fragment key={m.id}>
              {head && <p className="ch-day">{dayName(m.at)}</p>}
              {m.kind === 'call' ? <p className="ch-call"><IPhone />{m.call === 'done' ? tr('Appel de {t}', { t: talk(m.secs ?? 0) }) : m.mine ? tr('Appel sans réponse') : tr('Appel manqué')}<small>{hour(m.at)}</small></p> : (
                <div className={'ch-m' + (m.mine ? ' me' : '') + (same(prev) ? ' in' : '') + (m.wait ? ' wait' : '')}>
                  {group && !m.mine && !same(prev) && <small className="ch-name">{who?.pseudo ?? tr('Ancien membre')}</small>}
                  <div className="ch-b">
                    {m.kind === 'text' && <button type="button" className="ch-t" onClick={() => (m.failed ? (setList(l => (l ?? []).filter(x => x.id !== m.id)), send({ body: m.body })) : m.id > 0 && setOpen(m))} aria-label={tr('{t}, réagir ou plus', { t: m.body })}>{m.body}</button>}
                    {m.card && <Link to={cardUrl(m.card)} className="ch-card"><span className="p cframe"><CardFace card={m.card} /></span><span><b>{m.card.name}</b><small>{[m.card.setName, m.card.number && 'n° ' + m.card.number].filter(Boolean).join(', ')}</small></span></Link>}
                    {m.set && <SetBubble set={m.set} />}
                    {m.kind !== 'text' && m.body && <span className="ch-t">{m.body}</span>}
                    {m.kind !== 'text' && m.id > 0 && <button type="button" className="ch-plus" onClick={() => setOpen(m)} aria-label={tr('Réagir ou plus')}>{'•••'}</button>}
                    {m.likes.length > 0 && <button type="button" className="ch-likes" onClick={() => setOpen(m)} aria-label={tr('Réactions')}>{[...new Set(m.likes.map(l => l.f))].map(x => <i key={x}>{FACES[x]}</i>)}{m.likes.length > 1 && <small className="num">{m.likes.length}</small>}</button>}
                  </div>
                  {m.failed ? <small className="ch-h bad">{tr('Pas envoyé. Touche-le pour réessayer.')}</small> : !same(next) && <small className="ch-h">{m.wait ? tr('Envoi…') : hour(m.at)}{m.id === lastSeen && ', ' + tr('vu')}</small>}
                </div>)}
            </Fragment>)
        })}
      </div>

      <Write onSend={body => send({ body })} onPick={() => setPick(true)} />
      {pick && <PickCard onClose={() => setPick(false)} onPick={c => { setPick(false); send({ card: c }) }} />}
      {open && <Sheet title={open.mine ? tr('Ton message') : tr('Son message')} onClose={() => setOpen(null)}>
        <div className="ch-faces">{(Object.keys(FACES) as FaceId[]).map(x => <button key={x} type="button" aria-pressed={open.likes.some(l => l.mine && l.f === x)} onClick={() => like(open, x)} aria-label={tr({ coeur: 'Cœur', feu: 'Feu', rire: 'Rire', wow: 'Surpris', pouce: 'Pouce' }[x])}>{FACES[x]}</button>)}</div>
        <div className="ch-acts">
          {open.body && <button type="button" className="btn" onClick={() => { navigator.clipboard?.writeText(open.body).then(() => toast(tr('Message copié'))).catch(() => {}); setOpen(null) }}>{tr('Copier')}</button>}
          {open.mine
            ? <button type="button" className="btn" onClick={async () => { const m = open; setOpen(null); const e = await deleteMsg(m.id); if (e) toast(tr(e), { tone: 'down' }); else setList(l => (l ?? []).filter(x => x.id !== m.id)) }}>{tr('Effacer pour tout le monde')}</button>
            : <button type="button" className="btn" onClick={async () => { const m = open; setOpen(null); const e = await reportMsg(m.id); toast(e ? tr(e) : tr('Merci, ce message est signalé. Tu peux aussi bloquer la personne depuis sa page.'), e ? { tone: 'down' } : {}) }}>{tr('Signaler ce message')}</button>}
        </div>
      </Sheet>}
    </div>
  )
}
const Shut = ({ title, text }: { title: string; text: string }) => <div className="stack am"><h1>{title}</h1><p className="muted">{text}</p><div><Link to="/amis" className="btn">{tr('Mes amis')}</Link></div></div>

function Write({ onSend, onPick }: { onSend: (t: string) => void; onPick: () => void }) {
  const [v, setV] = useState('')
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => { const e = ref.current; if (e) { e.style.height = '0'; e.style.height = Math.min(132, e.scrollHeight) + 'px' } }, [v])
  const go = () => { const t = v.trim(); if (!t) return; onSend(t); setV(''); ref.current?.focus() }
  return (
    <form className="ch-w" onSubmit={e => { e.preventDefault(); go() }}>
      <button type="button" className="ch-ic" onClick={onPick} aria-label={tr('Envoyer une carte')}><ICards /></button>
      <textarea ref={ref} rows={1} value={v} maxLength={1000} placeholder={tr('Écris un message')} aria-label={tr('Écris un message')} onChange={e => setV(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && matchMedia('(hover: hover)').matches) { e.preventDefault(); go() } }} />
      <button className="ch-ic go" disabled={!v.trim()} aria-label={tr('Envoyer')}><ISend /></button>
    </form>
  )
}

/** Choisir une de ses cartes (ou de ses envies) pour la montrer. */
function PickCard({ onClose, onPick }: { onClose: () => void; onPick: (c: Card) => void }) {
  const s = useCollection()
  const [q, setQ] = useState(''), [tab, setTab] = useState<'owned' | 'wish'>('owned')
  const mine = useMemo(() => Object.values(s.owned).sort((a, b) => (unitValue(b) ?? 0) - (unitValue(a) ?? 0)).map(o => ({ card: o.card, v: unitValue(o) })), [s.owned]), wish = useMemo(() => Object.values(s.wish ?? {}).map(w => ({ card: w.card, v: null })), [s.wish])
  const t = q.trim().toLowerCase(), list = (tab === 'owned' ? mine : wish).filter(o => !t || `${o.card.name} ${o.card.setName ?? ''} ${o.card.number}`.toLowerCase().includes(t)).slice(0, 60)
  return (
    <Sheet title={tr('Montrer une carte')} onClose={onClose}>
      <div className="stack" style={{ gap: 14 }}>
        <div className="row" style={{ gap: 8 }}><button type="button" className="chip-btn" aria-pressed={tab === 'owned'} onClick={() => setTab('owned')}>{tr('Mes cartes')}</button><button type="button" className="chip-btn" aria-pressed={tab === 'wish'} onClick={() => setTab('wish')}>{tr('Mes envies')}</button></div>
        <div className="search"><ISearch /><input className="field" value={q} onChange={e => setQ(e.target.value)} placeholder={tr('Carte ou extension')} aria-label={tr('Chercher')} /></div>
        {list.length ? <div className="ch-pick">{list.map(o => <button key={o.card.key} type="button" onClick={() => onPick(o.card)}><span className="cframe"><CardFace card={o.card} /></span><b className="ellipsis">{o.card.name}</b><small className="num">{o.v != null ? fmt(o.v) : ''}</small></button>)}</div>
          : <p className="muted">{tab === 'owned' ? tr(mine.length ? 'Aucune carte de ta collection ne correspond.' : 'Ta collection est vide.') : tr('Aucune envie ici.')}</p>}
      </div>
    </Sheet>
  )
}
