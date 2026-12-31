/** Ce qu'il y a dans un coffret, lu dans la description anglaise du vendeur. Seulement les lignes reconnues à coup sûr : le reste n'est pas montré. */
export type Bit = 'booster' | 'promo' | 'energy' | 'sleeves' | 'dice' | 'coin' | 'guide' | 'deckbox' | 'playmat' | 'stickers' | 'art' | 'poster' | 'binder' | 'pin' | 'figure' | 'stand' | 'code' | 'cards'
export type Content = [bit: Bit, n: number]

const NUM: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, eighteen: 18, 'twenty-four': 24, 'thirty-six': 36 }
const LINES: [Bit, RegExp][] = [
  ['code', /\bcode cards?\b/], ['booster', /\bbooster( packs?|s)?\b|\bplay boosters?\b/], ['energy', /\benergy cards?\b/], ['art', /\bart cards?\b/], ['stickers', /\bstickers?\b/],
  ['sleeves', /\bcard sleeves\b/], ['dice', /\bdice\b/], ['coin', /\bcoins?\b/], ['guide', /\b(player.?s guide|guide to)\b/], ['deckbox', /\bdeck box(es)?\b/], ['playmat', /\bplaymats?\b/],
  ['poster', /\bposters?\b/], ['binder', /\b(binder|album|portfolio)\b/], ['pin', /\bpins?\b/], ['figure', /\bfigures?\b|\bfigurines?\b/], ['stand', /\b(card )?(display|stand)\b/],
  ['promo', /\b(promo|foil|full-art|etched|oversize)\b.*\bcards?\b|\bpromo\b/], ['cards', /^\d+[- ]card\b|\bcards\b/],
]
const count = (s: string): number => {
  const m = s.match(/^(\d+)(?!\s*(?:st|nd|rd|th)\b)/)
  return m ? Number(m[1]) : NUM[s.match(/^[a-z-]+/)?.[0] ?? ''] ?? 0
}

export function boxContent(html: string | undefined): Content[] {
  if (!html) return []
  const text = html.replace(/<\/?(br|li|p|ul)[^>]*>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;|\u00a0/g, ' ').replace(/&(apos|#39);|’/g, "'")
  const out = new Map<Bit, number>()
  for (const raw of text.split(/\n|•/)) {
    // « 9 Pokémon TCG: 30th Celebration booster packs (cards vary by pack) »
    const s = raw.replace(/\([^)]*\)/g, ' ').replace(/^[\s*·–-]+/, '').trim().toLowerCase(), n = count(s)
    if (!n || s.length > 160) continue
    const hit = LINES.find(([, re]) => re.test(s))
    if (hit) out.set(hit[0], hit[0] === 'sleeves' || hit[0] === 'code' ? n : (out.get(hit[0]) ?? 0) + n)
  }
  // « containing six booster packs » au milieu d'une phrase, quand il n'y a pas de liste
  if (!out.size) {
    const n = [...text.toLowerCase().matchAll(/\b(?:contain(?:s|ing)|includes?|including|with)\s+(?=(\d+|[a-z-]+)\s+(?:[\w:'é-]+\s+){0,5}?booster packs\b)/g)].map(m => count(m[1])).find(v => v > 1)
    if (n) out.set('booster', n)
  }
  return [...out].filter(([k]) => k !== 'code').sort((a, b) => ORDER.indexOf(a[0]) - ORDER.indexOf(b[0]))
}
const ORDER: Bit[] = ['booster', 'promo', 'cards', 'energy', 'art', 'stickers', 'sleeves', 'deckbox', 'playmat', 'binder', 'poster', 'figure', 'pin', 'stand', 'coin', 'dice', 'guide', 'code']
/** Une phrase par sorte : au singulier, au pluriel. */
export const BIT_TEXT: Record<Bit, [string, string]> = {
  booster: ['1 booster', '{n} boosters'], promo: ['1 carte promo', '{n} cartes promo'], cards: ['1 carte', '{n} cartes'], energy: ['1 carte Énergie', '{n} cartes Énergie'], art: ['1 carte illustrée', '{n} cartes illustrées'],
  stickers: ['1 planche d’autocollants', '{n} autocollants'], sleeves: ['Protège-cartes', '{n} protège-cartes'], deckbox: ['1 boîte de rangement', '{n} boîtes de rangement'], playmat: ['1 tapis de jeu', '{n} tapis de jeu'],
  binder: ['1 classeur', '{n} classeurs'], poster: ['1 poster', '{n} posters'], figure: ['1 figurine', '{n} figurines'], pin: ['1 pin’s', '{n} pin’s'], stand: ['1 présentoir pour carte', '{n} présentoirs pour carte'],
  coin: ['1 pièce', '{n} pièces'], dice: ['1 dé', '{n} dés'], guide: ['1 guide', '{n} guides'], code: ['1 carte à code', '{n} cartes à code'],
}
