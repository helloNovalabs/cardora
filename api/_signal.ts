/**
 * Cardora : un e-mail à la personne qui gère le site dès qu'un message ou une personne est signalé.
 * Lu dans message_reports et blocks (supabase/007 et 010). Chaque signalement déjà envoyé est noté dans alert_sent (« signal:… ») : il ne part qu'une fois.
 * Réglages Vercel : SUPABASE_SECRET_KEY, BREVO_API_KEY, ALERT_FROM, et SIGNAL_TO si l'adresse doit changer.
 */
import { button, esc, shell, text, title } from './_mail.js'

declare const process: { env: Record<string, string | undefined> }
const SB = 'https://rjnodshmmhdkfskmqwbf.supabase.co'
const TO = 'contact@brilva.fr'
export interface Signal { by: string; who: string | null; tag: string; body?: string | null; at: string }

export function signalMail(list: (Signal & { byName: string; whoName: string })[]) {
  const one = list.length === 1
  return {
    subject: one ? 'Cardora : un signalement à regarder' : `Cardora : ${list.length} signalements à regarder`,
    htmlContent: shell({
      name: 'Signalement Cardora', peek: 'Quelqu’un a signalé un message ou une personne.',
      body: title(one ? 'Un signalement à regarder' : `${list.length} signalements à regarder`)
        + list.map(s => text(`<b style="color:#0B0B0C;">${esc(s.byName)}</b> a signalé ${s.tag.startsWith('signal:message') ? 'un message de' : 'le profil de'} <b style="color:#0B0B0C;">${esc(s.whoName)}</b> le ${new Date(s.at).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'long', timeStyle: 'short' })}.`
          + (s.tag.startsWith('signal:message') ? `<br>${s.body ? `« ${esc(s.body.slice(0, 400))} »` : 'Une carte ou une image, sans texte.'}` : '')
          + (s.who ? `<br><span style="font-size:13px;">Numéro du compte signalé : ${esc(s.who)}</span>` : ''), '18px 32px 0')).join('')
        + button('Ouvrir Supabase', 'https://supabase.com/dashboard/project/rjnodshmmhdkfskmqwbf/auth/users'),
      foot: 'Pour retirer un compte : cherche son numéro dans la liste, puis « Delete user ». Ses messages et ses cartes en ligne partent avec lui.',
    }),
  }
}

/** Envoie les signalements pas encore envoyés. Renvoie leur nombre, ou null si ça n'a pas marché (le matin suivant réessaie). */
export async function sendSignals(env: Record<string, string | undefined> = process.env): Promise<number | null> {
  const key = env.SUPABASE_SECRET_KEY, brevo = env.BREVO_API_KEY, from = env.ALERT_FROM
  if (!key || !brevo || !from) return null
  const h: Record<string, string> = { apikey: key, 'Content-Type': 'application/json', ...(key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {}) }
  const sb = async (path: string, init?: RequestInit) => {
    const r = await fetch(`${SB}/rest/v1/${path}`, { ...init, headers: { ...h, ...(init?.headers as Record<string, string>) }, signal: AbortSignal.timeout(8000) })
    if (!r.ok) throw new Error(`Supabase ${r.status}`)
    const t = await r.text()
    return t ? JSON.parse(t) : null
  }
  const [msgs, people] = await Promise.all([
    sb('message_reports?select=message,by_user,sender,body,created_at&order=created_at.desc&limit=200') as Promise<{ message: number; by_user: string; sender: string | null; body: string | null; created_at: string }[]>,
    sb('blocks?select=user_id,other,created_at&reported=is.true&order=created_at.desc&limit=200') as Promise<{ user_id: string; other: string; created_at: string }[]>,
  ])
  const all: Signal[] = [
    ...msgs.map(m => ({ by: m.by_user, who: m.sender, tag: `signal:message:${m.message}`, body: m.body, at: m.created_at })),
    ...people.map(p => ({ by: p.user_id, who: p.other, tag: `signal:personne:${p.other}`, at: p.created_at })),
  ]
  if (!all.length) return 0
  // La base dit elle-même lesquels sont nouveaux : deux demandes en même temps n'envoient pas deux e-mails
  const fresh = (await sb('alert_sent?select=user_id,card_key', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=representation' }, body: JSON.stringify(all.map(s => ({ user_id: s.by, card_key: s.tag, target: 0 }))) })) as { user_id: string; card_key: string }[] | null
  const isNew = new Set((fresh ?? []).map(r => `${r.user_id}|${r.card_key}`))
  const list = all.filter(s => isNew.has(`${s.by}|${s.tag}`))
  if (!list.length) return 0
  const ids = [...new Set(list.flatMap(s => [s.by, s.who]).filter((x): x is string => !!x))]
  const names = new Map(((await sb(`people?select=user_id,pseudo&user_id=in.(${ids.join()})`).catch(() => [])) as { user_id: string; pseudo: string | null }[]).map(p => [p.user_id, p.pseudo]))
  const name = (id: string | null) => (id && names.get(id)) || 'quelqu’un sans pseudo'
  const r = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST', headers: { 'api-key': brevo, 'Content-Type': 'application/json', Accept: 'application/json' }, signal: AbortSignal.timeout(8000),
    body: JSON.stringify({ sender: { name: 'Cardora', email: from }, to: [{ email: env.SIGNAL_TO || TO }], ...signalMail(list.map(s => ({ ...s, byName: name(s.by), whoName: name(s.who) }))) }),
  }).catch(() => null)
  if (r?.ok) return list.length
  // Pas parti : on retire la marque, il repartira au prochain signalement ou demain matin
  for (const s of list) await sb(`alert_sent?user_id=eq.${s.by}&card_key=eq.${encodeURIComponent(s.tag)}`, { method: 'DELETE' }).catch(() => {})
  return null
}
