/** « OP18: The Dominance of God » → le code (OP18) et le nom (The Dominance of God), pour l'écrire en grand sur la tuile. */
export function splitCode(name: string, code?: string): { code?: string; name: string } {
  const m = name.match(/^([A-Z]{1,5}-?\d{0,3}[A-Z]{0,3}(?:-[A-Z]{1,4}\d{1,3})?)\s*:\s*(.+)$/)
  if (m && /\d/.test(m[1])) return { code: m[1], name: m[2] }
  // « OP18 RE », « BT-23_PR » : la même extension en cartes d'avant-première, son nom le dit déjà
  const c = code?.trim().replace(/[_ ][A-Z]{1,3}$/, '')
  // « PR » (promo) est partagé par plusieurs séries : leur nom les distingue mieux
  return { code: c && c !== 'PR' && c.length <= 9 && /^[A-Z0-9-]+$/i.test(c) && !/^\d{4,}$/.test(c) ? c.toUpperCase() : undefined, name }
}
