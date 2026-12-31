"""Les noms français officiels qui manquent aux autres jeux : écrit public/data/autres-produits-fr.json. À relancer quand une extension sort :
    python3 -I scripts/noms-produits/autres.py
Après avoir changé decks.txt seulement : python3 -I scripts/noms-produits/autres.py --decks
yugioh : nom anglais → nom français, lu sur Yugipedia (ligne « fr_name » de chaque extension).
cartes : les cartes nommées sur les boîtes en métal, noms français d'YGOPRODeck.
magic : noms lus sur magic.wizards.com/fr/products (décembre 2026), et sur Wikipédia pour les plus anciennes."""
import html, json, os, re, sys, urllib.error, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
P = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/data/')
get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Cardora/1.0.0'}), timeout=60).read()
MAGIC = {
    'Throne of Eldraine': "Le trône d'Eldraine", 'Theros Beyond Death': 'Theros par-delà la mort', 'Ikoria: Lair of Behemoths': 'Ikoria : la terre des béhémoths', 'Commander Legends': 'Commander Légendes',
    'Modern Horizons 3': 'Horizons du Modern 3', 'Murders at Karlov Manor': 'Meurtres au manoir Karlov', 'The Lost Caverns of Ixalan': "Les cavernes oubliées d'Ixalan", 'Wilds of Eldraine': "Les friches d'Eldraine",
    'Outlaws of Thunder Junction': 'Les hors-la-loi de Croisetonnerre', 'Duskmourn: House of Horror': "Mornebrune : la Maison de l'horreur", 'Foundations': 'Fondations', 'Magic: The Gathering Foundations': 'Fondations',
    'Tarkir: Dragonstorm': 'Tarkir : la tempête des dragons', 'Edge of Eternities': 'Aux portes des éternités', 'Lorwyn Eclipsed': 'Lorwyn éclipsé', 'Secrets of Strixhaven': 'Les secrets de Strixhaven', 'Reality Fracture': 'Réalité fracturée',
    'Avatar: The Last Airbender': "Avatar, le dernier maître de l'air", 'The Hobbit': 'Le Hobbit', 'Teenage Mutant Ninja Turtles': 'Les Tortues Ninja', 'The Lord of the Rings: Tales of Middle-earth': 'Le Seigneur des Anneaux : chroniques de la Terre du Milieu',
    'Core Set 2019': 'Édition de base 2019', 'Core Set 2020': 'Édition de base 2020', 'Core Set 2021': 'Édition de base 2021', 'Time Spiral: Remastered': 'Spirale Temporelle Remastered',
}
# Yu-Gi-Oh! : produits que la liste automatique rate. Les noms officiels viennent de Yugipedia (« fr_name ») ; Advent Calendar, Speed Duel Decks et Movie Exclusive sont traduits
YGO = {
    'Legendary Modern Decks': 'Decks Modernes Légendaires', "Legendary 5D's Decks": 'Decks Légendaires 5D’s', 'Structure Deck: The Crimson King': 'Deck de structure : Le Roi Cramoisi', 'The Crimson King Structure Deck': 'Deck de structure : Le Roi Cramoisi',
    'Legendary Duelists: Duels From the Deep': 'Duellistes Légendaires : Duels des Profondeurs', 'Legendary Duelists: Synchro Storm': 'Duellistes Légendaires : Tempête Synchro',
    "King of Games: Yugi's Legendary Decks": 'Decks Légendaires de Yugi', 'Legendary Decks II': 'Decks Légendaires II', 'Legendary Dragon Decks': 'Decks du Dragon Légendaire', 'Legendary Hero Decks': 'Decks du Héros Légendaire',
    'Star Pack - Battle Royal': 'Pack Étoile Battle Royal', 'Star Pack Battle Royal': 'Pack Étoile Battle Royal', 'Maximum Gold': 'Or Maximum', 'Premium Gold': 'Gold Premium', 'Premium Gold: Infinite Gold': 'Gold Premium : Or Infini', 'Premium Gold: Return of the Bling': 'Gold Premium 2',
    'World Superstars': 'Les Superstars Mondiales', 'Noble Knights of the Round Table': 'La Table Ronde du Chevalier Noble', 'Gold Series: Haunted Mine': 'Collection Gold : La Mine Hantée', 'Gold Series 5: Haunted Mine': 'Collection Gold 5 : La Mine Hantée', 'Gold Series 1': 'Collection Gold',
    "Legendary Collection 3: Yugi's World": 'Collection Légendaire 3 : Le Monde de Yugi', "Legendary Collection 4: Joey's World": 'Collection Légendaire 4 : Le Monde de Joey', 'Legendary Collection 3': 'Collection Légendaire 3', 'Legendary Collection 4': 'Collection Légendaire 4',
    'Structure Deck: Realm of the Sea Emperor': 'Deck de structure : Le Royaume de l’Empereur des Mers', 'Premium Pack 1': 'Paquet Premium', 'Premium Pack 2': 'Paquet Premium 2',
}
# Fautes de frappe des sources
FIX = [('Legendaires', 'Légendaires'), ('Legende', 'Légende'), ("L'Ame ", "L'Âme "), ('Etoile', 'Étoile'), ('Millenaire', 'Millénaire'), ('Millenium', 'Millénium'), ('Destinee', 'Destinée'), ('Revolte', 'Révolte'), ('Executeurs', 'Exécuteurs'), ("L'Eternite", "l'Éternité"), ('Heritage', 'Héritage'),
       ('Elémentaire', 'Élémentaire'), ('Maitre', 'Maître'), ('Revolution', 'Révolution'), ('Déchaînment', 'Déchaînement'), ("L'ombre", "l'Ombre"), ('Jessie', 'Jesse'), ('Extreme', 'Extrême'), ('Des Machines', 'des Machines')]
def tidy(s):
    s = html.unescape(re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]|''+|<[^>]+>", r'\1', s)).strip().replace("'", '’')
    for a, b in FIX: s = s.replace(a.replace("'", '’'), b.replace("'", '’'))
    # Le type s'écrit toujours pareil : « Deck de structure : X »
    for t, T in (('Structure', 'Deck de structure'), ('Démarrage', 'Deck de démarrage')):
        m = re.match(rf'Deck de {t}(?:\s*[:-]\s*|\s+)(.+)$|(.+?) Deck de {t}$', s, re.I)
        if m: s = f'{T} : {m[1] or m[2]}'
    s = re.sub(r'\s+:\s*(?=\S)|(?<=\w)\s*:\s+', ' : ', s)
    return s[:1].upper() + s[1:]
def decks():
    """decks.txt : « anglais = français », une ligne par nom."""
    out = {}
    for l in open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'decks.txt'), encoding='utf8'):
        if ' = ' not in l or l.startswith('#'): continue
        e, f = l.strip().removeprefix('* ').split(' = ')
        assert e not in out, e
        out[e] = f.replace("'", '’')
    return out
def main():
    G = {str(g['groupId']): html.unescape(g['name']) for g in json.loads(get('https://tcgcsv.com/tcgplayer/2/groups'))['results']}
    rows = [r for l in ('fr', 'en') for r in json.load(open(P + f'produits/{l}/yugioh.json'))]
    T, tins = set(), set()
    for r in rows:
        f, g = (r[6] if len(r) > 6 else '') or r[2], G.get(str(r[1]), '')
        e = re.sub(r'\s*[\[(].*?[\])]', '', f)
        tin = re.match(r'20\d\d .*?Tins?:? (?:Wave [\d.]+ - )?(.+)$', re.sub(r'[\[\]]', '', f))
        if tin: tins.add(tin[1].strip(' "'))
        e = re.sub(r'\s*[-:]?\s*((Special|Super|Deluxe|Unlimited|1st) Edition.*|(Mini )?Booster (Box|Pack|Display).*|Blister Pack|Structure Deck|Starter Deck|Box Set|Mini[- ]Box|Collector Set|Display|Pack|Box|Set|Tin)$', '', e).strip(' -:')
        if 'Bundle' in e: e = ''
        T |= {g, re.sub(r'\s*\([^)]*\)', '', g), e}
        for t in ('Structure Deck', 'Starter Deck'):
            if t in f + g: b = re.sub(rf'(^{t}: ?| ?{t}$)', '', e); T |= {f'{t}: {b}', f'{b} {t}'}
    T = sorted({re.sub(r'\s+', ' ', t).strip(' -:') for t in T if len(t) > 3 and '|' not in t})
    def ask(b):
        return json.loads(get('https://yugipedia.com/api.php?' + urllib.parse.urlencode({'action': 'query', 'titles': '|'.join(b), 'redirects': 1, 'prop': 'revisions', 'rvprop': 'content', 'rvslots': 'main', 'format': 'json'})))['query']
    y = {}
    with ThreadPoolExecutor(3) as p:
        for d in p.map(ask, [T[i:i + 40] for i in range(0, len(T), 40)]):
            back, rd = {x['to']: x['from'] for x in d.get('normalized', [])}, {}
            for x in d.get('redirects', []): rd.setdefault(x['to'], []).append(x['from'])
            for pg in d['pages'].values():
                t = pg['revisions'][0]['slots']['main']['*'] if 'revisions' in pg else ''
                m = re.search(r'\|\s*fr_name\s*=[ \t]*(\S.*)', t)
                if '{{Infobox set' in t and m:
                    for n in [pg['title']] + rd.get(pg['title'], []): y[back.get(n, n)] = tidy(m[1])
    assert len(y) > 250, len(y)
    old = json.load(open(P + 'yugioh-fr.json'))
    def card(n):
        if n.lower() in old: return n, old[n.lower()]
        try:
            i = json.loads(get('https://db.ygoprodeck.com/api/v7/cardinfo.php?name=' + urllib.parse.quote(n)))['data'][0]['id']
            return n, json.loads(get(f'https://db.ygoprodeck.com/api/v7/cardinfo.php?id={i}&language=fr'))['data'][0]['name']
        except urllib.error.HTTPError: return n, ''
    with ThreadPoolExecutor(3) as p: c = {n: f for n, f in p.map(card, sorted(tins)) if f}
    y.update(YGO)
    json.dump({'decks': decks(), 'magic': {k: v.replace("'", '’') for k, v in MAGIC.items()}, 'yugioh': y, 'cartes': c}, open(P + 'autres-produits-fr.json', 'w'), ensure_ascii=False, indent=0)
    print('Yu-Gi-Oh!', len(y), 'extensions,', len(c), 'cartes sur', len(tins), sorted(tins - set(c)))
if '--decks' in sys.argv:
    # Sans rien demander à personne : seulement les noms écrits ici et dans decks.txt
    d = json.load(open(P + 'autres-produits-fr.json')); d['yugioh'].update(YGO); d = {'decks': decks(), **{k: v for k, v in d.items() if k != 'decks'}}
    json.dump(d, open(P + 'autres-produits-fr.json', 'w'), ensure_ascii=False, indent=0)
else: main()
