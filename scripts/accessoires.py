#!/usr/bin/env python3
"""Fabrique public/data/accessoires.json : sleeves, deck box, tapis, classeurs, feuilles et toploaders.
Source : TCGplayer (via tcgcsv.com). Seulement les produits avec photo et prix, liés à un jeu de cartes de Cardora ou neutres.
Relancer pour mettre les prix à jour :  python3 scripts/accessoires.py   (environ 90 petites requêtes)
Avec un fichier brut déjà pris :        python3 scripts/accessoires.py brut.json"""
import json, re, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
UA = {'User-Agent': 'Mozilla/5.0'}
GROUPS = {
    'sleeves': (31, [2101, 2106, 2105, 2102, 2667, 2299, 2461, 2238, 23278, 24517, 24810]),
    'boxes': (32, [2126, 2128, 2129, 2666, 2235, 2331, 2240]),
    'mats': (35, [2316, 2407, 23280, 24516, 2136, 2201]),
    'pages': (49, [2563, 2138, 2152, 2671]),
    'binders': (50, [2141, 2144, 2145, 2311, 2670, 23538, 23281, 17692, 2239]),
    'loaders': (51, [2777, 2554, 2261, 2857, 3123]),
}
BRANDS = [('Dragon Shield', 'Dragon Shield'), ('Ultra Pro', 'Ultra PRO'), ('Ultimate Guard', 'Ultimate Guard'), ('KMC', 'KMC'), ('GameGenic', 'Gamegenic'), ('Pokemon', 'Pokémon'),
          ('Bandai', 'Bandai'), ('BANDAI', 'Bandai'), ('Konami', 'Konami'), ('Ravensburger', 'Ravensburger'), ('Riftbound', 'Riot Games'), ('Vault X', 'Vault X'), ('BCW', 'BCW'), ('Cardboard Gold', 'Cardboard Gold'), ('Guardhouse', 'Guardhouse')]
GAMES = [('pokemon', r'pok[eé]mon|pikachu|charizard|eevee|gengar'), ('lorcana', r'lorcana'), ('onepiece', r'one piece'), ('yugioh', r'yu-?gi-?oh'), ('riftbound', r'riftbound|league of legends'),
         ('swu', r'star wars'), ('dbs', r'dragon ball'), ('digimon', r'digimon'), ('gundam', r'gundam'), ('fab', r'flesh and blood'), ('unionarena', r'union arena'),
         ('magic', r'magic\b|mtg|secret lair|commander 20|\bmana\b|planeswalker')]
DROP = re.compile(r"comic|justice league|superman|batman|dc |marvel|transformers|spongebob|dungeons|dragons? (d&d|queen)|d&d|fallout|stranger things|nfl|nba|mlb|hello kitty|sanrio|adventure time|rick and morty|street fighter|"
                  r"my little pony|force of will|cardfight|weiss|warhammer|world of warcraft|hearthstone|keyforge|witcher|cyberpunk|game of thrones|sheet|lithograph|photo|postcard|poster|document|currency|banknote|coins?|ticket|booklet|"
                  r"\bcase\b.*\b(ct|count)\b.*carton|carton|master case|bundle of|dice|playing cards|life counter|tarot|board game|godzilla|bob ross|frank frazetta|elder scrolls|assassin|resident evil|monster hunter|street|naruto|"
                  r"screwdown|lucite|small stand|display stand|slab|fender|jersey|program|magazine|record|trading card storage box|monster box|mini card|\b(4|5|6|8|10|11|12|16|20|22|24|30)\" x|8\.5|5\" ?x|4\" ?x|graded", re.I)
W = [  # mots anglais → français, dans l'ordre
    (r'dual matte', 'bicolores mates'), (r'non-?glare matte|pro-matte|matte', 'mates'), (r'glossy|gloss', 'brillantes'), (r'japanese size|japanese|small size|\bsmall\b', 'petit format'), (r'standard size|standard', ''), (r'inner|perfect fit', 'sous-sleeves'),
    (r'full art', ''), (r'side-?loading', 'ouverture sur le côté'), (r'top-?loading', 'ouverture en haut'), (r'double-?sided', 'recto verso'), (r'zip-?up|zippered|zip\b', 'à fermeture éclair'), (r'premium', 'premium'),
    (r'(\d+)-?holes?', r'\1 trous'), (r'(\d+)[- ]?pocket', r'\1 cases'), (r'magnetic card (case|holder)', 'étui magnétique'), (r'uv one-?touch magnetic holder|one-?touch magnetic holder|magnetic holder', 'étui magnétique'), (r'semi-?rigid( card)? (holders?|saver)', 'étui semi-rigide'),
    (r'japan exclusive|exclusive', ''), (r'solid', ''), (r'thick', 'épaisse'), (r'black border', 'cadre noir'), (r'super clear|crystal clear|\bclear\b|transparent', 'transparent'), (r'rookie card|trading card|top-?load(er)?( card)? holders?|top ?loaders?', ''),
]
COL = {'dark blue': 'bleu foncé', 'light blue': 'bleu clair', 'sky blue': 'bleu ciel', 'night blue': 'bleu nuit', 'navy blue': 'bleu marine', 'pacific blue': 'bleu pacifique', 'hot pink': 'rose vif', 'pink diamond': 'rose diamant', 'forest green': 'vert forêt', 'lime green': 'vert citron', 'emerald green': 'vert émeraude', 'apple green': 'vert pomme', 'smoke grey': 'gris fumé', 'slate grey': 'gris ardoise',
       'black': 'noir', 'white': 'blanc', 'red': 'rouge', 'blue': 'bleu', 'green': 'vert', 'yellow': 'jaune', 'orange': 'orange', 'purple': 'violet', 'pink': 'rose', 'grey': 'gris', 'gray': 'gris', 'silver': 'argent', 'gold': 'or', 'brown': 'marron', 'turquoise': 'turquoise', 'mint': 'menthe', 'lilac': 'lilas', 'petrol': 'bleu pétrole', 'sand': 'sable', 'rainbow': 'arc-en-ciel', 'amber': 'ambre', 'crimson': 'rouge vif', 'copper': 'cuivre', 'bronze': 'bronze', 'teal': 'bleu canard', 'aqua': 'bleu eau', 'lavender': 'lavande', 'fuchsia': 'fuchsia', 'magenta': 'magenta', 'ivory': 'ivoire', 'smoke': 'fumé', 'royal purple': 'violet royal', 'lemon yellow': 'jaune citron', 'royal blue': 'bleu roi', 'jet black': 'noir', 'arctic white': 'blanc', 'apple red': 'rouge pomme', 'dark green': 'vert foncé', 'dark grey': 'gris foncé', 'light green': 'vert clair', 'light purple': 'violet clair', 'pumpkin orange': 'orange', 'cherry red': 'rouge cerise', 'midnight blue': 'bleu nuit', 'blood red': 'rouge sang', 'matte black': 'noir mat', 'olive': 'olive', 'burgundy': 'bordeaux', 'beige': 'beige', 'rose': 'rose', 'jet': 'noir'}
PHRASES = [(r'1st anniversary', '1er anniversaire'), (r'scarlet (&|and) violet', 'Écarlate et Violet'), (r'sword (&|and) shield', 'Épée et Bouclier'), (r'hisuian (\w+)', r'\2 de Hisui'), (r'galarian (\w+)', r'\2 de Galar'), (r'alolan (\w+)', r"\2 d'Alola"), (r'topload', ''), (r'and', 'et'), (r'with', 'avec'), (r'promotional|promo', 'promo'), (r'(\d+)(st|nd|rd|th) anniversary', r'\2e anniversaire'), (r'double sided', 'recto verso'), (r'non-glare', 'sans reflet'), (r'penny', 'fines'),
           (r'closure|for|regular', ''), (r'booster pack', 'pour booster'), (r'green border', 'bord vert'), (r'red border', 'bord rouge'), (r'blue border', 'bord bleu'), (r'white border', 'bord blanc'), (r'gold border', 'bord or'), (r'black border', 'bord noir'),
           (r'ex storage|storage', 'rangement'), (r'small', 'petit'), (r'large', 'grand'), (r'gallery', 'Gallery'), (r'world championships?', 'Championnats du monde'), (r'starter decks?', 'Deck de démarrage'), (r'black mana', 'mana noir'), (r'white mana', 'mana blanc'), (r'blue mana', 'mana bleu'), (r'red mana', 'mana rouge'), (r'green mana', 'mana vert')]
LEAD = {'sleeves': 'Sleeves', 'boxes': 'Deck box', 'mats': 'Tapis de jeu', 'pages': 'Feuilles', 'binders': 'Classeur', 'loaders': 'Toploaders'}
STRIP = {
    'sleeves': r'(standard |small |art |official |core |matte )*(deck protectors?( sleeves?)?|card (sleeves?|protectors?|barrier)|art sleeves?|\bsleeves?\b|over ?sleeves?)',
    'boxes': r'(duelist )?(deck (box|case|carrying case|pod)|card case|storage box|flip deck box)( with tray)?',
    'mats': r'(standard gaming |stitched |official |holofoil |gaming )*(play ?mat|game ?mat)', 'pages': r'(card protector |display box|platinum series |secure )*\bpages?\b( display box)?|platinum hologram|premium hologram|hologram',
    'binders': r'(storage album|pro-?binder|\bportfolio\b|card binder|\bbinder\b|\balbum\b|duelist card file)', 'loaders': r'$^',
}
GAME_WORDS = r"(for )?(pok[eé]mon tcg|magic:? the gathering|yu-?gi-?oh!?|disney lorcana|one piece card game|riftbound:?( league of legends)?|star wars:? unlimited|digimon card game|gundam card game|dragon ball super( card game)?|flesh and blood)(®|™)?:?|for (magic|pok[eé]mon)\b"


def get(path):
    for k in range(3):
        try: return json.load(urllib.request.urlopen(urllib.request.Request('https://tcgcsv.com/tcgplayer/' + path, headers=UA), timeout=25))
        except Exception:
            if k == 2: raise
            time.sleep(2)


def fetch():
    names = {x['groupId']: x['name'] for c in {v[0] for v in GROUPS.values()} for x in get(f'{c}/groups')['results']}
    def one(j):
        k, c, g = j
        pr = {}
        for x in get(f'{c}/{g}/prices')['results']:
            v = x.get('marketPrice') or x.get('midPrice')
            if v: pr[x['productId']] = min(v, pr.get(x['productId'], 9e9))
        return [(k, names[g], g, x['productId'], x['name'], x['imageCount'], pr.get(x['productId']), x['modifiedOn'][:10]) for x in get(f'{c}/{g}/products')['results']]
    with ThreadPoolExecutor(4) as ex: return [y for r in ex.map(one, [(k, c, g) for k, (c, l) in GROUPS.items() for g in l]) for y in r]


def translator():
    mons = json.loads((ROOT / 'public/data/pokemon-noms-fr.json').read_text())
    lor = json.loads((ROOT / 'public/data/lorcana-fr.json').read_text())
    sets = {}
    if '--sans-reseau' not in sys.argv:
        en, fr = (json.load(urllib.request.urlopen(urllib.request.Request(f'https://api.tcgdex.net/v2/{l}/sets', headers=UA), timeout=25)) for l in ('en', 'fr'))
        by = {s['id']: s['name'] for s in fr}
        sets = {s['name']: by[s['id']] for s in en if s['id'] in by and not re.match('[A-Z]', s['id']) and len(s['name']) > 5}
    rx = lambda d: re.compile(r'(?<!\w)(' + '|'.join(re.escape(k) for k in sorted(d, key=len, reverse=True)) + r')(?!\w)', re.I)
    chars = {}
    for f, _, e in lor['cards'].values(): chars.setdefault(e.split(' - ')[0], f.split(' - ')[0])
    tables = {'pokemon': [sets, mons], 'lorcana': [lor['sets'], {k: v for k, v in chars.items() if len(k) > 3}]}
    ready = {g: [(rx(d), {k.lower(): v for k, v in d.items()}) for d in l if d] for g, l in tables.items()}
    def tr(s, g):
        for r, d in ready.get(g, []): s = r.sub(lambda m: d[m[0].lower()], s)
        return s
    return tr


def name_fr(kind, raw, game, brand, tr):
    s = raw.replace('&amp;', '&').replace('’', "'")
    n = 0
    m = re.search(r'[(\[]\s*(\d+)[- ]?(?:pack|ct\.?|count|pages?|pk)\.?[^)\]]*[)\]]', s, re.I)
    if m: n = int(m[1]); s = s.replace(m[0], ' ')
    size = ''
    m = re.search(r'(\d+)\s*pt\b\.?', s, re.I)
    if kind == 'loaders' and m: size = f'{m[1]} pt'; s = s.replace(m[0], ' ')
    s = re.sub(r'3"? ?x ?4"?', ' ', s, flags=re.I)
    s = re.sub(GAME_WORDS, ' ', s, flags=re.I)
    s = re.sub(r'pok[eé]mon center( japan)?( exclusive)?', ' PKCENTER ', s, flags=re.I)
    s = re.sub(r'(?<!\w)pok[eé]mon(?!\w)', ' ', s, flags=re.I)
    for b in {brand, 'Ultra Pro', 'Ultra-Pro', 'GameGenic', 'Dragon Shield', 'Ultimate Guard', 'KMC', 'Vault X', 'Cardboard Gold', 'Guardhouse', 'BCW'}: s = re.sub(r'(?<!\w)' + re.escape(b) + r'(?!\w)', ' ', s, flags=re.I)
    notes = []
    lead = LEAD[kind]
    if kind == 'loaders':
        if re.search(r'magnetic|one-?touch', s, re.I): lead = 'Étui magnétique'
        elif re.search(r'semi-?rigid|saver', s, re.I): lead = 'Étuis semi-rigides'
        s = re.sub(r'semi-?rigid( card)?( holders?| saver)?|(uv )?one-?touch|magnetic( card)?( holders?| case)?|holders?', ' ', s, flags=re.I)
    low_done = s
    for r, to in W:
        if not to: low_done = re.sub(r'(?<!\w)(' + r + r')(?!\w)', ' ', low_done, flags=re.I); continue
        def f(m, to=to): notes.append(re.sub(r'\\1', m.group(2) if len(m.groups()) > 1 and m.group(2) else '', to)); return ' '
        low_done = re.sub(r'(?<!\w)(' + r + r')(?!\w)', f, low_done, flags=re.I)
    s = tr(re.sub(STRIP[kind], ' ', low_done, flags=re.I), game)
    s = re.sub(r'\b(set of \d+|new|updated packaging|[Oo]fficial|version|edition|series|the gathering|cards?|tcg)\b', ' ', s, flags=re.I)
    s = s.replace('PKCENTER', 'Pokémon Center').replace('"', ' ').replace('[', '(').replace(']', ')')
    s = re.sub(r'\(\s*holds (\d+\+?)\s*(standard )?\)', r', \1 cartes', s, flags=re.I)
    for a, b in PHRASES: s = re.sub(r'(?<!\w)(' + a + r')(?!\w)', b, s, flags=re.I)
    s = re.sub(r'\(\s*\)', ' ', s)
    s = re.sub(r'\s+([,:)])', r'\1', re.sub(r'\(\s+', '(', s))
    s = re.sub(r'\s+', ' ', s)
    s = re.sub(r'(\s*[-–:,"&]\s*)+$|^(\s*[-–:,"&.+]\s*)+', '', s).strip()
    s = re.sub(r'\s*[-–:]\s*[-–:]\s*', ' - ', s)
    if s.lower() in COL: s = COL[s.lower()]
    else:
        m = re.match(r'^(.*?)(?: - |, )(' + '|'.join(sorted(COL, key=len, reverse=True)) + r')$', s, re.I)
        if m: s = f'{m[1]}, {COL[m[2].lower()]}'
    s = re.sub(r'\s+-\s+', ', ', s)
    # Les couleurs à la fin : « Crimson & Silver » → « rouge vif et argent »
    cs = '|'.join(sorted(COL, key=len, reverse=True))
    s = re.sub(r'(^|, |\()(' + cs + r')(?:\s*(?:&|/|et)\s*(' + cs + r'))?(?=$|\)|,)', lambda m: m[1] + COL[m[2].lower()] + (' et ' + COL[m[3].lower()] if m[3] else ''), s, flags=re.I)
    s = re.sub(r'^x (?=[A-Z])', '', re.sub(r'\s+-(?=,|$)', '', s))
    s = re.sub(r'(\s*,)+', ',', re.sub(r'\s*:\s*,|,\s*:', ',', s)).strip(' ,:')
    if kind not in ('sleeves', 'pages'): notes = [{'mates': 'mat', 'brillantes': 'brillant', 'bicolores mates': 'bicolore mat'}.get(x, x) for x in notes]
    notes = [x for i, x in enumerate(notes) if x and x not in notes[:i]]
    if kind in ('sleeves', 'pages'): notes = ['transparentes' if x == 'transparent' else x for x in notes]
    title = ' '.join(x for x in [lead, s, size] if x)
    return re.sub(r'\s+', ' ', title).strip(), ', '.join(notes), n


# Les mots anglais restés au milieu d'un nom (les noms de gammes comme « XenoSkin » ou « Sidewinder » ne se traduisent pas)
LAST = [(r'sleeves (.*?),? ?elite trainer box', r"Sleeves du Coffret Dresseur d'Élite \1"), (r'elite trainer box', "Coffret Dresseur d'Élite"), (r'japan championships? (\d{4})', r'Championnats du Japon \1'),
        (r'full[- ]view', 'vue intégrale'), (r'alternate art|alt art', 'illustration alternative'), (r'borderless', 'sans bordure'), (r'special collection', 'Collection spéciale'),
        (r'summer (\d{4})', r'été \1'), (r'winter (\d{4})', r'hiver \1'), (r'spring (\d{4})', r'printemps \1'), (r'(?:fall|autumn) (\d{4})', r'automne \1'), (r'inspired by', 'inspiré par'),
        (r'(\d+)(?:th|st|nd|rd) anniversary', r'\1e anniversaire'), (r'poke ball', 'Poké Ball'), (r'great ball', 'Super Ball'), (r'ultra ball', 'Hyper Ball'),
        (r'(mana \d+:?,?) mountain', r'\1 Montagne'), (r'(mana \d+:?,?) island', r'\1 Île'), (r'(mana \d+:?,?) swamp', r'\1 Marais'), (r'(mana \d+:?,?) plains', r'\1 Plaine'), (r'(mana \d+:?,?) forest', r'\1 Forêt'), (r'(hybrid mana,) mountain', r'\1 Montagne'), (r'(hybrid mana,) island', r'\1 Île'), (r'(hybrid mana,) swamp', r'\1 Marais'), (r'(hybrid mana,) plains', r'\1 Plaine'), (r'(hybrid mana,) forest', r'\1 Forêt'),
        (r'(?:the )?lord of the rings', 'Le Seigneur des Anneaux'), (r'(?:the )?hobbit', 'Le Hobbit'), (r'avatar:? the last airbender', "Avatar, le dernier maître de l'air"), (r'teenage mutant ninja turtles', 'Les Tortues Ninja'),
        (r"pikachu's gift", 'cadeau de Pikachu'), (r'assortment (\d+)', r'assortiment \1'), (r'limited vol\.? ?(\d+)', r'édition limitée, vol. \1')]


def last_words(n, game, tr_sets):
    if game == 'magic':
        r, d = tr_sets
        n = r.sub(lambda m: d[m[0].lower()], n)
    for a, b in LAST: n = re.sub(r"(?<![\w'])(" + a + r')(?!\w)', lambda m, b=b: re.sub(r'\\(\d)', lambda k: m.group(int(k[1]) + 1), b), n, flags=re.I)
    return n


def magic_sets():
    """Les extensions Magic qui ont un nom français : « Edge of Eternities » → …, sauf les noms d'un seul mot (« Tempest »), qu'on retrouve dans des noms de cartes."""
    fr = json.loads((ROOT / 'public/data/sets-fr.json').read_text())['magic']
    en = json.load(urllib.request.urlopen(urllib.request.Request('https://api.scryfall.com/sets', headers={**UA, 'Accept': 'application/json'}), timeout=25))['data']
    d = {x['name'].lower(): fr[x['code']] for x in en if fr.get(x['code']) and ' ' in x['name'] and x['name'] != fr[x['code']]}
    for k, v in list(d.items()):
        if k.startswith('the '): d.setdefault(k[4:], v)
    return re.compile(r'(?<!\w)(' + '|'.join(re.escape(k) for k in sorted(d, key=len, reverse=True)) + r')(?!\w)', re.I), d


def main():
    src = next((a for a in sys.argv[1:] if a.endswith('.json')), None)
    raw = json.loads(Path(src).read_text()) if src else fetch()
    tr, magic = translator(), magic_sets()
    out, seen = [], set()
    for kind, group, gid, pid, name, img, price, _ in raw:
        if not img or not price or price > 400 or DROP.search(name) or re.search(r'\b(case|display)\b(?! )*$|\bcase of\b|lot of|\[set', name, re.I) and kind != 'boxes': continue
        if re.search(r'squaroes|star trek', name, re.I): continue
        brand = next((b for a, b in BRANDS if group.startswith(a)), group)
        game = next((g for g, r in GAMES if re.search(r, name, re.I)), '')
        if not game and brand == 'Pokémon': game = 'pokemon'
        if not game and brand == 'Konami': game = 'yugioh'
        if not game and brand == 'Ravensburger': game = 'lorcana'
        # Sans jeu écrit : on garde les produits neutres des marques d'accessoires, pas les tapis d'une licence inconnue
        if not game and (brand == 'Bandai' or kind == 'mats'): continue
        n, d, c = name_fr(kind, name, game, brand, tr)
        n = last_words(n, game, magic)
        key = (n.lower(), brand, d, c)
        if len(n) > 110 or key in seen: continue
        seen.add(key)
        out.append({'i': pid, 't': kind, 'b': brand, 'g': game, 'n': n, 'd': d, 'c': c, 'e': name, 'p': round(price, 2)})
    out.sort(key=lambda x: -x['i'])
    (ROOT / 'public/data/accessoires.json').write_text(json.dumps({'date': date.today().isoformat(), 'items': [[x[k] for k in 'itbgndcep'] for x in out]}, ensure_ascii=False, separators=(',', ':')))
    print(len(out), 'accessoires')


if __name__ == '__main__': main()
