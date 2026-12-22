import { useEffect, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { t as tr, tn } from '../lib/i18n'
import { isUuid, okPseudo, suggestPseudo, tradeOf, type FriendTrade } from '../lib/friendData'
import { answerFriend, askFriend, keepInvite, loadFriends, pendingInvite, removeFriend, savePerson, seeTrades, useFreshFriends, useFriends } from '../lib/friends'
import { saveProfile, useAccount } from '../lib/sync'
import { shareUrl } from '../lib/share'
import { toast } from '../lib/toast'
import { Face } from '../components/Face'
import { IChevron, IShare } from '../components/Icons'

const say = (e: string | null, ok?: string) => { if (e) toast(tr(e), { tone: 'down' }); else if (ok) toast(ok) }
const inviteUrl = (code: string) => `${location.origin}/amis?i=${code}`
async function invite(code: string) {
  try { if (await shareUrl('Cardora', tr('Ajoute-moi sur Cardora pour voir mes cartes et faire des échanges'), inviteUrl(code))) toast(tr('Lien copié. Colle-le dans un message.')) } catch { toast(tr('Impossible de copier le lien.'), { tone: 'down' }) }
}

/** Mes amis : mon pseudo, les invitations, les demandes, nos échanges et leurs collections. */
export default function Friends() {
  const s = useFriends(), acc = useAccount()
  const [params, setParams] = useSearchParams()
  const [code, setCode] = useState(() => { const c = params.get('i') ?? pendingInvite(); return isUuid(c) ? c : null })
  useFreshFriends()
  // Le code du lien est gardé sur l'appareil : il survit à la création du compte
  useEffect(() => { if (!params.has('i')) return; if (code) keepInvite(code); setParams({}, { replace: true }) }, [])
  // Les réponses à mes échanges sont vues : la pastille s'éteint en quittant la page
  useEffect(() => () => seeTrades(), [])
  const forget = () => { keepInvite(null); setCode(null) }

  const page = (body: ReactNode) => (
    <div className="stack fade-in am">
      <header><h1>{tr('Mes amis')}</h1><p className="muted">{tr('Regarde leurs cartes, trouve ce que vous pouvez vous échanger, envoie ta proposition.')}</p></header>
      {body}
      <p className="small muted am-priv"><Link to="/confidentialite" className="link">{tr('Ce que tes amis voient, et ce que Cardora garde')}</Link></p>
    </div>
  )
  if (s.status === 'off') return page(
    <section className="box am-hello">
      <h2>{code ? tr('Un ami t’invite sur Cardora') : tr('Il te faut un compte')}</h2>
      <p>{code ? tr('Crée ton compte ou connecte-toi : ton invitation est gardée, tu pourras l’accepter juste après.') : tr('Tes amis te retrouvent avec ton pseudo, sur tous tes appareils.')}</p>
      <div className="row wrap" style={{ gap: 10 }}><Link to="/compte?creer=1" className="btn primary">{tr('Créer un compte')}</Link><Link to="/compte" className="btn">{tr('Connexion')}</Link></div>
    </section>)
  if (s.status === 'load') return page(<div className="skel" style={{ height: 180 }} role="status" aria-label={tr('Chargement…')} />)
  if (s.status === 'absent') return page(<section className="box am-hello"><h2>{tr('Les amis ouvrent bientôt')}</h2><p>{tr('Tout est prêt de notre côté, il reste un dernier réglage. En attendant, tu peux déjà envoyer un échange avec un lien.')}</p><div><Link to="/echange" className="btn primary">{tr('Faire un échange')}</Link></div></section>)
  if (s.status === 'error') return page(<section className="box am-hello"><h2>{tr('Pas de connexion')}</h2><p>{tr('Vérifie ton réseau, puis réessaie.')}</p><div><button className="btn primary" onClick={() => loadFriends()}>{tr('Réessayer')}</button></div></section>)
  if (!s.me?.pseudo) return page(<Pseudo first={suggestPseudo(acc.profile.pseudo) || suggestPseudo(acc.profile.first)} invited={!!code} />)

  const me = s.me, whoOf = (t: FriendTrade) => s.friends.find(f => f.id === t.who)!
  return page(
    <>
      {code && code !== me.code && <Invited code={code} done={forget} />}

      <section className="box am-me">
        <Link to="/compte?photo=1" className="am-face" aria-label={tr('Changer ma photo')}><Face photo={me.photo} name={me.pseudo!} size={72} /></Link>
        <div className="am-id"><b className="ellipsis">{me.pseudo}</b>{!me.photo && <Link to="/compte?photo=1" className="link small">{tr('Mettre une photo')}</Link>}</div>
        <button className="btn primary" onClick={() => invite(me.code)}><IShare />{tr('Inviter un ami')}</button>
        <Add />
        <Show on={me.show} />
      </section>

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

      <section>
        <h2>{s.friends.length > 0 ? tn(s.friends.length, '{n} ami', '{n} amis') : tr('Pas encore d’ami ici')}</h2>
        {s.friends.length > 0
          ? <div className="am-grid">{s.friends.map(f => <Link key={f.id} to={`/amis/${f.id}`}><Face photo={f.photo} name={f.pseudo} size={76} /><b className="ellipsis">{f.pseudo}</b><small>{f.show ? tr('Voir ses cartes') : tr('Ses cartes sont privées')}</small></Link>)}</div>
          : <p className="muted">{tr('Envoie ton lien à un ami, ou écris son pseudo : il recevra ta demande.')}</p>}
      </section>

      {s.sent.length > 0 && <section><h2>{tr('Demandes envoyées')}</h2><ul className="am-list">{s.sent.map(p => (
        <li key={p.id}><Face photo={null} name={p.pseudo} /><span className="am-tx"><b className="ellipsis">{p.pseudo}</b><small>{tr('En attente de sa réponse')}</small></span><Go className="btn sm" run={() => removeFriend(p.id)}>{tr('Annuler')}</Go></li>))}</ul></section>}
    </>)
}

/** Un bouton qui attend la réponse de la base : pas de double clic. */
export function Go({ run, ok, children, className }: { run: () => Promise<string | null>; ok?: string; children: ReactNode; className: string }) {
  const [busy, setBusy] = useState(false)
  return <button className={className} disabled={busy} onClick={async () => { setBusy(true); const e = await run(); setBusy(false); say(e, ok) }}>{children}</button>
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

/** La case répond tout de suite, et revient en arrière si l'enregistrement rate. */
function Show({ on }: { on: boolean }) {
  const [v, setV] = useState(on)
  useEffect(() => setV(on), [on])
  const flip = async (to: boolean) => { setV(to); const e = await savePerson({ show: to }); if (e) { setV(!to); say(e) } }
  return (
    <label className="am-show"><input type="checkbox" checked={v} onChange={e => flip(e.target.checked)} /><span>{tr('Mes amis voient mes cartes et mes envies')}<small>{tr('Jamais ce que tu as payé, tes ventes ni ton budget.')}</small></span></label>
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
