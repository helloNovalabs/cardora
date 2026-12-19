/** Pays proposés à l'inscription (les plus courants pour une appli en français, puis les grands marchés de cartes). */
export const COUNTRIES: [code: string, name: string][] = [
  ['FR', 'France'], ['BE', 'Belgique'], ['CH', 'Suisse'], ['LU', 'Luxembourg'], ['MC', 'Monaco'], ['CA', 'Canada'],
  ['DE', 'Allemagne'], ['ES', 'Espagne'], ['IT', 'Italie'], ['PT', 'Portugal'], ['NL', 'Pays-Bas'], ['GB', 'Royaume-Uni'],
  ['US', 'États-Unis'], ['JP', 'Japon'], ['MA', 'Maroc'], ['DZ', 'Algérie'], ['TN', 'Tunisie'], ['SN', 'Sénégal'], ['CI', 'Côte d’Ivoire'],
  ['ZZ', 'Autre pays'],
]
export const countryName = (c?: string) => COUNTRIES.find(x => x[0] === c)?.[1]
