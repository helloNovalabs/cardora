import { addCard, getState, setBought, setBuy, toggleWish } from './store'
import type { Card, Price } from './types'

/** Prix payé moyen (pour une) après un nouvel achat : moyenne pondérée, au centime. Sans prix connu avant : le prix payé. */
export function mergeBuy(oldBuy: number | null, oldQty: number, paid: number, qty: number): number {
  if (oldBuy == null || oldQty <= 0) return Math.round(paid * 100) / 100
  return Math.round(((oldBuy * oldQty + paid * qty) / (oldQty + qty)) * 100) / 100
}

/**
 * « Je l'ai achetée » : ajoute les exemplaires dans leur langue, met le prix payé moyen,
 * la date d'achat (si la carte est nouvelle) et retire la carte des envies.
 */
export function recordPurchase(card: Card, price: Price | null, p: { paid: number; qty: number; lang?: string; at: number }) {
  const before = getState().owned[card.key]
  const oldQty = before?.qty ?? 0
  const buy = mergeBuy(before?.buy ?? null, oldQty, p.paid, p.qty)
  for (let i = 0; i < p.qty; i++) addCard(card, price, undefined, { lang: p.lang })
  setBuy(card.key, buy)
  // Une carte déjà là garde sa date : celle de ses premiers exemplaires
  if (!before || oldQty === 0) setBought(card.key, p.at)
  if (getState().wish?.[card.key]) toggleWish(card, price)
}
