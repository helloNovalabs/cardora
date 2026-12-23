"""Relie chaque carte géante Pokémon (groupe TCGplayer 1528) à sa carte TCGdex (nom et photo en français) et à sa fiche géante Cardmarket (prix européen).
Écrit public/data/jumbos.json et la ligne « pokemon » de api/_cmIds.ts. À relancer quand de nouvelles géantes sortent : python3 -I scripts/jumbo.py

Carte : le lien exact de TCGdex quand il existe, sinon même nom et même numéro (et même total « 080/147 »).
Prix : la fiche « Jumbo » de TCGdex ; sinon la fiche du lot des géantes ajouté par Cardmarket en août et septembre 2018 ;
sinon, pour une promo, la seule autre fiche du même nom dans la même extension. Sans fiche sûre, le prix américain reste."""
import json, os, re, sys, time, urllib.parse, urllib.request
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor

W = sys.argv[1] if len(sys.argv) > 1 else '/tmp/cardora-cm/jumbo'
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
DEX, CM = 'https://api.tcgdex.net/v2', 'https://downloads.s3.cardmarket.com/productCatalog/productList/products_singles_6.json'
os.makedirs(W, exist_ok=True)

def ask(url, method='GET'):
    return urllib.request.urlopen(urllib.request.Request(url, method=method, headers={'User-Agent': 'Cardora/1.0'}), timeout=60)
def get(url, name, hours=24):
    f = os.path.join(W, name)
    if not os.path.exists(f) or time.time() - os.path.getmtime(f) > hours * 3600:
        for k in range(3):
            try: b = ask(url).read(); json.loads(b); open(f, 'wb').write(b); break
            except urllib.error.HTTPError as e:
                if e.code == 404: return None
                if k == 2: raise
            except Exception:
                if k == 2: raise
            time.sleep(1)
    return json.load(open(f))
def many(f, l):
    with ThreadPoolExecutor(8) as p: return dict(zip(l, p.map(f, l)))
card = lambda lang: lambda i: get(f'{DEX}/{lang}/cards/{urllib.parse.quote(i)}', f'{lang}-{i}.json')
norm = lambda s: re.sub(r'[^a-z0-9]', '', re.sub(r'\(.*?\)|\[.*?\]', '', s.replace('é', 'e')).lower())
num = lambda s: re.sub(r'^([A-Z]*)0+(?=\d)', r'\1', s.split('/')[0].upper().replace('SVP', ''))

giants = [p for p in get('https://tcgcsv.com/tcgplayer/3/1528/products', 'tcg.json')['results'] if any(e['name'] == 'Rarity' for e in p['extendedData'])]
total = {s['id']: s['cardCount']['official'] for s in get(f'{DEX}/en/sets', 'sets.json')}
by = defaultdict(list)
for c in get(f'{DEX}/en/cards', 'cards.json'): by[(norm(c['name']), num(c['localId']))].append(c['id'])
setof = lambda i: i[:i.rindex('-')]

# Vérifiées à la main : numéro ou total mal écrit par TCGplayer (« 49/99 » pour 49/149), nom écrit autrement
HAND = {211454: 'smp-SM240', 211457: 'bw7-49', 211491: 'xy11-26', 576949: 'swsh12.5-100', 180717: 'bwp-BW19',
        # Géantes des boîtes Legendary Collection, Expedition, Aquapolis et Skyridge : mêmes attaques et même pouvoir que la carte de l'extension
        210841: 'lc-3', 210842: 'lc-4', 210843: 'lc-7', 210844: 'lc-29', 180715: 'ecard1-1', 210845: 'ecard1-12', 210846: 'ecard1-29', 210847: 'ecard1-30',
        210848: 'ecard2-10', 210849: 'ecard2-11', 180716: 'ecard2-32', 210850: 'ecard2-37', 210851: 'ecard3-146', 210852: 'ecard3-147', 210853: 'ecard3-149', 210854: 'ecard3-150'}
# Deux Dracaufeu de coffret (Legendary Collection, Skyridge) ; aucune fiche sûre pour la géante du magazine CoroCoro, ni pour la réédition de Zygarde
HAND_CM = {210841: 362871, 210851: 362905, 211491: 363930, 180717: 363651,
           210842: 362872, 210843: 362873, 210844: 362874, 210853: 362907, 210854: 362908}  # TCGdex se trompe de fiche pour trois d'entre elles
NO_CM = {179079, 618848}
cand = {}
for p in giants:
    n = next((e['value'] for e in p['extendedData'] if e['name'] == 'Number'), '')
    if not re.search(r'\d', n): n = (re.search(r'- ?([A-Z]*\d+(?:/\d+)?)', p['name']) or ['', ''])[1]
    l = by.get((norm(re.split(r' - ', p['name'])[0]), num(n)), []) if n else []
    if '/' in n:
        k = [i for i in l if total.get(setof(i)) == int(re.sub(r'\D', '', n.split('/')[1]) or 0)]
        if l and not k: print('total différent, écartée', p['name'], n, [(i, total.get(setof(i))) for i in l])
        l = k
    cand[p['productId']] = [HAND[p['productId']]] if p['productId'] in HAND else l
PROMO = ('xyp', 'smp', 'swshp', 'svp', 'mep', 'bwp', 'hgssp', 'dpp')
ids = sorted({i for l in cand.values() for i in l} | {i for l in by.values() for i in l if setof(i) in PROMO})
en = many(card('en'), ids)
third = lambda i, big: [v.get('thirdParty') or {} for v in (en[i] or {}).get('variants_detailed') or [] if (v.get('size', '').lower() == 'jumbo') == big]
exact = {t['tcgplayer']: (i, t.get('cardmarket')) for i in ids for t in third(i, True) if t.get('tcgplayer')}

prods = {p['idProduct']: p for p in get(CM, 'cm.json')['products']}
same = defaultdict(list)
for p in prods.values(): same[(p['idExpansion'], p['name'])].append(p['idProduct'])
LOT = lambda q: (363600 <= q <= 363990 or 362850 <= q <= 362916) and 'Code Card' not in prods[q]['name']
lots = [q for q in prods if LOT(q)]
bare = lambda s: norm(re.sub(r'\b(Lv|LV)\.\d+', '', s)).replace('ex', 'x')
# Le nom et les attaques : « MCharizard EX [Wild Blaze] » n'est pas « MCharizard EX [Crimson Dive] »
moves = lambda s: {norm(x) for x in (re.search(r'\[(.*)\]', s) or ['', ''])[1].split('|')} - {''}
def giant_product(i, check=False):
    jumbo = [t['cardmarket'] for t in third(i, True) if t.get('cardmarket')]
    if jumbo and not check: return jumbo[0], 'TCGdex'
    std = ((en[i].get('pricing') or {}).get('cardmarket') or {}).get('idProduct')
    if std not in prods: return None, 'pas de fiche'
    mine = {std} | {t.get('cardmarket') for t in third(i, False)}
    rest = [q for q in same[(prods[std]['idExpansion'], prods[std]['name'])] if q not in mine]
    lot = [q for q in rest if LOT(q)]
    if len(lot) == 1: return lot[0], 'lot 2018'
    if LOT(std): return std, 'lot 2018'
    if len(rest) == 1 and setof(i) in PROMO: return rest[0], 'seule autre fiche'
    return None, 'pas sûr'

out, how, test = {}, Counter(), Counter()
for p in giants:
    t = p['productId']
    i, cm = exact.get(t) or (cand[t][0] if len(cand[t]) == 1 else None, None)
    if not i: how['sans carte'] += 1; out[t] = None; continue
    if not cm: cm, w = giant_product(i); how[w] += 1
    else: how['TCGdex exact'] += 1
    known = [x['cardmarket'] for x in third(i, True) if x.get('cardmarket')]
    if known:
        g, w = giant_product(i, True)
        test[(w, 'juste' if g in known else 'faux' if g else 'vide')] += 1
    out[t] = dict(i=i, cm=cm)
taken, more = set(HAND_CM.values()) | {x['cm'] for x in out.values() if x and x['cm']}, defaultdict(list)
alone = {}  # les géantes sans carte TCGdex qui ont quand même leur fiche
for p in giants:
    t, x = p['productId'], out[p['productId']]
    if x and x['cm'] or t in HAND_CM or t in NO_CM: continue
    me = bare(re.split(r' - ', p['name'])[0]); mine = {norm(a['name']) for a in ((en[x['i']] or {}).get('attacks') or []) + ((en[x['i']] or {}).get('abilities') or [])} if x else set()
    l = [q for q in lots if q not in taken and bare(prods[q]['name']) == me and (not x or not mine or mine <= moves(prods[q]['name']) or moves(prods[q]['name']) <= mine)]
    if len(l) == 1: more[l[0]].append(t)
for q, l in more.items():
    if len(l) == 1:
        t = l[0]; how['lot 2018, nom et attaques'] += 1; print('  lot :', next(p['name'] for p in giants if p['productId'] == t), '→', q, prods[q]['name'])
        if out[t]: out[t]['cm'] = q
        else: alone[t] = q
print('géantes', len(giants), dict(how)); print('contrôle des règles sur les fiches connues', dict(test))

LANGS = ('fr', 'es', 'de', 'it', 'pt')
SITE = dict(re.findall(r"'?([a-z0-9.]+)'?: '([A-Z0-9]+)'", re.search(r'const MAIN.*?\{(.*?)\n\}', open(os.path.join(ROOT, 'src/lib/subSeries.ts')).read(), re.S)[1]))
def alive(u):
    for k in range(3):
        try: return ask(u, 'HEAD').status == 200
        except urllib.error.HTTPError as e:
            if e.code in (403, 404): return False
        except Exception: pass
        time.sleep(1)
    return False
# La photo : « 1 » chez TCGdex, « 2 » sur le site officiel de la langue, rien si aucune des deux ne répond
def picture(job):
    i, l = job
    d = card(l)(i) or {}
    n = d.get('name')
    if d.get('image') and alive(d['image'] + '/low.webp'): return n, 1, d['image']
    code = SITE.get(setof(i))
    if code and l != 'en':
        k = i[i.rindex('-') + 1:]; new = code in ('MEP', 'SVP', 'MEE', 'SVE')
        cc = {'fr': 'fr-fr', 'es': 'es-es', 'de': 'de-de', 'it': 'it-it', 'pt': 'pt-br'}[l]
        L = {'fr': 'FR', 'es': 'ES', 'de': 'DE', 'it': 'IT', 'pt': 'PT-BR'}[l]
        if alive(f"https://assets.pokemon.com/{'static-assets/content-assets' if new else 'assets'}/cms2-{cc}/img/cards/web/{code}/{code}_{L}_{k.lstrip('0') if new else k}.png"): return n, 2, None
    return n, 0, None
jobs = [(i, l) for i in sorted({x['i'] for x in out.values() if x}) for l in ('en', *LANGS)]
with ThreadPoolExecutor(24) as pool: pics = dict(zip(jobs, pool.map(picture, jobs)))
used = Counter(x['i'] for x in out.values() if x)
names = {p['productId']: p['name'] for p in giants}
for t, x in out.items():
    if x and x['cm'] in prods and bare(prods[x['cm']]['name']) != bare(en[x['i']]['name']): print('NOM DIFFÉRENT', names[t], '|', prods[x['cm']]['name'])
table = {}
for t, x in out.items():
    if not x: continue
    # Deux géantes de la même carte (Pikachu 58/102 et sa réédition des 25 ans) : le prix va à l'ancienne
    if used[x['i']] > 1 and 'Anniversary' in names[t]: x['cm'] = None
    at = next((pics[(x['i'], l)][2] for l in ('en', *LANGS) if pics[(x['i'], l)][2]), None)
    table[t] = dict(i=x['i'], **({'at': at.split('tcgdex.net/')[1].split('/', 1)[1]} if at else {}), en=pics[(x['i'], 'en')][1], **{l: [pics[(x['i'], l)][0], pics[(x['i'], l)][1]] for l in LANGS if pics[(x['i'], l)][0]})
json.dump(table, open(os.path.join(ROOT, 'public/data/jumbos.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print('table', len(table), {l: (sum(l in x for x in table.values()), sum(l in x and x[l][1] > 0 for x in table.values())) for l in LANGS}, 'anglais', sum(x['en'] for x in table.values()))
cms = {t: x['cm'] for t, x in out.items() if x and x['cm']} | alone | HAND_CM
for t in NO_CM: cms.pop(t, None)
print('prix européen', len(cms), 'en double', [q for q, n in Counter(cms.values()).items() if n > 1])

def b36(n):
    s = ''
    while n: n, r = divmod(n, 36); s = '0123456789abcdefghijklmnopqrstuvwxyz'[r] + s
    return s
F = os.path.join(ROOT, 'api/_cmIds.ts'); src = re.sub(r"  pokemon: '.*',\n", '', open(F).read())
line = ','.join(f'{b36(t)}:{b36(q)}' for t, q in sorted(cms.items()))
open(F, 'w').write(src[:src.rindex('}')] + f"  pokemon: '{line}',\n}}\n")
print('SANS CARTE', [(t, names[t]) for t, x in out.items() if not x]); print('SANS PHOTO FR', [(t, names[t], x['i']) for t, x in table.items() if not x.get('fr', ['', 0])[1]])
