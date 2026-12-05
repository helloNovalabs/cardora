/** Date de sortie d'un groupe TCGCSV. Les vrais jours sont à minuit (« 2025-01-17T00:00:00 ») ;
 *  pour les vieux groupes, TCGCSV met l'heure du jour (« …T20:00:05.4048602Z ») : on la tient pour inconnue. */
export function groupDate(publishedOn: string): string | undefined {
  return /^\d{4}-\d{2}-\d{2}T00:00:00$/.test(publishedOn) ? publishedOn.slice(0, 10) : undefined
}
