// La page Amis avec de faux amis, sans base ni compte : node docs/outils-essai/amis-vue.mjs <dossier des images> [chemin] [nom]
import { createRequire } from 'module'; import fs from 'fs'
const { chromium } = createRequire('/Users/julianveluire/.npm/_npx/9833c18b2d85bc59/node_modules/')('playwright')
const S = process.argv[2] + '/', PATH = process.argv[3] ?? '/amis', NAME = process.argv[4] ?? 'amis', B = process.env.BASE ?? 'http://localhost:5191', ONLY = process.env.CAS
const b = await chromium.launch({ channel: 'chrome' })
// Les liens d'échange sont fabriqués par le vrai code de l'appli
const z = await b.newPage(); await z.goto((process.env.DEV ?? 'http://localhost:5191') + '/manifest.webmanifest').catch(() => {}); const packTrade = t => z.evaluate(async t => (await import('/src/lib/share.ts')).packTrade(t), t)
const seed = JSON.parse(fs.readFileSync('docs/outils-essai/seed.json', 'utf8')), all = Object.values(seed.owned)
const U = n => `00000000-0000-4000-8000-0000000000${String(n).padStart(2, '0')}`
const worth = [...all].sort((a, b) => (b.price?.value ?? 0) - (a.price?.value ?? 0)), pick = (l, n) => l.filter((_, i) => i % 5 === n)
const pics = fs.existsSync(S + 'faces.json') ? JSON.parse(fs.readFileSync(S + 'faces.json', 'utf8')) : []
const names = ['Lea', 'Tom_TCG', 'Nassim', 'Manon', 'Hugo92'], friends = names.map((p, i) => ({ id: U(10 + i), pseudo: p, photo: pics[i] ?? null, show: i !== 4 }))
const mine = { ...seed, owned: Object.fromEntries(pick(worth, 0).concat(pick(worth, 4)).map(o => [o.card.key, { ...o, price: o.price && { ...o.price, updated: new Date().toISOString() } }])), wish: {} }
for (const o of [...pick(worth, 1).slice(0, 3), ...pick(worth, 2).slice(1, 2)]) mine.wish[o.card.key] = { card: o.card, price: o.price, target: null, addedAt: 1 }
const small = o => ({ card: o.card, qty: 1, price: o.price }), li = o => ({ game: o.card.game, set: o.card.setId, id: o.card.id, qty: 1 })
const cards = i => (i === 4 ? null : { cards: pick(worth, 1 + i % 3).map(small), wish: pick(worth, 0).slice(2 + i, 4 + i).map(small) })
const now = Date.now(), at = h => new Date(now - h * 36e5).toISOString()
const link = async (a, b) => packTrade({ give: a.map(li), get: b.map(li), cash: 0 })
const msg = (id, who, h, body, o = {}) => ({ id, who, mine: false, kind: 'text', body, at: at(h), likes: [], ...o })
const FULL = {
  my_friends: { me: { pseudo: 'Julian', photo: null, show: true, code: U(1) }, friends, asked: [{ id: U(20), pseudo: 'Sacha', photo: null }], sent: [{ id: U(21), pseudo: 'Camille' }],
    trades: [{ id: U(30), mine: false, who: U(10), link: await link(pick(worth, 1).slice(0, 1), pick(worth, 0).slice(1, 3)), status: 'new', at: at(2) }, { id: U(31), mine: true, who: U(11), link: await link(pick(worth, 0).slice(2, 4), pick(worth, 2).slice(0, 2)), status: 'new', at: at(30) }] },
  my_groups: { groups: [{ id: U(40), name: 'Les collectionneurs', boss: U(1), show: true, members: [U(10), U(11), U(12)], waiting: 0 }], asked: [], people: [] },
  my_bonus: { n: 50, friends: 1, wait: 0, mine: null }, my_group_pics: { [U(40)]: worth[0].card.image },
  my_chats: [{ room: U(10), group: false, new: 2, last: msg(9, U(10), .4, 'Tu me laisses ton Ariel contre ma Buggy ?') }, { room: U(40), group: true, new: 0, last: msg(8, U(12), 5, 'Qui vient à la convention samedi ?') }, { room: U(11), group: false, new: 0, last: msg(7, U(1), 28, '', { mine: true, kind: 'card', data: worth[3].card }) }] }
// Ce que rend friends_feed (supabase/014_quoi_de_neuf.sql), refait à partir des mêmes faux amis
const hand = [0, 1, 2, 3].map(i => ({ who: U(10 + i), ...cards(i) }))
FULL.friends_feed = {
  news: hand.flatMap((h, i) => h.cards.slice(1, 2 + i).map((c, j) => ({ ...c, who: h.who, at: now - (3 + i * 21) * 36e5 - j * 6e4 }))),
  get: hand.flatMap(h => h.cards.filter(c => mine.wish[c.card.key]).map(c => ({ ...c, who: h.who }))), give: hand.flatMap(h => h.wish.filter(c => mine.owned[c.card.key]).map(c => ({ ...c, who: h.who }))) }
// Deux échanges équilibrés (Manon, puis Nassim avec un peu d'argent), et la réponse de la base aux boutons
FULL.friends_feed.give.push(...pick(worth, 0).slice(2, 4).map(o => ({ ...small(o), who: U(13) })), { ...small(pick(worth, 0)[2]), who: U(12) })
FULL.friends_feed.get.push({ ...FULL.friends_feed.news.find(x => x.who === U(12)) })
FULL.send_trade = 'envoye'; FULL.send_message = msg(50, U(1), 0, '❤️', { mine: true })
const EMPTY = { ...FULL, my_friends: { ...FULL.my_friends, friends: [], asked: [], sent: [], trades: [] }, friends_feed: { news: [], get: [], give: [] }, my_groups: { groups: [], asked: [], people: [] }, my_group_pics: {}, my_chats: [] }
const ONE = { ...FULL, my_friends: { ...FULL.my_friends, friends: friends.slice(0, 1), asked: [], sent: [], trades: [] }, my_groups: { groups: [], asked: [], people: [] }, my_group_pics: {}, my_chats: [] }
const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }
async function shot(tag, D, w, theme) {
  const u = { id: U(1), aud: 'authenticated', email: 'essai@example.com', created_at: '2026-03-02T10:00:00Z', app_metadata: {}, user_metadata: { games: ['pokemon'], first: 'Julian', pseudo: 'Julian' } }
  const jwt = [{ alg: 'HS256', typ: 'JWT' }, { sub: u.id, exp: 4102444800 }].map(o => Buffer.from(JSON.stringify(o)).toString('base64url')).join('.') + '.x'
  const c = await b.newContext({ viewport: { width: w, height: w < 500 ? 844 : 900 }, isMobile: w < 500, hasTouch: w < 500, deviceScaleFactor: 1.5, locale: 'fr-FR', serviceWorkers: 'block', reducedMotion: 'reduce' })
  await c.route(/supabase\.co/, async r => {
    const q = r.request(), url = new URL(q.url()); if (q.method() === 'OPTIONS') return r.fulfill({ status: 200, headers: H })
    if (url.pathname.includes('/auth/')) return r.fulfill({ json: u, headers: H })
    const m = url.pathname.match(/\/rpc\/(\w+)/)?.[1], a = q.postDataJSON?.() ?? {}
    if (m === 'friend_cards') return r.fulfill({ json: cards(Number(a.p_id.slice(-2)) - 10), headers: H })
    return r.fulfill({ json: m ? D[m] ?? null : q.method() === 'GET' ? [] : null, headers: H })
  })
  await c.addInitScript(([s, d, ses]) => { localStorage.setItem('cardora-collection-v1', s); localStorage.setItem('cardora-langue', 'fr'); localStorage.setItem('cardora-theme', d); localStorage.setItem('sb-rjnodshmmhdkfskmqwbf-auth-token', ses); localStorage.setItem('cardora-guest', '1'); sessionStorage.setItem('cardora-launch', '1') },
    [JSON.stringify(mine), theme, JSON.stringify({ access_token: jwt, refresh_token: 'x', token_type: 'bearer', expires_in: 9e8, expires_at: 4102444800, user: u })])
  const p = await c.newPage(); p.on('pageerror', e => console.log('ERR', tag, e.message))
  await p.goto(B + PATH); await p.waitForTimeout(Number(process.env.ATTENTE ?? 4500))
  if (process.env.CLIC) { await p.locator(process.env.CLIC).first().click(); await p.waitForTimeout(1200) }
  await p.screenshot({ path: S + NAME + '-' + tag + '.jpg', type: 'jpeg', quality: 80, fullPage: true })
  const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 0) console.log('DEBORDE', tag, o)
  await c.close()
}
const L = [['ordi', FULL, 1280, 'light'], ['tel', FULL, 390, 'light'], ['tel-noir', FULL, 390, 'dark'], ['vide', EMPTY, 390, 'light'], ['vide-ordi', EMPTY, 1280, 'light'], ['un', ONE, 390, 'light']]
await Promise.all(L.filter(x => !ONLY || ONLY.split(',').includes(x[0])).map(x => shot(...x)))
await b.close()
