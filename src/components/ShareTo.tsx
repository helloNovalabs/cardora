import { useState } from 'react'
import { Link } from 'react-router-dom'
import { dayMonth, monthName, t as tr } from '../lib/i18n'
import { sendMsg, useChats, type SharedSet } from '../lib/chat'
import { useFriends } from '../lib/friends'
import { gameColor } from '../lib/games'
import type { Card } from '../lib/types'
import { toast } from '../lib/toast'
import type { CSSProperties } from 'react'
import { CardFace } from './CardFace'
import { Cover } from './Groups'
import { Face } from './Face'
import { ISend } from './Icons'
import { GameLogo } from './Logos'
import { Sheet } from './Sheet'

export const outDate = (d: string) => (d.length === 7 ? `${monthName(Number(d.slice(5, 7)))} ${d.slice(0, 4)}` : dayMonth(d))
/** Une prochaine sortie dans une discussion. */
export function SetBubble({ set }: { set: SharedSet }) {
  const [bad, setBad] = useState(false)
  return <Link to={`/sorties?s=${set.game}.${set.id}`} className="ch-set" style={{ '--gc': gameColor(set.game) } as CSSProperties}><span className="p">{set.pic && !bad ? <img src={set.pic} alt="" loading="lazy" onError={() => setBad(true)} /> : <GameLogo game={set.game} />}</span><span><b>{set.name}</b><small>{tr('Sort le {d}', { d: outDate(set.date) })}</small></span></Link>
}

/** « Envoyer à un ami » : une carte ou une prochaine sortie, dans la discussion de son choix. */
export function ShareTo({ card, set, onClose }: { card?: Card; set?: SharedSet; onClose: () => void }) {
  const s = useFriends(), { status } = useChats()
  const [note, setNote] = useState(''), [done, setDone] = useState<Record<string, 'wait' | 'ok'>>({})
  const to = [...s.friends.map(f => ({ id: f.id, name: f.pseudo, group: false, pic: f.photo })), ...s.groups.map(g => ({ id: g.id, name: g.name, group: true, pic: g.pic ?? '' }))]
  const go = async (x: (typeof to)[number]) => {
    setDone(d => ({ ...d, [x.id]: 'wait' }))
    const r = await sendMsg(x.id, x.group, { card, set, body: note.trim() })
    if (typeof r === 'string') { toast(tr(r), { tone: 'down' }); setDone(d => { const n = { ...d }; delete n[x.id]; return n }) } else setDone(d => ({ ...d, [x.id]: 'ok' }))
  }
  return (
    <Sheet title={tr('Envoyer à un ami')} onClose={onClose}>
      <div className="stack" style={{ gap: 16 }}>
        <div className="st-what">{card ? <><span className="p cframe"><CardFace card={card} /></span><span><b>{card.name}</b><small>{card.setName}</small></span></> : set && <SetBubble set={set} />}</div>
        {status !== 'ok' || to.length === 0 ? <div className="stack" style={{ gap: 12 }}><p className="muted">{s.status === 'off' ? tr('Crée ton compte pour écrire à tes amis.') : status === 'absent' ? tr('Les messages ouvrent bientôt.') : tr('Ajoute d’abord un ami : il recevra tes messages ici.')}</p><div><Link to={s.status === 'off' ? '/compte?creer=1' : '/amis'} className="btn primary">{s.status === 'off' ? tr('Créer un compte') : tr('Mes amis')}</Link></div></div> : <>
          <input className="field" value={note} maxLength={200} onChange={e => setNote(e.target.value)} placeholder={tr('Ajouter un mot (facultatif)')} aria-label={tr('Ajouter un mot (facultatif)')} />
          <ul className="am-list">{to.map(x => <li key={x.id}>{x.group ? <Cover pic={x.pic ?? ''} /> : <Face photo={x.pic} name={x.name} size={44} />}<b className="ellipsis">{x.name}</b><button type="button" className={'btn sm' + (done[x.id] === 'ok' ? '' : ' primary')} disabled={!!done[x.id]} onClick={() => go(x)}>{done[x.id] === 'ok' ? tr('Envoyé') : <><ISend />{tr('Envoyer')}</>}</button></li>)}</ul></>}
      </div>
    </Sheet>
  )
}
