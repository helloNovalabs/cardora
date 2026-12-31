/** Les coffrets Pokémon en français : les noms du site officiel quand ils existent (« Boîte Légendes Azur »), sinon les mots traduits.
 *  `before` passe avant la recherche du type de produit, `after` une fois les Pokémon traduits. */
type R = [RegExp, string | ((...a: string[]) => string)]
export const POKE_TYPES: [RegExp, string, string][] = [
  [/classic collection pack/i, 'Booster Collection Classique', 'booster collection classique'],
  [/ultra[- ]premium collection/i, 'Collection Ultra-Premium', 'collection ultra premium'],
  [/super[- ]premium collection/i, 'Collection Super-Premium', 'collection super premium'],
  [/accessory pouch (special )?collection/i, 'Collection spéciale avec pochette', 'collection pochette'],
  [/binder collection/i, 'Collection classeur', 'collection classeur'],
  [/premium figure collection/i, 'Collection Premium avec figurine', 'collection premium figurine'],
  [/figure collection/i, 'Collection avec figurine', 'collection figurine'],
  [/tech sticker collection/i, 'Collection autocollant réajustable', 'collection autocollant'],
  [/poster collection/i, 'Collection poster', 'collection poster'],
  [/build (&|and) battle stadium/i, 'Kit d’avant-première Stadium', 'kit avant premiere stadium'],
  [/trainer's toolkit/i, 'Nécessaire du Dresseur', 'necessaire du dresseur'],
  [/collector('s)? (chest|bundle)( tin)?/i, 'Coffre de collection', 'coffre de collection'],
  [/holiday calendar/i, 'Calendrier des fêtes', 'calendrier'],
  [/BallTin/, 'Boîte', 'boite'],
  [/^poke ball tins?/i, 'Boîte Poké Ball', 'boite poke ball'],
  [/epic collection ex deck/i, 'Deck Collection épique ex', 'deck ex'],
  [/twin mini portfolio and booster packs/i, 'Lot 2 mini-classeurs et boosters', 'mini classeur boosters'],
  [/trio pin blister/i, 'Blister trio avec pin’s', 'blister pins'],
  [/back to school eraser blister/i, 'Blister de rentrée avec gomme', 'blister rentree gomme'],
  [/back to school pencil case/i, 'Trousse de rentrée', 'trousse rentree'],
  [/back to school bundle/i, 'Lot de rentrée', 'lot rentree'],
  [/premium tournament collection( box)?/i, 'Collection Tournoi Premium', 'collection tournoi premium'],
  [/premium checklane blisters?/i, 'Blister Premium', 'blister premium'],
  [/booster bundle/i, 'Lot de boosters', 'lot de boosters'],
  [/enhanced booster (box|display)/i, 'Display de boosters enrichi', 'display enrichi'],
  [/(fun|sampling) pack/i, 'Pack Loisir', 'fun pack'],
  [/collector'?s? pin two pack blisters?|checklane 2-pack pin blister/i, 'Blister 2 boosters avec pin’s', 'blister pins'],
  [/(collector('?s)? )?pin 3[- ]pack blisters?/i, 'Blister 3 boosters avec pin’s', 'blister pins'],
  [/(enhanced )?2[- ]pack blister( pack)?|checklane 2-pack blister/i, 'Blister 2 boosters', 'duopack'],
  [/checklane 2 mini-pack blister/i, 'Blister 2 mini-boosters', 'blister'],
  [/league battle decks?/i, 'Deck Combat de Ligue', 'deck combat de ligue'],
  [/deluxe battle decks?/i, 'Deck Combat Deluxe', 'deck combat deluxe'],
  [/mega battle decks?/i, 'Deck Méga-Combat', 'deck mega combat'],
  [/rival battle decks?/i, 'Deck Combat Rivalité', 'deck combat rivalite'],
  [/battle arena decks?/i, 'Deck Arène de Combat', 'deck arene de combat'],
  [/(^(ex|V) )?\bbattle decks?( bundle)?\b/i, 'Deck Combat', 'deck combat'],
  [/(?<!build (&|and) )battle box/i, 'Coffret Combat', 'coffret combat'],
  [/treasure chest tin/i, 'Coffre au trésor', 'coffre tresor'],
  [/adventure chest/i, 'Coffre d’aventure', 'coffre aventure'],
  [/mini tins?/i, 'Mini-boîte', 'mini boite'],
  [/stacking tins?:?/i, 'Boîte empilable', 'boite empilable'],
  [/premium collection/i, 'Collection Premium', 'collection premium'],
  [/special collection/i, 'Collection spéciale', 'collection speciale'],
  [/pin collection/i, 'Collection avec pin’s', 'collection pins'],
  [/\btins?\b/i, 'Boîte', 'pokebox'],
]
const BEFORE: R[] = [
  [/\bThree Pack(?= Blister)/i, '3 Pack'], [/(?<!Pin )\bTwo Pack(?= Blister)/i, '2-Pack'],
  [/\bPok[eé]mon TCG:\s*/i, ''], [/^Pokemon (- )?(?=(Poke Ball|Stacking) Tin)/i, ''], [/^(Pok[eé]mon )?Collector's Chest Plus Pencil Case/i, "Collector's Chest (avec trousse)"],
  [/^(.*?) Showcase$/i, 'Showcase Box $1'],
  [/\b(Spring|Summer|Fall|Winter) (\d{4}) (Collector('s)? (?:Chest|Bundle)( Tin)?)/i, '$3 ($1 $2)'], [/Back[- ]to[- ]School (\d{4}) Collector Chest/i, 'Collector Chest (rentrée $1)'],
  [/(?: Tin)? \+ (.+? Ball) 2-Pack(?= \(|$)/, ' (avec une $1)'], [/(Poke Ball Tin) \+ 2 Kanto Power Mini Tins - (.+)/i, '$1 - $2 (avec 2 mini-boîtes Puissance de Kanto)'],
  [/^Poke Ball Tin - ((?:\w+ )?Ball)/i, '$1 BallTin'],
  [/^2 Booster Packs (?:&|and) (.+?) Collector's Pin$/i, "Collector's Pin Two Pack Blister [$1]"], [/\bwith (?=(Zacian|Zamazenta))/g, 'avec '], [/ (\d+)-Pack$/, ' [Set of $1]'], [/[([](?:Bundle|Set) of (\d+)[)\]]/i, '[Set of $1]'],
  [/[([](?:International(?: Edition)?|EU Exclusive)[)\]]/i, '(International Version)'], [/Live Code Card/i, 'avec code Live'], [/General Mills 25th Anniversary/i, 'promo céréales General Mills (25 ans)'], [/Portfolio & Booster/, 'Portfolio and Booster'],
  [/Battle Deck & 2 Booster Bundle/i, 'Battle Deck (avec 2 boosters)'], [/^Retail Exclusive Pokemon (.+) \+ Poke Ball Tin$/i, '$1 (avec une Boîte Poké Ball)'],
  [/\bSpring (?=\d{4})/, 'printemps '], [/\bSummer (?=\d{4})/, 'été '], [/\bFall (?=\d{4})/, 'automne '], [/\(Q1 (\d{4})\)/, '(début $1)'], [/\(Q2 (\d{4})\)/, '(printemps $1)'], [/\(Q3 (\d{4})\)/, '(été $1)'], [/\(Q4 (\d{4})\)/, '(automne $1)'],
  [/\bDay Pikachu\b/i, 'Pikachu de jour'], [/\bNight Pikachu\b/i, 'Pikachu de nuit'],
  // Noms officiels
  [/Azure Legends/i, 'Légendes Azur'], [/Slashing Legends/i, 'Légendes Tranchantes'], [/Paradox Destinies/i, 'Destinée Paradoxe'], [/Paradox Clash/i, 'Choc Paradoxe'], [/Mega Forces/i, 'Méga Puissances'], [/Mega Moonlit/i, 'Méga Clair de Lune'],
  [/Lumiose City/i, 'Illumis'], [/Vibrant Paldea/i, 'Magnifique Paldea'], [/Wonderful Waters/i, 'Eaux Extraordinaires'],
  // Mots traduits
  [/Legends? of Kalos/i, 'Légendes de Kalos'], [/Mysterious Powers/i, 'Pouvoirs mystérieux'], [/Kalos Starter Figure/i, 'Figurine Starter de Kalos'], [/Paldea Legends/i, 'Légendes de Paldea'], [/Paldea Partners/i, 'Partenaires de Paldea'], [/Paldea Friends/i, 'Amis de Paldea'], [/Kanto Friends/i, 'Amis de Kanto'], [/Kanto Power/i, 'Puissance de Kanto'], [/Galar Power/i, 'Puissance de Galar'], [/Galar Pals?\b/i, 'Copains de Galar'], [/Galar Challengers/i, 'Challengers de Galar'],
  [/Sinnoh Stars?/i, 'Étoiles de Sinnoh'], [/Hidden Potential/i, 'Potentiel caché'], [/Divergent Powers/i, 'Pouvoirs divergents'], [/Elemental Power/i, 'Pouvoir élémentaire'], [/Strong Bonds/i, 'Liens forts'], [/Triple Whammy/i, 'Triple Choc'], [/Mighty Mysterious/i, 'Mystère et Puissance'],
  [/V Powers/i, 'Pouvoirs V'], [/V Heroes/i, 'Héros V'], [/V Forces/i, 'Forces V'], [/Eevee Evolutions?/i, 'Évolutions d’Évoli'], [/(Dragonite|Salamence) Dragons/i, 'Dragons $1'], [/VMAX Dragons/i, 'Dragons VMAX'],
  [/Legendary Beasts/i, 'Chiens légendaires'], [/Legendary Birds/i, 'Oiseaux légendaires'], [/Legendary Warriors/i, 'Guerriers légendaires'], [/Legendary Dragons of Unova/i, 'Dragons légendaires d’Unys'], [/Legends of Johto/i, 'Légendes de Johto'], [/Clash of Legends/i, 'Choc des Légendes'], [/World of Illusions/i, 'Monde des Illusions'],
  [/Paradox Wisdom/i, 'Sagesse Paradoxe'], [/Paradox Fury/i, 'Fureur Paradoxe'], [/Paradox Powers/i, 'Pouvoirs Paradoxe'], [/Dark Powers/i, 'Pouvoirs obscurs'], [/Combined Powers/i, 'Pouvoirs combinés'], [/Evolving Powers/i, 'Pouvoirs en évolution'], [/Heavy Hitters/i, 'Poids lourds'], [/Grand Adventure/i, 'Grande Aventure'],
  [/Masks of Ogerpon/i, 'Masques d’Ogerpon'], [/Small But Mighty/i, 'Petits mais costauds'], [/Mythical Squishy/i, 'Fabuleux tout doux'], [/Tera Team/i, 'Équipe Téra'], [/Tera Brawlers/i, 'Bagarreurs Téra'], [/Meddling Sparks/i, 'Étincelles farceuses'], [/TAG TEAM Generations/i, 'Générations Escouade'], [/TAG TEAM Powers/i, 'Pouvoirs Escouade'],
  [/Treasures of Ruin/i, 'Trésors du Fléau'], [/Paradox Pok[eé]mon/i, 'Pokémon Paradoxe'], [/Trainer's Legendary/i, 'Légendaire du Dresseur'], [/Pokemon Champions/i, 'Champions Pokémon'], [/Pokemon Day/i, 'Jour Pokémon'], [/Valentine[’']s Day/i, 'Saint-Valentin'], [/Let's Play( Pokemon TCG)?/i, 'À toi de jouer'], [/BW Sneak-Peek/i, 'Aperçu Noir et Blanc'],
  [/EX (Series )?Collector's/i, 'Collector EX'], [/Diamond & Pearl Collector's/i, 'Collector Diamant et Perle'], [/(SWSH )?Basic Energy/i, 'Énergies de base'], [/General Mills Promo/i, 'promo céréales General Mills'], [/Double Album/i, 'Double Album'], [/Sword & Shield - /i, ''], [/Mythical (?=2-Pack)/i, ''],
  [/(\d+)th Movie Commemoration Set/i, 'Souvenir du $1e film Box'], [/Kanto\]/i, 'Kanto]'], [/Sun & Moon\]/i, 'Soleil et Lune]'], [/Retail Version/i, ''],
  [/\bWater\b/, 'Eau'], [/\bGrass\b/, 'Plante'], [/\bElectric\b/, 'Électrique'], [/\bPsychic\b/, 'Psy'], [/\bMetal\b/, 'Métal'], [/ Cards\]$/, ']'], [/ (GX|EX|V|ex) \/ /g, ' $1 / '],
  // Les Balls
  [/\bGreat Ball\b/i, 'Super Ball'], [/\bUltra Ball\b/i, 'Hyper Ball'], [/\bPremier Ball\b/i, 'Honor Ball'], [/\bQuick Ball\b/i, 'Rapide Ball'], [/\bLuxury Ball\b/i, 'Luxe Ball'], [/\bDive Ball\b/i, 'Scuba Ball'], [/\bDusk Ball\b/i, 'Sombre Ball'], [/\bLevel Ball\b/i, 'Niveau Ball'], [/\bLure Ball\b/i, 'Appât Ball'], [/\bMoon Ball\b/i, 'Lune Ball'], [/\bRepeat Ball\b/i, 'Bis Ball'], [/\bPoke Ball\b(?! Tin)/i, 'Poké Ball'],
]
const WHO: Record<string, string> = { Hop: 'de Nabil', Iono: 'de Mashynn', Cynthia: 'de Cynthia', 'Team Rocket': 'de la Team Rocket', Arven: 'de Pepper', Erika: 'd’Erika', Larry: 'd’Okuba', Marnie: 'de Rosemary', Lillie: 'de Lilie', Ethan: 'de Luth', Misty: 'd’Ondine' }
const AFTER: R[] = [
  [/Sword (&|et) Shield - /i, ''], [/Ice Rider Sylveroy( VMAX)?/gi, 'Sylveroy$1 le Cavalier du Froid'], [/Shadow Rider\/Sylveroy VMAX le Cavalier du Froid/, 'Sylveroy VMAX, Cavaliers d’Effroi et du Froid'], [/Shadow Rider Sylveroy( VMAX)?/gi, 'Sylveroy$1 le Cavalier d’Effroi'], [/Dawn Wings Necrozma/gi, 'Necrozma Ailes de l’Aurore'], [/Dusk Mane Necrozma/gi, 'Necrozma Crinière du Couchant'], [/Sirfetch['’]d de Galar/gi, 'Palarticho de Galar'], [/^(.*)Évoli Pokemon$/, '$1Évoli'],
  [/Black Kyurem/gi, 'Kyurem Noir'], [/White Kyurem/gi, 'Kyurem Blanc'], [/Bloodmoon (Ursaking(-ex)?)/gi, '$1 Lune Vermeille'], [/Origin Forme (Palkia( VSTAR)?)/gi, '$1 Forme Originelle'], [/Single Strike/gi, 'Poing Final'], [/Rapid Strike/gi, 'Mille Poings'], [/Rapid\/Poing Final/gi, 'Mille Poings / Poing Final'],
  [/\bMarnie\b/g, 'Rosemary'], [/\bSteven\b/g, 'Pierre'], [/\bKlara\b/g, 'Sophora'], [/\bCyrus\b/g, 'Hélio'], [/\bLillie\b/g, 'Lilie'], [/\bIono\b(?!['’])/g, 'Mashynn'], [/Professor Juniper/g, 'Professeure Keteleeria'],
  [/\bLegend\b/g, 'LÉGENDE'], [/\bPins?\]/g, ']'], [/\bPin\)/g, ')'], [/,? (&|and) /g, ' et '], [/&\./g, 'et'], [/\(3-tab\)/i, '(grand carton)'], [/\(1-tab\)/i, '(petit carton)'], [/ +\)/g, ')'],
]
const run = (s: string, l: R[]) => l.reduce((a, [re, to]) => (typeof to === 'string' ? a.replace(re, to) : a.replace(re, to)), s)
export const pokeBefore = (s: string) => run(s, BEFORE)
const WHOSE = new RegExp(`\\b(${Object.keys(WHO).join('|')})['’]s ([^(),&/]+?)(?=\\s*($|[(),&/]| and ))`, 'g')
export const pokeAfter = (s: string) => run(s.replace(WHOSE, (_, w: string, m: string) => `${m} ${WHO[w]}`), AFTER)

/** Le nom fini : ce qui restait en anglais. Les noms de decks entre guillemets restent tels qu'imprimés. */
const TIDY: R[] = [
  // Les extensions EX, que le vendeur nomme sans « EX » (et trois fautes de la source française)
  [/\bLÉGENDE Maker\b|\bLegend Maker\b/, 'EX Créateurs de légendes'], [/(?<!EX )\bDelta Species\b/, 'EX Espèces Delta'], [/(?<!EX )\bHolon Phantoms\b/, 'EX Fantômes Holon'], [/(?<!EX )\bUnseen Forces\b/, 'EX Forces Cachées'], [/(?<!EX )\bEmerald\b/, 'EX Émeraude'],
  [/(?<!EX )\bFireRed (et|&) LeafGreen\b/, 'EX Rouge Feu et Vert Feuille'], [/(?<!EX )\bSandstorm\b/, 'EX Tempête de sable'], [/(EX )?\bRuby (et|&) Sapphire\b/, 'EX Rubis et Saphir'],
  // Le même booster, nommé avec et sans sa série
  [/\b(XY|SM) - (?=\p{Lu})/u, ''], [/\bXY (?=(Évolutions|Offensive Vapeur|Impact des Destins|Rupture Turbo|Impulsion Turbo|Origines Antiques|Ciel Rugissant|Primo-Choc|Vigueur Spectrale|Poings Furieux|Étincelles)\b)/, ''],
  [/\bShiny ([\p{L}-]+)/u, '$1 chromatique'], [/^Booster (.+?),? Mini$/, 'Mini-booster $1'], [/ 3-Card$/, ' (3 cartes)'], [/^Booster McDonald['’]s (\d{4}) Match et Combat/, 'Booster McDonald’s $1'],
  [/\bTriomphant\b/, 'Triomphe'], [/(Légendaire|Legendary) Treasures/, 'Trésors Légendaires'], [/25th Anniversary/, '25e anniversaire'],
  [/Duels au Sommets\b/, 'Duels au Sommet'], [/Dragons Éxaltés/, 'Dragons Exaltés'], [/Tempète/, 'Tempête'], [/Émergeants/, 'Émergents'],
  // « Mentali V » : comme sur la carte, « Mentali-V »
  [/(?<=\p{Ll})(?<!Collector|Pouvoirs|Puissances|Héros|Forces|Dragons|Attaquants|Boîte|Puissance|puissant|Blister|boosters|Coffret|Booster|Kit|Dresseur|Deck|Display) (V-UNION|VSTAR|VMAX|GX|V)(?=$|[ ,/)])/gu, '-$1'],
  [/^Pack Knock Out/, 'Collection K.O.'], [/^Blister (.+?) Single(?= \(|$)/, 'Blister 1 booster $1'], [/^Blister (.+?) Three Pack Pin/, 'Blister 3 boosters avec pin’s $1'], [/^Blister (.+?) (\d) Pack Booster/, 'Blister $2 boosters $1'], [/^Blister (.+?) 3 Pin$/, 'Blister 3 pin’s $1'], [/^Blister (.+?) Collector's Pin/, 'Blister avec pin’s $1'],
  [/^Coffret (.+?) 3 Pack Hanger/, 'Coffret 3 boosters $1'], [/^Coffret Starter Figure Boxes: (?:Outstanding|Super|Terrific) (.+)$/, 'Coffret Figurine Starter d’Unys ($1)'], [/^Coffret (.+?) (Ho-oh|Lugia) Poster Pack$/, 'Coffret Poster $1 ($2)'], [/^(Coffret|Booster) (.+?) Poster$/, '$1 Poster $2'],
  [/\bFates de Paldea/, 'Destinées de Paldea'], [/Legends of Galar/, 'Légendes de Galar'], [/Legends of Alola/, 'Légendes d’Alola'], [/Legends of Unova/, 'Légendes d’Unys'], [/LÉGENDE of Hoenn/, 'Légendes de Hoenn'], [/Forces of Nature( Trio)?/, 'Forces de la Nature'], [/New Legends/, 'Nouvelles Légendes'], [/\bLegendary\b/, 'Légendaire'],
  [/(Kalos|Hoenn) Power/, 'Puissance de $1'], [/Power Partnership/, 'Partenaires puissants'], [/Triple Power/, 'Triple Puissance'], [/Triple Effect/, 'Triple Effet'], [/Battle Heart/, 'Cœur de combat'], [/\bUnova\b/, 'Unys'], [/Whimsicot/g, 'Farfaduvet'],
  [/(Sword|Épée) (et|and|&) Shield( Base Set)?/, 'Épée et Bouclier'], [/Scarlet (et|and|&) Violet( Base Set)?/, 'Écarlate et Violet'], [/Sun (et|and|&) Moon( Base Set)?/, 'Soleil et Lune'], [/Black (et|and|&) White( Base Set)?/, 'Noir et Blanc'], [/Diamond (et|and|&) Pearl( Base Set)?/, 'Diamant et Perle'], [/Red et Blue/, 'Rouge et Bleu'],
  [/Dragon Frontiers/, 'Île des Dragons'], [/Hidden Legends/, 'Légendes Oubliées'], [/Crystal Guardians/, 'Gardiens de Cristal'], [/(Pok[eé]mon )?Base Set\b/, 'Set de Base'], [/Revised Unlimited/, 'révisée, illimitée'], [/ Preview$/, ' (aperçu)'], [/Dragon Trio/, 'Trio de dragons'],
  [/World Championship\b/, 'Championnats du Monde'], [/Collectible Coin et Damage Counter/, '(pièce et marqueurs de dégâts)'], [/First Partners Deluxe/, 'Premiers Partenaires Deluxe'], [/^My First Battle/, 'Mon premier combat'], [/^First Partner Pack/, 'Pack Premier Partenaire'], [/Special Illustration/, 'Illustration spéciale'], [/^(.+) Trainer Kit\b/, 'Kit du Dresseur $1'],
  [/(D[ée]tective Pikachu): (.+?) (?:Special )?Case File$/, 'Coffret $1 ($2)'], [/^Détective Pikachu Case File$/, 'Coffret Détective Pikachu'], [/^Coffret Collector's Album/, 'Coffret Album de collection'], [/ Collector's Album$/, ' (album de collection)'], [/Méga-Evolution: /, ''], [/Collector's \((.+)\)/, 'Collector ($1)'],
  [/\((.*)\b(Red|Blue|Green)\)/, (_: string, a: string, c: string) => `(${a}${({ Red: 'rouge', Blue: 'bleu', Green: 'vert' } as Record<string, string>)[c]})`],
  [/"Hot Eau"/, '"Hot Water"'], [/"Plante Chopper"/, '"Grass Chopper"'], [/Revised Set de Base Reprint Run/, 'réimpression'], [/révisée, illimitée édition/, 'édition illimitée révisée'], [/Power Keepers/, 'Gardiens du Pouvoir'],
  [/Evolution Celebration/, 'Célébration des évolutions'], [/BREAK Evolution/i, 'Évolution TURBO'], [/Evolved Battle Action/, 'Action de combat'], [/EX Power Trio/, 'Trio puissant EX'], [/(Kanto|Unys) Trio/, 'Trio de $1'], [/\(Starters\)/, '(premiers partenaires)'], [/Ancient Power/, 'Pouvoir antique'], [/Match et Battle/, 'Match et Combat'], [/ Collector's\b/, ' Collector'], [/Premium Trainer's XY/, 'Dresseur Premium XY'], [/Special Promo$/, 'promo'], [/Special File - /, ''], [/Special édition/, 'édition spéciale'], [/Méga-Evolution/g, 'Méga-Évolution'], [/2-Player CD-ROM/, '2 joueurs avec CD-ROM'],
  [/,? (?:&|and) (?=[^"]*$)/g, ' et '], [/ (?:Box|Tin)\)$/, ')'], [/^(Coffret .+) Box$/, '$1'], [/\bPokemon\b/g, 'Pokémon'], [/édition \(/, 'édition ('],
]
export const pokeTidy = (s: string) => run(s, TIDY)
