import { Link } from 'react-router-dom'
import { t as tr } from '../lib/i18n'

/** Qui s'occupe de Cardora et où lui écrire : si l'adresse change, la changer ici. */
const OWNER = 'BRILVA Labs'
const CONTACT = 'contact@brilva.fr'
/** À changer quand le texte change. */
const UPDATED = '1er janvier 2027'

/**
 * Confidentialité : seulement ce que le code fait vraiment.
 * Une nouvelle donnée gardée (supabase/*.sql, store.ts, sync.ts) ou un nouveau service (api/*.ts) : le dire ici aussi.
 */
export default function Privacy() {
  return (
    <div className="stack fade-in cf">
      <header>
        <h1>{tr('Confidentialité')}</h1>
        <p className="muted">{tr('Ce que Cardora garde sur toi, qui peut le voir et comment tout effacer.')}</p>
        <p className="small muted">{tr('Mis à jour le {d}', { d: tr(UPDATED) })}</p>
      </header>

      <section className="box cf-short">
        <h2>{tr('En bref')}</h2>
        <ul>
          <li>{tr('Cardora n’affiche pas de publicité et n’a aucun outil qui te suit.')}</li>
          <li>{tr('Tu peux l’utiliser sans compte : tes cartes restent alors sur ton appareil.')}</li>
          <li>{tr('Tes amis voient tes cartes seulement si tu le veux bien.')}</li>
          <li>{tr('Tu peux supprimer ton compte toi-même, tout de suite.')}</li>
        </ul>
      </section>

      {(OWNER || CONTACT) && <section>
        <h2>{tr('Qui s’occupe de tes données')}</h2>
        {OWNER && <p>{tr('Cardora est géré par {n}, responsable de tes données.', { n: OWNER })}</p>}
        {CONTACT && <p>{tr('Pour toute question, écris à')} <a className="link" href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p>}
      </section>}

      <section>
        <h2>{tr('Ce qui est gardé, et pourquoi')}</h2>
        <dl className="cf-list">
          <div><dt>{tr('Ton adresse e-mail')}</dt><dd>{tr('Pour te connecter : on t’envoie un code, il n’y a pas de mot de passe. Elle sert aussi aux alertes de prix si tu les demandes.')}</dd></div>
          <div><dt>{tr('Ton profil')}</dt><dd>{tr('Prénom, nom, pays, les jeux que tu collectionnes, la carte choisie comme image et la version des conditions que tu as acceptée. Le pseudo est facultatif, sauf pour avoir des amis.')}</dd></div>
          <div><dt>{tr('Ta collection')}</dt><dd>{tr('Tes cartes, leur état et leur note, tes produits scellés, tes classeurs, tes envies et tes prix visés, ce que tu as payé, tes ventes, ton budget et la valeur de ta collection jour après jour. C’est ce qui te permet de la retrouver sur tous tes appareils.')}</dd></div>
          <div><dt>{tr('Ta photo de profil')}</dt><dd>{tr('Seulement si tu en mets une. Elle est recadrée sur ton appareil, et seul le petit carré est envoyé.')}</dd></div>
          <div><dt>{tr('Ta bannière et l’image de tes groupes')}</dt><dd>{tr('Seulement si tu en choisis une. Une photo de ta galerie est recadrée sur ton appareil, et seule la partie gardée est envoyée. Tes amis et les membres de tes groupes la voient.')}</dd></div>
          <div><dt>{tr('Tes amis et tes échanges')}</dt><dd>{tr('Tes demandes d’ami, tes amis, tes groupes, les échanges proposés et leur réponse, les personnes que tu as bloquées ou signalées.')}</dd></div>
          <div><dt>{tr('Tes messages')}</dt><dd>{tr('Ce que tu écris à tes amis et dans tes groupes, les cartes envoyées, tes réactions et jusqu’où tu as lu. Ils sont gardés pour que vous les retrouviez, pas pour de la publicité.')}</dd></div>
          <div><dt>{tr('Tes appels')}</dt><dd>{tr('L’heure et la durée, affichées dans la discussion. Le son et l’image vont d’un appareil à l’autre : Cardora ne les reçoit pas et ne les enregistre pas.')}</dd></div>
          <div><dt>{tr('Des compteurs')}</dt><dd>{tr('Le nombre de demandes faites à l’IA chaque jour, pour appliquer la limite, et les alertes déjà envoyées, pour ne pas te les renvoyer.')}</dd></div>
          <div><dt>{tr('Les pannes de l’appli')}</dt><dd>{tr('Quand une page plante, Cardora note le message technique, l’endroit du code, la partie du site, le genre d’appareil et la langue, pour réparer. Ni ton compte, ni ton adresse IP, ni tes cartes n’y sont écrits. Effacé au bout de 90 jours.')}</dd></div>
          <div><dt>{tr('Tes derniers scans')}</dt><dd>{tr('Les 60 dernières cartes et produits reconnus, pour les enregistrer plus tard. Les photos prises pour scanner ne sont pas gardées par Cardora.')}</dd></div>
          <div><dt>{tr('Le parrainage')}</dt><dd>{tr('Qui a invité qui, et les scans bonus qui restent à chacun, pour donner le cadeau une seule fois.')}</dd></div>
        </dl>
        <p>{tr('Ces données servent à faire marcher Cardora. La photo, les amis et les e-mails d’alerte dépendent de ton choix : tu peux revenir dessus quand tu veux.')}</p>
      </section>

      <section>
        <h2>{tr('Sur ton appareil')}</h2>
        <p>{tr('Ton navigateur garde une copie de ta collection, tes réglages, ta connexion, tes brouillons d’échange et des prix déjà chargés, pour que l’appli s’ouvre vite. Il garde aussi ta photo de profil tant que tu es connecté.')}</p>
        <p>{tr('Quand tu te déconnectes, tes cartes restent sur l’appareil. Pense-y si tu le partages avec quelqu’un.')}</p>
      </section>

      <section>
        <h2>{tr('Qui peut voir quoi')}</h2>
        <dl className="cf-list">
          <div><dt>{tr('Tes amis')}</dt><dd>{tr('Ton pseudo et ta photo. Si tu laisses la case cochée dans Mes amis, ils voient aussi tes cartes, leur nombre, leur version (Normale, Reverse…), leur langue, où tu en es dans chaque extension, leur note, leur prix du marché, le jour où tu les as ajoutées et tes envies. La page d’un ami ne montre jamais ton nom, ton e-mail, ce que tu as payé, tes ventes ni ton budget.')}</dd></div>
          <div><dt>{tr('Les membres de tes groupes')}</dt><dd>{tr('La même chose que tes amis, même si vous n’êtes pas amis, et ta place dans le classement d’une extension. Si tu caches tes cartes, tu n’es pas classé. Ils voient aussi tes échanges acceptés avec un membre, avec les prix notés, sauf si l’un de vous a décoché la case dans le groupe.')} {tr('Toute personne connectée qui a le lien du groupe voit son nom, son image et le nombre de membres, et peut le rejoindre. Celui qui gère le groupe peut changer ce lien.')}</dd></div>
          <div><dt>{tr('Un ami que tu appelles, ou qui t’appelle')}</dt><dd>{tr('Vos appareils se connectent directement : quand un appel est lancé ou décroché, l’autre appareil reçoit ton adresse IP. N’appelle que des personnes que tu connais.')}</dd></div>
          <div><dt>{tr('Ceux qui lisent tes messages')}</dt><dd>{tr('La personne ou les membres du groupe à qui tu écris. Dans une discussion à deux, l’autre voit aussi quand tu as lu. Les messages ne sont pas chiffrés de bout en bout : la personne qui gère Cardora peut lire un message signalé.')}</dd></div>
          <div><dt>{tr('Quelqu’un à qui tu demandes d’être ami')}</dt><dd>{tr('Ton pseudo et ta photo, pour savoir qui demande.')}</dd></div>
          <div><dt>{tr('Quelqu’un qui a ton pseudo ou ton lien d’invitation')}</dt><dd>{tr('Il peut t’envoyer une demande et voir ton pseudo. Il ne voit ni ta photo ni tes cartes tant que tu n’as pas accepté.')}</dd></div>
          <div><dt>{tr('Quelqu’un à qui tu envoies un échange ou ta vitrine')}</dt><dd>{tr('Ce que tu y as mis, avec les prix montrés. Toute personne qui a le lien peut l’ouvrir.')}</dd></div>
          <div><dt>{tr('La personne qui gère Cardora')}</dt><dd>{tr('Elle a accès à la base, pour réparer un problème ou regarder un signalement.')}</dd></div>
        </dl>
      </section>

      <section>
        <h2>{tr('Les services utilisés')}</h2>
        <dl className="cf-list">
          <div><dt>Supabase</dt><dd>{tr('Garde les comptes et les données de cette page.')}</dd></div>
          <div><dt>Vercel</dt><dd>{tr('Héberge le site. Tes photos à analyser passent par son serveur sans y être enregistrées par Cardora.')}</dd></div>
          <div><dt>Stripe</dt><dd>{tr('Seulement si tu t’abonnes à Cardora Pro : il reçoit ton e-mail et ta carte bancaire, et gère les paiements. Cardora garde ton numéro de client et la date de fin, jamais ta carte bancaire.')}</dd></div>
          <div><dt>Cloudflare</dt><dd>{tr('Aide deux appareils à se trouver au début d’un appel : il voit ton adresse IP, jamais le son ni l’image.')}</dd></div>
          <div><dt>Brevo</dt><dd>{tr('Envoie les codes de connexion et les alertes : il reçoit ton adresse e-mail et le contenu du message. Quand quelqu’un signale un message, il transporte aussi ce message et les deux pseudos jusqu’à la personne qui gère Cardora.')}</dd></div>
          <div><dt>Google Gemini</dt><dd>{tr('L’IA qui lit une photo de carte, une page de classeur ou une capture d’annonces quand tu le demandes. Si tu lui poses une question sur ta collection, elle reçoit ta question et un résumé : tes classeurs, tes cartes les plus chères, tes doubles, tes envies et ton budget. Cardora ne lui envoie ni ton nom ni ton e-mail. Évite les photos où l’on voit une personne ou une adresse.')} <a className="link" href="https://ai.google.dev/gemini-api/terms" target="_blank" rel="noreferrer">{tr('Lire les règles de Google')}</a></dd></div>
          <div><dt>{tr('Les sites de cartes, de prix et de logos')}</dt><dd>{tr('Les images et certains prix viennent directement de sites comme TCGdex, TCGplayer, Scryfall, YGOPRODeck, LastSticker, Pokémon, Wikimedia ou Google. Comme tout site que tu ouvres, ils voient ton adresse IP et ce que ton navigateur leur demande.')}</dd></div>
        </dl>
        <p>{tr('Chaque service garde aussi des journaux techniques selon ses propres règles. Certains sont américains : tes données peuvent être traitées hors d’Europe.')}</p>
      </section>

      <section>
        <h2>{tr('Combien de temps')}</h2>
        <ul>
          <li>{tr('Ton compte, ta collection, ta photo et tes amis : jusqu’à ce que tu les effaces ou que tu supprimes ton compte. Un compte qui ne sert plus n’est pas supprimé tout seul.')}</li>
          <li>{tr('Tes échanges avec un ami : jusqu’à ce que l’un de vous retire l’autre ou supprime son compte.')}</li>
          <li>{tr('Tes messages : un an au plus. Ils partent plus tôt si tu les effaces, si l’un de vous retire l’autre de ses amis ou supprime son compte. Un message signalé est gardé en copie le temps de le vérifier.')}</li>
          <li>{tr('Les photos envoyées à l’IA : Cardora ne les garde pas.')}</li>
        </ul>
      </section>

      <section>
        <h2>{tr('Supprimer ton compte')}</h2>
        <p>{tr('Va dans Mon profil, tout en bas, et touche « Supprimer mon compte ». Ton profil, ta collection en ligne, ta photo, tes amis et tes échanges sont effacés de la base de Cardora tout de suite, et on ne peut pas les récupérer.')}</p>
        <p>{tr('Coche la case proposée pour effacer aussi les cartes gardées sur l’appareil. Les autres réglages s’effacent en vidant les données du site dans ton navigateur.')}</p>
        <div><Link to="/compte" className="btn">{tr('Aller dans Mon profil')}</Link></div>
      </section>

      <section>
        <h2>{tr('Tes droits')}</h2>
        <p>{tr('Dans Mon profil, tu peux corriger tes informations, télécharger ta collection et couper les alertes. Dans Mes amis, tu peux cacher tes cartes, retirer ou bloquer quelqu’un.')}</p>
        <p>{tr('Tu as aussi le droit de demander une copie de tes données, leur correction ou leur effacement, et de t’opposer à leur utilisation. Si la réponse ne te convient pas, tu peux écrire à la CNIL :')} <a className="link" href="https://www.cnil.fr/fr/plaintes" target="_blank" rel="noreferrer">cnil.fr</a>.</p>
      </section>
    </div>
  )
}
