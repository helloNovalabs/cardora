import type { Card, Price } from './types'

/** Le prix d'une vignette ou d'une carte Panini vendue à l'unité dans une boutique officielle Panini (page « images manquantes »), relevé à la main.
 *  PANINI : la France. ELSEWHERE : collections que la France ne vend pas, au prix en euros des boutiques Espagne, Portugal, Belgique ou internationale.
 *  UK : collections vendues seulement par Panini Royaume-Uni, en livres, affichées en euros (taux du jour du relevé).
 *  Ajoutées le 27/12/2026 : la liste des numéros vendus a été lue sur chaque page et comparée à celle de l'album.
 *  Une ligne = [prix, types de carte concernés]. Un type qui n'est pas cité n'a pas de prix : jamais de supposition. */
const DAY = '2026-12-26', NEW = '2026-12-27'
const PLAIN = /^(|brillante|m[ée]tal|metal|shiny.*|figured|gold|base card)$/i
/** 1 livre en euros, Banque centrale européenne, 24/12/2026 */
const GBP = 1.1945
/** prix, type de carte, et parfois nom de la carte, puis numéro */
type Row = [number, RegExp, RegExp?, RegExp?]
const all = (p: number): Row[] => [[p, PLAIN]]
export const PANINI: Record<string, Row[]> = {
  'axl-l1-2627': [[.5, /^(|Stadium)$/], [2.5, /^Crack$/], [1.5, /^(Diamant|Influenceur|Leader)$/], [4.5, /^(MegaCrack|MegaCrack Excellence|Champions|Atomic|Invincible)$/], [1, /^(Totem|Ange Gardien|Kryptonite)$/]],
  'axl-l1-2526': [[1, /^(|Trophée|Entraîneur)$/], [2, /^(Ange Gardien|Totem)$/], [5, /^Crack$/], [3, /^(Diamant|Air Force|Influenceur|Expert)$/], [9, /^(Megacrack|Megacrack Excellence|Champions|Carte Invincible|Carte Bastion)$/]],
  'ls-panini-fifa-365-2026-2027-adrenalyn-xl': [[10, /^Golden Baller$/], [5, /^Elite Cut$/], [2, /^(Prime Titan|Ultra Magician|Max Dominator|Twin Turbo|Club 99)$/], [1, /^Fan Favourite$/], [.5, /^FIFA World Cup 2026 Stars$/]],
  'axl-f365-2526': [[10, /^GOLD \/ (Golden Baller|Invincible)$/], [5, /^(JEWEL \/ Elite Cut|POWER \/ Europe's Elite)$/], [2, /^POWER \/ (Road to FIFA World Cup 26|Club Badge|Titan|Dominator)$/], [1, /^FANS \/ Fans' Favourite( Legend)?$/], [.5, /^CORE( \/ FIFA 365 Logo)?$/]],
  'axl-wc26': [[45, /^ULTRA RARE \/ (Eternos 22|Official Emblem)$/], [10, /^RARE \/ Golden Baller$/], [3, /^(SPECIAL 2 \/ (Top Keeper|Defensive Rock|Midfield Maestro|Goal Machine)|SPECIAL 1 \/ Master Rookie)$/], [1.5, /^SPECIAL 1 \/ (Fan Favourite|Icon)$/], [.65, /^CORE \/ (Hero|Contenders?|Official Mascot)$/]],
  'ls-panini-paris-2024-olympic-games': [[1.25, /^Base card$/]],
  'ls-panini-nfl-2025': [[.4, /^(|Brillante)$/], [.5, /^Base card$/]],
  wc2026: [[.5, /./]],
  'f365-2026': all(.4), 'l1-2526': all(.4),
  'ls-panini-rugby-top-14-2026-2027': all(.4), 'ls-panini-rugby-top-14-2025-2026': all(.8),
  'ls-panini-tour-de-france-2026': all(.4), 'ls-panini-tour-de-france-2025': all(.8), 'ls-panini-tour-de-france-2024': all(.9), 'ls-panini-tour-de-france-2022': all(1.1), 'ls-panini-tour-de-france-2021': all(1.5),
  'ls-panini-vendee-globe-2024': all(.9), 'ls-panini-euroleague-basketball-2025-2026': all(.4), 'ls-panini-pdc-world-darts-championship-2025-2026': all(.4),
  'ls-panini-rugby-top-14-2024-2025': [[.8, /^$/]], 'ls-panini-euroleague-basketball-2024-2025': [[.8, /^(|Brillante)$/]], 'ls-panini-fff-bleu-collectif-2025': [[1, /^$/]],
}
const FR_NEW = new Set(['ls-panini-rugby-top-14-2024-2025', 'ls-panini-euroleague-basketball-2024-2025', 'ls-panini-fff-bleu-collectif-2025'])
export const ELSEWHERE: Record<string, Row[]> = {
  'ls-panini-fifa-365-2027': all(.4), 'calcio-2526': [[.4, /^(|Brillante|shiny)$/]],
  'ls-panini-liga-f-2025-2026': all(.4), 'ls-panini-laliga-hypermotion-2025-2026': [[.4, /^(|Brillante)$/]], 'ls-panini-portugal-futebol-2025-2026': [[.4, /^(|Brillante)$/]],
  'ls-panini-liga-megacracks-2026-2027': [[.5, /^$/]], 'ls-panini-liga-megacracks-2025-2026': [[.5, /^$/]],
  'ls-panini-idolos-do-futebol-portugues-2026-2027': [[.5, /^$/]], 'ls-panini-idolos-do-futebol-portugues-2025-2026': [[1, /^$/]],
  'ls-panini-euroleague-basketball-2024-2025-cards': [[1, /^$/]], 'ls-panini-tour-de-france-2023': all(1),
  'ls-panini-liga-2025-2026-adrenalyn-xl': [[.5, /^(|Stadium card)$/], [1, /^(¡Vamos!|Guantes de Oro|Kryptonita)$/], [1.5, /^(Diamante|Influencer|Protas)$/], [2.5, /^(Super Crack|New Master)$/], [4.5, /^(Champions|Balón de Oro|Balón de Oro Excellence|Card Atómica|Card Invencible)$/]],
  // « Base .ard » : le c de cette liste est une lettre cyrillique
  'ls-panini-liga-2024-2025-adrenalyn-xl': [[1, /^(|Escudo|Entrenador|Base .ard \/ (Capitán|Ampliación|Nuevo Fichaje))$/], [2, /^(¡Vamos!|Guantes de Oro|Master Míster)$/], [3, /^(Diamante|Air Force)( \/ Nuevo)?$/], [5, /^Super Crack( \/ Nuevo)?$/], [9, /^(Champions|Balón De Oro|Balón De Oro Excellence|Card Blindada|Card Invencible)$/]],
  // « Plus » : la version bis, vendue au même prix. Les logos des clubs sont rangés avec les cartes simples
  'ls-panini-calciatori-2025-2026-adrenalyn-xl': [[1, /^$/, /^Logo$/], [.5, /^(|Trofeo|Base card \/ Plus|Mister \/ Plus)$/], [1, /^(Triade( \/ Plus)?|Guanto d'Oro)$/], [2, /^(Diamante|Air Force)( \/ Plus)?$/], [3, /^(Impatto|(Influencer|Super Stella)( \/ Plus)?)$/], [10, /^Golden Baller$/], [15, /^(Campioni|Super Golden Baller|Card Blindata|Card Invincibile)$/]],
}
/** Les autres boutiques (Allemagne, Italie), numéros comparés un par un : le type et le numéro suffisent, même pour « C1 » ou « P1 ». */
export const CHECKED: Record<string, Row[]> = {
  // LaLiga : les autocollants 1 à 749. Les Kronix (611k…), les Extra Gold et les chewing-gums ne sont pas vendus à l'unité
  // LaLiga 2026-2027 : 0,40 € l'autocollant (Panini Espagne, relevé le 29/12/2026) ; numéros simples seulement, ni Kromix (631k…), ni Extra Sticker, ni chewing-gums
  'ls-este-liga-2026-2027': [[.4, /^(Nuevos I{1,3}|Nuevos IV|ADN \/ LaLiga Prime|LaLiga Fantasy|Draft 23)$/, undefined, /^\d+$/]],
  'liga-2526': [[.8, /./, undefined, /^([1-9]|[1-9]\d|[1-6]\d\d|7[0-4]\d)$/]],
  'ls-panini-3-liga-2026-2027': [[.4, /^(|M[ée]tal)$/]], 'ls-panini-frauen-bundesliga-2026-2027': [[.4, /^$/]], 'ls-panini-frauen-bundesliga-2025-2026': [[.4, /^$/]], 'ls-panini-dfb-2025': [[.8, /^$/]],
  'ls-panini-calciatori-serie-bkt-2025-2026': [[.4, /^(|Brillante|M[ée]tal)$/]], 'ls-panini-calciatrici-2025-2026': [[.4, /^(|Brillante|Update)$/]], 'ls-panini-calciatrici-2024-2025': [[.8, /^$/]],
  'ls-panini-jannik-sinner': [[1, /^$/, undefined, /^C\d/], [.8, /^$/]], 'ls-panini-italia-in-pista-milano-cortina-2026': [[.4, /^$/], [.5, /^Card$/]],
}
export const UK: Record<string, Row[]> = {
  'ls-panini-barclays-womens-super-league-2027': [[.36, /^(|Brillante)$/]], 'ls-panini-barclays-womens-super-league-2026': [[.36, /^$/]], 'ls-panini-england-lionesses-2025': [[.72, /^(|Brillante)$/]],
  // Les versions dorées (21g…) ne sont pas vendues à l'unité
  'ls-panini-efl-2025-2026': [[.36, /^(|Brillante|holographic|fabric)$/]],
  'ls-panini-barclays-womens-super-league-2025-axl': [[.9, /^(|Puzzle)$/], [2.7, /^(World Class|Debut|Captain|Defensive Rock)$/], [3.5, /^(Badge|Midfield Engine|Game Changer|Box Fresh)$/], [4.5, /^(League Legend|Unstoppable|Super Stopper)$/], [5.4, /^(Precision|Queen Bee)$/], [15.4, /^(Rising Star|Adrenalyn Rush)$/], [18, /^(Trophy|Ball|Logo)$/], [20, /^(Golden Baller|Invincible Card)$/]],
}
export function sportPrice(c: Card): Price | null {
  // Les cartes « bis », tamponnées ou de mise à jour ne sont pas dans la vente à l'unité ordinaire
  if (/^update/i.test(c.extra?.team ?? '')) return null
  const type = c.rarity === 'Normale' || c.rarity === 'Base' ? '' : c.rarity ?? ''
  const find = (t: Record<string, Row[]>) => t[c.setId]?.find(([, re, name, num]) => re.test(type) && (!name || name.test(c.name)) && (!num || num.test(c.number)))
  const fr = find(PANINI), uk = find(UK), row = fr ?? find(CHECKED) ?? uk ?? (/^\d/.test(c.number) ? find(ELSEWHERE) : undefined)
  return row ? { value: row === uk ? Math.round(row[0] * GBP * 100) / 100 : row[0], currency: 'EUR', source: fr ? 'Boutique Panini France' : uk ? 'Boutique Panini Royaume-Uni, prix converti en euros' : 'Boutique officielle Panini', est: 'shop', updated: c.setId === 'ls-este-liga-2026-2027' ? '2026-12-29' : fr && !FR_NEW.has(c.setId) || c.setId in ELSEWHERE ? DAY : NEW } : null
}
