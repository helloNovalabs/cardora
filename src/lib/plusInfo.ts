/** Les formules : les prix et les limites, au même endroit pour l'appli et pour le serveur (api/). */
export type Tier = 'free' | 'plus' | 'ultra'
export type Paid = Exclude<Tier, 'free'>
export type Period = 'month' | 'year'
/** En centimes, par mois */
export const PRICE: Record<Paid, number> = { plus: 399, ultra: 799 }
export const TIER_NAME: Record<Tier, string> = { free: 'Gratuit', plus: 'Plus', ultra: 'Ultra' }

/** Ce que chaque formule permet. `reads` et `pages` : par mois ; `history` : en jours ; `alerts` : prix suivis en même temps. */
export interface Rights { reads: number; pages: number; history: number; graded: boolean; alerts: number; csv: boolean; profit: boolean }
/** Ultra est sans limite pour une personne : ces deux nombres arrêtent seulement un robot (« usage normal »). */
export const FAIR_READS = 3000, FAIR_PAGES = 300
export const RIGHTS: Record<Tier, Rights> = {
  free: { reads: 20, pages: 0, history: 30, graded: false, alerts: 0, csv: false, profit: false },
  plus: { reads: 150, pages: 5, history: 183, graded: true, alerts: 5, csv: false, profit: false },
  ultra: { reads: FAIR_READS, pages: FAIR_PAGES, history: Infinity, graded: true, alerts: Infinity, csv: true, profit: true },
}
/** Tant que les abonnements ne sont pas ouverts : tout est permis, avec 30 lectures par jour. */
export const BEFORE: Rights = { reads: Infinity, pages: Infinity, history: Infinity, graded: true, alerts: Infinity, csv: true, profit: true }
export const DAY_READS = 30

/** Qui vend. Sans numéro SIRET, le serveur refuse les vrais paiements (les essais marchent). */
export const SELLER = { name: 'BRILVA Labs', contact: 'contact@brilva.fr', siret: '', mediator: '' }
/** until : payé jusqu'à cette date ; cancel : résilié, s'arrête à cette date */
export interface PlusState { tier: Paid; until: string; cancel: boolean; period: Period }
