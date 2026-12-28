"""Relie les cartes Pokémon japonaises (TCGplayer, catégorie 85) à leur fiche Cardmarket, pour leur prix européen.
Le lien vient de TCGdex, qui donne les deux numéros sur la même carte. Il n'est gardé que si les deux sites nomment le même Pokémon.
Les extensions que TCGdex ne relie pas : Cardmarket les range dans l'ordre des numéros. On retrouve l'extension par la suite de ses noms
(vérifié sur les 48 déjà reliées : 48 justes, 5 364 cartes sur 5 371), puis chaque carte par son nom et son rang. Tout ce qui est ambigu est laissé.
Écrit la ligne « pokemonjp » de api/_cmIds.ts. À relancer quand une extension sort : python3 -I scripts/pokemonjp.py
Elle réécrit toute la ligne : remettre ensuite les 45 promos reliées par leurs attaques (docs/outils-essai/prix/reste/japonais-attaques.py)."""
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
T_URL = T = 'https://tcgcsv.com/tcgplayer/85'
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
# ----- les extensions sans lien : par la suite des noms -----
import difflib
def plain(s, cmk=False):
    s = unicodedata.normalize('NFKD', s.replace('δ', '').replace('&#39;', "'").replace('&apos;', "'").replace('☆', ' star').replace('★', ' star'))
    s = re.sub(r'\[.*?\]|\(.*?\)', '', s)
    if not cmk: s = re.sub(r' - [A-Z0-9/-]*\d[A-Z0-9a-z/-]*\s*$| - .*$', '', s)
    return re.sub(r'[^a-z0-9]', '', re.sub(r'\b(Lv|LV)\.? ?\d+\b', '', s).lower())
VAR = re.compile(r'\((?!.*(delta|star))[^)]*(ball|pattern|holo|reverse|mirror|stamp|prerelease|staff|1st|unlimited|jumbo|error|deck|alt|promo|foil|winner|team|energy)[^)]*\)|\[(?!.*\d)', re.I)
full = {p['idProduct']: p for p in get(S3, 'cm.json')['products']}
E, T, inv, group = defaultdict(list), defaultdict(list), defaultdict(set), {}
for i in sorted(full): E[full[i]['idExpansion']].append((i, plain(full[i]['name'], True)))
for e, l in E.items():
    for _, w in l: inv[w].add(e)
for g in groups:
    for p in (get(f"{T_URL}/{g['groupId']}/products", f"g-{g['groupId']}.json") or {}).get('results', []):
        num = next((x['value'] for x in p['extendedData'] if x['name'] == 'Number'), None)
        group[p['productId']] = g['groupId']
        if num and not VAR.search(p['name']):
            m = re.search(r'\d+', num); T[g['groupId']].append((int(m[0]) if m else 9999, p['productId'], plain(p['name'])))
votes = defaultdict(Counter)
for a, b in out.items(): votes[group[a]][full[b]['idExpansion']] += 1
def best(l):
    a, sc = Counter(w for _, _, w in l), Counter()
    for w in a: sc.update(inv[w])
    r = []
    for e, _ in sc.most_common(25):
        b = Counter(w for _, w in E[e]); r.append((sum((a & b).values()) / max(1, sum((a | b).values())), e))
    return sorted(((difflib.SequenceMatcher(None, [w for _, _, w in l], [w for _, w in E[e]], autojunk=False).ratio(), e) for _, e in sorted(r, reverse=True)[:6]), reverse=True)
def choose(l):
    r = best(l)
    if len(l) < 8 or not r: return None
    (a, e), (b, f) = r[0], r[1] if len(r) > 1 else (0, 0)
    if a >= .6 and a - b >= .1 or a >= .97 and a - b >= .05: return a, e
    # Presque la même suite ailleurs : l'édition chinoise, créée bien après la japonaise
    return (a, min(e, f)) if min(a, b) >= .95 and abs(e - f) > 300 else None
used, have, near = {next(iter(c)) for c in votes.values()}, set(out.values()), Counter()
for g, l in sorted(T.items(), key=lambda x: -len(x[1])):
    l.sort()
    if g in votes: ratio, e = 1, votes[g].most_common(1)[0][0]
    else:
        c = choose(l)
        if not c or c[1] in used: near['extensions laissées'] += 1; near['cartes laissées'] += len(l); continue
        ratio, e = c; used.add(e); near['extensions reliées'] += 1
    promo = ratio < .85 or 'promo' in next(x['name'] for x in groups if x['groupId'] == g).lower()
    A, B = defaultdict(list), defaultdict(list)
    for n, p, w in l: A[w].append((n, p))
    for i, w in E[e]: B[w].append(i)
    for w, x in A.items():
        # Plusieurs cartes du même nom : dans l'ordre des numéros. Les promos ne sont pas rangées ainsi : un seul nom, sinon rien
        if len(x) != len(B[w]) or len({n for n, _ in x}) != len(x) or promo and len(x) > 1: continue
        for (_, p), i in zip(x, B[w]):
            if p not in out and i not in have: out[p] = i; have.add(i); near['cartes reliées'] += 1
print(dict(near), 'total', len(out))
def b36(n):
    s = ''
    while n: n, r = divmod(n, 36); s = '0123456789abcdefghijklmnopqrstuvwxyz'[r] + s
    return s
src = re.sub(r"  pokemonjp: '.*',\n", '', open(F).read())
open(F, 'w').write(src[:src.rindex('}')] + "  pokemonjp: '" + ','.join(f'{b36(a)}:{b36(b)}' for a, b in sorted(out.items())) + "',\n}\n")
