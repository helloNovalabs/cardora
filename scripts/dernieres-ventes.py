"""La dernière vente connue de chaque produit que TCGplayer ne vend plus assez pour en donner un prix. Écrit public/data/ventes/<catégorie>.json, lu par src/lib/tcg.ts.
    python3 -I scripts/dernieres-ventes.py <dossier de travail>
Un relevé tous les 45 jours depuis février 2024 (archives de TCGCSV). À refaire une fois par mois.
Une carte sans aucune annonce aujourd'hui n'a plus de ligne chez TCGplayer : on reprend sa dernière vente, toutes versions confondues, sinon sa dernière annonce (3e chiffre : 1).
Même règle que saneMarket (src/lib/priceAvg.ts) : un prix de vente dix fois sous l'annonce la moins chère ne compte pas."""
import datetime, glob, json, os, re, subprocess, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__)); W = sys.argv[1]
RAW, ARCH, OLD = (os.path.join(W, d) for d in ('raw', 'arch', 'old2'))
OUT = os.path.join(HERE, '..', 'public', 'data', 'ventes')
for d in (RAW, ARCH, OLD, OUT): os.makedirs(d, exist_ok=True)
src = open(os.path.join(HERE, '..', 'src', 'lib', 'games.ts')).read()
CATS = sorted({int(x) for x in re.findall(r"tcg: (\d+)", src)} | {int(m[1]) for m in re.finditer(r"^\s+T\('\w+', (?:'[^']*'|\"[^\"]*\"), (\d+),", src, re.M)} | {85})
today = datetime.date.today()

def fetch(url, f, days=1):
    if not os.path.exists(f) or time.time() - os.path.getmtime(f) > days * 86400:
        for k in range(4):
            try:
                b = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Cardora/1.0.0', 'Accept': '*/*'}), timeout=100).read()
                open(f, 'wb').write(b); break
            except Exception as e:
                if getattr(e, 'code', 0) in (403, 404): return None
                if k == 3: raise
                time.sleep(3)
    return f
def rows(f): return json.load(open(f))['results'] if f and os.path.exists(f) else []
def sane(p):
    m, l = p['marketPrice'], p['lowPrice']
    return m if m and not (l and l > 5 and m < l / 10) else None
def main(ps):  # la ligne que l'appli montre : la version Normale, sinon une qui a un prix
    return next((p for p in ps if p['subTypeName'] == 'Normal'), None) or next((p for p in ps if sane(p)), ps[0])
def by_id(l):
    d = {}
    for p in l: d.setdefault(p['productId'], []).append(p)
    return d

jobs = [(c, g['groupId']) for c in CATS for g in rows(fetch(f'https://tcgcsv.com/tcgplayer/{c}/groups', os.path.join(RAW, f'{c}-groups')))]
with ThreadPoolExecutor(6) as p: files = list(p.map(lambda j: fetch(f'https://tcgcsv.com/tcgplayer/{j[0]}/{j[1]}/prices', os.path.join(RAW, f'{j[0]}-{j[1]}-prices')), jobs))
need, today_rows, asked = {}, set(), set()
for (c, _), f in zip(jobs, files):
    for i, ps in by_id(rows(f)).items():
        today_rows.add((c, i))
        if any(x['lowPrice'] for x in ps): asked.add((c, i))
        m = main(ps)
        if not sane(m): need[c, i] = m['subTypeName']
print(len(jobs), 'extensions,', len(need), 'produits sans vente récente')

have = sorted(f[:10] for f in os.listdir(ARCH) if f.endswith('.7z'))
days = have if have and (today - datetime.date.fromisoformat(have[-1])).days < 30 else [str(today - datetime.timedelta(days=4 + 45 * k)) for k in range(40)]
days = [d for d in days if d >= '2024-02-15']
def unpack(d):
    if os.path.isdir(os.path.join(OLD, d)): return
    f = fetch(f'https://tcgcsv.com/archive/tcgplayer/prices-{d}.ppmd.7z', os.path.join(ARCH, d + '.7z'), 9999)
    if f: subprocess.run(['bsdtar', '-xf', f, '-C', OLD, *[a for c in CATS for a in ('--include', f'{d}/{c}/*')]], capture_output=True)
with ThreadPoolExecutor(4) as p: list(p.map(unpack, days))
def read(d):
    got, gone, ask = {}, {}, {}
    for c in CATS:
        for f in glob.glob(os.path.join(OLD, d, str(c), '*', 'prices')):
            for x in rows(f):
                k = (c, x['productId'])
                if need.get(k) == x['subTypeName'] and sane(x): got[k] = sane(x)
                # Plusieurs versions le même jour : la moins chère
                if k not in today_rows and sane(x): gone[k] = min(sane(x), gone.get(k, 9e9))
                if k not in asked and x['lowPrice'] and x['lowPrice'] < 20000: ask[k] = min(x['lowPrice'], ask.get(k, 9e9))
    return {**got, **gone}, ask
out = {}
seen = {}
for d in sorted(days, reverse=True):
    got, ask = read(d)
    for k, v in got.items(): out.setdefault(k, [v, d])
    for k, v in ask.items(): seen.setdefault(k, [v, d, 1])
for k, v in seen.items(): out.setdefault(k, v)
n = 0
for c in CATS:
    t = {str(i): x for (k, i), x in sorted(out.items()) if k == c}; f = os.path.join(OUT, f'{c}.json')
    if t: json.dump(t, open(f, 'w'), separators=(',', ':')); n += os.path.getsize(f)
    elif os.path.exists(f): os.remove(f)
    a = sum(k == c for k, _ in need)
    if a: print(c, a, 'sans vente récente,', len(t), 'retrouvées')
print(len(out), 'ventes,', n // 1024, 'Ko')
