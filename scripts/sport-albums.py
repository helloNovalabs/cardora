"""Range les listes de laststicker.com (relevées dans le navigateur) dans src/data. Usage : python3 -I scripts/sport-albums.py <dossier des listes>"""
import json, glob, re, sys, os
src = sys.argv[1]
OUT = 'src/data/albums/'
BRANDS = 'Panini Topps Bowman Donruss Upper\u00a0Deck Fleer Parkside'.replace('\u00a0', ' ')
# Cartes signées et morceaux de maillot : à quelques exemplaires, elles rendraient la collection impossible à finir
RARE = re.compile(r'auto|signature|signed|relic|jersey|patch|memorabilia|material|swatch|\bink\b|booklet|cut ', re.I)
def nice(n):
    n = re.sub(r'\s+', ' ', n).strip()
    m = re.match(r'^(.*?)\s*\(([^)]+)\)$', n)
    if not m: return n
    t, b = m.groups()
    t = t.replace('HOOPS', 'Hoops').replace('PDC World Darts Championship', 'PDC Fléchettes').replace('PDC World Championship Darts', 'PDC Fléchettes').replace('PDC World Championship', 'PDC Fléchettes').replace('Paris 2024 Olympic Games', 'Jeux olympiques Paris 2024').replace("McDonald's Happy Meal. Olympic Games Paris 2024", 'McDonald’s Paris 2024')
    return t if t.startswith(b) else f'{b} {t}'
def group(o):
    n, g, r = o['n'], o['g'], o['r']
    b = (re.search(r'\(([^)]+)\)\s*$', n) or [0, ''])[1]
    if g == 'basket' and r == 'fr': return 'NBA' if 'NBA' in n else 'EuroLeague'
    if g == 'velo': return 'Tour de France' if 'Tour de France' in n else 'Autres courses'
    if g == 'rugby': return 'Top 14' if re.search(r'Rugby( Top 14)? 20', n) else 'Autres collections'
    if g == 'combat': return 'WWE' if 'UFC' not in n else 'UFC'
    if g == 'foot': return 'MLS (États-Unis)' if 'MLS' in n else 'NWSL (États-Unis, femmes)'
    if g in ('nfl', 'hockey') and r == 'fr': return 'Albums à vignettes'
    if g == 'moto': return 'MotoGP' if 'MotoGP' in n else 'NASCAR'
    if g == 'jo': return 'Jeux olympiques'
    if g == 'darts': return 'Championnat du monde'
    if g == 'voile': return 'Vendée Globe'
    return b
rows_out, skipped = [], []
for f in sorted(glob.glob(src + '/*.json')):
    o = json.load(open(f)); o['n'] = re.sub(r'\s+', ' ', o['n'])
    if 'PDC' in o['n']: o['g'], o['r'] = 'darts', ''
    if 'Vendée' in o['n']: o['g'] = 'voile'
    rows = o['rows']
    n_ph = sum(1 for r in rows if r[4])
    if not n_ph and o['y'] < 2024: skipped.append(o['n']); continue
    if o['r'] != 'fr' and o['g'] != 'darts': rows = [r for r in rows if not RARE.search(r[3])]
    # deux cartes de même numéro : on garde la première
    seen, keep = set(), []
    for r in rows:
        k = re.sub(r'\s+', '-', r[0])
        if not r[0] or not r[1] or k in seen: continue
        seen.add(k); team = '' if r[2] in ('-', '') else r[2]
        keep.append([r[0], r[1], team, {'foil': 'Brillante'}.get(r[3], r[3])] + ([r[4]] if r[4] and r[4] != r[0] else [] if r[4] else ['-']))
    if len(keep) < 40: skipped.append(o['n']); continue
    sid = 'ls-' + re.sub(r'[^a-z0-9-]+', '-', o['h'].lower())
    json.dump(keep, open(OUT + sid + '.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    name = nice(o['n']); code = ''.join(w[0] for w in re.findall(r'[A-Za-zÀ-ÿ]+', name))[:4].upper()
    rows_out.append(dict(game=o['g'], region=o['r'], id=sid, name=name, total=len(keep), date=str(o['y']), group=group(o), code=code, ls=o['id'], photos=sum(1 for r in keep if len(r) < 5 or r[4] != '-')))
rows_out.sort(key=lambda r: (r['game'], r['region'], r['group'], -int(r['date']), r['name']))
with open('src/data/sportAlbums.ts', 'w') as f:
    f.write("/** Tous les sports (listes de laststicker.com, relevées le 21/12/2026). region : fr = vendu en Europe, us = cartes américaines, vide = partout.\n *  Généré par scripts/sport-albums.py : ne pas modifier à la main. */\nexport const SPORT_ALBUMS: { game: string; region: string; id: string; name: string; total: number; date: string; group: string; code: string; ls: number; photos: number }[] = [\n")
    for r in rows_out: f.write('  ' + json.dumps(r, ensure_ascii=False) + ',\n')
    f.write(']\n')
print(len(rows_out), 'albums, ignorés', skipped)
import collections
for r in rows_out: print(r['game'], r['region'] or '*', r['group'], '|', r['name'], r['total'], r['photos'])
