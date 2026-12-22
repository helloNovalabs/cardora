import { useState } from 'react'
import { Link } from 'react-router-dom'
import { t as tr, tn } from '../lib/i18n'
import type { Group, Person } from '../lib/friendData'
import { answerGroup, newGroup, useFriends } from '../lib/friends'
import { toast } from '../lib/toast'
import { Face } from './Face'
import { Go } from './Go'

/** Quelques visages qui se chevauchent. */
export function Faces({ people, size = 40, max = 5 }: { people: Person[]; size?: number; max?: number }) {
  return <span className="gr-faces">{people.slice(0, max).map(p => <Face key={p.id} photo={p.photo} name={p.pseudo} size={size} />)}{people.length > max && <span className="pp gr-more num" style={{ width: size, height: size }}>+{people.length - max}</span>}</span>
}

/** Cocher des amis : leur visage, leur pseudo. */
export function PickFriends({ list, on, set }: { list: Person[]; on: Set<string>; set: (s: Set<string>) => void }) {
  return <div className="gr-pick">{list.map(p => (
    <button key={p.id} type="button" aria-pressed={on.has(p.id)} onClick={() => { const n = new Set(on); if (!n.delete(p.id)) n.add(p.id); set(n) }}><Face photo={p.photo} name={p.pseudo} size={34} /><span className="ellipsis">{p.pseudo}</span></button>))}</div>
}

/** Tout le monde dans un groupe, moi d'abord. */
export function useMembers(g?: Group): Person[] {
  const s = useFriends()
  if (!g) return []
  const all = new Map([...s.mates, ...s.friends].map(p => [p.id, p as Person]))
  return g.members.flatMap(id => { const p = all.get(id); return p ? [p] : [] })
}
function Tile({ g }: { g: Group }) {
  const who = useMembers(g), me = useFriends().me!
  return <Link to={`/amis/groupe/${g.id}`}><Faces people={[{ id: 'moi', pseudo: me.pseudo ?? '', photo: me.photo }, ...who]} max={4} size={46} /><b className="ellipsis">{g.name}</b><small>{tn(who.length + 1, '{n} membre', '{n} membres')}</small></Link>
}

/** Mes groupes sur la page Amis : les invitations, la liste, et de quoi en créer un. */
export function Groups() {
  const s = useFriends()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [on, setOn] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)
  if (!s.hasGroups) return null
  const go = async () => {
    setBusy(true)
    const e = await newGroup(name, [...on])
    setBusy(false)
    if (e) { toast(tr(e), { tone: 'down' }); return }
    toast(on.size ? tr('Groupe créé, tes amis sont invités') : tr('Groupe créé')); setOpen(false); setName(''); setOn(new Set())
  }
  return (
    <>
      {s.invites.length > 0 && <section><h2>{tr('Invitations dans un groupe')}</h2><ul className="am-list">{s.invites.map(g => (
        <li key={g.id}><span className="am-tx"><b className="new">{g.by ? tr('{p} t’invite dans « {g} »', { p: g.by, g: g.name }) : tr('Tu es invité dans « {g} »', { g: g.name })}</b>
          <small>{tn(g.n, '{n} membre.', '{n} membres.')} {s.me?.show ? tr('Ils verront ton pseudo, ta photo, tes cartes, tes envies et tes échanges acceptés entre membres.') : tr('Ils verront ton pseudo, ta photo et tes échanges acceptés entre membres. Tes cartes restent privées.')}</small></span><span className="am-acts gr-ask">
          <Go className="btn sm primary" run={() => answerGroup(g.id, true)} ok={tr('Tu as rejoint « {g} »', { g: g.name })}>{tr('Rejoindre')}</Go>
          <Go className="btn sm" run={() => answerGroup(g.id, false)}>{tr('Refuser')}</Go></span></li>))}</ul></section>}

      <section>
        <div className="gr-h"><h2>{tr('Mes groupes')}</h2>{!open && <button className="btn sm" onClick={() => setOpen(true)}>{tr('Créer un groupe')}</button>}</div>
        {open && (
          <form className="box gr-new" onSubmit={e => { e.preventDefault(); if (name.trim().length > 1) go() }}>
            <label>{tr('Nom du groupe')}<input className="field" autoFocus value={name} maxLength={40} onChange={e => setName(e.target.value)} /></label>
            {s.friends.length > 0 ? <div><p>{tr('Qui veux-tu inviter ?')}</p><PickFriends list={s.friends} on={on} set={setOn} /></div> : <p className="muted">{tr('Tu pourras inviter tes amis dès que tu en auras ajouté.')}</p>}
            <div className="row wrap" style={{ gap: 10 }}><button className="btn primary" disabled={busy || name.trim().length < 2}>{tr('Créer le groupe')}</button><button type="button" className="btn" onClick={() => setOpen(false)}>{tr('Annuler')}</button></div>
          </form>)}
        {s.groups.length > 0 ? <div className="am-grid gr-grid">{s.groups.map(g => <Tile key={g.id} g={g} />)}</div>
          : !open && <p className="muted">{tr('Réunis plusieurs amis : vous voyez d’un coup qui a la carte que tu cherches, et vos échanges.')}</p>}
      </section>
    </>
  )
}
