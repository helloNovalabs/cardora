import { GAME_COUNT } from '../lib/gameCount'
import { getAppLang, t as tr, useAppLang } from '../lib/i18n'
import { enterAsGuest } from '../lib/gateState'
import { AppLangPicker } from './AppLang'
import { Brand } from './Brand'
import { CardFlow } from './CardFlow'
import { NewYearOpening } from './NewYear'
import { Socials } from './Socials'
import '../gate.css'

/**
 * L'écran d'entrée de l'appli au téléphone : des cartes de plusieurs jeux
 * qu'on fait glisser, ce que fait l'appli en une phrase, puis Créer un compte ou Connexion, la visite, l'essai sans compte, la confidentialité et les réseaux.
 * Il se charge seul, avant le reste de l'appli : rien de lourd ne doit être importé ici.
 */
export function Gate({ go }: { go: (to: string) => void }) {
  useAppLang()
  const guest = () => { enterAsGuest(); go('/') }
  return (
    <div className="gate" role="dialog" aria-modal="true" aria-label="Cardora">
      <header className="gate-top"><Brand /><Socials /><AppLangPicker compact /></header>
      <CardFlow />
      <div className="gate-bottom">
        <h1>{tr('Tes cartes, et leur prix chaque jour')}</h1>
        <p>{tr('Scanne-les, suis leur valeur, complète tes classeurs. {n} jeux.', { n: GAME_COUNT[getAppLang()] })}</p>
        <div className="gate-btns">
          <button type="button" className="gate-btn gate-go" onClick={() => go('/compte?creer=1')}>{tr('Créer mon compte gratuit')}</button>
          <button type="button" className="gate-btn" onClick={() => go('/compte')}>{tr('Connexion')}</button>
        </div>
        <div className="gate-end">
          <button type="button" onClick={() => go('/decouvrir')}>{tr('Découvrir')}</button>
          <button type="button" onClick={guest}>{tr('Essayer sans compte')}</button>
          <button type="button" onClick={() => go('/confidentialite')}>{tr('Confidentialité')}</button>
        </div>
      </div>
      <NewYearOpening go={go} />
    </div>
  )
}
