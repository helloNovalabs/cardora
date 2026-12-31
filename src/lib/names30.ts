/** Les produits du 30ᵉ Anniversaire : leurs noms français officiels. */
const P = '30ᵉ Anniversaire'
const MINI: Record<string, string> = {
  Greninja: 'Amphinobi et Muciole', Zapdos: 'Électhor et Zorua de Hisui', Lapras: 'Lokhlass et Baudrive', Espeon: 'Mentali et Miaouss', Mew: 'Mew et Noadkoko d’Alola',
  Mewtwo: 'Mewtwo et Baggiguane', Umbreon: 'Noctali et Miaouss d’Alola', Moltres: 'Sulfura et Artikodin', 'Day Pikachu': 'Pikachu de jour', 'Night Pikachu': 'Pikachu de nuit',
}
const NAMES: [RegExp, string][] = [
  [/^Classic Collection Pack$/, `Booster Collection Classique ${P}`], [/^Knock Out Collection$/, `Collection K.O. ${P}`], [/^2-Pack Blister$/, `Duopack ${P} – Évoli`],
  [/^Poster Collection$/, `Collection poster ${P} – Sulfura, Artikodin et Électhor`],
  [/^Tech Sticker Collection \[Lucario\]$/, `Collection autocollant réajustable ${P} – Lucario`], [/^Tech Sticker Collection \[Alolan Exeggutor\]$/, `Collection autocollant réajustable ${P} – Noadkoko d’Alola`],
  [/^Greninja ex Box$/, `Coffret ${P} – Amphinobi-ex`], [/^Sylveon ex Box$/, `Coffret ${P} – Nymphali-ex`],
  [/^ex Tin \[Greninja ex\]/, `Boîte ${P} – Amphinobi-ex`], [/^ex Tin \[Sylveon ex\]/, `Boîte ${P} – Nymphali-ex`],
  [/^Ultra-Premium Collection \[Day\]$/, `Collection Ultra-Premium ${P} – Journée`], [/^Ultra-Premium Collection \[Night\]$/, `Collection Ultra-Premium ${P} – Soirée`],
]
export function name30(en: string): string | undefined {
  const m = en.match(/^30th Celebration (.+)$/)
  if (!m) return undefined
  const mini = m[1].match(/^Mini Tin \[(.+)\]$/)
  if (mini) return MINI[mini[1]] && `Mini-boîte ${P} – ${MINI[mini[1]]}`
  return NAMES.find(([re]) => re.test(m[1]))?.[1]
}
