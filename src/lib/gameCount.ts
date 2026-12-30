import type { AppLang } from './i18n'

/**
 * Le nombre de jeux proposés dans chaque langue (en français : seulement ceux qui existent en français).
 * Écrit ici à part pour l'écran d'entrée, qui ne charge pas la liste des jeux. Le test gameCount.test.ts échoue si la liste change.
 * À changer aussi dans index.html (description et aperçu des liens partagés, en français).
 */
export const GAME_COUNT: Record<AppLang, number> = { fr: 24, en: 66, es: 66 }
