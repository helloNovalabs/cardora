"""Relie les cartes Pokémon japonaises (TCGplayer, catégorie 85) à leur fiche Cardmarket, pour leur prix européen.
Le lien vient de TCGdex, qui donne les deux numéros sur la même carte. Il n'est gardé que si les deux sites nomment le même Pokémon.
Écrit la ligne « pokemonjp » de api/_cmIds.ts. À relancer quand une extension sort : python3 -I scripts/pokemonjp.py"""
import json, os, re, sys, time, unicodedata, urllib.error, urllib.parse, urllib.request
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor

W = '/tmp/cardora-cm/jp'; os.makedirs(W, exist_ok=True)
F = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'api', '_cmIds.ts')
def get(url, name, hours=48):
    f = os.path.join(W, name)
    if os.path.exists(f) and time.time() - os.path.getmtime(f) < hours * 3600: return json.load(open(f))
    for k in range(4):
        try:
            b = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Cardora/1.0'}), timeout=60).read()
            d = json.loads(b); open(f, 'wb').write(b); return d
        except urllib.error.HTTPError as e:
            if e.code == 404: return None
        except Exception: pass
        time.sleep(1 + k)
    raise SystemExit('source en panne : ' + url)
A = 'https://api.tcgdex.net/v2/ja/'; q = lambda s: urllib.parse.quote(s, safe='')
pool = ThreadPoolExecutor(20)
sets = list(pool.map(lambda s: get(A + 'sets/' + q(s['id']), 's-' + q(s['id']) + '.json'), get(A + 'sets', 'sets.json')))
ids = [c['id'] for s in sets if s for c in s.get('cards') or []]
print('cartes japonaises', len(ids), flush=True)
cards = list(pool.map(lambda i: get(A + 'cards/' + q(i), 'c-' + q(i) + '.json'), ids))

S3 = 'https://downloads.s3.cardmarket.com/productCatalog/productList/products_singles_6.json'
cm = {p['idProduct']: p['name'] for p in get(S3, 'cm.json')['products']}
T = 'https://tcgcsv.com/tcgplayer/85'
groups = get(T + '/groups', 'groups.json')['results']
small = ThreadPoolExecutor(6)
tcg = {p['productId']: p['name'] for l in small.map(lambda g: get(f"{T}/{g['groupId']}/products", f"g-{g['groupId']}.json"), groups) if l for p in l['results']}
def name(s):
    s = unicodedata.normalize('NFKD', s.replace('δ', '').replace('&#39;', "'"))
    return re.sub(r'[^a-z0-9]', '', re.sub(r'\(.*?\)|\[.*?\]|\bLv\.? ?\w+| - .*$|\s\d+/\w+.*$', '', s).lower())
pairs, stat = defaultdict(set), Counter()
for c in cards:
    for v in (c or {}).get('variants_detailed') or []:
        t = v.get('thirdParty') or {}
        a, b = t.get('tcgplayer'), t.get('cardmarket')
        if not a or not b: stat['un seul numéro'] += 1; continue
        pairs[a].add(b)
taken = Counter(b for l in pairs.values() for b in l)
out, odd = {}, []
for a, l in pairs.items():
    b = next(iter(l))
    if len(l) > 1: stat['plusieurs fiches'] += 1
    elif a not in tcg: stat['pas dans l’appli'] += 1
    elif b not in cm: stat['fiche disparue'] += 1
    elif taken[b] > 1: stat['fiche partagée'] += 1
    elif name(tcg[a]) != name(cm[b]) and not (len(name(cm[b])) > 3 and (name(cm[b]) in name(tcg[a]) or name(tcg[a]) in name(cm[b]))): stat['noms différents'] += 1; odd.append((tcg[a], cm[b][:40]))
    else: out[a] = b
print('reliées', len(out), 'sur', len(tcg), 'produits', dict(stat)); print('noms différents', odd[:25])
def b36(n):
    s = ''
    while n: n, r = divmod(n, 36); s = '0123456789abcdefghijklmnopqrstuvwxyz'[r] + s
    return s
src = re.sub(r"  pokemonjp: '.*',\n", '', open(F).read())
open(F, 'w').write(src[:src.rindex('}')] + "  pokemonjp: '" + ','.join(f'{b36(a)}:{b36(b)}' for a, b in sorted(out.items())) + "',\n}\n")
