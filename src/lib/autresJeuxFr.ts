import type { GameId } from './types'

/* Le nom français des produits des autres jeux (Magic, Yu-Gi-Oh!, One Piece, Lorcana, Star Wars, Riftbound, Final Fantasy, Flesh and Blood, Pokémon japonais).
   Le type est traduit, l'extension prend son nom officiel français. Un nom propre sans version française connue (deck Commander…) reste tel quel : on n'invente pas. */

type Rule = [RegExp, string]
/** Le type du produit. Le plus précis d'abord. `$1` : ce que la parenthèse a lu. */
const TYPES: Rule[] = [
  [/speed duel decks:/i, 'Decks Speed Duel'], [/introductory two-player set/i, 'Coffret d’initiation 2 joueurs'], [/(the )?movie promo set booster pack/i, 'Booster promo du film'], [/special deck set ex\b/i, 'Coffret spécial de decks ex'], [/brawl deck/i, 'Deck Brawl'], [/holiday gift (box|set)/i, 'Coffret cadeau de fête'], [/tournament deck/i, 'Deck de tournoi'], [/commander's bundle/i, 'Bundle Commander'], [/defeat a god challenge deck/i, 'Deck défi « Defeat a God »'], [/land station/i, 'Présentoir de terrains'],
  [/histor(?:ic|y) pack (\d) blitz deck/i, 'Deck Blitz History Pack $1 –'], [/custom starter set/i, 'Deck de démarrage personnalisé'], [/collector's gift set/i, 'Coffret cadeau collector'], [/vault bundle/i, 'Bundle Vault'], [/bulk runes/i, 'Runes en vrac'], [/^commander (20\d\d)(?= - )/i, 'Deck Commander $1'],
  [/(20\d\d) world championships (\w+) deck/i, 'Deck des Championnats du monde $1 à $2'], [/quick construction pack/i, 'Pack de construction rapide'], [/premium trainer box/i, 'Coffret Dresseur Premium'], [/ex starter set|starter set ex\b/i, 'Deck de démarrage ex'], [/promo (\d+)-card pack/i, 'Booster promo $1 cartes'], [/regional event pack/i, 'Booster promo des régionaux'],
  [/3-Pack Draft Blister Pack/i, 'Blister 3 boosters de draft'], [/(2|two)-?pack blister/i, 'Blister 2 boosters'], [/starter blister bundle/i, 'Blister Deck de démarrage'], [/(premium )?blister( pack)?/i, 'Blister'],
  [/special edition collector booster (display|box)/i, 'Display de boosters collector (édition spéciale)'], [/special edition collector booster omega pack/i, 'Booster collector Omega (édition spéciale)'], [/special edition collector booster pack/i, 'Booster collector (édition spéciale)'],
  [/collector booster (pack )?(display|box)( mastercase)?/i, 'Display de boosters collector'], [/collector booster omega pack/i, 'Booster collector Omega'], [/collector booster sample pack/i, 'Mini-booster collector'], [/collector booster hanger pack/i, 'Booster collector (à suspendre)'], [/collector booster retail pack/i, 'Booster collector (magasin)'], [/(sleeved )?collector booster( pack)?/i, 'Booster collector'],
  [/theme booster display( box)?/i, 'Display de boosters à thème'], [/theme booster( pack)?/i, 'Booster à thème'], [/epilogue booster display/i, 'Display de boosters Épilogue'], [/epilogue booster pack/i, 'Booster Épilogue'],
  [/jumpstart vol\. 2 booster (display|box)/i, 'Display de boosters Jumpstart vol. 2'], [/jumpstart vol\. 2 booster pack/i, 'Booster Jumpstart vol. 2'], [/jumpstart booster (display|box)/i, 'Display de boosters Jumpstart'], [/jumpstart (booster )?2[- ]pack/i, 'Lot de 2 boosters Jumpstart'], [/jumpstart booster pack/i, 'Booster Jumpstart'],
  [/2-booster pack/i, 'Lot de 2 boosters'], [/play booster (display|box)/i, 'Display de boosters de jeu'], [/set booster (display|box)/i, 'Display de boosters d’extension'], [/draft booster (display|box)/i, 'Display de boosters de draft'], [/beyond booster (display|box)/i, 'Display de boosters Beyond'],
  [/(sleeved )?play booster( pack)?/i, 'Booster de jeu'], [/set booster hanger pack/i, 'Booster d’extension (à suspendre)'], [/(sleeved )?set booster( pack)?/i, 'Booster d’extension'], [/3-booster draft pack/i, 'Lot de 3 boosters de draft'], [/(sleeved )?draft(ed)? booster( pack)?/i, 'Booster de draft'], [/beyond booster pack/i, 'Booster Beyond'],
  [/booster three pack/i, 'Lot de 3 boosters'], [/3x booster packs/i, 'Lot de 3 boosters'], [/booster battle pack/i, 'Kit Booster Battle'], [/nightmare bundle booster pack/i, 'Booster du Bundle Nightmare'], [/demo game booster pack/i, 'Booster de démonstration'], [/(\d+)-card booster( pack)?/i, 'Booster $1 cartes'], [/booster card (\d+) pack/i, 'Booster $1 cartes'],
  [/half booster box/i, 'Demi-display de boosters'], [/extra booster:(?=.*\bbooster box\b|.*\bbox\b)/i, 'Display Extra Booster'], [/extra booster:/i, 'Extra Booster'],
  [/movie exclusive booster box/i, 'Display de boosters Movie Exclusive'], [/retail booster display/i, 'Display de boosters (magasin)'], [/mini booster (box|display)/i, 'Mini-display de boosters'], [/booster (box|display)( box)?/i, 'Display de boosters'],
  [/(foil )?box topper pack/i, 'Booster bonus de display'], [/box topper/i, 'Carte bonus de display'], [/chocobo booster pack/i, 'Booster Chocobo'], [/(sleeved )?(omega )?booster pack/i, 'Booster'], [/promo booster/i, 'Booster promo'], [/booster kit/i, 'Kit de boosters'],
  [/(\d+)-pack box/i, 'Coffret $1 boosters'], [/hedron prerelease box/i, 'Kit d’avant-première Hedron'], [/prerelease guild kit/i, 'Kit d’avant-première de guilde'], [/pre-?release (pack|box|kit)/i, 'Kit d’avant-première'], [/pre-rift event kit/i, 'Kit d’événement d’avant-première'], [/pre-rift kit/i, 'Kit d’avant-première'], [/pre-?release/i, 'Kit d’avant-première'],
  [/guild kit/i, 'Kit de guilde'], [/deluxe commander kit/i, 'Kit Commander Deluxe'], [/commander kit/i, 'Kit Commander'], [/commander pack/i, 'Pack Commander'], [/arena starter kit/i, 'Kit de démarrage Arena'], [/learn to play kit/i, 'Kit pour apprendre à jouer'], [/magma deck kit/i, 'Kit deck Magma'],
  [/illumineer's trove( pack)?/i, 'Trésor des Illumineurs'], [/spotlight decks?/i, 'Deck Spotlight'], [/showdown decks?/i, 'Coffret de decks Showdown'], [/champion deck/i, 'Deck Champion'],
  [/fat pack/i, 'Fat Pack'], [/all 5 intro packs/i, 'Lot des 5 decks d’introduction'], [/intro pack/i, 'Deck d’introduction'], [/clash pack/i, 'Clash Pack'], [/event deck/i, 'Deck d’événement'], [/60-card theme deck/i, 'Deck à thème 60 cartes'], [/theme deck/i, 'Deck à thème'], [/planeswalker deck/i, 'Deck de Planeswalker'], [/pioneer challenger deck/i, 'Deck Challenger Pioneer'], [/challenger deck/i, 'Deck Challenger'], [/battle the horde challenge deck/i, 'Deck défi « Battle the Horde »'], [/deck builder's toolkit/i, 'Kit de construction de deck'], [/deck build(er)? box/i, 'Coffret de construction de deck'], [/sample deck/i, 'Deck d’essai'], [/welcome deck/i, 'Deck de bienvenue'],
  [/commander deck/i, 'Deck Commander'], [/duel decks:/i, 'Decks de duel'], [/box set gift edition|gift (box|set|bundle)/i, 'Coffret cadeau'], [/gift collection/i, 'Coffret cadeau'], [/bundle gift edition/i, 'Bundle cadeau'], [/scene box/i, 'Boîte scénique'], [/draft night/i, 'Coffret Draft Night'], [/beginner box/i, 'Coffret pour débuter'], [/starter collection/i, 'Collection de démarrage'],
  [/(2[- ]player|two[- ]player) starter( set| deck)?/i, 'Coffret de démarrage 2 joueurs'], [/collection starter set/i, 'Coffret de démarrage Collection'], [/theme deck set/i, 'Coffret de decks'], [/triple starter deck set/i, 'Coffret 3 decks de démarrage'], [/special deck set/i, 'Coffret spécial de decks'], [/premium deck set/i, 'Coffret Premium de decks'], [/deck set/i, 'Coffret de decks'],
  [/(\d+) deck bundle/i, 'Lot de $1 decks'], [/starter box/i, 'Coffret de démarrage'], [/super starter:/i, 'Deck de démarrage Super'], [/super starter deck/i, 'Deck de démarrage Super'], [/constructed starter deck/i, 'Deck de démarrage'], [/starter deck & build set/i, 'Deck de démarrage et boosters'], [/starter kit/i, 'Kit de démarrage'], [/starter (deck|set)s?/i, 'Deck de démarrage'], [/generations start deck/i, 'Deck de démarrage Generations'], [/start deck generations/i, 'Deck de démarrage Generations'], [/ex start deck/i, 'Deck de démarrage ex'], [/start deck/i, 'Deck de démarrage'],
  [/structure deck/i, 'Deck de structure'], [/battle master deck/i, 'Deck Battle Master'], [/high-class deck double box/i, 'Coffret 2 decks High Class'], [/speed duel deck/i, 'Deck Speed Duel'],
  [/sealed (play )?battle kit/i, 'Kit de bataille scellé'], [/ultimate judge kit/i, 'Kit d’arbitre'], [/double pack set/i, 'Coffret Double Pack'], [/tin pack set/i, 'Boîte métal'],
  [/(20\d\d) exclusive collectors? tin/i, 'Boîte métal Collector exclusive $1'], [/(20\d\d) collectors? tins?/i, 'Boîte métal Collector $1'], [/(20\d\d) (premium|zexal) collection tin/i, 'Boîte métal Collection $2 $1'], [/(20\d\d) duelist pack collection tin/i, 'Boîte métal Pack du Duelliste $1'], [/duelist pack collection tin/i, 'Boîte métal Pack du Duelliste'], [/(20\d\d) duelist pack tin/i, 'Boîte métal Pack du Duelliste $1'],
  [/(20\d\d) mega-tins? mega[- ]pack/i, 'Méga-Pack des Méga-Boîtes $1'], [/(20\d\d) mega-tins?/i, 'Méga-Boîte $1'], [/\btin\b/i, 'Boîte métal'],
  [/premium card collection/i, 'Collection de cartes Premium'], [/illustration box/i, 'Coffret Illustration'], [/pocket binder/i, 'Classeur'], [/binder set/i, 'Coffret classeur'], [/special don!! card pack/i, 'Booster de cartes DON!! spéciales'], [/special don!! set/i, 'Coffret DON!! spécial'], [/don!! card pack/i, 'Booster de cartes DON!!'],
  [/release event winner pack/i, 'Booster promo du vainqueur, soirée de sortie'], [/release event pack/i, 'Booster promo de la soirée de sortie'], [/(\d+)(?:st|nd|rd|th) anniversary tournament(?=.*\bpack)/i, 'Booster promo du tournoi du $1e anniversaire'],
  [/online regional participation pack/i, 'Booster de participation, régional en ligne'], [/offline regional participation pack/i, 'Booster de participation, régional en magasin'], [/regional participation pack/i, 'Booster de participation, régional'], [/store championship (20\d\d) participation pack/i, 'Booster de participation, championnat de magasin $1'], [/participation pack/i, 'Booster de participation'], [/winner pack/i, 'Booster du vainqueur'], [/judge pack/i, 'Booster des arbitres'], [/welcome pack/i, 'Booster de bienvenue'], [/tournament pack/i, 'Booster de tournoi'], [/event pack finalist ver\./i, 'Booster d’événement, finaliste'], [/event pack/i, 'Booster d’événement'], [/promotion pack/i, 'Booster promo'], [/celebration pack/i, 'Booster de fête'], [/top player pack/i, 'Booster des meilleurs joueurs'], [/dash pack/i, 'Booster Dash'], [/treasure campaign pack/i, 'Booster Treasure Campaign'], [/heroines battle pack/i, 'Booster Heroines Battle'],
  [/nexus night promo pack/i, 'Booster promo Nexus Night'], [/convention exclusive promo pack/i, 'Booster promo des salons'], [/foil promo pack/i, 'Booster promo brillant'], [/promo( card)? pack/i, 'Booster promo'], [/play pack/i, 'Booster d’initiation'],
  [/special edition display box/i, 'Display Édition spéciale'], [/special edition (individual )?(box|pack)|special edition/i, 'Édition spéciale'], [/super edition( box)?/i, 'Super Édition'], [/deluxe edition( box)?/i, 'Édition Deluxe'], [/advance edition( box)?/i, 'Édition Avancée'], [/advent calendar (20\d\d)( collector's set)?/i, 'Calendrier de l’Avent $1'],
  [/field center card box/i, 'Coffret carte de centre de terrain'], [/tuck box/i, 'Petite boîte'], [/mini[- ]box( set)?/i, 'Mini-coffret'], [/trainer box/i, 'Coffret Dresseur'], [/mega special card set/i, 'Coffret spécial'], [/special (card )?set/i, 'Coffret spécial'], [/card file set/i, 'Coffret classeur'], [/file set/i, 'Coffret classeur'], [/special box/i, 'Coffret spécial'], [/battle set/i, 'Coffret'], [/card set/i, 'Coffret de cartes'],
  [/legend box/i, 'Coffret'], [/complete puzzle set/i, 'Puzzle complet'], [/collector'?s? (box )?set( bundle)?|collectors? box/i, 'Coffret Collector'], [/quick play collection box/i, 'Coffret partie rapide'], [/assemble & play box/i, 'Coffret « Assemble & Play »'], [/battle box bundle/i, 'Bundle Battle Box'], [/box set|\bbox\b/i, 'Coffret'], [/mega[- ]pack bundle/i, 'Lot de Méga-Packs'], [/mega[- ]pack/i, 'Méga-Pack'], [/collection pack/i, 'Booster'], [/bundle/i, 'Bundle'], [/\bdeck\b/i, 'Deck'], [/\bdisplay\b/i, 'Display de boosters'], [/construction pack/i, 'Pack de construction'], [/\bpack\b/i, 'Booster'], [/\bset\b/i, 'Coffret'],
]
/** Ce qui reste du nom. */
const WORDS: Rule[] = [
  [/^Starter Deck$/g, 'deck de démarrage'], [/^CS Alternate Art$/g, 'illustration alternative'],  [/\bRetail\b/g, ''], [/\bGame Edition\b/gi, 'édition jeu vidéo'], [/\bVIP Edition\b/gi, 'édition VIP'], [/\bItalian\b/g, 'italien'], [/\bGerman\b/g, 'allemand'], [/\bFoil Treasure Trove\b/g, 'Treasure Trove brillant'], [/\+ 2 .* Prize Packs/g, '+ 2 boosters de récompense'], [/^\s*[WUBRG]{2,5}\s*$/g, ''], [/\bSpecial Set\b/g, 'coffret spécial'], [/^\s*Reinforcements\s*$/g, 'renforts'], [/\bTournament Pack (?=\d)/g, 'Pack de Tournoi '],
  [/\bdraft set\b/gi, 'draft'], [/\bSealed Promotional(?: Bundle)?\b/gi, 'cartes promo scellées'], [/\bBonus Pack\b/gi, 'booster bonus'], [/\bWave ([\d.]+)\b/gi, 'vague $1'], [/\bVol(?:ume)?\.? ?(\d+)/gi, 'vol. $1'], [/\bRound (\d+)/gi, 'manche $1'], [/\bSeason (\d+)/gi, 'saison $1'],
  [/\b(\d+)(?:st|nd|rd|th) Anniversary Edition\b/gi, 'édition $1e anniversaire'], [/\b(\d+)(?:st|nd|rd|th) Anniversary\b/gi, '$1e anniversaire'], [/\b(\d+)(?:st|nd|rd|th) Edition\b/gi, '$1e édition'], [/\bClassic Sixth Edition\b/gi, '6e édition'], [/\bRevised Edition\b/gi, 'Édition révisée'], [/\bUnlimited Edition\b/gi, 'édition illimitée'], [/\bCarbonite Edition\b/gi, 'édition Carbonite'], [/\bLive Action Edition\b/gi, 'édition série live'], [/\bGold Edition\b/gi, 'édition Or'], [/\bSecret Edition\b/gi, 'édition Secrète'], [/\bSignature Edition\b/gi, 'édition signature'], [/\bSpecial Edition\b/gi, 'édition spéciale'], [/\bSuper Edition\b/gi, 'super édition'], [/\bDeluxe Edition\b/gi, 'édition Deluxe'], [/\bCollector's Edition\b/gi, 'édition collector'], [/\bOct\.-Dec\./g, 'octobre à décembre'], [/\b2-Player\b/gi, ''], [/\bPyramids Edition\b/gi, 'édition Pyramides'],
  [/\b(20\d\d) Date Reprint\b/gi, 'réimpression $1'], [/\b(20\d\d) Reprint\b/gi, 'réimpression $1'], [/\bGalactic Championship\b/gi, 'Championnat Galactique'], [/\bChampionship\b/gi, 'championnat'], [/\bWorlds(?=\s+20)/g, 'Mondiaux'], [/\b(\d+) Cards\b/gi, '$1 cartes'], [/\bReinforcements Draft\b/gi, 'draft de renforts'], [/\bWith Exclusive Promo Card\b/gi, 'avec carte promo'], [/\bWith Spindown Life Counter\b/gi, 'avec compteur de vie'], [/\bWorld's Smallest\b/gi, 'miniature'], [/\bMini-(?=\s|$)/gi, ''],
  [/\bHoliday\b/gi, 'de fête'], [/\bMovie Promo\b/gi, 'promo du film'], [/\bUniverses Beyond:? ?/gi, ''], [/\bEdition\b/gi, 'édition'], [/\bFoil\b/gi, 'brillant'], [/\bEU\b/g, 'version Europe'], [/\bIndividual\b/gi, ''],
]
/** Des bouts de noms restés en anglais, jeu par jeu, traduits à la toute fin. */
const LAST: Partial<Record<GameId, Rule[]>> = {
  magic: [[/ – French$/, ''], [/^Booster Mystery Booster/, 'Mystery Booster'], [/^Display de boosters Mystery Booster/, 'Display Mystery Booster'], [/^Fat Pack\b/, 'Coffret Fat Pack'], [/^Présentoir de terrains\b/, 'Boîte de terrains de base'], [/^Clash Pack\b/, 'Coffret 2 decks Clash Pack'], [/ – Compleat$/, ' – Parachevé'], [/Coffret « Assemble & Play »/, 'Coffret à assembler et à jouer'], [/^Bloomburrow – Pinfinity .*$/, 'Pin’s et jeton Commander Bloomburrow'], [/^(?=.*Kaladesh).* de fête Buy-a.*$/, 'Booster promo de fête Kaladesh'], [/Treasure Trove/, 'Trésor'], [/Beyond Assassin’s Creed/, 'infini Assassin’s Creed'], [/^Display de boosters infini /, 'Display de boosters infinis '], [/ – Event$/, ' – événement'], [/ – Starter$/, ' – démarrage'], [/^Deck défi « Battle the Horde »$/, 'Deck Défi : Affrontez la horde'], [/^Deck Face the Hydra Challenge$/, 'Deck Défi : Affrontez l’hydre'], [/Game Night: Free-For-All/, 'Game Night : chacun pour soi'], [/ miniature Magic : The Gathering Exclusive$/, ' miniature Magic : The Gathering'], [/\b2025 Mega-Pack\b/, '2025'], [/(Kit d’avant-première .*) – (\+ 2 boosters)/, '$1 $2']],
  yugioh: [[/^Deck de démarrage Super Power$/, 'Coffret Super Deck de Démarrage : Power Box'], [/^Deck de démarrage Super V for Victory/, 'Super Deck de Démarrage : V pour Victoire'], [/^Deck de démarrage Space-Time Showdown/, 'Super Deck de Démarrage : La Confrontation de l’Espace-Temps'],
    [/Match of the Millennium et Twisted Nightmares/, 'Le Match du Millénium et Les Cauchemars Tordus'], [/Match of the Millennium/, 'Le Match du Millénium'], [/Twisted Nightmares/, 'Les Cauchemars Tordus'], [/Ultimate Predators/, 'Prédateurs Ultimes'], [/Destiny Masters/, 'Maîtres du Destin'], [/Duelists of Tomorrow/, 'Duellistes de Demain'],
    [/Coffret Collector Advent Calendar (20\d\d)/, 'Calendrier de l’Avent $1'], [/The Dark Side of Dimensions Movie Pack/, 'Le Côté Obscur des Dimensions'], [/3D Bonds Beyond Time Movie/, '3D, le film : Réunis au-delà du temps'], [/^Booster Yu-Gi-Oh! The promo du film Set$/, 'Booster promo du film Yu-Gi-Oh!'], [/^Boîte 2025 Méga-Pack$/, 'Boîte Méga-Pack 2025'], [/Movie Exclusive/, 'exclusif du film'], [/The Mask Of Remnants/, 'Le Masque des Restes'],
    [/Duelist Jaden Yuki et Chazz Princeton Booster Combo/, 'du Duelliste Jaden Yuki et Chazz Princeton'], [/McDonald’s Promo Series 2/, 'promo McDonald’s, série 2'], [/^(Édition Deluxe .*) – Monster$/, '$1 – Monstre'], [/^Origine Primitive – Plus$/, 'Booster Origine Primitive Plus'], [/^Coffret Legendary 5D’s$/, 'Decks Légendaires 5D’s'], [/^Bundle 2025 Mega-Pack$/, 'Bundle Méga-Pack 2025'], [/ – Yugi’s World$/, ' : Le Monde de Yugi'], [/ – Joey’s World$/, ' : Le Monde de Joey'], [/Fire Fists/, 'Poings de Feu'], [/^Boîte métal Collector exclusive/, 'Boîte métal Collector'], [/Realm of the Sea Dragon/, 'Le Royaume du Dragon des Mers']],
  onepiece: [[/^Classeur Official 9\b/, 'Classeur officiel 9 cases'], [/Seven Warlords of the Sea/, 'Les Sept Grands Corsaires'], [/édition Flame-Flame Fruit Coliseum/, 'édition Colisée du fruit du Feu'], [/(One Piece )?Heroines édition/i, 'One Piece Héroïnes'], [/(ONE PIECE|One Piece) Heroines/g, 'One Piece Héroïnes'], [/Heroines Battle/, 'Bataille des Héroïnes'], [/Uta Deck Battle/, 'Bataille de decks Uta'], [/Best Selection/, 'Meilleure sélection'], [/Treasure Campaign/, 'Chasse au trésor'], [/Treasure Booster/, 'Booster au trésor'], [/BANDAI CARD GAMES Fest\./, 'festival Bandai Card Games'], [/^Coffret Double Pack/, 'Coffret 2 boosters'], [/ONE PIECE FILM RED|One Piece Film Red/, 'One Piece Film Red'], [/6 assort/, '6 modèles'], [/ – 3 Brothers$/, ' – les trois frères'], [/One Piece Héroïnes Campaign/, 'campagne One Piece Héroïnes'], [/édition 25th$/, 'édition 25e anniversaire'], [/^Coffret Illustration One Piece Card Game/, 'Coffret Illustrations One Piece']],
  lorcana: [[/^Gateway$/, 'Coffret Gateway, pour débuter à 2'], [/^Curator’s Collection : Héroïnes$|^Curator’s Collection : Heroines édition$/, 'Collection du conservateur : Héroïnes'], [/Best Buddies/, 'Meilleurs amis']],
  riftbound: [[/Worlds Champion/g, 'champion du monde'], [/ Player$/, ' – joueur'], [/Secret Garden/, 'Jardin secret'], [/Couture Collection/, 'Collection Couture'], [/^Bundle Vault\b/, 'Bundle Coffre-fort'], [/édition signature/, 'édition signature']],
  swu: [[/Master and Apprentice/, 'Maître et apprenti'], [/Against the Odds/, 'Contre toute attente'], [/Jabba the Hutt/, 'Jabba le Hutt'], [/Tarkin\/Death Star/, 'Tarkin et l’Étoile de la Mort'], [/Luke\/Chewbacca/, 'Luke et Chewbacca'], [/Aggressive Negotiations/, 'Négociations musclées'], [/Blood Brothers/, 'Frères de sang'], [/Emperor Palpatine/, 'Empereur Palpatine'], [/Chancellor Palpatine/, 'Chancelier Palpatine'], [/Darth /, 'Dark '], [/Padme/, 'Padmé']],
  fftcg: [[/Villains & Heroes/, 'Méchants et Héros'], [/Wraith vs Knight/, 'Spectre vs Chevalier'], [/Legacy Collection/, 'Collection Héritage'], [/^Deck Champion World.?s? (20\d\d)$/, 'Deck Champion du monde $1'], [/^Coffret Anniversary Collection Set/, 'Coffret Collection anniversaire'], [/^Coffret Dissidia Collection Set/, 'Coffret Collection Dissidia'], [/^Final Fantasy Annual (.*?) Original Illustration Art Book/, 'Livre d’illustrations Final Fantasy $1'], [/^Final Fantasy Annual Special PR Card Collection Noir/, 'Collection de cartes promo Final Fantasy, noir'], [/Multiplayer Challenge : Boss/, 'Défi multijoueur, boss'], [/ vs (?=[A-Z])/, ' contre ']],
  pokemonjp: [[/^The Glory of Team Rocket – Gang Briefcase$/, 'Coffret mallette – The Glory of Team Rocket'], [/^Pokémon Card Game Classic$/, 'Coffret Pokémon Card Game Classic'], [/^(Battle Academy|Paradise Resort)/, 'Coffret $1'], [/Anytime, Anywhere/, 'Partout, tout le temps'], [/^Neo Premium File (\d)/, 'Coffret Neo Premium File $1'], [/Special Jumbo Card/, 'avec carte géante'], [/Great Detective Pikachu/, 'Détective Pikachu'], [/Pokémon the Movie : Secrets of the Jungle Koko/, 'Pokémon, le film : Les secrets de la jungle'], [/^Pikachu’s New Friends – Collection/, 'Collection Les nouveaux amis de Pikachu'], [/\bPromo Card\b/, 'promo']],
}
const COLORS: Record<string, string> = { white: 'blanc', blue: 'bleu', black: 'noir', red: 'rouge', green: 'vert', yellow: 'jaune', purple: 'violet', silver: 'argent', gold: 'or' }
const colors = (s: string, all: boolean) => s.replace(all ? /\b(white|blue|black|red|green|yellow|purple|silver|gold)\b/gi : /\b(RED|GREEN|BLUE|PURPLE|BLACK|YELLOW)\b/g, c => COLORS[c.toLowerCase()])
/** Lorcana : les six encres. */
const INKS: Record<string, string> = { Amber: 'Ambre', Amethyst: 'Améthyste', Emerald: 'Émeraude', Ruby: 'Rubis', Sapphire: 'Saphir', Steel: 'Acier' }
/** Pokémon japonais : types, dresseurs, et Pokémon écrits à la japonaise par TCGplayer. */
const JP: Rule[] = [
  [/\bHellgar\b/g, 'Démolosse'], [/\bJunaiper\b/g, 'Archéduc'], [/\bGekkouga\b/g, 'Amphinobi'], [/\bPixy\b/g, 'Mélodelfe'], [/\bKairyu\b/g, 'Dracolosse'], [/\bYokubarisu\b/g, 'Rongrigou'],
  [/\bGrass\b/g, 'Plante'], [/\bFire\b/g, 'Feu'], [/\bWater\b/g, 'Eau'], [/\bLightning\b/g, 'Électrique'], [/\bPsychic\b/g, 'Psy'], [/\bFighting\b/g, 'Combat'], [/\bDarkness\b(?! that)/g, 'Obscurité'], [/\bMetal\b/g, 'Métal'],
  [/\bEevee's Special\b/g, 'spécial Évoli'], [/\bNidoran M\b/g, 'Nidoran♂'], [/\bNidoran F\b/g, 'Nidoran♀'], [/\bMarnie's (\S+)/g, '$1 de Rosemary'], [/\bSteven's (\S+)/g, '$1 de Pierre Rochard'], [/\bLillie\b/g, 'Lilie'], [/\bPok[eé] ?mon\b/gi, 'Pokémon'], [/\bPok[eé] Ball\b/gi, 'Poké Ball'], [/\bStellar Tera Type\b/g, 'Téracristal Stellaire'], [/\bTerastal\b(?! Fest)/g, 'Téracristal'], [/\bFuture (Miraidon ex)/g, '$1 Futur'], [/\bAncient (Koraidon ex)/g, '$1 Passé'], [/\b30th CELEBRATION\b/gi, '30e anniversaire'], [/\bWorld Championships\b/g, 'Championnats du monde'], [/\bMega (?=\p{Lu}\p{Ll})/gu, 'Méga-'],
]
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const flat = (s: string) => s.toLowerCase().replace(/[’]/g, "'").replace(/^the /, '')
const NOTE: Rule[] = [[/\s*\(premium edition\)/i, 'édition Premium'], [/\s*(?:[[(]|- )\s*(20\d\d )?1st edition\s*[\])]?(?=\s*$|\s+[A-Z([])/i, '1re édition'], [/\s*(?:[[(]\s*(20\d\d )?unlimited(?: edition)?\s*[\])]|- unlimited edition$)/i, 'édition illimitée'], [/\s*[[(]limited( edition)?[\])]/i, 'édition limitée'], [/\s*\(collector's edition\)/i, 'édition collector'], [/\s*\(all[- ]foil edition\)/i, 'tout en brillant'], [/\s*\(international version\)/i, 'version internationale'], [/\s*\(minimal packaging\)/i, 'emballage réduit'], [/\bsleeved\b/i, 'sous étui'], [/\b(master )?case\b/i, 'carton entier'], [/[[(]set of (\d+)[\])]/i, 'lot de $1']]
const index = new WeakMap<Map<string, string>, [string, string][]>()
/** Les extensions, la plus longue d'abord : « Jump to Lightspeed » avant « Lightspeed ». */
const byLength = (sets: Map<string, string>) => index.get(sets) ?? (index.set(sets, [...sets].filter(([e]) => e.length > 3).sort((a, b) => b[0].length - a[0].length)), index.get(sets)!)
const DECK = /^(Deck de (?:structure|démarrage)) : /

/** Une extension dont le nom est déjà un produit (« Starter Set: Heavensward ») : on traduit le produit entier. */
const KINDISH = /starter|\btin\b|\bdecks?\b|gift box|exclusive|special set|trainer box|battle set|deck set|card set/i
const paint = (p: string) => p.replace(/^[\s:–-]+/, '').replace(/ - (white|blue|black|red|green)$/i, (_, c: string) => ' – ' + COLORS[c.toLowerCase()]).replace(/: (black|silver)$/i, (_, c: string) => ' – ' + COLORS[c.toLowerCase()]).replace(/^(white|blue|black|red|green|yellow|purple|silver)( - |$)/i, (_, c: string, z: string) => COLORS[c.toLowerCase()] + z)

/** « Dimension of Chaos: Special Edition Box » → « Édition spéciale La Dimension du Chaos ». `mons` : les Pokémon en français, `chars` : les personnages Disney. */
export function otherFr(name: string, setName: string, sets: Map<string, string>, game: GameId, mons: (s: string) => string = s => s, chars: (s: string) => string = s => s): string {
  let s = name.replace(/^disney lorcana:\s*/i, '').replace(/[“”]/g, '"').replace(/’/g, "'").replace(/\[([^\]]*)$/, '[$1]')
  if (game === 'magic') s = s.replace(/Universes Beyond: /g, '').replace(/ \((M1\d|[WUBRG])\)/g, '').replace(/^Magic: The Gathering(?: \||:)? (?!Exclusive|Foundations)/, '')
  if (game === 'magic') s = s.replace(/^M15\b/, 'Magic 2015').replace('Time Spiral Theme Deck - Reality Fracture', 'Time Spiral Theme Deck - Reality Fractured').replace(/\bDrafted Booster/, 'Draft Booster').replace(/^Born of the Gods - (Destined To \w+).*$/, 'Born of the Gods Prerelease - $1').replace(/^The Lord of the Rings: The Hobbit/, 'The Hobbit').replace(/(Theme|Starter|Tournament) Deck Box$/, '$1 Deck Display')
  if (game === 'onepiece') s = s.replace(/\[(ST-\d+)\] - \[(ST-\d+)\]/, '($1 à $2)').replace(/(ST\d+) - (ST\d+)/, '$1 à $2')
  if (game === 'yugioh') s = s.replace(/\bLegendary (?:Duelist|Deulists)\b(?!s)/, 'Legendary Duelists').replace('Speed Duel: Tournament', 'Speed Duel Tournament').replace(/Booster Box(.*) Mini Box/, 'Mini Booster Box$1').replace(/^Legendary Collection 4 - Mega-Pack Booster Pack/, 'Legendary Collection 4 Mega Pack').replace(/^2025 Mega-Pack (?=Mega Pack)/, '2025 ')
  if (game === 'yugioh') for (const [e, f] of sets) if (e.startsWith('carte|') && s.toLowerCase().includes(e.slice(6)) && /tin/i.test(s)) { s = s.replace(new RegExp(`${esc(e.slice(6))}`, 'i'), f.replace(/ - /g, ' ')); break }
  if (game === 'riftbound') s = s.replace('Origins - Proving Grounds', 'Origins Proving Grounds')
  // One Piece : le nom officiel du deck, retrouvé par son numéro
  const st = game === 'onepiece' ? s.match(/^starter deck (ex: .+?|\d+)(?=:| bonus| pack|$)/i)?.[1].toLowerCase() : undefined
  if (st) {
    const f = [...sets].find(([e]) => e.replace(/[:.]/g, '').startsWith(`starter deck ${st.replace(/[:.]/g, '')}`))?.[1]
    if (/bonus pack/i.test(s) && !f) return `Booster bonus du deck de démarrage ${s.replace(/^starter deck | bonus pack/gi, '').replace(/:/, ' :').replace(' & ', ' et ')}`
    if (f) return /bonus pack/i.test(s) ? `Booster bonus du ${f.replace(/^D/, 'd')}` : f + (/display/i.test(s) ? ' (présentoir entier)' : '')
  }
  if (game === 'pokemonjp') s = s.replace('25th Anniversary Collection', '25th Anniversary')
  const notes: string[] = [], models: string[] = []
  // « [1st Edition North American English] », « - Worldwide English [Unlimited Edition] » : le lieu d'impression à part
  const at = game === 'yugioh' ? s.match(/(?:\s+-)?\s*\b(north american|worldwide) english\b\s*/i) : null
  if (at) { s = s.replace(at[0], ' ').replace(/([[(])\s+/g, '$1').replace(/\s+([\])])/g, '$1'); notes.push(/north/i.test(at[1]) ? 'impression Amérique du Nord' : 'impression Monde') }
  for (const [re, to] of NOTE) { const m = s.match(re); if (m) { s = s.replace(re, ' '); notes.push(to.replace('$1', m[1] ?? '')) } }
  s = s.replace(/\s*[[(](?:(?:pok[eé]mon center |retail |target |walmart |gamestop |costco |amazon )?exclusive|amazon|retail version|\d+ yen|(?:red|blue) version|\d+ (?:count|cards)|\d+-pack|sealed promotional bundle|bundle)[\])]/gi, ' ')
  /** Traduit les mots qui restent. */
  const say = (t: string): string => {
    // Un deck dont on connaît le nom français : « Hail, Caesar » → « Ave, Caesar »
    const dk = game === 'magic' ? t.replace(/^[\s"'–:-]+|[\s"'–:-]+$/g, '').toLowerCase().match(/^((?:20\d\d|pioneer)\s*:?\s+)?(.+)$/) : null, known = dk && (sets.get('deck|' + dk[0]) ?? sets.get('deck|' + dk[2]))
    if (known) return dk[1] && !sets.has('deck|' + dk[0]) ? `${dk[1].replace(/\s*:?\s+$/, '')} : ${known}` : known
    if (game === 'onepiece') t = (/film red/i.test(t) ? t : colors(t, false)).replace(/\bSet\b/, '').replace(/([a-z])\.D\./i, '$1 D. ').replace(/^\s*-?\s*(?!\d)(.+?) Edition$/, 'édition $1').replace(/^édition One Piece Heroines/i, 'One Piece Heroines')
    if (game === 'lorcana') t = /Collector's Edition|Curator/.test(t) ? t : chars(t.replace(/\b(Amber|Amethyst|Emerald|Ruby|Sapphire|Steel)\b/g, c => INKS[c]).replace(/Heroines Edition/, 'édition Héroïnes').replace(/^\s*(.+?) Edition$/, '$1').trim())
    if (game === 'pokemonjp') t = mons(JP.reduce((x, [re, to]) => x.replace(re, to), t))
    if (['lorcana', 'pokemonjp', 'onepiece', 'yugioh'].includes(game)) t = t.replace(/, & /g, ' et ').replace(/(?<!\b(?:Sun|Sword))\s(&|and)\s/g, ' et ').replace(/^(&|and) /, 'et ')
    if (['magic', 'swu', 'yugioh'].includes(game)) t = paint(t)
    return WORDS.reduce((x, [re, to]) => x.replace(re, to), t).replace(/"/g, '').replace(/\b1e (?=anniversaire)/g, '1er ').replace(/\b1e (?=édition)/g, '1re ').replace(/\s+/g, ' ').replace(/(?<=[\p{L}\d.)]):\s/gu, ' : ').replace(/^[\s\-–:,]+|[\s\-–:,]+$/g, '')
  }
  // Le nom de l'extension : le français officiel s'il existe, sinon l'anglais. Mis de côté pour ne pas être traduit mot à mot
  const own = setName.replace(/^[A-Za-z0-9.&-]{1,9}:\s+(?=\S)/, m => (/^(Marvel|Star|Pokemon|Speed|Kamigawa|Innistrad|Ravnica|Ikoria|Tarkir|Dominaria|Avatar|Jumpstart|Nauctis)/.test(m) ? m : '')).replace(/^(Commander|Structure Deck|Starter Deck|Extra Booster): /, '').replace(/\s*\([^)]*\)$/, '')
  let set = '', lead = ''
  const low = s.toLowerCase()
  for (const [e, f] of byLength(sets)) {
    if (/^(carte|deck)\|/.test(e) || e.endsWith('mega-tins') || !low.includes(e)) continue
    const m = s.match(new RegExp(`(?<![\\p{L}\\p{N}])(?:(?!deck|duel|pack|box|tin)[a-z]{3,9}: )?(?:the )?${esc(e)}(?![\\p{L}\\p{N}])`, 'iu'))
    if (m) { set = f.replace(/\s*:\s+/g, ' : ').replace(/(?<=\S )([DL])['’](?=\p{L})/gu, (_, c: string) => c.toLowerCase() + '’').replace(/\bEdition\b/g, 'Édition').replace(/^E(?=popée)/, 'É').replace(/^Ere G/, 'Ère g'); s = s.replace(m[0], '\u0001'); break }
  }
  // « Machine Re-Volt Structure Deck » : le nom français est rangé avec son type
  if (/structure deck|starter deck/i.test(s)) {
    const t = /structure deck/i.test(s) ? 'structure deck' : 'starter deck', bare = s.replace(/\b(structure|starter) deck\b:?/gi, '').replace(/\bdeck\b/gi, '').replace(/^[\s:-]+|[\s:-]+$/g, ''), known = set ? undefined : sets.get(`${t}: ${flat(bare)}`) ?? sets.get(`${flat(bare)} ${t}`)
    if (known) { set = known; s = '\u0001' }
  }
  if (!set && own.length > 2 && !KINDISH.test(own)) {
    const bare = own.replace(/ Commander$/, ''), m = s.match(new RegExp(`(?<![\\p{L}])(?:(?!deck|duel|pack|box|tin)[a-z]{3,9}: )?(?:the )?${esc(bare.replace(/^the /i, '').replace(/’/g, "'"))}(?![\\p{L}\\p{N}/])`, 'iu'))
    // Rien d'autre que ce nom et il dit déjà le type (« 25th Anniversary Golden Box ») : on traduit le tout
    if (m && !(m[0].trim() === s.trim() && TYPES.some(([re]) => re.test(m[0])))) {
      set = WORDS.reduce((x, [re, to]) => x.replace(re, to), m[0].length > bare.length ? m[0] : bare).replace(/^Pokemon\b/i, 'Pokémon').replace(/\b1e (?=édition)/, '1re ')
      s = s.replace(m[0], '\u0001')
    }
  }
  if (/^Boîte.* Méga[- ]Pack$/.test(set) && !/tin$/i.test(name)) { set = set.replace(/ Méga[- ]Pack$/, ''); s += ' Mega Pack' }
  const d = DECK.exec(set)
  if (d) { lead = d[1]; set = set.slice(d[0].length); s = s.replace(/\b(structure|starter)? ?decks?\b:?/gi, ' ') }
  // Déjà un type à lui (« Boîte des Batailles Anciennes 2021 », « Deck des Dieux Égyptiens : … »)
  else if (/^(\d+ )?(Boîte|Méga-Boîte|(?:Le )?Decks? des|Decks? Lég|Decks? Mod|Kit |Coffret)|: Boîte/.test(set) && !/commander/i.test(s)) {
    lead = '\u0002'
    if (/mega[- ]pack(?! tin| bundle)/i.test(s) && !/Méga/.test(set)) { lead = 'Méga-Pack'; s = s.replace(/mega[- ]pack/i, ' ') }
    s = s.replace(/collector's set|\bbox set\b|\b(box|set|tin|bundle|decks?)\b/gi, ' ')
  }
  // Le modèle, entre parenthèses : « [Yusei Fudo] », « (Amber & Emerald) »
  s = s.replace(/\s*[[(]([^\])]+)[\])]/g, (_, m: string) => { const own = m === '\u0001', f = own ? set : /^\d+$/.test(m) ? '' : say(m); if (own) set = ''; if (f) models.push(f); return ' ' })
  if (!lead) {
    const hit = TYPES.find(([re]) => re.test(s)), m = hit && s.match(hit[0])
    if (m) { lead = hit![1].replace('$1', m[1] ?? '').replace('$2', (m[2] ?? '').replace(/^\w/, c => c.toUpperCase())); s = s.replace(m[0], ' ') }
  }
  if (/^(Deck|Coffret de decks|Decks)/.test(lead)) s = s.replace(/\bdecks?\b:?/gi, ' ')
  if (!lead && /^Commander 20\d\d$/.test(set)) lead = 'Deck'
  if (/^Deck/.test(lead) && /\bdisplay\b/i.test(s)) { s = s.replace(/\bdisplay( box)?\b/i, ' '); notes.push('présentoir entier') }
  if (/^Deck/.test(lead)) s = s.replace(/\b(box|box set)\b(?=\s*$)/i, ' ')
  if (/^Deck Commander$/.test(lead) && /^Commander/.test(set)) lead = 'Deck'
  if (/Extra Booster$/.test(lead)) s = s.replace(/\b(booster box|booster pack|box|pack)\b/gi, ' ')
  if (/^(Booster|Display|Coffret|Collection|Édition|Super Édition|Boîte|Kit)/.test(lead)) s = s.replace(/\b(set|box|pack|leader collection|(?<=25th anniversary |collection )collection)\b(?=\s*(?:$|[-–:(\u0001]))/gi, m => (/leader/i.test(m) ? 'Leader' : ' '))
  // Dans l'ordre : le type, l'extension, puis ce qui distingue le produit
  const bits = s.replace(/ -(?=\S)(.+?)-?$/, ' - $1').split('\u0001').flatMap(x => x.split(/\s+[-–]+\s+/)).map(say).map(x => x.replace(/(?<=\p{L}{2})'s$/u, '')).filter(Boolean)
  if (lead === '\u0002') lead = ''
  // Un booster d'événement : « Booster Dash – Les Sept de la Mer d'Azur »
  const event = /^Booster (promo|Dash|bonus|de participation|d’événement)|^Kit d’événement/.test(lead)
  let out = [[lead, set].filter(Boolean).join(d ? ' : ' : (event || lead === 'Méga-Pack' || /apprendre à jouer$/.test(lead)) && set ? ' – ' : ' '), bits.join(' – ')].filter(Boolean).join(set || !lead ? ' – ' : /, |anniversaire$|^Boîte métal Collector/.test(lead) ? ' – ' : ' ')
  out = out.replace(/^(Booster|Display) (?:de boosters )?Premium Booster/, (_, k: string) => (k === 'Display' ? 'Display Premium Booster' : 'Premium Booster')).replace(/ – (?=et |\d$)/g, ' ').replace(/ : (?=20\d\d)/, ' ').replace('Speed Duel Gx', 'Speed Duel GX').replace(/^Booster (?=Pack (?:du|de|Étoile))/, '').replace(/^Pack de Tournoi (\d+) – Speed Duel$|^Speed Duel Pack de Tournoi (\d+)$/, (_, a: string, b: string) => `Pack de Tournoi Speed Duel ${a ?? b}`).replace(/Méga[- ]Pack/g, 'Méga-Pack').replace('Méga-Pack 2025 Mega Pack', 'Méga-Pack 2025').replace(/\s+/g, ' ').replace(/^\p{Ll}/u, c => c.toUpperCase()).trim()
  // « Booster collector (édition spéciale) Marvel » : la précision à la fin
  const paren = / \((édition spéciale|à suspendre|magasin)\)/.exec(out)
  if (paren) out = out.replace(paren[0], '') + ' – ' + paren[1]
  const last = (t: string) => (LAST[game] ?? []).reduce((x, [re, to]) => x.replace(re, to), t.replace(/'/g, '’'))
  out = last(out)
  return out + [...models.map(last), ...(notes.length ? [notes.join(', ')] : [])].map(m => ` (${m.replace(/'/g, '’')})`).join('')
}
