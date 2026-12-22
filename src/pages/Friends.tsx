import { useCollection } from '../lib/store'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { loc, t as tr, tn } from '../lib/i18n'
import { GIFT, GIFT_FRIENDS, isUuid, okPseudo, suggestPseudo, tradeOf, type Bonus, type FriendTrade, type Mine, type Peek } from '../lib/friendData'
import { answerFriend, askFriend, joinGroup, keepBand, keepInvite, loadFriends, peekGroup, pendingBand, pendingInvite, personOf, removeFriend, savePerson, seeTrades, useFreshFriends, useFriends } from '../lib/friends'
import { useChats, type Msg } from '../lib/chat'
import { CallButtons } from '../components/CallHost'
import { saveProfile, useAccount } from '../lib/sync'
import { shareUrl } from '../lib/share'
import { toast } from '../lib/toast'
import { ShareTiles } from '../components/ShareTiles'
import { Face } from '../components/Face'
import { Go } from '../components/Go'
import { Cover, Groups } from '../components/Groups'
import { IBubble, IChevron, IScan, IShare } from '../components/Icons'

const say = (e: string | null, ok?: string) => { if (e) toast(tr(e), { tone: 'down' }); else if (ok) toast(ok) }
const inviteUrl = (code: string) => `${location.origin}/amis?i=${code}`
async function invite(code: string) {
  try { if (await shareUrl('Cardora', tr('Ajoute-moi sur Cardora pour voir mes cartes et faire des échanges'), inviteUrl(code))) toast(tr('Lien copié. Colle-le dans un message.')) } catch { toast(tr('Impossible de copier le lien.'), { tone: 'down' }) }
}

/** Mes amis : mon pseudo, les invitations, les demandes, nos échanges et leurs collections. */
export default function Friends() {
  const s = useFriends(), acc = useAccount(), chat = useChats()
  const [params, setParams] = useSearchParams()
  const [code, setCode] = useState(() => { const c = params.get('i') ?? pendingInvite(); return isUuid(c) ? c : null })
  const [band, setBand] = useState(() => { const c = params.get('g') ?? pendingBand(); return isUuid(c) ? c : null })
  useFreshFriends()
  // Le code du lien est gardé sur l'appareil : il survit à la création du compte
  useEffect(() => { if (!params.has('i') && !params.has('g')) return; if (code) keepInvite(code); if (band) keepBand(band); setParams({}, { replace: true }) }, [])
  // Les réponses à mes échanges sont vues : la pastille s'éteint en quittant la page
  useEffect(() => () => seeTrades(), [])
  const forget = () => { keepInvite(null); setCode(null); keepBand(null); setBand(null) }

  const cards = Object.keys(useCollection().owned).length > 0
  const page = (body: ReactNode) => (
    <div className="stack fade-in am">
      <header><h1>{tr('Mes amis')}</h1><p className="muted">{tr('Discute, montre tes cartes, appelle, et trouve ce que vous pouvez vous échanger.')}</p></header>
      {body}
      {cards && <ShareTiles />}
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

  const me = s.me, whoOf = (t: FriendTrade) => personOf(s, t.who)!
  return page(
    <>
      {band ? <Band code={band} by={code !== me.code ? code : null} done={forget} /> : code && code !== me.code && <Invited code={code} done={forget} />}

      {s.asked.length > 0 && <section><h2>{tr('Demandes reçues')}</h2><ul className="am-list">{s.asked.map(p => (
        <li key={p.id}><Face photo={p.photo} name={p.pseudo} /><b className="ellipsis">{p.pseudo}</b><span className="am-acts">
          <Go className="btn sm primary" run={() => answerFriend(p.id, true)} ok={tr('{p} et toi êtes amis', { p: p.pseudo })}>{tr('Accepter')}</Go>
          <Go className="btn sm" run={() => answerFriend(p.id, false)}>{tr('Refuser')}</Go>
        </span></li>))}</ul></section>}

      {s.trades.length > 0 && <section><h2>{tr('Nos échanges')}</h2><ul className="am-list">{s.trades.map(t => {
        const f = whoOf(t), x = tradeOf(t), n = (l?: { qty: number }[]) => (l ?? []).reduce((a, c) => a + c.qty, 0), fresh = t.mine ? t.status !== 'new' && !s.seen.has(t.id) : t.status === 'new'
        return (
          <li key={t.id}><Link to={`/echange?ami=${f.id}&recu=${t.id}`} className="am-tr">
            <Face photo={f.photo} name={f.pseudo} />
            <span className="am-tx"><b className={fresh ? 'new' : ''}>{t.mine
              ? t.status === 'new' ? tr('Proposé à {p}, en attente', { p: f.pseudo }) : t.status === 'yes' ? tr('{p} a accepté ton échange', { p: f.pseudo }) : tr('{p} a refusé ton échange', { p: f.pseudo })
              : t.status === 'new' ? tr('{p} te propose un échange', { p: f.pseudo }) : t.status === 'yes' ? tr('Tu as accepté l’échange de {p}', { p: f.pseudo }) : tr('Tu as refusé l’échange de {p}', { p: f.pseudo })}</b>
              <small>{tr('{a} pour toi, {b} pour l’autre', { a: tn(n(x?.get), '{n} carte', '{n} cartes'), b: tn(n(x?.give), '{n} carte', '{n} cartes') })}</small></span>
            <IChevron /></Link></li>)
      })}</ul></section>}

      <Talks />

      <Groups />

      <section>
        <h2>{s.friends.length > 0 ? tn(s.friends.length, '{n} ami', '{n} amis') : tr('Pas encore d’ami ici')}</h2>
        {s.friends.length > 0
          ? <ul className="am-list">{s.friends.map(f => <li key={f.id}><Link to={`/amis/${f.id}`} className="am-tr"><Face photo={f.photo} name={f.pseudo} /><span className="am-tx"><b className="ellipsis">{f.pseudo}</b><small>{f.show ? tr('Voir ses cartes') : tr('Ses cartes sont privées')}</small></span></Link>{chat.status === 'ok' && <Link to={`/amis/${f.id}/discussion`} className="am-say" aria-label={tr('Écrire à {p}', { p: f.pseudo })}><IBubble /></Link>}<CallButtons id={f.id} name={f.pseudo} /></li>)}</ul>
          : <p className="muted">{tr('Envoie ton lien à un ami, ou écris son pseudo : il recevra ta demande.')}</p>}
      </section>

      <Invite me={me} bonus={s.bonus} />

      {s.sent.length > 0 && <section><h2>{tr('Demandes envoyées')}</h2><ul className="am-list">{s.sent.map(p => (
        <li key={p.id}><Face photo={null} name={p.pseudo} /><span className="am-tx"><b className="ellipsis">{p.pseudo}</b><small>{tr('En attente de sa réponse')}</small></span><Go className="btn sm" run={() => removeFriend(p.id)}>{tr('Annuler')}</Go></li>))}</ul></section>}

      <section className="box am-me">
        <Link to="/compte?photo=1" className="am-face" aria-label={tr('Changer ma photo')}><Face photo={me.photo} name={me.pseudo!} size={60} /></Link>
        <div className="am-id"><b className="ellipsis">{me.pseudo}</b><Link to="/compte?photo=1" className="link small">{me.photo ? tr('Changer ma photo') : tr('Mettre une photo')}</Link></div>
        <Show on={me.show} />
      </section>
    </>)
}

const when = (d: string) => { const x = new Date(d); return x.toDateString() === new Date().toDateString() ? x.toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' }) : x.toLocaleDateString(loc(), { day: 'numeric', month: 'short' }) }
const line = (m: Msg) => (m.kind === 'card' ? m.body || m.card!.name : m.kind === 'set' ? m.body || m.set!.name : m.kind === 'call' ? (m.call === 'done' ? tr('Appel') : m.mine ? tr('Appel sans réponse') : tr('Appel manqué')) : m.body)
/** Mes discussions, la plus récente d'abord. */
function Talks() {
  const s = useFriends(), { chats } = useChats()
  const list = chats.map(c => ({ c, p: c.group ? undefined : s.friends.find(f => f.id === c.room), g: c.group ? s.groups.find(g => g.id === c.room) : undefined })).filter(x => x.p || x.g)
  if (!list.length) return null
  return (
    <section>
      <h2>{tr('Discussions')}</h2>
      <ul className="am-list">{list.map(({ c, p, g }) => { const m = c.last, by = m.mine ? tr('Toi') : g ? personOf(s, m.who)?.pseudo ?? '' : ''; return (
        <li key={c.room}><Link to={g ? `/amis/groupe/${c.room}/discussion` : `/amis/${c.room}/discussion`} className="am-tr">
          {g ? <Cover pic={g.pic ?? ''} /> : <Face photo={p!.photo} name={p!.pseudo} />}
          <span className="am-tx"><b className="ellipsis">{g?.name ?? p!.pseudo}</b><small className={'ellipsis' + (c.fresh ? ' new' : '')}>{by && by + ' : '}{line(m)}</small></span>
          <span className="tk-r"><small className="num">{when(m.at)}</small>{c.fresh > 0 && <i className="new-n num">{c.fresh > 9 ? '9+' : c.fresh}</i>}</span></Link></li>) })}</ul>
    </section>
  )
}

/** La première fois : choisir le pseudo que ses amis écriront. */
function Pseudo({ first, invited }: { first: string; invited: boolean }) {
  const acc = useAccount()
  const [v, setV] = useState(first)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const go = async () => {
    if (!okPseudo(v)) { setErr('Un pseudo fait 3 à 20 lettres ou chiffres, sans espace. Les signes _ . et - sont permis.'); return }
    setBusy(true); setErr(null)
    const e = await savePerson({ pseudo: v })
    if (e) { setErr(e); setBusy(false); return }
    // Le même pseudo partout : dans mon profil aussi
    if (acc.profile.pseudo !== v) saveProfile({ ...acc.profile, pseudo: v }).catch(() => {})
  }
  return (
    <form className="box am-hello" onSubmit={e => { e.preventDefault(); go() }}>
      <h2>{tr('Choisis ton pseudo')}</h2>
      <p>{invited ? tr('Encore ça, et tu pourras répondre à ton invitation. Tes amis te retrouvent avec ce nom.') : tr('Tes amis te retrouvent avec ce nom. N’y mets pas ton nom de famille.')}</p>
      <div className="am-add"><input className="field" value={v} maxLength={20} autoComplete="off" autoCapitalize="none" spellCheck={false} aria-label={tr('Pseudo')} aria-invalid={!!err} onChange={e => { setV(e.target.value.replace(/\s/g, '_')); setErr(null) }} /><button className="btn primary" disabled={busy || !v}>{busy ? tr('Enregistrement…') : tr('Continuer')}</button></div>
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

/** Inviter : mon lien (avec le cadeau quand il existe) ou un pseudo. */
function Invite({ me, bonus }: { me: Mine; bonus: Bonus | null }) {
  const got = Math.min(GIFT_FRIENDS, bonus?.friends ?? 0), full = got >= GIFT_FRIENDS
  return (
    <section className="box am-inv">
      <div className="am-ih">
        <h2>{bonus && !full ? tr('Invite un ami, gagnez {n} scans chacun', { n: GIFT }) : tr('Inviter un ami')}</h2>
        <p>{bonus && !full ? tr('Il crée son compte avec ton lien. Dès que vous êtes amis, les scans arrivent chez vous deux.') : full ? tr('Tu as eu tous tes cadeaux. Tes nouveaux amis gagnent encore {n} scans chacun.', { n: GIFT }) : tr('Envoie ton lien à un ami, ou écris son pseudo : il recevra ta demande.')}</p>
      </div>
      <button className="btn primary" onClick={() => invite(me.code)}><IShare />{tr('Envoyer mon lien')}</button>
      {bonus && (got > 0 || bonus.n > 0 || bonus.wait > 0 || bonus.mine === 'wait') && <div className="am-count">
        <span className="am-dots" role="img" aria-label={tr('{n} amis sur {m}', { n: got, m: GIFT_FRIENDS })}>{Array.from({ length: GIFT_FRIENDS }, (_, i) => <i key={i} className={i < got ? 'on' : ''} />)}</span>
        {(bonus.n > 0 || got > 0) && <p><b className="num">{tn(bonus.n, '{n} scan bonus', '{n} scans bonus')}</b> {tr('à utiliser après tes 30 du jour')}</p>}
        {bonus.wait > 0 && <p>{tn(bonus.wait, '{n} ami arrivé avec ton lien : accepte sa demande pour avoir vos scans.', '{n} amis arrivés avec ton lien : accepte leur demande pour avoir vos scans.')}</p>}
        {bonus.mine === 'wait' && <p>{tr('Tes {n} scans de bienvenue arrivent quand ton ami accepte ta demande.', { n: GIFT })}</p>}
      </div>}
      <Add />
    </section>
  )
}

/** La case répond tout de suite, et revient en arrière si l'enregistrement rate. */
function Show({ on }: { on: boolean }) {
  const { hasGroups } = useFriends()
  const [v, setV] = useState(on)
  useEffect(() => setV(on), [on])
  const flip = async (to: boolean) => { setV(to); const e = await savePerson({ show: to }); if (e) { setV(!to); say(e) } }
  return (
    <label className="am-show"><input type="checkbox" checked={v} onChange={e => flip(e.target.checked)} /><span>{hasGroups ? tr('Mes amis et mes groupes voient mes cartes et mes envies') : tr('Mes amis voient mes cartes et mes envies')}<small>{tr('Jamais ce que tu as payé, tes ventes ni ton budget.')}</small></span></label>
  )
}

function Add() {
  const [v, setV] = useState('')
  const [busy, setBusy] = useState(false)
  const [r, setR] = useState<{ ok: boolean; text: string } | null>(null)
  const go = async () => { setBusy(true); setR(null); const x = await askFriend({ pseudo: v }); setBusy(false); setR(x); if (x.ok) setV('') }
  return (
    <form className="am-by" onSubmit={e => { e.preventDefault(); if (v.trim()) go() }}>
      <div className="am-add"><input className="field" value={v} maxLength={21} autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder={tr('Le pseudo de ton ami')} aria-label={tr('Le pseudo de ton ami')} onChange={e => { setV(e.target.value); setR(null) }} /><button className="btn" disabled={busy || !v.trim()}>{tr('Ajouter')}</button></div>
      {r && <p className="small" role="status" style={{ color: r.ok ? 'var(--up)' : 'var(--down)' }}>{tr(r.text)}</p>}
    </form>
  )
}
