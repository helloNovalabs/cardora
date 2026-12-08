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
    shot: 'home', title: 'Tu ouvres l’appli, tu sais où t’en es',
    text: 'La valeur de toutes tes cartes, ta plus chère, et ce qui a bougé depuis ta dernière visite.',
  },
  {
    shot: 'rayons', title: 'Chaque jeu rangé comme en boutique',
    text: 'Pokémon par série, Yu-Gi-Oh! en boosters, decks de structure et boîtes métal, Lorcana par chapitre. Tu retrouves une extension en deux secondes, par son nom ou son code.',
  },
  {
    shot: 'classeur', title: 'Tu coches ce que t’as, il te dit ce qui manque',
    text: 'Ouvre une extension et coche tes cartes. Cardora calcule combien il te faut pour la finir, et te montre les cartes les moins chères pour avancer.',
  },
  {
    shot: 'carte', title: 'Le prix d’une carte, au jour le jour',
    text: 'Relevé chaque jour sur Cardmarket ou TCGplayer, avec la tendance sur 30 jours. Pratique avant d’acheter, ou avant un échange avec un pote.',
  },
  {
    shot: 'ajouter', title: 'Ajouter une carte prend trois secondes',
    text: 'Tu vises la carte avec l’appareil photo et Cardora la reconnaît, même en japonais. Sinon tu tapes son nom, ou tu importes ton ancien fichier.',
  },
  {
    shot: 'investir', title: 'Pour ceux qui achètent pour garder',
    text: 'Note ce que tu as payé, cartes et scellé. Tu vois ce que ça a pris sur une semaine, un mois ou un an.',
  },
  {
    shot: 'stats', title: 'Tes chiffres, sans tableur',
    text: 'Combien de cartes en tout, tes doubles, tes cartes gradées, et où tu en es dans chaque classeur.',
  },
]

export function Tour() {
  return (
    <section className="tr" id="appli" aria-labelledby="tr-h">
      <div className="tr-head">
        <h2 id="tr-h">{t('Un tour dans l’appli')}</h2>
        <p>{t('Des captures de Cardora, telles que tu les verras sur ton téléphone.')}</p>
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
