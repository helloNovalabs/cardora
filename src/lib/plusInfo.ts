/** Cardora Plus : les prix et les limites, au même endroit pour l'appli et pour le serveur (api/). */
export type Period = 'month' | 'year'
/** En centimes */
export const PLUS_PRICE: Record<Period, number> = { month: 399, year: 2999 }
/** Lectures par l'IA, par jour. Le scan par l'image ne compte pas. */
export const FREE_READS = 30, PLUS_READS = 300
/** Qui vend. Sans numéro SIRET, le serveur refuse les vrais paiements (les essais marchent). */
export const SELLER = { name: 'BRILVA Labs', contact: 'contact@brilva.fr', siret: '', mediator: '' }
/** until : payé jusqu'à cette date ; cancel : résilié, s'arrête à cette date */
export interface PlusState { until: string; cancel: boolean; period: Period }
