"""Relie les produits fermés TCGplayer (boosters, displays, blisters, coffrets…) à leur fiche Cardmarket, pour leur prix européen.
Écrit api/_scelleIds.ts. À relancer quand une extension sort : python3 -I scripts/scelle.py [dossier de travail]
Un produit n'est relié que si les deux noms disent la même chose (extension, type, carte promo) et que les prix se ressemblent (moins de 4 fois : le nom est déjà le même).
Les autres gardent le prix américain converti."""
import json, os, re, sys, time, unicodedata, urllib.request
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor

W = sys.argv[1] if len(sys.argv) > 1 else '/tmp/cardora-cm'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'api', '_scelleIds.ts')
CM = 'https://downloads.s3.cardmarket.com/productCatalog'
os.makedirs(W, exist_ok=True)
# jeu : (catégorie TCGplayer, jeu Cardmarket)
GAMES = {'pokemon': (3, 6), 'onepiece': (68, 18), 'lorcana': (71, 19), 'yugioh': (2, 3), 'magic': (1, 1), 'riftbound': (89, 22), 'digimon': (63, 17), 'gundam': (86, 24), 'fftcg': (24, 9), 'dbfw': (80, 13), 'swu': (79, 21), 'fab': (62, 16)}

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
FORMS = [(r'pre ?release', 'prerelease'), (r'build (and )?battle (box|kit|stadium)', r'bnb\2'), (r'elite trainer box(es)?', 'etb'), (r'premium checklane blisters?', 'blisterpremium'), (r'checklane blisters?', 'blister1'),
         (r'(single|1|one) ?pack blisters?', 'blister1'), (r'(3|three) ?pack blisters?', 'blister3'), (r'(2|two) ?pack blisters?', 'blister2'), (r'sleeved boosters?( packs?)?', 'sleeved'), (r'half booster (box|display)|booster box 18 boosters', 'halfbox'),
         (r'booster (box|display)(es)?( (24|36|30|12|20) (packs?|boosters?))?', 'bbox'), (r'boosters? bundles?', 'bbundle'), (r'boosters?( packs?)?$', 'pack'), (r'boosters? packs?', 'pack'), (r'(starter|structure|theme|battle) deck', r'\1deck')]
DROP = {'the', 'of', 'and', 'a', 'pokemon', 'tcg', 'lgs', 'retail', 'exclusive', 'trading', 'card', 'game', 'english', 'version', 'scarlet', 'violet', 'sword', 'shield', 'lorcana', 'disney', 'exclusiv'}
SKIP = re.compile(r'\bcase\b|code card|\bcoin\b|\bset of\b|art bundle|art set|\blot\b|\bempty\b|japanese|\bocg\b|korean|chinese|non english|common set|uncommon set|rare set|full set|token set|sleeves|binder|playmat|deck box', re.I)

def key(name):
    n = ''.join(c for c in unicodedata.normalize('NFKD', name.replace('&apos;', "'").replace('&#39;', "'").replace('&amp;', '&')) if not unicodedata.combining(c)).lower()
    n = re.sub(r"['’]", '', n).replace('&', ' and ')
    n = re.sub(r'\s+', ' ', re.sub(r'[^a-z0-9]+', ' ', n)).strip()
    n = re.sub(r'\b(lgs|retail|exclusive)\b', '', n); n = re.sub(r'\s+', ' ', n).strip()
    for a, b in FORMS: n = re.sub(r'\b(?:' + a + r')(?!\w)', b, n)
    return frozenset(w[:-1] if len(w) > 4 and w.endswith('s') else w for w in n.split() if w not in DROP)

num = lambda x: x if isinstance(x, (int, float)) and x > 0 else None
def mid(a):
    a = sorted(x for x in a if x); m = len(a) // 2
    return None if not a else a[m] if len(a) % 2 else (a[m - 1] + a[m]) / 2

out, show = {}, []
def one(game):
    cat, cm = GAMES[game]
    ns = [p for p in get(f'{CM}/productList/products_nonsingles_{cm}.json', f'n{cm}.json')['products'] if not SKIP.search(p['name'])]
    guide = {x['idProduct']: x for x in get(f'{CM}/priceGuide/price_guide_{cm}.json', f'g{cm}.json')['priceGuides']}
    by = defaultdict(list)
    for p in ns: by[key(p['name'])].append(p)
    groups = get(f'https://tcgcsv.com/tcgplayer/{cat}/groups', f'{cat}.json')['results']
    files = [(g['groupId'], w) for g in groups for w in ('products', 'prices')]
    with ThreadPoolExecutor(6) as p: got = dict(zip(files, p.map(lambda j: get(f'https://tcgcsv.com/tcgplayer/{cat}/{j[0]}/{j[1]}', f'{cat}-{j[0]}-{j[1]}.json')['results'], files)))
    ids, stat, bad = {}, Counter(), []
    for g in groups:
        price = {x['productId']: x for x in got[(g['groupId'], 'prices')]}
        for p in got[(g['groupId'], 'products')]:
            if any(e['name'] in ('Number', 'Rarity') for e in p['extendedData']) or SKIP.search(p['name']): continue
            x = price.get(p['productId']) or {}; us = num(x.get('marketPrice')) or num(x.get('midPrice'))
            if not us: continue
            stat['produits'] += 1
            hit = by.get(key(p['name']), [])
            if len(hit) != 1: stat['pas de fiche' if not hit else 'plusieurs fiches'] += 1; continue
            c = guide.get(hit[0]['idProduct'], {}); eu = mid([num(c.get('avg')), num(c.get('trend'))])
            if not eu: stat['sans prix européen'] += 1; continue
            r = eu / (us * RATE)
            if not .25 < r < 4: stat['prix trop loin'] += 1; bad.append((p['name'], hit[0]['name'], round(us * RATE, 1), eu)); continue
            ids[p['productId']] = hit[0]['idProduct']; stat['reliés'] += 1
            show.append((game, p['name'], hit[0]['name'], round(us * RATE, 1), round(eu, 1)))
    return game, ids, stat, bad
for game in GAMES:
    g, ids, stat, bad = one(game); out[g] = ids; print(g, dict(stat), flush=True)
    for b in bad[:4]: print('   trop loin', b)
json.dump(show, open(os.path.join(W, 'scelle-liens.json'), 'w'))

def b36(n):
    s = ''
    while n: n, r = divmod(n, 36); s = '0123456789abcdefghijklmnopqrstuvwxyz'[r] + s
    return s
with open(OUT, 'w') as f:
    f.write('/** Fait par scripts/scelle.py : produits fermés, « numéro TCGplayer:numéro Cardmarket » en base 36. Ne pas modifier à la main. */\nexport const SCELLE_IDS: Record<string, string> = {\n')
    for g, m in out.items(): f.write(f"  {g}: '{','.join(b36(a) + ':' + b36(b) for a, b in sorted(m.items()))}',\n")
    f.write('}\n')
