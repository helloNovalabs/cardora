"""Photos françaises des collections Pokémon que TCGdex connaît sans photo (McDonald's, kits du dresseur, promos DP, HGSS et Nintendo).
Source : les scans de Poképédia, copiés une seule fois, en léger, dans public/fr/<extension>/<numéro>.webp.
À relancer pour une nouvelle collection : ajouter sa ligne dans SETS puis  python3 -I scripts/photos-fr.py   (rien n'est repris deux fois)."""
import concurrent.futures as cf, io, json, pathlib, re, sys, time, urllib.parse, urllib.request
from PIL import Image

SETS = {
    '2011bw': "de Collection McDonald's 2011", '2012bw': "de Collection McDonald's 2012", '2013bw': "de Collection McDonald's 2013", '2014xy': "de Collection McDonald's 2014",
    '2015xy': "de Collection McDonald's 2015", '2016xy': "de Collection McDonald's 2016", '2017sm': "de Collection McDonald's 2017", '2018sm-fr': "de Collection McDonald's 2018 (France)",
    '2019sm-fr': "de Collection McDonald's 2019 (France)", '2021swsh': "de Collection McDonald's 2021", '2022swsh': 'de Combat Express (2022)', '2023sv': 'de Combat Express (2023)', '2024sv': "de Collection McDonald's 2024",
    'tk-ex-latia': 'de EX Kit Dresseur Latias', 'tk-ex-latio': 'de EX Kit Dresseur Latios', 'tk-ex-p': 'de EX Kit Dresseur 2 Posipi', 'tk-ex-m': 'de EX Kit Dresseur 2 Négapi',
    'tk-dp-m': 'de Diamant & Perle Kit Dresseur Manaphy', 'tk-dp-l': 'de Diamant & Perle Kit Dresseur Lucario', 'tk-hs-r': 'de HS Kit du Dresseur Raichu', 'tk-hs-g': 'de HS Kit du Dresseur Léviator',
    'tk-bw-e': 'de Noir & Blanc Kit du Dresseur Minotaupe', 'tk-bw-z': 'de Noir & Blanc Kit du Dresseur Zoroark', 'tk-xy-sy': 'de XY Kit du Dresseur Nymphali', 'tk-xy-n': 'de XY Kit du Dresseur Bruyverne',
    'tk-xy-w': 'de XY Kit du Dresseur Grodoudou', 'tk-xy-b': 'de XY Kit du Dresseur Scalproie', 'tk-xy-latia': 'de XY Kit du Dresseur Latias', 'tk-xy-latio': 'de XY Kit du Dresseur Latios',
    'tk-xy-p': 'de XY Kit du Dresseur Pikachu Catcheur', 'tk-xy-su': 'de XY Kit du Dresseur Suicune', 'tk-sm-l': 'de Soleil et Lune Kit du Dresseur Lougaroc', 'tk-sm-r': "de Soleil et Lune Kit du Dresseur Raichu d'Alola",
    'dpp': 'de Promo DP', 'hgssp': 'de Promo HGSS', 'np': 'de Promo Nintendo',
}
# Extensions presque complètes : seulement les cartes dont ni TCGdex ni le site officiel n'ont la photo française (24/12/2026)
SOME = {
    'exu': ('de EX Forces Cachées', '! %3F ' + ' '.join('ABCDEFGHIJKLMNOPQRSTUVWXYZ')),
    'smp': ('de Promo SM', ' '.join(f'SM{n:02d}' for n in [4, 6, 7, 22, 23, 24, 44, 51, 53, 62, 63, 78, 98, 99, 119, 148, 170, 183, 184, 206, 207, 222, 223, 237, 238, 247, 248])),
    '30th': ('de 30e Anniversaire', 'R G B'),
    'ecard2': ("d'Aquapolis", 'H01 H02 H03 H04 H05 H06 H07 H08 H09 H14 H16 H17 H24 H32'),
    'bw11': ('de Noir & Blanc Trésors Légendaires', 'RC3 RC4 RC6 RC7 RC10 RC12 RC13 RC14 RC19'), 'xyp': ('de Promo XY', 'XY94'),
    'pop1': ('de POP Série 1', '3 4'), 'pop2': ('de POP Série 2', '1 2 4 6 17'), 'pop3': ('de POP Série 3', '4 5 7 8 9 11'), 'pop4': ('de POP Série 4', '1 3 4 5 8'),
    # pop3-6, POP 7 et POP 9 : la photo de Poképédia est anglaise elle aussi
}
OUT = pathlib.Path(__file__).resolve().parent.parent / 'public' / 'fr'

def get(url):
    for t in range(5):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Cardora/1.0'}), timeout=30).read()
        except Exception as e:
            wait = 3 * (t + 1); err = e; time.sleep(wait)
    print('raté', url, err); return None

def files(cat):
    q = {'action': 'query', 'format': 'json', 'generator': 'categorymembers', 'gcmtitle': 'Catégorie:Scan de carte ' + cat, 'gcmtype': 'file', 'gcmlimit': 200, 'prop': 'imageinfo', 'iiprop': 'url', 'iiurlwidth': 420}
    out = {}; more = {}
    while True:
        d = json.loads(get('https://www.pokepedia.fr/api.php?' + urllib.parse.urlencode({**q, **more})))
        for p in d.get('query', {}).get('pages', {}).values():
            n, i = re.search(r'(\S+)\.\w+$', p['title']), (p.get('imageinfo') or [{}])[0]
            if n and i.get('url'): out[re.sub(r'^0+(?=\d)', '', n[1])] = i.get('thumburl') or i['url']
        more = d.get('continue')
        if not more: return out

def one(job):
    path, url = job
    b = get(url)
    if not b: return 0
    im = Image.open(io.BytesIO(b)).convert('RGBA'); bg = Image.new('RGB', im.size, 'white'); bg.paste(im, mask=im.split()[3])
    w = min(400, bg.width); bg.resize((w, round(bg.height * w / bg.width)), Image.LANCZOS).save(path, quality=66, method=6)
    time.sleep(.15); return 1

# « python3 -I scripts/photos-fr.py exu pop1 » : seulement ces extensions
only = sys.argv[1:]
jobs = []
for sid, cat in SETS.items():
    if only and sid not in only: continue
    (OUT / sid).mkdir(parents=True, exist_ok=True)
    try: nums = {re.sub(r'^0+(?=\d)', '', c['localId']) for c in json.loads(get(f'https://api.tcgdex.net/v2/fr/sets/{sid}'))['cards']}
    except Exception: nums = set()
    f = files(cat); miss = nums - set(f)
    if miss: print(sid, 'sans photo :', sorted(miss))
    jobs += [(OUT / sid / f'{n}.webp', u) for n, u in f.items() if n in nums and not (OUT / sid / f'{n}.webp').exists()]
key = lambda n: re.sub(r'^([A-Z]*)0+(?=\d)', r'\1', urllib.parse.unquote(n))
for sid, (cat, want) in SOME.items():
    if only and sid not in only: continue
    (OUT / sid).mkdir(parents=True, exist_ok=True)
    f = {key(k): u for k, u in files(cat).items()}
    if miss := [n for n in want.split() if key(n) not in f]: print(sid, 'sans photo :', miss)
    jobs += [(OUT / sid / f'{urllib.parse.unquote(n).replace("?", "q")}.webp', f[key(n)]) for n in want.split() if key(n) in f and not (OUT / sid / f'{urllib.parse.unquote(n).replace("?", "q")}.webp').exists()]
print(len(jobs), 'photos à prendre', flush=True)
with cf.ThreadPoolExecutor(4) as ex: print(sum(ex.map(one, jobs)), 'prises')
