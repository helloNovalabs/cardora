"""Un prix pour les cartes que personne ne vend en ce moment. Écrit public/data/prix-secours.json, lu par src/lib/secours.ts.
D'abord le contrôle complet, qui donne la liste des cartes sans prix :
    SANS_SECOURS=1 caffeinate -is node docs/outils-essai/prix/tout.mjs /tmp/cardora-prix
puis : python3 -I scripts/prix-secours.py /tmp/cardora-prix

Pour chaque carte, dans cet ordre :
  l  sa vraie fiche TCGplayer, retrouvée par nom et numéro : l'appli y lit le prix du jour
  v  son dernier prix de vente connu dans les relevés d'avant (un tous les 45 jours depuis février 2024), avec sa date
  a  sinon la dernière annonce vue, avec sa date : un prix demandé, pas une vente
  m  le verso de deux cartes Magic à assembler : le prix de la moins chère des deux
  b  sinon le prix de la version courante de la même carte : un minimum, jamais présenté comme son prix
  s  sinon, pour un Pokémon, la carte du même nom la moins chère : un simple repère
Les cartes pas encore sorties restent sans prix."""
import collections, datetime, glob, json, os, re, subprocess, sys, time, unicodedata, urllib.request
from concurrent.futures import ThreadPoolExecutor
W = sys.argv[1]; RAW, ARCH, OLD = (os.path.join(W, d) for d in ('raw', 'arch', 'old'))
for d in (RAW, ARCH, OLD): os.makedirs(d, exist_ok=True)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'data', 'prix-secours.json')
CAT = {'magic': 1, 'yugioh': 2, 'pokemon': 3, 'fftcg': 24, 'fab': 62, 'onepiece': 68, 'lorcana': 71, 'swu': 79, 'riftbound': 89}
today = datetime.date.today()

def fetch(url, f, days=1):
    if not os.path.exists(f) or time.time() - os.path.getmtime(f) > days * 86400:
        for k in range(4):
            try:
                b = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Cardora/1.0.0', 'Accept': '*/*'}), timeout=100).read()
                open(f, 'wb').write(b); break
            except Exception:
                if k == 3: raise
                time.sleep(3)
    return f
get = lambda url, name: json.load(open(fetch(url, os.path.join(RAW, name))))
plain = lambda s: ''.join(c for c in unicodedata.normalize('NFKD', s) if not unicodedata.combining(c)).replace('☆', ' star').replace('δ', ' delta species')
norm = lambda s: re.sub('[^a-z0-9]', '', re.sub(r'\(.*?\)|\[.*?\]', '', plain(s)).lower())
strip = lambda s: norm(re.sub(r'\s+-\s+[A-Z]*-?\d+[A-Z0-9/-]*$', '', re.sub(r'\s+-\s+[\w/-]*\d[\w/-]*\s*(?=[(\[]|$)', '', s)))
num = lambda s: re.sub(r'^([A-Z]*)0+(?=\d)', r'\1', str(s or '').split('/')[0].strip().upper())

P = collections.namedtuple('P', 'cat group gname id name number rarity usd')
def catalog(cat):
    gs = get(f'https://tcgcsv.com/tcgplayer/{cat}/groups', f'{cat}-groups')['results']; jobs = [(g['groupId'], w) for g in gs for w in ('products', 'prices')]
    with ThreadPoolExecutor(6) as p: D = dict(zip(jobs, p.map(lambda j: get(f'https://tcgcsv.com/tcgplayer/{cat}/{j[0]}/{j[1]}', f'{cat}-{j[0]}-{j[1]}')['results'], jobs)))
    out = []
    for g in gs:
        pr = {}
        for x in D[g['groupId'], 'prices']:
            # Une vraie vente, sinon l'annonce la moins chère ; jamais la moyenne des annonces, qu'une seule annonce délirante fausse
            m, l = x['marketPrice'], x['lowPrice']
            v = m if m and not (l and l > 5 and m < l / 10) else l if l and l < 20000 else None
            if v: pr[x['productId']] = min(v, pr.get(x['productId'], 9e9))
        for x in D[g['groupId'], 'products']:
            e = {y['name']: y['value'] for y in x['extendedData']}
            out.append(P(cat, g['groupId'], g['name'], x['productId'], x['name'], e.get('Number'), e.get('Rarity'), pr.get(x['productId'])))
    return out

need = {g: [(r, x) for r in json.load(open(os.path.join(W, g + '.json'))) if not r['soon'] and (r.get('date') or '') <= str(today) for x in r['no']] for g in CAT}
out, base, ids = {}, {}, {}
games = [g for g in CAT if need[g] and g != 'magic']
cats = {g: catalog(CAT[g]) for g in games}
by_id = {g: {p.id: p for p in l} for g, l in cats.items()}

# ----- l : la vraie fiche -----
LOR = {'Coconut'}  # essais de cartes jamais vendus : même nom et même numéro qu'une autre promo
def pick(l): return min(l, key=lambda p: (p.usd is None, len(p.name))) if l else None
def pokemon(card):
    en = get(f'https://api.tcgdex.net/v2/en/cards/{card}', 'pk-' + card.replace('/', '_'))
    s = get(f"https://api.tcgdex.net/v2/en/sets/{en['set']['id']}", 'ps-' + en['set']['id'])
    votes = collections.Counter()
    for c in s['cards'][3::max(1, len(s['cards']) // 8)][:8]:
        for v in ((get(f"https://api.tcgdex.net/v2/en/cards/{c['id']}", 'pk-' + c['id']).get('pricing') or {}).get('tcgplayer') or {}).values():
            if isinstance(v, dict) and v.get('productId') in by_id['pokemon']: votes[by_id['pokemon'][v['productId']].group] += 1
    g = votes.most_common(1)[0][0] if votes else None
    a = norm(en['name']); near = lambda p: norm(re.sub(r' - .*$', '', p.name)) in (a, a + 'star', a.replace('star', ''))
    same = [p for p in cats['pokemon'] if p.group == g and num(p.number) == num(en['localId'])]
    got = pick([p for p in same if near(p)])
    # Nom écrit autrement (« Unit Energy GRW ») : un seul nom porte ce numéro dans la bonne extension
    if not got and votes[g] >= 4 and not card.startswith('tk-') and len({norm(p.name) for p in same}) == 1: got = pick(same)
    # Numéro à lettre (« 75a », « BW29 », « RC29 ») : il ne désigne qu'une carte, même rangée ailleurs chez TCGplayer
    if (not got or not got.usd) and re.search('[A-Za-z]', en['localId']):
        got = pick([p for p in cats['pokemon'] if p.usd and near(p) and num(p.number) == num(en['localId'])]) or got
    return en['name'], en.get('category'), got
for g in games:
    for r, x in need[g]:
        i = x['id'].replace('tcg-', '')
        if i.isdigit() and int(i) in by_id[g] and '~' not in x['id']: ids[x['key']] = (g, int(i)); continue
        hit = None
        if g == 'lorcana' and r['id'] not in LOR:
            l = [p for p in cats[g] if norm(p.name) == norm(x['name']) and num(p.number) == num(x['num'])]
            hit = pick([p for p in l if re.search('Promo|Quest', p.gname)] or l)
        elif g == 'pokemon':
            try: x['en'], x['cat'], hit = pokemon(x['id'])
            except Exception as e: print('pokemon', x['id'], e)
        if hit: ids[x['key']] = (g, hit.id)
        if hit and hit.usd: out[x['key']] = ['l', hit.cat, hit.group, hit.id]
# Une carte que son nom ne permet pas de retrouver (« Énergie Multicolore δ » a deux noms anglais) : sa fiche, relevée à la main
if any(x['id'] == 'ex15-88' for _, x in need['pokemon']): out['pokemon:ex15-88'] = ['l', 3, 1411, 84755]
# Deux cartes retirées de TCGplayer et de Cardmarket en 2020 : ventes relevées à la main le 24/12/2026 (PriceCharting, non gradées), en dollars
HAND = {'Crusade': {'4ed': 31.75, '5ed': 12.84, '6ed': 18.95, 'ddf': 10.99}, 'Pradesh Gypsies': {'4ed': 2.59, '5ed': 2.29, '6ed': 4.08}}
if need['magic']:
    M = {}
    for f in glob.glob(os.path.join(W, 'cache', '*')):
        if '"object":"list"' in open(f).read(400): 
            for c in json.load(open(f)).get('data', []):
                if isinstance(c, dict) and 'oracle_id' in c: M[c['id']] = c
    cheap = {}
    for c in M.values():
        q = c['prices']; e = q.get('eur') or q.get('eur_foil'); u = q.get('usd') or q.get('usd_foil')
        v = (float(e), 'EUR') if e else (float(u), 'USD') if u else None
        if v and v[0] > 0:
            for k in (c['oracle_id'], (c['oracle_id'], c['set'])):
                if k not in cheap or v[0] < cheap[k][0]: cheap[k] = v
    for r, x in need['magic']:
        c = M.get(x['id'])
        if not c: continue
        t = c.get('tcgplayer_id') or c.get('tcgplayer_etched_id')
        if t: ids[x['key']] = ('magic', t)
        b = cheap.get((c['oracle_id'], c['set'])) or cheap.get(c['oracle_id'])
        if b: base[x['key']] = b
        hand = HAND.get(c['name'])
        if hand: out[x['key']] = ['v', hand[c['set']], '2026-12-24'] if c['set'] in hand else ['b', min(hand.values()), 'USD']
        parts = [cheap[M[p['id']]['oracle_id']] for p in c.get('all_parts', []) if p['component'] == 'meld_part' and p['id'] in M and M[p['id']]['oracle_id'] in cheap]
        if not b and not hand and parts: v = min(parts); out[x['key']] = ['m', round(v[0], 2), v[1]]

# ----- v, a : les relevés d'avant -----
def archive(d):
    if not os.path.isdir(os.path.join(OLD, d)):
        f = fetch(f'https://tcgcsv.com/archive/tcgplayer/prices-{d}.ppmd.7z', os.path.join(ARCH, d + '.7z'), 9999)
        subprocess.run(['bsdtar', '-xf', f, '-C', OLD, *[a for c in CAT.values() for a in ('--include', f'{d}/{c}/*')]], capture_output=True)
if not os.listdir(OLD):
    days = [str(today - datetime.timedelta(days=4 + 45 * k)) for k in range(40)]
    with ThreadPoolExecutor(4) as p: list(p.map(archive, [d for d in days if d >= '2024-02-15']))
left = {(CAT[g], i): k for k, (g, i) in ids.items() if k not in out}; sale, ask = {}, {}
for d in sorted(os.listdir(OLD), reverse=True):
    for c in {c for c, _ in left}:
        for f in glob.glob(os.path.join(OLD, d, str(c), '*', 'prices')):
            for p in json.load(open(f))['results']:
                k = (c, p['productId'])
                if k in left:
                    # Le relevé le plus récent d'abord ; plusieurs versions le même jour : la moins chère
                    def keep(t, v):
                        if v and (k not in t or t[k][0] == d and v < t[k][1]): t[k] = (d, v)
                    m, v = p['marketPrice'], p['lowPrice']
                    keep(sale, m if m and not (v and v > 5 and m < v / 10) else None)
                    keep(ask, v)
for k, key in left.items():
    if k in sale: out[key] = ['v', sale[k][1], sale[k][0]]
    # 20 000 $ et plus : un chiffre écrit pour ne pas vendre, pas un prix
    elif k in ask and ask[k][1] < 20000: out[key] = ['a', ask[k][1], ask[k][0]]

# ----- b, s : la version courante, ou une carte du même nom -----
like = set()
# Final Fantasy : une promo porte aussi le numéro de la carte d'origine (« PR-213/20-086H »)
codes = lambda n: {num(n), *re.findall(r'\b\d+-\d+[A-Z]', str(n or ''))}
for g in games:
    idx = collections.defaultdict(list)
    for p in cats[g]:
        if p.usd and p.rarity:
            for k in {('n', strip(p.name)), *(('nn', strip(p.name), c) for c in codes(p.number))}: idx[k].append(p)
    names = {}
    if g == 'yugioh': names = {str(c['id']): c['name'] for c in get('https://db.ygoprodeck.com/api/v7/cardinfo.php', 'ygo-all')['data']}
    for r, x in need[g]:
        if x['key'] in out or x['key'] in base: continue
        i = ids.get(x['key']); n = by_id[g][i[1]].name if i else x.get('en') or names.get(x['id'].split('~')[0]) or x['name']
        # Un nom complet ne désigne qu'une carte (« Ariel - Spectacular Singer »), sauf dans ces jeux où c'est le numéro (« Monkey.D.Luffy »)
        l = [p for c in codes(x['num']) for p in idx.get(('nn', strip(n), c), [])] if g in ('onepiece', 'fftcg') and x['num'] else idx.get(('n', strip(n)))
        if l: base[x['key']] = (min(p.usd for p in l), 'USD')
        # Pokémon : deux Pikachu ne sont pas la même carte ; un repère, dit comme tel
        if l and g == 'pokemon' and x.get('cat') not in ('Trainer', 'Energy'): like.add(x['key'])
for key, (v, cur) in base.items():
    if key not in out: out[key] = ['s' if key in like else 'b', round(v, 2), cur]

for g in CAT:
    c = collections.Counter(out.get(x['key'], ['rien'])[0] for _, x in need[g]); print(g, len(need[g]), dict(c))
    for r, x in need[g]:
        if x['key'] not in out: print('   sans rien :', r['name'][:36], x.get('num'), x['name'][:60])
json.dump(dict(sorted(out.items())), open(OUT, 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(out), 'cartes,', os.path.getsize(OUT) // 1024, 'Ko')
