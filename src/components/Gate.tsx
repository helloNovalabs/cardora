import { t as tr, useAppLang } from '../lib/i18n'
import { enterAsGuest } from '../lib/gateState'
import { AppLangPicker } from './AppLang'
import { Brand } from './Brand'
import { CardFlow } from './CardFlow'
import { Socials } from './Socials'
import '../gate.css'

/**
 * L'écran d'entrée de l'appli au téléphone : un booster qu'on déchire du doigt (ou qui s'ouvre tout seul), des cartes
 * de plusieurs jeux qu'on fait glisser, puis Créer un compte ou Connexion, la visite, l'essai sans compte et les réseaux.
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
        <p>{tr('Pokémon, One Piece, Magic, Yu‑Gi‑Oh! et bien d’autres jeux.')}</p>
        <div className="gate-btns">
          <button type="button" className="gate-btn gate-go" onClick={() => go('/compte?creer=1')}>{tr('Créer un compte')}</button>
          <button type="button" className="gate-btn" onClick={() => go('/compte')}>{tr('Connexion')}</button>
        </div>
        <div className="gate-end">
          <button type="button" onClick={() => go('/decouvrir')}>{tr('Découvrir l’appli')}</button>
          <button type="button" onClick={guest}>{tr('Essayer sans compte')}</button>
        </div>
      </div>
    </div>
  )
}
