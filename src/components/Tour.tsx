import { t } from '../lib/i18n'
import '../tour.css'

/**
 * Le tour de l'appli sur la page d'entrée : une rangée de captures de l'appli (public/tour),
 * qu'on fait défiler de côté, avec un titre et une phrase sous chacune. Pas de cadre de téléphone.
 */
interface Step {
  shot: string
  title: string
  text: string
}

const STEPS: Step[] = [
  {
    shot: 'home', title: 'La valeur de ta collection',
    text: 'Le total de tes cartes, jeu par jeu, et ce qui a bougé depuis ta dernière visite.',
  },
  {
    shot: 'rayons', title: 'Les extensions de ton jeu',
    text: 'Pokémon par série, Lorcana par chapitre, Yu-Gi-Oh! par type de produit. Tu peux aussi chercher un nom ou un code.',
  },
  {
    shot: 'classeur', title: 'Les cartes qui te manquent',
    text: 'Coche les cartes que tu as. Cardora calcule ce qu’il te faut pour finir l’extension, en commençant par les moins chères.',
  },
  {
    shot: 'carte', title: 'Le prix d’une carte',
    text: 'Relevé chaque jour sur Cardmarket ou TCGplayer, avec la tendance sur 30 jours.',
  },
  {
    shot: 'ajouter', title: 'Ajouter une carte',
    text: 'Avec l’appareil photo, même pour une carte japonaise. Sinon tape son nom, ou importe le fichier d’une autre appli.',
  },
  {
    shot: 'investir', title: 'Ce que tu as payé',
    text: 'Note tes prix d’achat, cartes et scellé, pour voir ce que tu as gagné ou perdu.',
  },
  {
    shot: 'stats', title: 'Tes statistiques',
    text: 'Tes doubles, tes cartes gradées, et ton avancée dans chaque classeur.',
  },
]

export function Tour() {
  return (
    <section className="tr" id="appli" aria-labelledby="tr-h">
      <div className="tr-head">
        <h2 id="tr-h">{t('L’appli en images')}</h2>
      </div>
      <ol className="tr-strip">
        {STEPS.map(s => (
          <li key={s.shot} className="tr-shot">
            <img src={`/tour/${s.shot}.jpg`} alt="" loading="lazy" draggable={false} />
            <h3>{t(s.title)}</h3>
            <p>{t(s.text)}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}
