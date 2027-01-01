import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { t as tr, tn } from '../lib/i18n'
import { safePic, type Friend, type Group, type Person } from '../lib/friendData'
import { answerGroup, groupLink, newGroup, useBanner, useFriends } from '../lib/friends'
import { shareUrl } from '../lib/share'
import { unitValue, useCollection } from '../lib/store'
import { toast } from '../lib/toast'
import { Face } from './Face'
import { Crop } from './PhotoPanel'
import { Go } from './Go'
import { ICheck, ISearch, IUsers } from './Icons'
import { Sheet } from './Sheet'

/** Quelques visages qui se chevauchent. */
export function Faces({ people, size = 40, max = 5 }: { people: Person[]; size?: number; max?: number }) {
  return <span className="gr-faces">{people.slice(0, max).map(p => <Face key={p.id} photo={p.photo} name={p.pseudo} size={size} />)}{people.length > max && <span className="pp gr-more num" style={{ width: size, height: size }}>+{people.length - max}</span>}</span>
}

/** Cocher des amis dans une liste ; une recherche quand il y en a beaucoup. */
export function PickFriends({ list, on, set }: { list: Person[]; on: Set<string>; set: (s: Set<string>) => void }) {
  const [q, setQ] = useState('')
  const shown = list.filter(p => p.pseudo.toLowerCase().includes(q.trim().toLowerCase()))
  return (
    <div className="gr-pick">
      {list.length > 8 && <div className="search"><ISearch /><input className="field" value={q} onChange={e => setQ(e.target.value)} placeholder={tr('Chercher un ami')} aria-label={tr('Chercher un ami')} /></div>}
      <div className="gr-pl">{shown.map(p => (
        <button key={p.id} type="button" aria-pressed={on.has(p.id)} onClick={() => { const n = new Set(on); if (!n.delete(p.id)) n.add(p.id); set(n) }}><Face photo={p.photo} name={p.pseudo} size={42} /><span className="ellipsis">{p.pseudo}</span><i aria-hidden><ICheck /></i></button>))}</div>
      {!shown.length && <p className="muted">{tr('Aucun ami avec ce nom.')}</p>}
    </div>
  )
}

/** L'image d'un groupe : une carte vue de près, ou un fond simple. */
export function Cover({ pic }: { pic?: string }) {
  const [bad, setBad] = useState('')
  return <span className={'gr-cover' + (pic && bad !== pic ? (pic.startsWith('data:') ? ' shot' : '') : ' none')} aria-hidden>{pic && bad !== pic ? <img src={pic} alt="" draggable={false} referrerPolicy="no-referrer" onError={() => setBad(pic)} /> : <IUsers />}</span>
}
/** Choisir l'image : une photo de ma galerie, ou une de mes plus belles cartes. */
export function PickCover({ value, set }: { value: string; set: (v: string) => void }) {
  const owned = useCollection().owned
  const pics = useMemo(() => [...new Map(Object.values(owned).sort((a, b) => (unitValue(b) ?? 0) - (unitValue(a) ?? 0)).flatMap(o => { const u = safePic(o.card.image); return u ? [[u, o.card.name] as const] : [] })).entries()].slice(0, 24), [owned])
  // La galerie attend que la base accepte les photos (supabase/012_banniere.sql)
  const gallery = useBanner() !== undefined, file = useRef<HTMLInputElement>(null)
  const [src, setSrc] = useState<string | null>(null), [bad, setBad] = useState(false)
  useEffect(() => () => { if (src) URL.revokeObjectURL(src) }, [src])
  if (!pics.length && !gallery) return null
  const input = <input ref={file} type="file" accept="image/*" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) { setBad(false); setSrc(URL.createObjectURL(f)) } }} />
  if (src) return <div className="stack ph" style={{ gap: 14 }}>{input}<Crop key={src} src={src} busy={false} side={400} square onOther={() => file.current?.click()} onBad={() => { setSrc(null); setBad(true) }} onSave={p => { set(p); setSrc(null) }} /></div>
  return (
    <>
    {gallery && <div className="ph-acts">{input}<button type="button" className="btn" onClick={() => file.current?.click()}>{tr('Choisir dans ma galerie')}</button></div>}
    {bad && <p className="small" role="alert" style={{ color: 'var(--down)' }}>{tr('Cette image ne s’ouvre pas. Essaie avec une photo JPG ou PNG.')}</p>}
    <div className="gr-pics" role="group" aria-label={tr('Image du groupe')}>
      <button type="button" aria-pressed={!value} onClick={() => set('')}><Cover /><span className="sr-only">{tr('Sans image')}</span></button>
      {pics.map(([u, n]) => <button key={u} type="button" aria-pressed={value === u} aria-label={n} onClick={() => set(u)}><Cover pic={u} /></button>)}
    </div>
    </>
  )
}

/** Envoie le lien d'un groupe : celui qui l'ouvre rejoint directement, même s'il n'a pas encore de compte. */
export async function shareGroup(g: { id: string; name: string }, myCode: string): Promise<string | null> {
  const code = await groupLink(g.id)
  if (!code) return 'Pas pu préparer le lien. Vérifie ta connexion internet et réessaie.'
  try { if (await shareUrl('Cardora', tr('Rejoins « {g} » sur Cardora : on voit qui a les cartes qu’on cherche', { g: g.name }), `${location.origin}/amis?g=${code}&i=${myCode}`)) toast(tr('Lien copié. Colle-le dans un message.')) } catch { return 'Impossible de copier le lien.' }
  return null
}

/** Tout le monde dans un groupe, moi d'abord. */
export function useMembers(g?: Group): Friend[] {
  const s = useFriends()
  if (!g) return []
  const all = new Map([...s.mates, ...s.friends].map(p => [p.id, p]))
  return g.members.flatMap(id => { const p = all.get(id); return p ? [p] : [] })
}
const IDEAS = ['Le club', 'La famille', 'Les copains du lycée', 'Échanges du week-end']
/** Créer un groupe : son image, son nom, et qui inviter. Tout tient dans un panneau, le bouton reste visible. */
export function NewGroup({ onClose }: { onClose: () => void }) {
  const s = useFriends(), nav = useNavigate()
  const [name, setName] = useState(''), [pic, setPic] = useState(''), [busy, setBusy] = useState(false)
  const [on, setOn] = useState<Set<string>>(new Set())
  const ok = name.trim().length > 1
  const go = async () => {
    if (!ok || busy) return
    setBusy(true)
    const r = await newGroup(name, [...on], pic)
    setBusy(false)
    if ('err' in r) { toast(tr(r.err), { tone: 'down' }); return }
    toast(on.size ? tr('Groupe créé, tes amis sont invités') : tr('Groupe créé'))
    onClose()
    if (r.id) nav(`/amis/groupe/${r.id}`)
  }
  return (
    <Sheet title={tr('Nouveau groupe')} onClose={onClose} foot={<button type="button" className="btn primary" disabled={busy || !ok} onClick={go}>{busy ? tr('Création…') : on.size ? tn(on.size, 'Créer et inviter {n} ami', 'Créer et inviter {n} amis') : tr('Créer le groupe')}</button>}>
      <form className="gr-form" onSubmit={e => { e.preventDefault(); go() }}>
        <div className="gr-face"><Cover pic={pic} /><label><span>{tr('Nom du groupe')}</span><input className="field" value={name} maxLength={40} enterKeyHint="done" autoComplete="off" onChange={e => setName(e.target.value)} /></label></div>
        {!name && <div className="gr-ideas">{IDEAS.map(x => <button key={x} type="button" className="chip-btn" onClick={() => setName(tr(x))}>{tr(x)}</button>)}</div>}
        {s.bonus && <section><h3>{tr('Son image')}</h3><PickCover value={pic} set={setPic} /></section>}
        <section><h3>{tr('Qui veux-tu inviter ?')}</h3>
          {s.friends.length > 0 ? <PickFriends list={s.friends} on={on} set={setOn} /> : <p className="muted">{s.bonus ? tr('Crée d’abord le groupe : tu pourras ensuite envoyer son lien à qui tu veux.') : tr('Tu pourras inviter tes amis dès que tu en auras ajouté.')}</p>}
          {s.friends.length > 0 && s.bonus && <p className="small muted">{tr('Quelqu’un n’est pas dans la liste ? Tu pourras lui envoyer le lien du groupe juste après.')}</p>}</section>
      </form>
    </Sheet>
  )
}

/** Les invitations dans un groupe : ce que les membres verront, puis oui ou non. */
export function GroupAsks() {
  const s = useFriends()
  return s.invites.map(g => (
    <article key={g.id} className="fr-ask">
      <Cover pic={g.pic} />
      <span className="am-tx"><b>{g.by ? tr('{p} t’invite dans « {g} »', { p: g.by, g: g.name }) : tr('Tu es invité dans « {g} »', { g: g.name })}</b>
        <small>{tn(g.n, '{n} membre.', '{n} membres.')} {s.me?.show ? tr('Ils verront ton pseudo, ta photo, tes cartes, tes envies et tes échanges acceptés entre membres.') : tr('Ils verront ton pseudo, ta photo et tes échanges acceptés entre membres. Tes cartes restent privées.')}</small></span>
      <span className="am-acts"><Go className="btn sm primary" run={() => answerGroup(g.id, true)} ok={tr('Tu as rejoint « {g} »', { g: g.name })}>{tr('Rejoindre')}</Go>
        <Go className="btn sm" run={() => answerGroup(g.id, false)}>{tr('Refuser')}</Go></span>
    </article>))
}
