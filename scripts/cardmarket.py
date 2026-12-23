"""Relie les cartes TCGplayer (One Piece, Lorcana, Yu-Gi-Oh!, Digimon… : la liste est dans GAMES) à leur fiche Cardmarket, pour leur prix européen.
Écrit api/_cmIds.ts. À relancer quand une extension sort : python3 -I scripts/cardmarket.py [dossier de travail]

Lorcana : la table de lorcanajson.org. Les autres : par extension, numéro (ou nom) et rang de prix.
  - une extension n'est reliée que si ses prix ressemblent nettement à une seule extension Cardmarket (édition anglaise ou japonaise) ;
  - une carte n'est reliée que si les deux sites ont autant de versions, et que leurs prix les départagent sans doute possible.
Contrôle du 23/12/2026 : la même méthode sur Lorcana, où la bonne réponse est connue, donne 5 erreurs sur 3 229, toutes à quelques centimes.
Contrôle sur 44 extensions Magic (Scryfall connaît la bonne réponse) : 6 999 cartes, 5 avec un prix nettement faux.
Laissés de côté, trop de liens douteux : Weiss Schwarz, Vanguard, Force of Will, Battle Spirits, Star Wars Destiny, Dragoborne, Sorcery, WoW.
Pour essayer un seul jeu sans toucher la table : python3 -I scripts/cardmarket.py /tmp/cardora-cm digimon
Une carte non reliée garde le prix américain converti."""
import json, math, os, re, sys, time, unicodedata, urllib.request
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor

W = sys.argv[1] if len(sys.argv) > 1 else '/tmp/cardora-cm'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'api', '_cmIds.ts')
CM = 'https://downloads.s3.cardmarket.com/productCatalog'
os.makedirs(W, exist_ok=True)

def get(url, name):
    f = os.path.join(W, name)
    if not os.path.exists(f) or time.time() - os.path.getmtime(f) > 12 * 3600:
        for k in range(3):
            try:
                b = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Cardora/1.0'}), timeout=60).read()
                json.loads(b); open(f, 'wb').write(b); break
            except Exception:
                if k == 2: raise
                time.sleep(2)
    return json.load(open(f))

RATE = get('https://api.frankfurter.dev/v1/latest?base=USD&symbols=EUR', 'rate.json')['rates']['EUR']
def mid(a):
    a = sorted(x for x in a if x and x > 0); m = len(a) // 2
    return None if not a else a[m] if len(a) % 2 else (a[m - 1] + a[m]) / 2
plain = lambda s: ''.join(c for c in unicodedata.normalize('NFKD', s.replace('&apos;', "'").replace('&#39;', "'").replace('&quot;', '"').replace('&amp;', '&')) if not unicodedata.combining(c))
norm = lambda s: re.sub(r'[^a-z0-9]', '', re.sub(r'\(.*?\)|\[.*?\]', '', plain(s)).lower())
CODE = r'((?:[A-Z]+\d*|\d+)-\d+)'

def link(cat, cm, code, keep=None, only=None, part=None, foils=False):
    """code : le numéro est dans le nom Cardmarket, « Uta (OP09-002) ». keep : ce qu'il faut garder d'entre les parenthèses, ex. la couleur
    d'une carte Flesh and Blood. only : ne regarder que ces fiches Cardmarket (deux jeux Dragon Ball partagent le même fichier).
    part : les cartes que Cardmarket range dans une extension à part (Hyperspace de Star Wars). foils : chaque brillante a sa propre fiche Cardmarket."""
    products = get(f'{CM}/productList/products_singles_{cm}.json', f'p{cm}.json')['products']
    guide = {x['idProduct']: x for x in get(f'{CM}/priceGuide/price_guide_{cm}.json', f'g{cm}.json')['priceGuides']}
    groups = get(f'https://tcgcsv.com/tcgplayer/{cat}/groups', f'{cat}.json')['results']
    files = [(g['groupId'], w) for g in groups for w in ('products', 'prices')]
    with ThreadPoolExecutor(4) as p: got = dict(zip(files, p.map(lambda j: get(f'https://tcgcsv.com/tcgplayer/{cat}/{j[0]}/{j[1]}', f'{cat}-{j[0]}-{j[1]}.json')['results'], files)))

    def value(p, foil):
        g = guide.get(p['idProduct'])
        if not g: return None
        n = mid([x for x in (g.get('avg'), g.get('avg30'), g.get('trend'), g.get('avg7')) if x and x >= (g.get('low') or 0) / 2])
        f = mid([g.get(k + '-foil') for k in ('avg', 'avg30', 'trend', 'avg7')])
        return (f or n) if foil else (n or f)
    name = lambda n: norm(n) + ''.join(re.findall(keep, n) if keep else [])
    key = (lambda n: (re.findall(r'\(' + CODE, n) or [''])[-1]) if code else name
    exps = defaultdict(lambda: defaultdict(list))
    for p in products:
        if only and not only(p['name']): continue
        if key(p['name']): exps[p['idExpansion']][key(p['name'])].append(p)

    ids, shiny, stat = {}, {}, Counter()
    for g, side in [(g, k) for g in groups for k in ((False, True) if part else (None,))]:
        price = defaultdict(dict)
        for x in got[(g['groupId'], 'prices')]:
            m, l = x['marketPrice'], x['lowPrice']
            price[x['productId']][x['subTypeName']] = (l if l and l > 5 and m < l / 2 else m) if m else x['midPrice']
        cards = defaultdict(list)
        for p in got[(g['groupId'], 'products')]:
            num = next((e['value'] for e in p['extendedData'] if e['name'] == 'Number'), None)
            num = num and (re.match(CODE, num) or [num])[0]
            if not num or (part and bool(re.search(part, p['name'])) != side): continue
            q = price[p['productId']]
            y, main = num if code else name(p['name'].replace(' - ', ' ')), 'Normal' if 'Normal' in q else next(iter(q), None)
            cards[y].append(dict(id=p['productId'], v=q.get(main) or 0, foil=bool(q) and all(re.search('foil|holo', k, re.I) for k in q)))
            if foils: cards[y] += [dict(id=p['productId'], v=v or 0, foil=False, more=True) for k, v in q.items() if k != main]
        total = sum(map(len, cards.values()))
        if not total: continue
        best = []
        for e, x in exps.items():
            both = set(cards) & set(x)
            if len(both) < .6 * len(cards) or len(both) < .6 * len(x): continue
            same = [y for y in both if len(cards[y]) == len(x[y])]
            gap = sorted(abs(math.log(c['v'] * RATE / w)) for y in same
                         for c, p in zip(sorted(cards[y], key=lambda c: c['v']), sorted(x[y], key=lambda p: value(p, False) or 0))
                         if c['v'] * RATE > .5 and (w := value(p, c['foil'])))
            if gap: best.append((gap[len(gap) // 2] - .3 * len(same) / len(cards), gap[len(gap) // 2], e))
        best.sort()
        if not best or best[0][1] > .75 or (len(best) > 1 and best[1][0] - best[0][0] < .05):
            stat['extension non reliée'] += total
            if total > 14: print('  non reliée :', g['name'], total, side or '', [(e, round(q, 2), len(exps[e])) for _, q, e in best[:3]])
            continue
        for y, l in cards.items():
            ps = exps[best[0][2]].get(y, [])
            if len(ps) != len(l) or (len(l) > 1 and any(not c['v'] for c in l)): stat['versions différentes'] += len(l); continue
            l = sorted(l, key=lambda c: c['v']); ps = sorted(ps, key=lambda p: value(p, False) or 0)
            u = [c['v'] * RATE for c in l]; w = [value(p, c['foil']) or 0 for c, p in zip(l, ps)]
            doubt = {k for a in range(len(l) - 1) if max(u[a + 1], w[a + 1]) >= 2 and (u[a + 1] < 1.25 * max(u[a], .05) or w[a + 1] < 1.25 * max(w[a], .05)) for k in (a, a + 1)}
            for a, (c, p) in enumerate(zip(l, ps)):
                if a in doubt or not w[a] or (len(l) > 1 and max(u[a], w[a]) > 2 and not .25 < u[a] / w[a] < 4): stat['doute'] += 1; continue
                if c.get('more'): shiny.setdefault(c['id'], p['idProduct']); continue
                ids[c['id']] = p['idProduct']; stat['reliées'] += 1
    return {k: (v, shiny.get(k)) for k, v in ids.items()} if foils else ids, stat

FW = lambda n: '[Fusion World]' in n
GAMES = {
    'onepiece': (68, 18, True), 'riftbound': (89, 22, False), 'digimon': (63, 17, True), 'gundam': (86, 24, True), 'fftcg': (24, 9, True),
    'dbfw': (80, 13, True, None, FW), 'dbs': (27, 13, False, None, lambda n: not FW(n)), 'swu': (79, 21, False, None, None, 'Hyperspace|Prestige|Showcase|Serialized'), 'fab': (62, 16, False, r'\((Red|Yellow|Blue)\)', None, None, True),
    'cyberpunk': (92, 23, False), 'yugioh': (2, 3, False),
}
out = {}
for game, x in GAMES.items():
    if len(sys.argv) > 2 and game not in sys.argv[2].split(','): continue
    out[game], stat = link(*x); print(game, dict(stat), flush=True)
if len(sys.argv) > 2: json.dump(out, open(os.path.join(W, f'essai-{sys.argv[2]}.json'), 'w')); sys.exit()  # essai : la table n'est pas touchée
links = [c.get('externalLinks', {}) for c in get('https://lorcanajson.org/files/current/en/allCards.json', 'lorcana.json')['cards']]
out['lorcana'] = {x['tcgPlayerId']: x['cardmarketId'] for x in links if x.get('tcgPlayerId') and x.get('cardmarketId')}
print('lorcana', len(out['lorcana']))

def b36(n):
    s = ''
    while n: n, r = divmod(n, 36); s = '0123456789abcdefghijklmnopqrstuvwxyz'[r] + s
    return s
# Les géantes Pokémon (scripts/jumbo.py) et les japonaises (scripts/pokemonjp.py) : on garde leurs lignes
kept = re.findall(r"  pokemon(?:jp)?: '.*',\n", open(OUT).read()) if os.path.exists(OUT) else []
with open(OUT, 'w') as f:
    f.write('/** Fait par scripts/cardmarket.py : « numéro TCGplayer:numéro Cardmarket » (puis la fiche de la brillante) en base 36. Ne pas modifier à la main. */\nexport const CM_IDS: Record<string, string> = {\n')
    for g, m in out.items(): f.write(f"  {g}: '{','.join(':'.join(b36(x) for x in (a, *(b if isinstance(b, tuple) else (b,))) if x) for a, b in sorted(m.items()))}',\n")
    f.writelines(kept)
    f.write('}\n')
