"""Relie à TCGplayer les cartes Pokémon que TCGdex laisse sans prix américain (promos Noir et Blanc, XY, kits, coffre chromatique…).
Écrit public/data/poke-us.json : carte TCGdex → [extension, produit] chez TCGplayer. À lancer après scripts/pokemon.py, qui lit les fiches :
    python3 -I scripts/pokemon-us.py"""
import json, os, re, unicodedata, urllib.request
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
W = '/tmp/cardora-cm/pk/'; T = '/tmp/cardora-cm/tcg3/'; os.makedirs(T, exist_ok=True)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../public/data/poke-us.json')
def get(path):
    f = T + path.replace('/', '-') + '.json'
    if not os.path.exists(f): open(f, 'wb').write(urllib.request.urlopen(urllib.request.Request('https://tcgcsv.com/tcgplayer/3/' + path, headers={'User-Agent': 'Cardora/1.0.0'}), timeout=40).read())
    return json.load(open(f))['results']
groups = [g['groupId'] for g in get('groups')]
with ThreadPoolExecutor(4) as p: prods = dict(zip(groups, p.map(lambda g: get(f'{g}/products'), groups)))
n = lambda s: re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFKD', re.sub(r'\(.*?\)|\[.*?\]| - .*$', '', s)).lower())
num = lambda s: re.sub(r'^([A-Z]*)0+(?=\d)', r'\1', str(s).split('/')[0].strip().upper())
at, home = defaultdict(list), {}
for g, l in prods.items():
    for x in l:
        home[x['productId']] = g
        k = next((e['value'] for e in x.get('extendedData', []) if e['name'] == 'Number'), None)
        if k: at[g, num(k)].append(x)
C = [json.load(open(W + f)) for f in os.listdir(W) if f.startswith('c-') and os.path.getsize(W + f) > 9]
def ids(c): return {v['productId'] for v in ((c.get('pricing') or {}).get('tcgplayer') or {}).values() if isinstance(v, dict) and v.get('productId') in home}
SET = {'bwp': 1407, 'dpp': 1421, 'xyp': 1451, 'np': 1423, 'sma': 2594, 'hgssp': 1453, 'smp': 1861, 'swshp': 2545}
votes = defaultdict(Counter)
for c in C:
    for i in ids(c): votes[c['set']['id']][home[i]] += 1
def link(c):
    s = c['set']['id']; g = SET.get(s) or (votes[s].most_common(1)[0][0] if votes[s] else None)
    a = n(c['name']); l = [x for x in at.get((g, num(c['localId'])), []) if n(x['name']) == a or a and (n(x['name']).startswith(a) or a.startswith(n(x['name'])))]
    # Plusieurs tirages (tampon, dessin alternatif) : le nom simple
    l = [x for x in l if '(' not in x['name']] or l
    return [g, l[0]['productId']] if len(l) == 1 else None
ok = Counter(); out = {}
for c in C:
    r, known = link(c), ids(c)
    if known: ok[None if not r else r[1] in known] += 1
    elif r: out[c['id']] = r
print('cartes déjà reliées : même réponse', ok[True], ', autre', ok[False], ', sans réponse', ok[None], '; nouvelles', len(out), Counter(i.rsplit('-', 1)[0] for i in out).most_common(30))
assert ok[False] < .01 * ok[True]
json.dump(dict(sorted(out.items())), open(OUT, 'w'), separators=(',', ':'))
