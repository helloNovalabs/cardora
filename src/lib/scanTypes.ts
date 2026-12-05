/** Ce que le serveur de scan (api/scan.ts) renvoie : partagé entre le serveur et le site. */
export type ScanKind = 'card' | 'sealed'
export type ProductType = 'booster' | 'display' | 'etb' | 'coffret' | 'tin' | 'deck'
export interface ScanRead {
  kind: ScanKind; game: string; confidence: number
  name?: string; nameEn?: string; number?: string; setName?: string; setCode?: string
  lang?: string; rarity?: string; productType?: ProductType
}
export interface ScanReply { read: ScanRead | null; left: number; error?: 'login' | 'limit' | 'unreadable' | 'source' | 'missing' }
