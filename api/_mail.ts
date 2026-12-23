/**
 * Les e-mails de Cardora : la même mise en page pour tous (code, bienvenue, alertes).
 * Des tableaux et des styles en ligne : c'est ce que comprennent toutes les messageries, Outlook compris.
 * Si la messagerie bloque les images, le nom, le code, les prix et les boutons restent lisibles.
 * Les modèles du code et de la bienvenue se collent dans Supabase : `node --import ./scripts/ts.mjs scripts/mails.ts` les refait.
 */
export const SITE = 'https://cardora-ecru.vercel.app'
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif"
const INK = '#0B0B0C', SOFT = '#62646C', LINE = '#E6E7EB', PALE = '#F1F2F5', BLUE = '#1F4FE0', NIGHT = '#08080A', GREEN = '#15803D'

export const esc = (s: string) => s.replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!)

/** L'image d'une carte dans un format que les messageries affichent : ni webp ni avif. undefined : pas d'image possible. */
export function mailPic(url: string | undefined, big = false): string | undefined {
  if (!url) return undefined
  if (/assets\.tcgdex\.net\/.+\/(low|high)\.\w+$/.test(url)) return url.replace(/\/(low|high)\.\w+$/, big ? '/high.jpg' : '/low.jpg')
  return /\.(avif|webp|svg)(\?|$)/.test(url) || !/^https:/.test(url) ? undefined : url
}

const row = (html: string, pad: string, more = '') => `<tr><td style="padding:${pad};${more}">${html}</td></tr>`
export const title = (t: string) => row(`<h1 style="margin:0;font-size:27px;line-height:1.2;font-weight:800;letter-spacing:-.6px;color:${INK};">${t}</h1>`, '30px 32px 0')
export const text = (t: string, pad = '10px 32px 0') => row(`<p style="margin:0;font-size:16px;line-height:1.55;color:${SOFT};">${t}</p>`, pad)
export const button = (label: string, href: string) => row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="${BLUE}" style="background:${BLUE};border-radius:99px;"><a href="${esc(href)}" style="display:block;padding:16px 20px;font-size:16px;line-height:1.3;font-weight:700;color:#FFFFFF;text-decoration:none;">${label}</a></td></tr></table>`, '26px 32px 0')
/** Le haut noir du code et de la bienvenue : un éventail de cartes, le titre, le code en grand sur du blanc, et une main de cartes en bas.
 *  Tout est écrit en vrai texte sur fond noir : images bloquées, il ne manque que les cartes. */
export const entry = (t: string, sub: string, token: string) => `<img src="${SITE}/mail/main.jpg" width="560" alt="" style="display:block;width:100%;max-width:560px;height:auto;border:0;">
<div style="padding:4px 24px 26px;"><h1 style="margin:0;font-size:32px;line-height:1.12;font-weight:800;letter-spacing:-1px;color:#FFFFFF;">${t}</h1>
<p style="margin:10px 0 24px;font-size:16px;line-height:1.5;color:#B9BAC0;">${sub}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="#FFFFFF" style="background:#FFFFFF;border-radius:18px;padding:28px 6px;"><span style="font-family:${FONT};font-size:42px;line-height:1;font-weight:800;letter-spacing:5px;color:${INK};white-space:nowrap;">${token}</span></td></tr></table>
<p style="margin:22px 0 0;font-size:15px;line-height:1.55;color:#B9BAC0;">${HOUR}</p></div>
<img src="${SITE}/mail/bas.jpg" width="560" alt="" style="display:block;width:100%;max-width:560px;height:auto;border:0;">`

export type MailCard = { name: string; sub?: string; price: string; note: string; href: string; image?: string }
/** La première carte en grand, les autres en lignes dessous */
export function cards(list: MailCard[]) {
  // En grand : la première carte dont l'image peut s'afficher
  const a = list.find(c => mailPic(c.image)) ?? list[0], rest = list.filter(c => c !== a), pic = mailPic(a.image, true)
  const big = (pic ? row(`<a href="${esc(a.href)}" style="text-decoration:none;"><img src="${esc(pic)}" width="212" alt="${esc(a.name)}" style="display:block;width:212px;height:auto;margin:0 auto;border:0;border-radius:10px;color:${INK};font-size:16px;"></a>`, '30px 32px', `background:${PALE};text-align:center`) : '')
    + row(`<a href="${esc(a.href)}" style="display:block;color:${INK};text-decoration:none;"><span style="display:block;font-size:19px;line-height:1.3;font-weight:700;">${esc(a.name)}</span>${a.sub ? `<span style="display:block;margin-top:2px;font-size:14px;line-height:1.4;color:${SOFT};">${esc(a.sub)}</span>` : ''}<span style="display:block;margin-top:12px;font-size:40px;line-height:1.05;font-weight:800;letter-spacing:-1.2px;">${esc(a.price)}</span><span style="display:block;margin-top:6px;font-size:15px;line-height:1.45;font-weight:600;color:${GREEN};">${esc(a.note)}</span></a>`, '22px 32px 0')
  const line = (c: MailCard) => {
    const p = mailPic(c.image)
    return `<tr>${p ? `<td width="58" valign="middle" style="padding:12px 0;border-top:1px solid ${LINE};"><a href="${esc(c.href)}"><img src="${esc(p)}" width="58" alt="" style="display:block;width:58px;height:auto;border:0;border-radius:4px;"></a></td>` : ''}<td${p ? '' : ' colspan="2"'} valign="middle" style="padding:12px 0 12px ${p ? 16 : 0}px;border-top:1px solid ${LINE};"><a href="${esc(c.href)}" style="display:block;color:${INK};text-decoration:none;"><span style="display:block;font-size:16px;line-height:1.3;font-weight:700;">${esc(c.name)}</span><span style="display:block;margin-top:3px;font-size:14px;line-height:1.4;color:${GREEN};font-weight:600;">${esc(c.note)}</span></a></td><td align="right" valign="middle" style="padding:12px 0 12px 12px;border-top:1px solid ${LINE};font-size:17px;font-weight:800;white-space:nowrap;color:${INK};">${esc(c.price)}</td></tr>`
  }
  return big + (rest.length ? row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rest.map(line).join('')}</table>`, '24px 32px 0') : '')
}

/** `peek` : la phrase affichée dans la boîte de réception, à côté de l'objet. `top` : la suite du haut noir, dans la même case (sinon un filet clair se voit entre les deux). `foot` : les petites lignes. */
export function shell({ name, peek, top = '', body, foot }: { name: string; peek: string; top?: string; body: string; foot: string }) {
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<title>${name}</title>
</head>
<body style="margin:0;padding:0;background:${PALE};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${PALE};">${peek}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${PALE}" style="background:${PALE};">
<tr><td align="center" style="padding:24px 12px 36px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#FFFFFF" style="max-width:560px;background:#FFFFFF;border-radius:24px;overflow:hidden;font-family:${FONT};text-align:left;">
<tr><td align="center" bgcolor="${NIGHT}" style="background:${NIGHT};text-align:center;"><div style="padding:24px 24px 20px;"><a href="${SITE}" style="font-family:Anton,Impact,${FONT};font-size:28px;line-height:1;font-weight:400;letter-spacing:1.5px;color:#FFFFFF;text-decoration:none;">CARDORA</a></div>${top}</td></tr>
${body}
${row(`<p style="margin:0;${body ? `padding-top:20px;border-top:1px solid ${LINE};` : ''}font-size:13px;line-height:1.55;color:${SOFT};">${foot}</p>`, body ? '30px 32px 28px' : '26px 32px 28px')}
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;font-family:${FONT};">
<tr><td align="center" style="padding:22px 20px 0;font-size:13px;line-height:1.6;color:${SOFT};">
<a href="${SITE}" style="color:${SOFT};">Ouvrir Cardora</a> &nbsp;&nbsp; <a href="https://www.instagram.com/cardoratcg" style="color:${SOFT};">Instagram</a> &nbsp;&nbsp; <a href="${SITE}/confidentialite" style="color:${SOFT};">Confidentialit&eacute;</a><br>
Un projet de <a href="https://brilva.fr" style="color:${SOFT};">BRILVA Labs</a></td></tr>
</table>
</td></tr>
</table>
</body>
</html>
`
}

const HOUR = 'Il marche pendant 1&nbsp;heure.<br>Si tu as demand&eacute; plusieurs codes, seul le dernier est bon.'
const NOT_ME = 'Tu n&rsquo;as rien demand&eacute;&nbsp;? Ignore cet e-mail&nbsp;: sans ce code, personne ne peut entrer dans ton compte.'
/** Supabase, « Magic link or OTP » */
export const codeMail = (token = '{{ .Token }}') => shell({ name: 'Ton code Cardora', peek: 'Ton code pour te connecter &agrave; Cardora. Il marche pendant 1&nbsp;heure.', foot: NOT_ME,
  top: entry('Ton code de connexion', 'Recopie-le dans Cardora pour retrouver ta collection.', token), body: '' })
/** Supabase, « Confirm sign up » : le premier e-mail d'un nouveau compte */
export const welcomeMail = (token = '{{ .Token }}') => shell({ name: 'Bienvenue dans Cardora', peek: 'Ton code pour ouvrir ton compte. Il marche pendant 1&nbsp;heure.', foot: NOT_ME,
  top: entry('Bienvenue dans Cardora', 'Recopie ce code dans l&rsquo;appli pour ouvrir ton compte.', token), body: text(`<b style="color:${INK};">Pour commencer</b><br>Touche le bouton + et vise une carte avec ton appareil photo. Elle se range dans ta collection, avec son prix du jour.`, '28px 32px 0') })
