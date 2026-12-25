"""Corrige les liens Pokémon → Cardmarket de TCGdex : des centaines de cartes y pointent vers la fiche d'une autre carte
(même nom et autres attaques, holo et non holo inversées, rare secrète reliée à la version simple).
Un lien n'est gardé que s'il est prouvé : nom et attaques uniques dans l'extension, prix des deux marchés, ou numéros à la suite.
Écrit api/_pokeIds.ts (liens corrigés) et public/data/poke-wrong.json (toutes les cartes au lien faux, prix américain à défaut).
À relancer quand une extension sort : python3 -I scripts/pokemon.py"""
import difflib, json, os, re, sys, time, unicodedata, urllib.error, urllib.parse, urllib.request
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from itertools import permutations
from math import log

W = '/tmp/cardora-cm/pk/'; os.makedirs(W, exist_ok=True)
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
WRONG = os.path.join(ROOT, 'public/data/poke-wrong.json'); OUT = os.path.join(ROOT, 'api/_pokeIds.ts')
q = lambda s: urllib.parse.quote(s, safe='')
def get(url, name, hours=48):
    f = W + name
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

def n(s):
    s = unicodedata.normalize('NFKD', s.replace('δ', '').replace('♀', ' f').replace('♂', ' m').replace('&', 'and').replace('★', 'star').replace('◇', ''))
    return re.sub(r'[^a-z0-9!?]', '', s.lower())
def split(s):
    """« Unown [B] [Shuffle | Hidden Power] » → nom, attaques"""
    b = re.findall(r'\[(.*?)\]', s); a = frozenset()
    if b and ('|' in b[-1] or len(b[-1]) > 2): a = frozenset(n(x) for x in b[-1].split('|')); s = s[:s.rindex('[')]
    return n(re.sub(r'\bLv\.? ?\w+|\(.*?\)', '', s)), a

# Les produits et les prix du jour
S3 = 'https://downloads.s3.cardmarket.com/productCatalog/'
P = get(S3 + 'productList/products_singles_6.json', 'cm.json')['products']; by = {p['idProduct']: p for p in P}
G = {g['idProduct']: g for g in get(S3 + 'priceGuide/price_guide_6.json', 'guide.json')['priceGuides']}
EX = defaultdict(list)
# Les cartes géantes (scripts/jumbo.py) ont leur propre fiche : jamais celle d'une carte normale
GIANT = {int(x.split(':')[1], 36) for x in re.search(r"  pokemon: '(.*)',", open(os.path.join(ROOT, 'api/_cmIds.ts')).read())[1].split(',')}
for p in P:
    p['b'], p['a'] = split(p['name'])
    if p['idProduct'] not in GIANT: EX[p['idExpansion']].append(p)
def cmv(i):
    g = G.get(i) or {}
    for h in ('', '-holo'):
        v = sorted(x for x in (g.get(k + h) for k in ('avg', 'avg30', 'trend', 'avg7')) if x)
        if v: return v[len(v) // 2]
pid = lambda c: ((c.get('pricing') or {}).get('cardmarket') or {}).get('idProduct')
def tpv(c):
    t = (c.get('pricing') or {}).get('tcgplayer') or {}
    for k in ('normal', 'holofoil', 'unlimited', 'unlimited-holofoil'):
        if isinstance(t.get(k), dict): return (t[k].get('marketPrice') or t[k].get('midPrice') or 0) * .88 or None
base = lambda s: re.sub(r'\W|EX$|ex$|GX$', '', s).lower()

# Les cartes : toutes celles qui ont une homonyme dans leur extension, et celles déjà signalées
A = 'https://api.tcgdex.net/v2/en/'
old = json.load(open(WRONG)); WS = set(old); WSETS = {i.rsplit('-', 1)[0] for i in WS}
pool = ThreadPoolExecutor(24)
sets = [s for s in pool.map(lambda s: get(A + 'sets/' + q(s['id']), 's-' + q(s['id']) + '.json'), get(A + 'sets', 'sets.json')) if s and (s.get('serie') or {}).get('id') != 'tcgp']
ids = [c['id'] for s in sets for c in s['cards']]
C = {i: c for i, c in zip(ids, pool.map(lambda i: get(A + 'cards/' + q(i), 'c-' + q(i) + '.json'), ids)) if c}
bys = defaultdict(list)
for i, c in C.items(): bys[c['set']['id']].append(c)
# À reprouver aussi : les cartes sans fiche, et celles qui partagent la fiche d'une autre carte (24/12/2026)
use = defaultdict(list)
for i, c in C.items(): use[pid(c)].append(i)
SHARED = {i for p, l in use.items() if p and len(l) > 1 for i in l}; NONE = set(use[None])
WS |= SHARED | NONE
print('fiches partagées', len(SHARED), '; sans fiche', len(NONE))
print('cartes lues', len(C), flush=True)

def same(c, p):
    b = split(c['name'])[0]
    if c['set']['id'] == 'exu': b += n(urllib.parse.unquote(c['localId']))
    if b != p['b'] and not (len(b) > 3 and p['b'].startswith(b) and p['b'][len(b):] in ('g', 'c', 'gl', 'fb', '4', 'sp')) and not (min(len(b), len(p['b'])) > 9 and difflib.SequenceMatcher(None, b, p['b']).ratio() > .9 and not re.search(r'\d', b + p['b'])): return False
    a = [n(x['name']) for x in c.get('attacks') or [] if x.get('name')]
    if not a: return not p['a'] or bool(c.get('abilities')) or c['category'] != 'Pokemon'
    # Une machine technique ou un objet a une attaque, mais Cardmarket ne l'écrit pas
    if not p['a']: return c['category'] != 'Pokemon'
    return all(any(x == y or difflib.SequenceMatcher(None, x, y).ratio() > .85 for y in p['a']) for x in a)
cost = lambda t, v: abs(log(v / t)) if t and v else 2.5
def solve(l, ps):
    """La meilleure répartition des fiches selon les prix américains, et son avance sur la meilleure autre, carte par carte"""
    if len(l) > 5 or not len(l) <= len(ps) <= 9: return {}
    sc = sorted(((sum(cost(tpv(C[i]), cmv(p)) for i, p in zip(l, a)), a) for a in permutations(ps, len(l))), key=lambda x: x[0])
    s0, a0 = sc[0]
    return {i: (a0[k], next((s for s, a in sc if a[k] != a0[k]), 99) - s0) for k, i in enumerate(l) if tpv(C[i])}

def find(cs):
    if len(cs) < 5: return None
    full = [c for c in cs if c.get('attacks')]
    sc = sorted(((sum(any(p['a'] and same(c, p) for p in l) for c in full), -len(l), e) for e, l in EX.items() if len(l) < 4 * len(cs)), reverse=True)[:2]
    ok = full and sc and sc[0][0] >= .5 * len(full) and (len(sc) < 2 or sc[0][0] > sc[1][0])
    print('extension trouvée' if ok else 'extension inconnue', cs[0]['set']['id'], len(full), sc)
    return sc[0][2] if ok else None
R, why, left = {}, {}, []
# Vérifiées à la main : même carte, écrite autrement chez Cardmarket
HAND = {'dp6-58': 278207, 'pl2-42': 278616, 'ex6-98': 276274, 'ex4-48': 276025, 'ex13-103': 277073, 'ex8-98': 276501,
        # 25/12/2026 : cartes Star sans aucun prix, Suicune Star, et promos ou secrètes aux fiches voisines. Les autres Star ne sont pas reliées exprès :
        # Cardmarket y mêle des exemplaires abîmés, le prix américain ou celui des ventes (SOLD) est plus juste.
        'ex7-107': 276399, 'ex7-108': 276400, 'ex7-109': 276401, 'ex10-115': 276761, 'smp-SM247': 576719, 'smp-SM248': 576720, 'sm5-163': 316087,
        # 26/12/2026 : deux versions de la même carte partageaient une fiche (Pyroli-EX RC6 et RC28 : 43 € au lieu de 114 €)
        'g1-RC28': 288537, 'g1-RC32': 288541, 'xyp-XY196': 295185, 'xyp-XY188': 295181, 'xyp-XY190': 295182, 'xyp-XY191': 295177, 'xyp-XY193': 295184, 'xyp-XY177a': 311408, 'sm10-191': 372473, 'sm10-192': 372474, 'smp-SM231': 394837, 'smp-SM242': 449233}
EXP = {'tk-bw-e': 1630, 'tk-dp-l': 1628, 'sma': 2514, 'tk-xy-w': 1632, 'tk-xy-b': 1632}  # kits et coffre chromatique dont aucune carte n'est bien reliée
test = Counter()
for s, cs in bys.items():
    ok = Counter(by[pid(c)]['idExpansion'] for c in cs if c['id'] not in WS and pid(c) in by).most_common(1)
    # Aucune carte reliée (promos Noir et Blanc, Diamant et Perle) : l'extension Cardmarket qui a le plus de cartes au même nom et aux mêmes attaques
    e = EXP.get(s) or (ok[0][0] if ok else find(cs))
    if not e: left += [c['id'] for c in cs if c['id'] in WS]; continue
    M = {c['id']: tuple(sorted(p['idProduct'] for p in EX[e] if same(c, p))) for c in cs}
    gr = defaultdict(list)
    for i, m in M.items(): gr[m].append(i)
    todo = []
    def put(i, p, w):
        if i in WS or pid(C[i]) != p: R[i] = p; why[i] = w
    for m, l in gr.items():
        l.sort(key=lambda i: (len(re.sub(r'\d', '', C[i]['localId'])), int(re.sub(r'\D', '', C[i]['localId']) or 0), i))
        for i in l:
            if i in HAND: put(i, HAND[i], 'à la main')
        if not m: todo += [i for i in l if i in WS and i not in HAND]; continue
        if len(m) == 1 and len(l) == 1:
            i = l[0]; o = pid(C[i])
            # Une carte non signalée n'est changée que si le nouveau prix n'est pas nettement moins plausible
            if i in WS or cost(tpv(C[i]), cmv(m[0])) <= cost(tpv(C[i]), cmv(o)) + .7: put(i, m[0], 'fiche unique')
            continue
        now = [pid(C[i]) for i in l]; sure = len(set(now)) == len(now) and set(now) <= set(m)
        r = solve(l, m); need = 1.5 if not any(i in WS for i in l) else 1
        for i in l:
            p, gap = r.get(i, (None, 0))
            if sure and i not in WS: test[(gap >= need, p == pid(C[i]))] += 1
            if gap >= need: put(i, p, 'prix')
            elif i in WS: todo.append(i)
    # Numéros à la suite : la fiche entre celles des deux voisines
    num = {re.sub(r'\D', '', c['localId']): c['id'] for c in cs if c['localId'].isdigit()}; num = {int(k): v for k, v in num.items()}
    link = lambda i: R.get(i) or (pid(C[i]) if i and i not in WS else None)
    for _ in range(3):
        for i in list(todo):
            if not C[i]['localId'].isdigit(): continue
            k = int(C[i]['localId']); a, b = link(num.get(k - 1)), link(num.get(k + 1))
            t = a + 1 if a and a + 1 in M[i] else b - 1 if b and b - 1 in M[i] else None
            if t and (a and b and b - a == 2 or t == min(M[i])): put(i, t, 'à la suite'); todo.remove(i)
    for i in list(todo):
        m = M[i]; l = gr[m]; used = {link(j) for j in l if j != i}
        if not m: continue
        free = [p for p in m if p not in used]; v = [cmv(p) for p in free if cmv(p)]
        # Une seule carte : la première fiche est la carte du booster, les suivantes sont des tirages à part (tampon, magasin)
        if len(l) == 1 and pid(C[i]) in (m[0], None): put(i, m[0], 'fiche de base'); todo.remove(i)
        elif len(l) == 1 and len({by[p]['idMetacard'] for p in m}) == 1 and m[1] - m[0] > 500: put(i, m[0], 'fiche de base'); todo.remove(i)
        # Fiches au même prix (énergies des kits) : dans l'ordre, une erreur ne change rien
        elif len(free) >= len([j for j in l if j in todo]) and v and (max(v) < .6 or max(v) < min(v) * 1.5): put(i, free[0], 'même prix'); todo.remove(i)
    # Cartes en deux moitiés : le haut porte le plus petit numéro
    for i in list(todo):
        if C[i]['name'].endswith('LEGEND'):
            pair = sorted((c['id'] for c in cs if c['name'] == C[i]['name']), key=lambda x: int(C[x]['localId'])); ps = [p for p in EX[e] if n(p['name'].split(' LEGEND')[0] + ' LEGEND') == n(C[i]['name'])]
            if len(pair) == len(ps) == 2:
                ps.sort(key=lambda p: 'Bottom' in p['name'])
                for x, p in zip(pair, ps): put(x, p['idProduct'], 'moitiés')
                todo = [x for x in todo if x not in pair]
    left += todo

# Deux cartes sur la même fiche : le lien le moins sûr est retiré
rank = ['à la main', 'fiche unique', 'moitiés', 'prix', 'à la suite', 'fiche de base', 'même prix']; own = {}
for i in sorted(R, key=lambda i: rank.index(why[i])):
    if R[i] in own: left.append(i)
    else: own[R[i]] = i
for i in left: R.pop(i, None)
# Une fiche partagée dont le lien reste plausible (bon nom, bonnes attaques, prix proche des États-Unis) n'est pas retirée
def fits(i):
    p = by.get(pid(C[i])); t, v = tpv(C[i]), cmv(pid(C[i]))
    return i not in old and p and pid(C[i]) not in own and same(C[i], p) and not (t and v and not 1 / 3 < v / t < 3)
left = [i for i in left if not fits(i)]
new = sorted(set(R) - set(old)); left = sorted(set(left))
print('règle du prix sur des cartes déjà bonnes (sûre, juste) :', dict(test))
print('signalées avant', len(old), '; reliées', len(set(R) & set(old)), Counter(why[i] for i in R if i in old).most_common(), '; en plus', len(new), Counter(why[i] for i in new).most_common(), '; douteuses', len(left), Counter(i.rsplit('-', 1)[0] for i in left).most_common(12))
json.dump({'R': R, 'why': {i: why[i] for i in R}, 'left': left}, open(W + '../poke-liens.json', 'w'))
def b36(k):
    s = ''
    while k: k, r = divmod(k, 36); s = '0123456789abcdefghijklmnopqrstuvwxyz'[r] + s
    return s
if '--essai' not in sys.argv:
    open(OUT, 'w').write("/** Fait par scripts/pokemon.py : « carte TCGdex:numéro Cardmarket en base 36 », pour les cartes que TCGdex relie à la mauvaise fiche. Ne pas modifier à la main. */\nexport const POKE_IDS = '" + ','.join(f'{i}:{b36(p)}' for i, p in sorted(R.items())) + "'\n")
    # Toutes les cartes au lien faux : si les bons prix ne se chargent pas, l'appli prend le prix américain, jamais celui d'une autre carte
    json.dump(sorted(set(R) | set(left)), open(WRONG, 'w'), ensure_ascii=False)
