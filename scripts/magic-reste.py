"""Les cartes Magic que Scryfall laisse sans prix : Art Series, jetons, cartes de thème, cartes Unknown Event.
Écrit api/_magicIds.ts (fiche Cardmarket, prix du jour) et la part « magic: » de public/data/prix-reperes.json.
À relancer quand une extension sort : python3 -I scripts/magic-reste.py [dossier de travail]

  - Art Series : même extension et même nom chez Cardmarket. Deux fiches par dessin : l'ordinaire et la dorée signée, plus chère.
    Deux dessins du même nom : la fiche TCGplayer qui porte le même numéro.
  - Jetons : la carte à deux faces la moins chère qui porte ce nom et ce numéro. Cartes de thème : même nom et même numéro.
  - Rien trouvé, ou un doute : pas de prix.
Contrôle du 29/12/2026 : sur 1 926 Art Series reliées par le nom, 1 918 ont aussi le même numéro chez TCGplayer."""
import gzip, json, os, re, sys, time, unicodedata, urllib.request
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor

W = sys.argv[1] if len(sys.argv) > 1 else '/tmp/cardora-magic'
HERE = os.path.dirname(os.path.abspath(__file__))
IDS, REP, SEC = (os.path.join(HERE, '..', p) for p in ('api/_magicIds.ts', 'public/data/prix-reperes.json', 'public/data/prix-secours.json'))
CM, TCG = 'https://downloads.s3.cardmarket.com/productCatalog', 'https://tcgcsv.com/tcgplayer/1'
os.makedirs(W, exist_ok=True)

def raw(url, name):
    f = os.path.join(W, name)
    if not os.path.exists(f) or time.time() - os.path.getmtime(f) > 20 * 3600:
        for k in range(4):
            try:
                b = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Cardora/1.0', 'Accept': '*/*'}), timeout=90).read(); break
            except Exception:
                if k == 3: raise
                time.sleep(3 * 2 ** k)
        open(f, 'wb').write(b)
    return f
get = lambda url, name: json.load(open(raw(url, name)))
nm = lambda s: re.sub('[^a-z0-9]', '', ''.join(c for c in unicodedata.normalize('NFKD', s) if not unicodedata.combining(c)).lower())
num = lambda s: re.sub(r'^0+(?=\d)', '', s.split('/')[0].strip())

PRICES = ('eur', 'eur_foil', 'usd', 'usd_foil', 'usd_etched')
bulk = next(x for x in get('https://api.scryfall.com/bulk-data', 'bulk-list.json')['data'] if x['type'] == 'default_cards')
f = raw(bulk['jsonl_download_uri'], 'cards.jsonl.gz')
read = gzip.open if open(f, 'rb').read(2) == b'\x1f\x8b' else open
left = [c for c in map(json.loads, read(f, 'rt')) if not c['digital'] and not any(c['prices'].get(k) for k in PRICES)]
sets = defaultdict(list)
for c in left: sets[c['set_name']].append(c)
first = lambda c: nm(c['name'].split(' // ')[0])
plain = lambda c: c['collector_number'].rstrip('s')
gold = lambda c: c['collector_number'].endswith('s')

guide = {x['idProduct']: x for x in get(f'{CM}/priceGuide/price_guide_1.json', 'guide.json')['priceGuides']}
exps = defaultdict(lambda: defaultdict(list))
for p in get(f'{CM}/productList/products_singles_1.json', 'products.json')['products']:
    if p['name'].startswith('Art Series:'): exps[p['idExpansion']][nm(p['name'].split(':', 1)[1].split(' // ')[0])].append(p['idProduct'])
groups = get(f'{TCG}/groups', 'groups.json')['results']
def group(i):
    prices = defaultdict(list)
    for x in get(f'{TCG}/{i}/prices', f'{i}-prices.json')['results']:
        v = x['marketPrice'] or x['lowPrice']
        if v: prices[x['productId']].append(v)
    return [(p['name'], next((e['value'] for e in p['extendedData'] if e['name'] == 'Number'), ''), p['productId'], min(prices[p['productId']], default=None))
            for p in get(f'{TCG}/{i}/products', f'{i}-products.json')['results']]

ids, rep, stat, seen = {}, {}, Counter(), {}
usual = lambda i: next((guide[i][k] for k in ('avg30', 'trend', 'avg', 'avg7') if guide.get(i, {}).get(k)), 0)

# ----- Art Series -----
arts = {s: l for s, l in sets.items() if s.endswith('Art Series')}
art_groups = [g for g in groups if g['name'].startswith('Art Series')]
with ThreadPoolExecutor(3) as p: arted = {g['groupId']: rows for g, rows in zip(art_groups, p.map(lambda g: group(g['groupId']), art_groups))}
def art_name(n):
    m = re.match(r'(.*?)(?: - [^-]*)?\s*(?:Art Card|\(Art Series\))', n)
    return nm((m[1] if m else n).split(' // ')[0])
arted = {i: [(art_name(n), num(x), bool(re.search('Gold', n)), pid, v) for n, x, pid, v in rows] for i, rows in arted.items()}
def closest(names, table): return max((len(names & set(t)) / len(names), -len(t), i) for i, t in table.items())
by_name = {i: {r[0]: 1 for r in rows} for i, rows in arted.items()}
for s, l in arts.items():
    names = {first(c) for c in l}
    (a, _, e), (b, _, t) = closest(names, exps), closest(names, by_name)
    for c in l:
        k = first(c); two = exps[e].get(k, []) if a >= .6 else []
        works = {plain(x) for x in l if first(x) == k}
        if len(works) == 1 and len(two) in (1, 2) and not (gold(c) and len(two) == 1):
            ids[c['id'][:8]] = sorted(two, key=usual)[-1 if gold(c) else 0]; stat['art Cardmarket'] += 1; continue
        same = [r for r in arted[t] if b >= .6 and r[0] == k and r[1] == plain(c) and r[2] == gold(c) and r[4]]
        if len(same) == 1: rep['magic:' + c['id']] = ['l', 1, t, same[0][3]]; stat['art TCGplayer'] += 1
        else: stat['art sans réponse'] += 1; seen.setdefault('art', []).append((s, c['collector_number'], c['name']))

# ----- Jetons et cartes de thème -----
KIND = re.compile(r' (Tokens|Front Cards|Minigames|Substitute Cards)$')
# Les extensions que Scryfall appelle par leur petit nom
ALIAS = {'New Capenna': 'Streets of New Capenna', "Battle for Baldur's Gate": "Commander Legends: Battle for Baldur's Gate", 'Starter Commander Deck': 'Starter Commander Decks',
         'Tales of Middle-earth': 'The Lord of the Rings: Tales of Middle-earth', 'Forgotten Realms': 'Adventures in the Forgotten Realms', 'Neon Dynasty': 'Kamigawa: Neon Dynasty',
         'Midnight Hunt': 'Innistrad: Midnight Hunt', 'Crimson Vow': 'Innistrad: Crimson Vow', 'Game Night: Free-for-All': 'Magic Game Night: Free-For-All', 'Game Night 2019': 'Magic Game Night 2019',
         'RNA Guild Kit': 'Ravnica Allegiance: Guild Kits', 'GRN Guild Kit': 'Guilds of Ravnica: Guild Kits', 'Time Spiral Remastered': 'Time Spiral: Remastered'}
strip = lambda s: nm(re.sub(r'^(universes beyond:|commander:)?\s*(the )?|\bcommander$|school of mages|house of horror', '', s, flags=re.I))
SKIP = re.compile(r'^(Promo Pack|Art Series|Duel Decks|From the Vault|Mythic Edition)')
def groups_of(s):
    """L'extension TCGplayer du même nom exactement ; pour les cartes de thème, celle de l'extension dont elles sortent."""
    base = KIND.sub('', s); deck = base.endswith(' Commander'); base = ALIAS.get(base.removesuffix(' Commander') if deck else base, base)
    for w in dict.fromkeys((strip(base), strip(re.sub(r' (Jumpstart|Beginner Box|Eternal)$', '', base)))):
        got = [g for g in groups if not SKIP.match(g['name']) and g['name'].startswith('Commander: ') == deck and strip(g['name'].replace('Eternal-Legal', '')) == w]
        if got: return got
    return []
def face(n): return nm(re.sub(r'\(.*?\)|Double-Sided|\bToken\b|Theme Card|Front Card|^.*Emblem - |\bEmblem\b', '', n))
want = {s: groups_of(s) for s in sets if KIND.search(s)}
need = {g['groupId'] for l in want.values() for g in l}
with ThreadPoolExecutor(3) as p: rows = dict(zip(need, p.map(group, need)))
for s, gs in want.items():
    table = defaultdict(list)
    for g in gs:
        for n, x, pid, v in rows[g['groupId']]:
            if not v or not re.search(r'Token|Theme Card|Front Card|Emblem|Substitute|Helper|Minigame|Dungeon', n, re.I): continue
            sides, nums = n.split(' // '), [num(y) for y in x.split('//')]
            if len(sides) == len(nums):
                for a, b in zip(sides, nums): table[(face(a), b)].append(v)
    for c in sets[s]:
        k = (nm(re.sub(r'\bEmblem\b', '', c['name'].split(' // ')[0])), plain(c))
        if table.get(k): rep['magic:' + c['id']] = ['b', min(table[k]), 'USD']; stat[KIND.search(s)[1]] += 1
        else: stat['sans réponse ' + KIND.search(s)[1]] += 1; seen.setdefault(KIND.search(s)[1], []).append((s, k, [g['name'] for g in gs][:2], len(table)))

# ----- Unknown Event : un seul nom des deux côtés -----
play = defaultdict(list)
for g in groups:
    if 'Un-Known Event' in g['name']:
        for n, x, pid, v in group(g['groupId']): play[nm(re.sub(r'\(.*?\)', '', n))].append((g['groupId'], pid, v))
ue = Counter(nm(c['name']) for c in sets.get('Unknown Event', []))
for c in sets.get('Unknown Event', []):
    q = play.get(nm(c['name']), [])
    if len(q) == 1 and ue[nm(c['name'])] == 1 and q[0][2]: rep['magic:' + c['id']] = ['l', 1, q[0][0], q[0][1]]; stat['Unknown Event'] += 1
    else: stat['sans réponse Unknown Event'] += 1

assert len(ids) == stat['art Cardmarket'], 'début d’identifiant en double'
b36 = lambda n: (b36(n // 36) if n > 35 else '') + '0123456789abcdefghijklmnopqrstuvwxyz'[n % 36]
open(IDS, 'w').write("/** Fait par scripts/magic-reste.py : « début du numéro Scryfall:numéro Cardmarket » en base 36, pour les cartes que Scryfall ne relie pas (Art Series). Ne pas modifier à la main. */\nexport const MAGIC_IDS = '" + ','.join(f'{k}:{b36(v)}' for k, v in sorted(ids.items())) + "'\n")
old, sec = json.load(open(REP)), json.load(open(SEC))
rep = {k: v for k, v in rep.items() if k not in sec}
json.dump({**{k: v for k, v in old.items() if not k.startswith('magic:')}, **rep}, open(REP, 'w'), ensure_ascii=False, separators=(',', ':'))
json.dump(seen, open(os.path.join(W, 'reste.json'), 'w'), ensure_ascii=False, indent=0)
print(len(left), 'cartes sans prix chez Scryfall ;', len(ids), 'reliées à Cardmarket ;', len(rep), 'repères'); print(*sorted(stat.items()), sep='\n')
