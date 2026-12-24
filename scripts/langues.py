"""L'écart de prix entre la carte française et l'anglaise, carte par carte (Pokémon). Écrit public/data/langues/pokemon.json, lu par src/lib/games.ts (pokemonDetail).
    python3 -I scripts/langues.py <dossier du contrôle, avec pokemon.json> [2026-12]
Source : baromètre mensuel de Manakodex (annonce neuve la moins chère de chaque langue sur Cardmarket), libre avec un lien (CC BY 4.0) : le lien est sur la fiche de chaque carte.
Le dossier du contrôle vient de docs/outils-essai/prix/tout.mjs avec PRIX=1. À refaire une fois par mois, à la nouvelle édition.
Règle : 80 % l'écart de la carte (il se retrouve à 0,8-0,9 d'un mois à l'autre), 20 % celui de sa tranche de prix ; le prix affiché est au milieu des deux langues ;
si l'annonce la moins chère dans cette langue dit nettement moins, on fait la moyenne des deux."""
import collections, csv, datetime, io, json, math, os, re, statistics, sys, unicodedata, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__)); W = sys.argv[1]; ED = sys.argv[2] if len(sys.argv) > 2 else datetime.date.today().strftime('%Y-%m')
OUT = os.path.join(HERE, '..', 'public', 'data', 'langues', 'pokemon.json')
raw = urllib.request.urlopen(urllib.request.Request(f'https://manakodex.com/en/guides/pokemon-price-barometer/{ED}.csv', headers={'User-Agent': 'Mozilla/5.0'}), timeout=60).read().decode('utf-8-sig')
rows = list(csv.DictReader(io.StringIO(raw)))
flat = lambda s: re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFD', re.sub('[☆★]', 'star', (s or '').lower())).encode('ascii', 'ignore').decode())
num = lambda s: re.sub(r'^([A-Za-z]*)0*(?=\d)', r'\1', str(s).split('/')[0]).lower()

ours, price = collections.defaultdict(list), {}
for e in json.load(open(os.path.join(W, 'pokemon.json'))):
    for x in e.get('px', []):
        k = x[0].split(':', 1)[1]
        if k.isdigit() or not x[5]: continue
        ours[(num(x[1]), flat(x[2]))].append((e['id'], k)); price[k] = x[5]
# Une extension du baromètre = celle où tombent le plus de ses cartes sans doute possible
cand, vote = [], collections.defaultdict(collections.Counter)
for r in rows:
    c = list(dict.fromkeys(y for n in {flat(r['card_name_fr']), flat(r['card_name'])} - {''} for y in ours.get((num(r['number']), n), [])))
    cand.append(c)
    if len(c) == 1: vote[r['set_name']][c[0][0]] += 1
pairs = {}
for r, c in zip(rows, cand):
    top = vote[r['set_name']].most_common(1)
    hit = [k for s, k in c if top and s == top[0][0]]
    f, e = float(r['fr_floor_eur'] or 0), float(r['en_floor_eur'] or 0)
    if len(hit) == 1 and f > 0 and e > 0: pairs[hit[0]] = (f, e)

STEPS = (1, 5, 20, 100); step = lambda v: sum(v >= s for s in STEPS)
eur = lambda k: price[k]['value'] if price[k]['currency'] == 'EUR' and not price[k].get('est') else None
tiers = collections.defaultdict(list)
for k, (f, e) in pairs.items():
    if eur(k): tiers[step(eur(k))].append(math.log(f / e))
mid = {t: statistics.median(l) for t, l in tiers.items()}
out = {}
for k, (f, e) in pairs.items():
    p = eur(k)
    if not p or p < 1: continue
    gap = .8 * max(-1.1, min(1.1, math.log(f / e))) + .2 * mid[step(p)]
    # Ce que dit l'annonce toute seule (la moins chère est 18 % sous le prix de vente courant) : si c'est moins, on coupe la poire en deux
    cap = lambda rate, ad: round(min(rate, max(.5, math.sqrt(rate * ad / .82 / p))), 2)
    out[k] = [cap(math.exp(gap / 2), f), cap(math.exp(-gap / 2), e)]
assert len(pairs) > .9 * len(rows) and len(out) > 5000, (len(rows), len(pairs), len(out))
os.makedirs(os.path.dirname(OUT), exist_ok=True)
json.dump({'at': ED, 'c': dict(sorted(out.items()))}, open(OUT, 'w'), separators=(',', ':'))
TS = os.path.join(HERE, '..', 'src', 'lib', 'langPrice.ts'); t = open(TS).read()
new = re.sub(r"LANG_AT = '[^']*'", f"LANG_AT = '{ED}'", t); assert 'LANG_AT' in new
with open(TS, 'w') as h: h.write(new)
print(len(rows), 'cartes lues,', len(pairs), 'reliées,', len(out), 'gardées ; écart par tranche', {t: round(math.exp(m), 2) for t, m in sorted(mid.items())})
