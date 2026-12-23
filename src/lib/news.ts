/** Les mises à jour de Cardora, la plus récente en premier. Ajouter une entrée en haut de la liste à chaque mise à jour. */
type Update = { id: string; date: string; parts: { title: string; items: string[] }[] }
export const UPDATES: Update[] = [
  {
    id: '2026-12-23-prix',
    date: '23 décembre 2026, le soir',
    parts: [{ title: 'Les prix européens pour One Piece, Lorcana et Riftbound', items: ['Avant, ces cartes avaient un prix américain converti en euros. Maintenant, plus de 10 000 cartes ont leur prix Cardmarket du jour.', 'La valeur de ta collection peut bouger une fois à cause de ce changement.'] }],
  },
  {
    id: '2026-12-23-calme',
    date: '23 décembre 2026, plus tard',
    parts: [
      { title: 'Des pages plus calmes', items: ['La page d’une carte va à l’essentiel sur téléphone : touche une ligne pour ouvrir le reste.', 'Tes classeurs ressemblent à de vrais classeurs, avec ta plus belle carte sur la couverture.'] },
      { title: 'Le scan reconnaît Magic et Yu-Gi-Oh!', items: ['Il rate aussi moins de cartes dans les autres jeux. Si une carte existe dans plusieurs éditions, choisis la tienne.'] },
    ],
  },
  {
    id: '2026-12-23-scan',
    date: '23 décembre 2026',
    parts: [
      {
        title: 'Un scan plus rapide, qui s’enchaîne',
        items: [
          'Cardora reconnaît la carte à son image, sans attendre l’IA, dans dix jeux dont Pokémon, One Piece et Lorcana.',
          'La caméra ne s’arrête plus : passe tes cartes une par une, elles s’empilent en bas avec leur prix.',
          'Un seul bouton enregistre toute la pile. Touche une carte pour la corriger.',
        ],
      },
    ],
  },
  {
    id: '2026-12-22-bourse',
    date: '22 décembre 2026, tard le soir',
    parts: [
      {
        title: 'Investir, comme à la bourse',
        items: [
          'Glisse le doigt sur la courbe pour lire la valeur de chaque jour.',
          'Toutes tes cartes ont leur cote : trie par valeur, par hausse ou par baisse.',
        ],
      },
      { title: 'Tes amis en images', items: ['Touche un visage pour voir ses cartes, puis écris, appelle ou propose un échange.'] },
      { title: 'Mon profil plus clair', items: ['Tes derniers ajouts, tes jeux en images et des réglages mieux rangés.'] },
    ],
  },
  {
    id: '2026-12-22-discussions',
    date: '22 décembre 2026, la nuit',
    parts: [
      {
        title: 'Discute avec tes amis, et appelle-les',
        items: [
          'Écris à un ami ou à tout un groupe, montre une de tes cartes, réagis à un message.',
          'Appelle un ami, avec ou sans vidéo, pour lui montrer une carte en vrai. Il doit avoir Cardora ouvert.',
        ],
      },
      {
        title: 'Les prochaines sorties en grand',
        items: [
          'Touche une extension pour voir ses produits, ses cartes déjà révélées et le temps qui reste.',
          'Marque celles que tu attends, mets la date dans ton agenda ou envoie la sortie à un ami.',
        ],
      },
      {
        title: 'Presque toutes les cartes ont leur image',
        items: [
          'Plus de 2 500 cartes ont retrouvé leur photo, et plus de 3 000 sportifs ont leur portrait.',
          'Une carte pas encore dévoilée a maintenant sa fiche, avec sa date de sortie.',
        ],
      },
    ],
  },
  {
    id: '2026-12-22-scans',
    date: '22 décembre 2026, le soir',
    parts: [
      {
        title: 'Tout ce que tu scannes s’enregistre',
        items: [
          'Un booster, un display ou un coffret se scanne depuis Ajouter, et s’enregistre dans ton scellé avec sa quantité et le prix payé.',
          'Une carte scannée va dans ta collection ou dans tes envies, au choix.',
          'Mes scans garde les 60 derniers : si tu fermes la caméra trop vite, tu les retrouves dans Ajouter.',
        ],
      },
      {
        title: 'Invite un ami : 50 scans chacun',
        items: [
          'Ton ami crée son compte avec ton lien. Dès que vous êtes amis, vous recevez chacun 50 scans, jusqu’à 10 amis.',
          'Ils servent après tes 30 scans du jour, et n’ont pas de date limite.',
        ],
      },
      {
        title: 'Des groupes plus simples à créer',
        items: [
          'Choisis le nom, une image parmi tes cartes et les amis à inviter, sur un seul écran.',
          'Envoie le lien du groupe : la personne le rejoint directement, même si elle n’avait pas de compte.',
        ],
      },
    ],
  },
  {
    id: '2026-12-22',
    date: '22 décembre 2026',
    parts: [
      {
        title: 'Des groupes d’amis',
        items: [
          'Dans Amis, crée un groupe et invite tes amis. Vous voyez qui a la carte que tu cherches et qui veut les tiennes.',
          'Touche une carte du groupe : elle se pose sur la balance, avec la bonne personne.',
          'Les échanges acceptés entre membres s’affichent dans le groupe. Tu peux cacher les tiens.',
        ],
      },
      {
        title: 'Presque toutes les cartes ont leur image',
        items: [
          '7 760 cartes à jouer de plus ont une image : rééditions, versions tamponnées et extensions Pokémon chinoises.',
          'Dans le sport, 21 380 cartes sans photo montrent maintenant le joueur, pris sur une autre de ses cartes.',
        ],
      },
    ],
  },
  {
    id: '2026-12-21-amis',
    date: '21 décembre 2026, tard le soir',
    parts: [
      {
        title: 'Tes amis sur Cardora',
        items: [
          'Ajoute un ami avec son pseudo ou en lui envoyant ton lien. Vous voyez alors les cartes et les envies l’un de l’autre.',
          'Sur la page d’un ami : ses cartes que tu veux, et les tiennes qui l’intéressent.',
          'Envoie-lui un échange : il peut l’accepter, le refuser ou te répondre avec d’autres cartes.',
          'Ce que tu as payé, tes ventes et ton budget restent toujours privés. Tu peux aussi cacher tes cartes.',
        ],
      },
      {
        title: 'Tes données expliquées',
        items: ['Une page Confidentialité dit ce que Cardora garde, qui peut le voir et comment supprimer ton compte. Elle est dans Mon profil.'],
      },
      {
        title: 'Une vraie photo de profil',
        items: ['Dans Mon profil, touche le rond : choisis une photo, place-la et zoome. Tu peux aussi garder une de tes cartes.'],
      },
      {
        title: 'Plus de cartes vides dans le sport',
        items: [
          'Quand la photo d’une carte n’existe pas encore, tu vois la boîte de sa collection, le logo du sport, son numéro et son nom.',
          'Les vraies couleurs des équipes de NFL, de MLB, de NBA et de NHL.',
        ],
      },
    ],
  },
  {
    id: '2026-12-21-nuit',
    date: '21 décembre 2026, la nuit',
    parts: [
      {
        title: 'Tous les sports',
        items: [
          '13 sports de plus : basket, rugby, cyclisme, tennis, football américain, hockey, moto, catch, Jeux olympiques, fléchettes, golf, baseball et voile.',
          'En français, tu vois d’abord les collections françaises et européennes. En anglais, les cartes américaines. Un bouton passe des unes aux autres.',
          'De vraies photos pour une grande partie des cartes. Quand une photo manque, la carte est dessinée.',
        ],
      },
      {
        title: 'Montre et échange tes cartes',
        items: [
          'Échange : pose les cartes de chacun sur la balance, elle penche du côté le plus cher. Cardora propose l’argent ou la carte qui remet tout à égalité.',
          'Envoie l’échange avec un lien : l’autre le voit de son côté et peut te répondre, sans compte.',
          'Ma vitrine : 9 cartes de ton choix sur une page à envoyer, ou en image.',
        ],
      },
      {
        title: 'Une grande boutique',
        items: [
          'Marché : une page pour tous les coffrets, avec les rayons, les prix et la recherche.',
          'Les vrais logos des sites de vente, en couleurs. Touche un logo pour ouvrir le site.',
          'Prochaines sorties : la prochaine extension en grand avec les jours à attendre, puis les suivantes.',
          'Mon profil : une page neuve, avec la carte de ton choix comme photo.',
        ],
      },
    ],
  },
  {
    id: '2026-12-21-soir',
    date: '21 décembre 2026, le soir',
    parts: [
      {
        title: 'Une appli plus claire et plus vivante',
        items: [
          'Les grands blocs noirs ont disparu : chaque page prend les couleurs de tes propres cartes.',
          'Accueil : tes 7 plus belles cartes sont en éventail. Glisse dessus, la carte choisie se lève et donne son prix.',
          'Tes classeurs ont une vraie couverture qui s’ouvre sur tes pochettes.',
          'Catalogue : l’illustration de chaque jeu est nette, avec son logo au propre en dessous.',
          'Page d’une carte : la carte est posée sur ses propres couleurs, et la jauge de prix se lit d’un coup d’œil.',
        ],
      },
      {
        title: 'Les bonnes affaires et ton plan',
        items: [
          'Marché : donne une capture d’écran d’annonces (Leboncoin, Vinted, eBay), l’IA lit les prix, les compare au marché et range la liste, la meilleure affaire en premier.',
          'Avance dans tes classeurs : choisis un budget et vois jusqu’où tu peux aller, carte par carte.',
          'Pose une question à l’IA sur ta collection : elle répond avec tes vrais chiffres.',
        ],
      },
      {
        title: 'Des prix plus justes',
        items: [
          'Le prix affiché est celui d’une carte en bon état. Pour les cartes Pokémon anciennes, souvent vendues usées, Cardora fait la moyenne entre Cardmarket et TCGplayer.',
          'Une vente bizarre ne fausse plus le prix : Cardora garde le chiffre du milieu.',
          'Accueil : l’écart depuis ta dernière visite ne compte que tes cartes, sans les coffrets ajoutés.',
        ],
      },
      {
        title: 'Plus de français',
        items: [
          'Marché : 131 coffrets Pokémon vendus en France, avec leur emballage français et leur date de sortie.',
          'Environ 1 400 cartes Pokémon anciennes ont retrouvé leur photo française.',
          'One Piece : les noms officiels français, à partir de l’OP09. Les extensions d’avant ne sont jamais sorties en français.',
        ],
      },
    ],
  },
  {
    id: '2026-12-21',
    date: '21 décembre 2026',
    parts: [{ title: 'Tes classeurs comme en vrai', items: ['Pokémon : chaque extension a toutes ses cartes, comme sur Pokécardex. Les Galeries (Zénith Suprême, Tempête Argentée, Origine Perdue, Astres Radieux, Stars Étincelantes), les Coffres chromatiques (Destinées Radieuses, Destinées Occultes), les Collections Classiques et la Collection Zarbi sont à la suite de leur extension, avec leurs photos en français quand elles existent.', "Prix Pokémon : le prix d'une carte est la moyenne de trois chiffres Cardmarket (moyenne des ventes, moyenne 30 jours, tendance), plus juste qu'un seul chiffre.", 'Catalogue : les extensions One Piece et Lorcana ont leur vrai logo quand il existe (27 en One Piece, 15 en Lorcana, en français pour Lorcana), et Naruto Card Game a le sien.'] }],
  },
  {
    id: '2026-12-20',
    date: '20 décembre 2026',
    parts: [
      {
        title: 'Tes classeurs comme en vrai',
        items: [
          'Catalogue : 81 extensions en plus, celles qui manquaient en Lorcana (Illumineer’s Quest, promos, le prochain chapitre) et en Yu-Gi-Oh! (Speed Duel récents, éditions spéciales, promos), avec leurs cartes et leurs prix.',
          'Ajouter : la recherche à la main est dans un bloc noir comme sur le Marché, et le + pour ajouter une carte trouvée se voit mieux.',
          'Marché : la recherche, la langue et le choix du jeu sont réunis dans un bloc noir en haut de la page.',
          'Catalogue : un bloc noir en haut avec la valeur de ta collection et un raccourci vers chacun de tes jeux (cartes, classeurs, valeur).',
          'Ma collection : chaque onglet commence par un bloc noir avec la valeur, ce que tu as gagné et les chiffres utiles. Classeurs montre celui qui est le plus près d’être fini.',
          'L’accueil montre ta plus belle page : tes 9 cartes les plus chères, rangées dans leurs pochettes.',
          '« Ce qui bouge » compte en euros : tu vois ce que ta collection a vraiment gagné ou perdu en 30 jours.',
          'Positions compare ce que tu as payé et ce que ça vaut aujourd’hui. Touche une ligne pour noter ton prix d’achat.',
          'Mon compte : ta fiche reste à gauche (valeur, cartes, classeurs, envies, raccourcis), tes infos et tes réglages à droite.',
          'Connexion : les cartes en éventail sur téléphone, les logos des jeux et ce que ton compte garde pour toi.',
          'Portefeuille : une courbe en noir et blanc, le bilan en un coup d’œil, puis tes placements, ce qui bouge, la répartition et « Si je vends tout » rangés en onglets.',
          'Scellé : chaque produit a sa photo et son prix du jour, et les prix notés à la main depuis plus d’un mois sont signalés.',
          'Achats et ventes montre ton année mois par mois : touche un mois pour voir ses mouvements, et note une vente sans quitter la page.',
          'L’écran de connexion s’ouvre sur une page de classeur, et un bouton ouvre ta boîte mail pour prendre le code.',
          'Chaque classeur s’ouvre sur une page de 9 pochettes, avec le logo de l’extension et ce qu’il te manque.',
          'La page d’un jeu montre tes classeurs en cours et va droit à la série que tu cherches.',
          'Tes envies sont en grandes cartes, avec une barre qui se remplit quand le prix approche de ta cible.',
        ],
      },
      {
        title: 'Le master set en grandes cartes',
        items: [
          'Les cartes s’affichent en grand, avec leur rareté et une ligne par version. Le + ajoute un double.',
          'Cherche une carte, trie par prix, garde une seule rareté ou passe en liste.',
        ],
      },
      {
        title: 'Le Marché devient une boutique',
        items: [
          'Cherche une carte, un booster, un display ou un coffret : « Où l’acheter » ouvre jusqu’à 11 sites avec la recherche déjà faite.',
          'Les articles ont leur nom français.',
        ],
      },
      {
        title: 'Chaque extension a son logo',
        items: ['Les vrais logos des dernières extensions Pokémon. Dans les autres jeux, le code de l’extension est écrit en grand.'],
      },
      {
        title: 'Faut-il faire grader ta carte ?',
        items: ['Note son état dans l’onglet Gradation : Cardora estime sa note et ce qu’il te reste, société par société.'],
      },
      {
        title: 'Magic et Lorcana en français',
        items: ['Dans le Catalogue, les cartes ont leur nom et leur photo en français quand ils existent.'],
      },
    ],
  },
  {
    id: '2026-12-14',
    date: '14 décembre 2026',
    parts: [
      {
        title: 'Scanner une page de classeur',
        items: [
          'Prends en photo une page entière : Cardora reconnaît jusqu’à 9 cartes d’un coup. Tu corriges si besoin, puis tu touches « Tout ajouter ».',
          'Une page compte pour un seul scan sur tes 30 par jour.',
        ],
      },
      {
        title: 'Le master set Pokémon',
        items: [
          'Dans une extension Pokémon, touche « Master set » : chaque carte montre ses versions à cocher (Normale, Holo, Reverse, Reverse Pokéball, Reverse Masterball…).',
          'Tu vois combien de versions tu as, ce qu’elles valent et combien il reste à payer, en tout et version par version.',
        ],
      },
      {
        title: 'Pokémon en trois catalogues',
        items: ['International, Japon et Chine, avec les extensions rangées par bloc et le nombre de cartes secrètes.'],
      },
    ],
  },
  {
    id: '2026-12-12',
    date: '12 décembre 2026',
    parts: [
      {
        title: 'Chaque exemplaire compte',
        items: [
          'Onglet « Ma carte » : la liste de tes exemplaires, chacun avec sa version (Normale, Reverse, Reverse Pokéball, Reverse Masterball…), sa langue et son état.',
          '« Ajouter un exemplaire » : tu choisis la version, la langue (FR, EN, JP en premier) et l’état.',
          'La version se voit dans la liste de tes cartes et un « R » sur la case du classeur.',
          'L’import de fichier lit la colonne version (Reverse Holofoil, Holo, 1st Edition…).',
        ],
      },
      {
        title: 'Le badge « Scannée »',
        items: [
          'Une carte ajoutée en la scannant reçoit le badge « Scannée » : sur sa page, dans tes cartes et dans le classeur.',
          'La page Ajouter commence par le scan ; la recherche à la main est en dessous.',
        ],
      },
      {
        title: 'Gradation',
        items: ['Choisis une note (PSA 10…) : ses ventes eBay et sa valeur s’affichent toutes seules quand elles sont connues.'],
      },
    ],
  },
  {
    id: '2026-12-11',
    date: '11 décembre 2026',
    parts: [
      {
        title: "Plus de jeux et d'extensions",
        items: [
          '14 nouveaux jeux : World of Warcraft, Warhammer, Bakugan, Munchkin, MetaX et d’autres.',
          '5 extensions Pokémon ajoutées.',
          'Toutes les extensions sont visibles sur la page de présentation.',
          'Accès direct aux extensions japonaises.',
        ],
      },
      {
        title: 'Les logos à la place des noms',
        items: [
          'Chaque jeu a son logo (52 jeux).',
          'On les voit dans les boutons de choix d’un jeu, sur les pages d’un jeu, d’une extension et d’une carte, dans les Statistiques, dans la répartition Investir, sur l’accueil et sur la page de présentation.',
          'Les logos ont tous à peu près la même taille et sont rangés dans des cases égales, en mode clair comme en mode sombre.',
          'Marché : « Autres jeux » ouvre une grille de logos.',
          'Cartes japonaises : logo Pokémon + « Japon ».',
        ],
      },
      {
        title: 'Plus rapide',
        items: ['Sur téléphone, la page Classeurs s’affiche en moins de 2 secondes (avant : jusqu’à 20 secondes).'],
      },
      {
        title: "Visite de l'appli",
        items: ['Les captures de la visite de l’appli sont refaites avec les logos.'],
      },
    ],
  },
]

export const SEEN = 'cardora-news-seen'
/** Vrai tant que la dernière mise à jour n'a pas été ouverte sur cet appareil. */
export function hasUnseenNews() {
  try { return localStorage.getItem(SEEN) !== UPDATES[0].id } catch { return false }
}

