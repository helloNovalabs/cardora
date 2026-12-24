"""Relie les extensions Yu-Gi-Oh! de YGOPRODeck à celles de TCGplayer quand leurs noms diffèrent, d'après les numéros des cartes.
Écrit public/data/ygo-groupes.json, lu par src/lib/tcg.ts et api/alerts.ts.
À relancer quand une extension Yu-Gi-Oh! reste sans prix : python3 -I scripts/ygo-groupes.py [dossier de cache]"""
import collections, json, os, re, sys, tempfile, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
RAW = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), 'cardora-ygo')
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'data', 'ygo-groupes.json')
os.makedirs(RAW, exist_ok=True)

def get(url, name):
    f = os.path.join(RAW, name)
    if not os.path.exists(f) or time.time() - os.path.getmtime(f) > 86400:
        for k in range(4):
            try:
                b = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Cardora/1.0.0'}), timeout=90).read()
                json.loads(b); open(f, 'wb').write(b); break
            except Exception:
                if k == 3: raise
                time.sleep(3)
    return json.load(open(f))

number = lambda n: re.sub(r'-[A-Z]{2}(?=\d)', '-EN', n.upper())
low = lambda s: s.strip().lower()
short = lambda s: re.sub('^the ', '', low(s))
words = lambda s: set(re.findall(r'[a-z0-9]+', s.lower()))

groups = get('https://tcgcsv.com/tcgplayer/2/groups', '2-groups')['results']
with ThreadPoolExecutor(6) as p:
    products = list(p.map(lambda g: get(f"https://tcgcsv.com/tcgplayer/2/{g['groupId']}/products", f"2-{g['groupId']}-products")['results'], groups))
name = {g['groupId']: g['name'] for g in groups}
known = {low(g['name']) for g in groups} | {short(g['name']) for g in groups}
where = collections.defaultdict(set)
for g, l in zip(groups, products):
    for x in l:
        k = next((e['value'] for e in x['extendedData'] if e['name'] == 'Number'), None)
        if k: where[number(k)].add(g['groupId'])
sets = collections.defaultdict(set)
for c in get('https://db.ygoprodeck.com/api/v7/cardinfo.php', 'ygo-all')['data']:
    for s in c.get('card_sets') or []: sets[s['set_name']].add(number(s['set_code']))

out = {}
for s, codes in sets.items():
    if low(s) in known or short(s) in known: continue
    left, l = set(codes), []
    while left:
        c = collections.Counter(g for k in left for g in where.get(k, ()))
        if not c: break
        # Le groupe qui a le plus de ces numéros ; à égalité, le nom le plus proche
        b = max(c, key=lambda g: (c[g], len(words(s) & words(name[g])) / len(words(s) | words(name[g])), -g))
        l.append(b); left = {k for k in left if b not in where.get(k, ())}
    if l: out[s.strip()] = l
json.dump(dict(sorted(out.items())), open(OUT, 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(out), 'extensions reliées')
