/** Ce que le serveur de scan (api/scan.ts) renvoie : partagé entre le serveur et le site. */
export type ScanKind = 'card' | 'sealed'
/** Ce qu'on photographie : une carte, une page de classeur (plusieurs cartes) ou un produit scellé. */
export type ScanMode = ScanKind | 'page'
export type ProductType = 'booster' | 'display' | 'etb' | 'coffret' | 'tin' | 'deck'
export interface ScanRead {
  kind: ScanKind; game: string; confidence: number
  name?: string; nameEn?: string; number?: string; setName?: string; setCode?: string
  lang?: string; rarity?: string; productType?: ProductType
}
/** Une carte lue sur une page, avec sa place sur la photo (en fractions de 0 à 1 : gauche, haut, largeur, hauteur). */
export interface PageRead { read: ScanRead | null; box?: { x: number; y: number; w: number; h: number } }
export interface ScanReply { read: ScanRead | null; cards?: PageRead[]; left: number; error?: 'login' | 'limit' | 'unreadable' | 'source' | 'missing' }
