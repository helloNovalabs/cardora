/** Ce que le serveur de scan (api/scan.ts) renvoie : partagé entre le serveur et le site. */
export type ScanKind = 'card' | 'sealed'
/** Ce qu'on photographie : une carte, une page de classeur (plusieurs cartes) ou un produit scellé. */
/** `slab` : une carte gradée dans son boîtier, dont on lit aussi l'étiquette. */
export type ScanMode = ScanKind | 'page' | 'slab'
/** Autres demandes à l'IA : lire une page d'annonces, donner un conseil sur la collection. */
export type AskMode = ScanMode | 'deals' | 'advice'
/** Une annonce lue sur une capture d'écran. */
export interface DealRead { title: string; price: number; lot?: boolean; graded?: string; condition?: string; read: ScanRead | null }
export type ProductType = 'booster' | 'display' | 'etb' | 'coffret' | 'tin' | 'deck'
/** Un booster à l'unité : nu, sous étui carton à accrocher, sous blister plastique (avec ou sans carte promo), ou par 3 sous blister. Pas le même prix. */
export type PackType = 'loose' | 'sleeved' | 'blister' | 'tripack'
export interface ScanRead {
  kind: ScanKind; game: string; confidence: number
  name?: string; nameEn?: string; number?: string; setName?: string; setCode?: string
  lang?: string; rarity?: string; productType?: ProductType; pack?: PackType
  /** Le nom anglais de l'extension, et le personnage de la carte promo visible dans le blister (en anglais) */
  setNameEn?: string; promo?: string
  /** Illustration alternative, sans bord, dorée… (plusieurs cartes portent alors le même numéro). Absent : l'IA ne sait pas. */
  special?: boolean
  /** Carte gradée : la société, la note et le numéro de certificat écrits sur l'étiquette du boîtier */
  gradeBy?: string; grade?: string; cert?: string
  /** Le 10 au-dessus du 10 (Pristine, Black Label, 10+), et les sous-notes de BGS (centrage, coins, bords, surface) */
  gradeTop?: boolean; subs?: string[]
}
/** Une carte lue sur une page, avec sa place sur la photo (en fractions de 0 à 1 : gauche, haut, largeur, hauteur). */
export interface PageRead { read: ScanRead | null; box?: { x: number; y: number; w: number; h: number } }
export interface ScanReply { read: ScanRead | null; cards?: PageRead[]; deals?: DealRead[]; advice?: string; left: number; error?: 'login' | 'limit' | 'unreadable' | 'source' | 'missing' }
