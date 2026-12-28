import { unitValue, useCollection } from '../lib/store'
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { loc, t as tr, tn } from '../lib/i18n'
import { GIFT, GIFT_FRIENDS, isUuid, okPseudo, suggestPseudo, tradeOf, type Bonus, type FriendTrade, type Mine, type Peek } from '../lib/friendData'
import { answerFriend, askFriend, isDone, joinGroup, keepBand, keepInvite, loadFeed, loadFriends, peekGroup, pendingBand, pendingInvite, personOf, removeFriend, savePerson, seeTrades, takenPseudo, useFreshFriends, useFriends } from '../lib/friends'
import { useChats, type Msg } from '../lib/chat'
import { Logo } from '../components/Brand'
import { CardFace } from '../components/CardFace'
import { Circle } from '../components/Circle'
import { Deals, News } from '../components/FriendFeed'
import { saveProfile, useAccount } from '../lib/sync'
import { shareUrl } from '../lib/share'
import { toast } from '../lib/toast'
import { ShareTiles } from '../components/ShareTiles'
import { Face } from '../components/Face'
import { Go } from '../components/Go'
import { Cover, GroupAsks, NewGroup } from '../components/Groups'
import { IScan, ISwap } from '../components/Icons'
import { Pile } from '../components/Pile'
import { Sheet } from '../components/Sheet'
import { ShowCards } from '../components/Switch'

const say = (e: string | null, ok?: string) => { if (e) toast(tr(e), { tone: 'down' }); else if (ok) toast(ok) }
const inviteUrl = (code: string) => `${location.origin}/amis?i=${code}`
async function invite(code: string) {
  try { if (await shareUrl('Cardora', tr('Ajoute-moi sur Cardora pour voir mes cartes et faire des échanges'), inviteUrl(code))) toast(tr('Lien copié. Colle-le dans un message.')) } catch { toast(tr('Impossible de copier le lien.'), { tone: 'down' }) }
}

/** Mes amis : les demandes, les visages, un échange trouvé, les nouvelles et les discussions. */
export default function Friends() {
  const s = useFriends(), acc = useAccount()
  const [params, setParams] = useSearchParams()
  const [code, setCode] = useState(() => { const c = params.get('i') ?? pendingInvite(); return isUuid(c) ? c : null })
  const [band, setBand] = useState(() => { const c = params.get('g') ?? pendingBand(); return isUuid(c) ? c : null })
  const [sheet, setSheet] = useState<'invite' | 'group' | null>(null)
  useFreshFriends()
  // Le code du lien est gardé sur l'appareil : il survit à la création du compte
  useEffect(() => { if (!params.has('i') && !params.has('g')) return; if (code) keepInvite(code); if (band) keepBand(band); setParams({}, { replace: true }) }, [])
  // Les nouvelles : à l'ouverture, et quand j'ai un ami de plus ou de moins
  const pals = s.friends.map(f => f.id + (f.show ? 1 : 0)).join()
  useEffect(() => { if (s.status === 'ok' && pals) loadFeed() }, [s.status, pals])
  // Les réponses à mes échanges sont vues : la pastille s'éteint en quittant la page
  useEffect(() => () => seeTrades(), [])
  const forget = () => { keepInvite(null); setCode(null); keepBand(null); setBand(null) }

  const cards = Object.keys(useCollection().owned).length > 0
  const page = (body: ReactNode, full = false) => (
    <div className="stack fade-in am">
      <h1>{tr('Mes amis')}</h1>
      {body}
      {cards && !full && <ShareTiles />}
      <p className="small muted am-priv"><Link to="/confidentialite" className="link">{tr('Ce que tes amis voient, et ce que Cardora garde')}</Link></p>
    </div>
  )
  if (s.status === 'off') return page(
    <section className="box am-hello">
      <h2>{band ? tr('Un ami t’invite dans son groupe') : code ? tr('Un ami t’invite sur Cardora') : tr('Il te faut un compte')}</h2>
      <p>{code || band ? tr('Crée ton compte ou connecte-toi : ton invitation est gardée, tu pourras l’accepter juste après.') : tr('Tes amis te retrouvent avec ton pseudo, sur tous tes appareils.')}</p>
      {code && <p className="am-gift"><IScan />{tr('Nouveau sur Cardora ? Dès que vous êtes amis, vous gagnez {n} scans chacun.', { n: GIFT })}</p>}
      <div className="row wrap" style={{ gap: 10 }}><Link to="/compte?creer=1" className="btn primary">{tr('Créer un compte')}</Link><Link to="/compte" className="btn">{tr('Connexion')}</Link></div>
    </section>)
  if (s.status === 'load') return page(<div className="skel" style={{ height: 180 }} role="status" aria-label={tr('Chargement…')} />)
  if (s.status === 'absent') return page(<section className="box am-hello"><h2>{tr('Les amis ouvrent bientôt')}</h2><p>{tr('Tout est prêt de notre côté, il reste un dernier réglage. En attendant, tu peux déjà envoyer un échange avec un lien.')}</p><div><Link to="/echange" className="btn primary">{tr('Faire un échange')}</Link></div></section>)
  if (s.status === 'error') return page(<section className="box am-hello"><h2>{tr('Pas de connexion')}</h2><p>{tr('Vérifie ton réseau, puis réessaie.')}</p><div><button className="btn primary" onClick={() => loadFriends()}>{tr('Réessayer')}</button></div></section>)
  if (!s.me?.pseudo) return page(<Pseudo first={suggestPseudo(acc.profile.pseudo) || suggestPseudo(acc.profile.first)} invited={!!code || !!band} />)

  const me = s.me, alone = !s.friends.length && !s.groups.length
  return page(
    <>
      {band ? <Band code={band} by={code !== me.code ? code : null} done={forget} /> : code && code !== me.code && <Invited code={code} done={forget} />}

      {s.asked.length + s.invites.length > 0 && <section className="fr-asks" aria-label={tr('Demandes reçues')}>
        {s.asked.map(p => (
          <article key={p.id} className="fr-ask"><Face photo={p.photo} name={p.pseudo} size={56} /><span className="am-tx"><b>{p.pseudo}</b><small>{tr('Te demande en ami')}</small></span><span className="am-acts">
            <Go className="btn sm primary" run={() => answerFriend(p.id, true)} ok={tr('{p} et toi êtes amis', { p: p.pseudo })}>{tr('Accepter')}</Go>
            <Go className="btn sm" run={() => answerFriend(p.id, false)}>{tr('Refuser')}</Go>
          </span></article>))}
        <GroupAsks />
      </section>}

      {alone ? <section className="box fr-first"><Meet /><Invite me={me} bonus={s.bonus} />{s.hasGroups && <button className="link fr-more" onClick={() => setSheet('group')}>{tr('Créer un groupe')}</button>}</section>
        : <Circle invite={() => setSheet('invite')} group={s.hasGroups ? () => setSheet('group') : undefined} />}

      <Deals />
      <News />
      <Talks />

      <section className="fr-show"><ShowCards /></section>

      {sheet === 'invite' && <Sheet title={tr('Ajouter un ami')} onClose={() => setSheet(null)}><Invite me={me} bonus={s.bonus} /></Sheet>}
      {sheet === 'group' && <NewGroup onClose={() => setSheet(null)} />}
    </>,
    true)
}

/** Pas encore d'ami : mes plus belles cartes d'un côté, une place vide de l'autre. */
function Meet() {
  const top = Object.values(useCollection().owned).filter(o => o.card.image).sort((a, b) => (unitValue(b) ?? 0) - (unitValue(a) ?? 0)).slice(0, 3)
  const mine = top.length === 3 ? [top[1], top[0], top[2]].map(o => <CardFace card={o.card} />) : ['onepiece', 'pokemon', 'lorcana'].map(g => <img src={`/etoiles/${g}.webp`} alt="" />)
  const hand = (l: ReactNode[], c = '') => <span className={'fr-hand' + c}>{l.map((x, i) => <i key={i} style={{ '--i': i - 1 } as CSSProperties}>{x}</i>)}</span>
  return <div className="fr-meet" aria-hidden>{hand(mine)}<ISwap />{hand([null, <Logo size={40} />, null], ' none')}</div>
}

const when = (at: number) => { const x = new Date(at); return x.toDateString() === new Date().toDateString() ? x.toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' }) : x.toLocaleDateString(loc(), { day: 'numeric', month: 'short' }) }
const line = (m: Msg) => (m.kind === 'card' ? [m.body, m.card!.name].filter(Boolean).join(' ') : m.kind === 'set' ? m.body || m.set!.name : m.kind === 'call' ? (m.call === 'done' ? tr('Appel') : m.mine ? tr('Appel sans réponse') : tr('Appel manqué')) : m.body)
const about = (t: FriendTrade) => (t.mine ? t.status === 'new' ? tr('Attend sa réponse') : t.status === 'yes' ? tr('A accepté') : tr('A refusé') : t.status === 'new' ? tr('Attend ta réponse') : t.status === 'yes' ? tr('Tu as accepté') : tr('Tu as refusé'))

/** Un échange sur une ligne : ce que je donne, ce que je reçois, où il en est. */
function Swap({ t, todo }: { t: FriendTrade; todo?: boolean }) {
  const x = tradeOf(t)
  return <Link to={`/echange?ami=${t.who}&recu=${t.id}`} className={'fr-sw' + (todo ? ' new' : '')}><Pile items={x?.give ?? []} /><ISwap /><Pile items={x?.get ?? []} /><small>{about(t)}</small></Link>
}

/** Une ligne par personne ou par groupe : le dernier message, et l'échange en cours juste dessous. Ce qui attend ma réponse passe en premier. */
function Talks() {
  const s = useFriends(), { chats } = useChats()
  const [old, setOld] = useState(false)
  const todo = (t: FriendTrade) => (t.mine ? t.status !== 'new' && !s.seen.has(t.id) : t.status === 'new')
  // En cours : sans réponse, réponse pas encore vue, ou accepté mais pas encore rangé dans ma collection
  const live = s.trades.filter(t => personOf(s, t.who) && (t.status === 'new' || todo(t) || (t.status === 'yes' && !isDone(t.id) && Date.now() - t.at < 30 * 864e5)))
  const past = s.trades.filter(t => personOf(s, t.who) && !live.includes(t))
  const rooms = [...new Set([...chats.map(c => c.room), ...live.map(t => t.who)])]
  const rows = rooms.map(id => {
    const c = chats.find(x => x.room === id), g = c?.group ? s.groups.find(x => x.id === id) : undefined, p = c?.group ? undefined : personOf(s, id), deals = live.filter(t => t.who === id)
    return { id, c, g, p, deals, at: Math.max(c ? Date.parse(c.last.at) : 0, ...deals.map(t => t.at)), rank: deals.some(todo) ? 2 : c?.fresh ? 1 : 0 }
  }).filter(r => r.p || r.g).sort((a, b) => b.rank - a.rank || b.at - a.at)
  if (!rows.length && !past.length) return null
  return (
    <section>
      <h2>{tr('Discussions')}</h2>
      {rows.length > 0 && <ul className="am-list fr-talks">{rows.map(({ id, c, g, p, deals, at }) => { const m = c?.last, by = m && (m.mine ? tr('Toi') : g ? personOf(s, m.who)?.pseudo ?? '' : ''); return (
        <li key={id}>
          <Link to={g ? `/amis/groupe/${id}/discussion` : c ? `/amis/${id}/discussion` : `/amis/${id}`} className="am-tr">
            {g ? <Cover pic={g.pic ?? ''} /> : <Face photo={p!.photo} name={p!.pseudo} />}
            <span className="am-tx"><b className="ellipsis">{g?.name ?? p!.pseudo}</b><small className={'ellipsis' + (c?.fresh ? ' new' : '')}>{m ? <>{by && by + ' : '}{line(m)}</> : tr('Un échange entre vous')}</small></span>
            <span className="tk-r"><small className="num">{when(at)}</small>{!!c?.fresh && <i className="new-n num">{c.fresh > 9 ? '9+' : c.fresh}</i>}</span></Link>
          {deals.map(t => <Swap key={t.id} t={t} todo={todo(t)} />)}
        </li>) })}</ul>}
      {past.length > 0 && <button className="link fr-more" aria-expanded={old} onClick={() => setOld(o => !o)}>{old ? tr('Cacher les anciens échanges') : tn(past.length, 'Voir {n} ancien échange', 'Voir {n} anciens échanges')}</button>}
      {old && <ul className="am-list fr-talks fr-past">{past.map(t => { const p = personOf(s, t.who)!; return <li key={t.id}><span className="am-tr"><Face photo={p.photo} name={p.pseudo} size={34} /><b className="ellipsis">{p.pseudo}</b><small className="muted num">{when(t.at)}</small></span><Swap t={t} /></li> })}</ul>}
    </section>
  )
}

/** La première fois : choisir le pseudo que ses amis écriront. */
function Pseudo({ first, invited }: { first: string; invited: boolean }) {
  const acc = useAccount()
  // Celui de l'inscription appartient déjà à quelqu'un : on le montre, avec la raison
  const s = useFriends(), taken = s.me?.pseudo ? '' : takenPseudo()
  const [v, setV] = useState(taken || first)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => { if (taken) { setV(taken); setErr('Ce pseudo est déjà pris. Essaies-en un autre.') } }, [taken])
  const go = async () => {
    if (!okPseudo(v)) { setErr('Un identifiant fait 3 à 20 lettres ou chiffres, sans espace. Les signes _ . et - sont permis.'); return }
    setBusy(true); setErr(null)
    const e = await savePerson({ pseudo: v })
    if (e) { setErr(e); setBusy(false); return }
    // Le même pseudo partout : dans mon profil aussi
    if (acc.profile.pseudo !== v) saveProfile({ ...acc.profile, pseudo: v }).catch(() => {})
  }
  return (
    <form className="box am-hello" onSubmit={e => { e.preventDefault(); go() }}>
      <h2>{tr('Choisis ton identifiant')}</h2>
      <p>{invited ? tr('Encore ça, et tu pourras répondre à ton invitation. Tes amis te retrouvent avec ce nom.') : tr('Tes amis te retrouvent avec ce nom. N’y mets pas ton nom de famille.')}</p>
      <div className="am-add"><input className="field" value={v} maxLength={20} autoComplete="off" autoCapitalize="none" spellCheck={false} aria-label={tr('Identifiant')} aria-invalid={!!err} onChange={e => { setV(e.target.value.replace(/\s/g, '_')); setErr(null) }} /><button className="btn primary" disabled={busy || !v}>{busy ? tr('Enregistrement…') : tr('Continuer')}</button></div>
      {err && <p className="small" role="alert" style={{ color: 'var(--down)' }}>{tr(err)}</p>}
    </form>
  )
}

/** Un lien reçu ne fait rien tout seul : c'est la personne qui décide d'envoyer sa demande. */
function Invited({ code, done }: { code: string; done: () => void }) {
  const [busy, setBusy] = useState(false)
  const go = async () => { setBusy(true); const r = await askFriend({ code }); setBusy(false); toast(tr(r.text), r.ok ? {} : { tone: 'down' }); done() }
  return (
    <section className="box am-hello">
      <h2>{tr('Tu as reçu une invitation')}</h2>
      <p>{tr('Envoie ta demande à la personne qui t’a donné ce lien. Quand elle l’accepte, vous voyez les cartes l’un de l’autre.')}</p>
      <div className="row wrap" style={{ gap: 10 }}><button className="btn primary" disabled={busy} onClick={go}>{tr('Envoyer ma demande')}</button><button className="btn" disabled={busy} onClick={done}>{tr('Non merci')}</button></div>
    </section>
  )
}

/** Le lien d'un groupe : ce qu'il est, ce que les membres verront, puis la personne décide. */
function Band({ code, by, done }: { code: string; by: string | null; done: () => void }) {
  const s = useFriends(), nav = useNavigate()
  const [g, setG] = useState<Peek | 'error' | null | undefined>()
  const [busy, setBusy] = useState(false)
  useEffect(() => { let live = true; peekGroup(code).then(r => { if (live) setG(r) }); return () => { live = false } }, [code])
  if (g === undefined) return <div className="skel" style={{ height: 180 }} role="status" aria-label={tr('Chargement…')} />
  if (g === null || g === 'error') return <section className="box am-hello"><h2>{g ? tr('Pas de connexion') : tr('Ce lien ne marche plus')}</h2><p>{g ? tr('Vérifie ton réseau, puis réessaie.') : tr('Demande le nouveau lien du groupe à ton ami.')}</p><div><button className="btn" onClick={done}>{tr('Fermer')}</button></div></section>
  const go = async () => {
    setBusy(true)
    const e = g.inside ? null : await joinGroup(code)
    if (e) { setBusy(false); say(e); return }
    // La personne qui a envoyé le lien reçoit aussi une demande d'ami (sauf si on l'est déjà)
    if (by && !g.inside) await askFriend({ code: by })
    done(); nav(`/amis/groupe/${g.id}`)
    if (!g.inside) toast(tr('Tu as rejoint « {g} »', { g: g.name }))
  }
  return (
    <section className="box am-hello am-band">
      <Cover pic={g.pic} />
      <div><h2>{g.name}</h2><p>{tn(g.n, '{n} membre', '{n} membres')}</p></div>
      {!g.inside && <p>{s.me?.show ? tr('Les membres verront ton pseudo, ta photo, tes cartes, tes envies et tes échanges acceptés entre membres.') : tr('Les membres verront ton pseudo, ta photo et tes échanges acceptés entre membres. Tes cartes restent privées.')} {by && tr('La personne qui t’a envoyé le lien reçoit aussi ta demande d’ami.')}</p>}
      <div className="row wrap" style={{ gap: 10 }}><button className="btn primary" disabled={busy} onClick={go}>{g.inside ? tr('Ouvrir le groupe') : tr('Rejoindre le groupe')}</button>{!g.inside && <button className="btn" disabled={busy} onClick={done}>{tr('Non merci')}</button>}</div>
    </section>
  )
}

/** S'ajouter : l'identifiant de mon ami, puis le mien à lui dicter. Le lien reste en bas, pour ceux qui n'ont pas encore de compte. */
function Invite({ me, bonus }: { me: Mine; bonus: Bonus | null }) {
  const got = Math.min(GIFT_FRIENDS, bonus?.friends ?? 0), full = got >= GIFT_FRIENDS, sent = useFriends().sent
  const copy = () => { navigator.clipboard?.writeText(me.pseudo!).then(() => toast(tr('Identifiant copié'))).catch(() => toast(tr('Impossible de copier.'), { tone: 'down' })) }
  return (
    <div className="am-inv am-id">
      <Add />
      <div className="am-mine"><span><small>{tr('Ton identifiant')}</small><b className="ellipsis">{me.pseudo}</b></span><button type="button" className="btn" onClick={copy}>{tr('Copier')}</button></div>
      {sent.length > 0 && <ul className="fr-sent">{sent.map(p => <li key={p.id}><Face photo={null} name={p.pseudo} size={36} /><span className="am-tx"><b className="ellipsis">{p.pseudo}</b><small>{tr('En attente de sa réponse')}</small></span><Go className="btn sm" run={() => removeFriend(p.id)}>{tr('Annuler')}</Go></li>)}</ul>}
      {bonus && (bonus.n > 0 || bonus.wait > 0 || bonus.mine === 'wait') && <div className="am-count">
        {bonus.n > 0 && <p><b className="num">{tn(bonus.n, '{n} scan bonus', '{n} scans bonus')}</b> {tr('à utiliser quand les autres sont finis')}</p>}
        {bonus.wait > 0 && <p>{tn(bonus.wait, '{n} ami arrivé avec ton lien : accepte sa demande pour avoir vos scans.', '{n} amis arrivés avec ton lien : accepte leur demande pour avoir vos scans.')}</p>}
        {bonus.mine === 'wait' && <p>{tr('Tes {n} scans de bienvenue arrivent quand ton ami accepte ta demande.', { n: GIFT })}</p>}
      </div>}
      <p className="am-new"><span>{tr('Il n’a pas encore Cardora ?')} {bonus && !full && tr('Avec ton lien, vous gagnez {n} scans chacun.', { n: GIFT })}</span> <button type="button" className="link" onClick={() => invite(me.code)}>{tr('Envoyer mon lien')}</button></p>
    </div>
  )
}

function Add() {
  const [v, setV] = useState('')
  const [busy, setBusy] = useState(false)
  const [r, setR] = useState<{ ok: boolean; text: string } | null>(null)
  const go = async () => { setBusy(true); setR(null); const x = await askFriend({ pseudo: v }); setBusy(false); setR(x); if (x.ok) setV('') }
  return (
    <form className="am-by" onSubmit={e => { e.preventDefault(); if (v.trim()) go() }}>
      <label htmlFor="am-who">{tr('L’identifiant de ton ami')}</label>
      <div className="am-add"><input id="am-who" className="field" value={v} maxLength={21} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="send" placeholder={tr('Exemple : lea_cartes')} onChange={e => { setV(e.target.value.replace(/\s/g, '_')); setR(null) }} /><button className="btn primary" disabled={busy || !v.trim()}>{tr('Ajouter')}</button></div>
      {r && <p className="small" role="status" style={{ color: r.ok ? 'var(--up)' : 'var(--down)' }}>{tr(r.text)}</p>}
    </form>
  )
}
