import { useEffect } from 'react'
import { t, useAppLang } from './i18n'

/** Le nom de chaque page dans l'onglet du navigateur et chez Google. L'adresse la plus longue gagne ; le texte français sert de clé de traduction. */
const NAMES: Record<string, string> = {
  '/jeux': 'Catalogue', '/carte': 'Carte', '/produit': 'Produit', '/produits': 'Produits', '/chercher': 'Chercher', '/ajouter': 'Ajouter une carte',
  '/classeurs': 'Mes classeurs', '/collection': 'Toutes mes cartes', '/collection/scelle': 'Mon scellé',
  '/investir': 'Mon portefeuille', '/investir/positions': 'Mes objets', '/investir/scelle': 'Mon scellé', '/investir/journal': 'Achats et ventes',
  '/envies': 'Mes envies', '/stats': 'Statistiques', '/boutique': 'Marché', '/boutique/accessoires': 'Sleeves et accessoires', '/boutique/rayons': 'La boutique',
  '/compte': 'Mon compte', '/nouveautes': 'Nouveautés', '/echange': 'Échange', '/vitrine': 'Ma vitrine', '/amis': 'Mes amis',
  '/sorties': 'Prochaines sorties', '/formules': 'Les formules', '/confidentialite': 'Confidentialité', '/conditions': 'Conditions d’utilisation',
}
/** L'accueil : le même titre que dans index.html. */
export const HOME_TITLE = 'Cardora : tes cartes, et leur prix chaque jour'
const KEYS = Object.keys(NAMES).sort((a, b) => b.length - a.length)

/** Le nom d'une page d'après son adresse ; rien si elle n'existe pas. */
export const pageName = (path: string) => NAMES[KEYS.find(k => path === k || path.startsWith(k + '/')) ?? '']
export const fullTitle = (name?: string | null) => (name ? `${name} | Cardora` : t(HOME_TITLE))

/** Une page qui connaît mieux son nom (une carte, une extension) passe avant le nom tiré de l'adresse. */
let base = '', own = ''
const write = () => { const s = own || base; if (s) document.title = s }

/** Posé une seule fois, dans App : le nom de la page ouverte. */
export function usePageTitle(path: string) {
  const lang = useAppLang()
  useEffect(() => { const n = pageName(path); base = fullTitle(n && t(n)); write() }, [path, lang])
}
/** Dans une page : son vrai nom, dès qu'il est connu. `whole` : le titre est déjà complet. */
export function useTitle(name?: string | null, whole = false) {
  useEffect(() => {
    if (!name) return
    own = whole ? name : fullTitle(name); write()
    return () => { own = ''; write() }
  }, [name, whole])
}
