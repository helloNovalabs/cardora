"""L'illustration de chaque extension sans logo (tous les jeux) : le dessin de son emballage chez TCGplayer → public/data/covers.json.
Clé « catégorie/groupe » ; valeur : le produit, en négatif quand c'est une boîte à montrer entière (l'appli zoome sur le dessin d'un booster).
À relancer quand des extensions sortent :  python3 -I scripts/couvertures.py   (regarde les extensions de moins de 200 jours qui n'ont pas encore d'image)
Premier passage : python3 -I scripts/couvertures.py <liste.json>  avec [[catégorie, groupe], …]."""
import concurrent.futures as cf, datetime, io, json, pathlib, re, sys, time, urllib.request
from PIL import Image, ImageStat

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'public/data/covers.json'
OFF = json.loads((ROOT / 'src/data/sealedPics.json').read_text())
KINDS = [r'booster pack', r'\bpack\b', r'booster (box|display)', r'\b(display|starter|trial deck|structure deck|theme deck|blister|tin)\b']

def get(url, name='Cardora/1.0'):
    for t in range(3):
        try: return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': name}), timeout=25).read()
        except urllib.error.HTTPError as e:
            if e.code in (403, 404): return None
        except Exception: pass
        time.sleep(1 + t)
    return None

def rows(cat, group):
    d = json.loads(get(f'https://tcgcsv.com/tcgplayer/{cat}/{group}/products') or '{"results":[]}')['results']
    return [[p['productId'], p['name'], p['imageCount'], any(e['name'] in ('Number', 'Rarity') for e in p['extendedData'])] for p in d]

def choices(l):
    """Les produits à essayer, le booster d'abord. Jamais une carte."""
    l = [q for q in l if q[2] > 0 and not re.search(r'code card|\bcase\b|bundle of|\blot\b|sleeve|playmat|deck box', q[1], re.I)]
    sealed = lambda q: not q[3] or re.search(r'booster|display|starter deck|trial deck', q[1], re.I)
    out = [q[0] for k in KINDS for q in l if re.search(k, q[1], re.I) and sealed(q)] + [q[0] for q in l if not q[3]]
    return list(dict.fromkeys(out))[:4]

def look(pid):
    """0 : image vide ou grise ; pid : un booster, on zoome ; -pid : une boîte, entière."""
    b = get(f'https://tcgplayer-cdn.tcgplayer.com/product/{pid}_200w.jpg', 'Mozilla/5.0')
    if not b: return 0
    try: im = Image.open(io.BytesIO(b)).convert('RGB')
    except Exception: return 0
    w, h = im.size; mid = im.crop((w // 6, h // 5, w * 5 // 6, h * 7 // 10)); s = ImageStat.Stat(mid)
    if max(s.stddev) < 16: return 0
    edge = im.crop((0, h * 3 // 10, max(1, w // 25), h * 6 // 10)); white = sum(ImageStat.Stat(edge).mean) / 3 > 246
    return pid if h / w > 1.3 and not white else -pid

def one(k):
    for pid in choices(ROWS[tuple(k)] if tuple(k) in ROWS else rows(*k)):
        r = look(pid)
        if r: return f'{k[0]}/{k[1]}', r
    return f'{k[0]}/{k[1]}', 0

ROWS = {}
have = json.loads(OUT.read_text()) if OUT.exists() else {}
if len(sys.argv) > 1:
    todo = json.loads(pathlib.Path(sys.argv[1]).read_text())
    if len(sys.argv) > 2:
        for c, g in todo:
            f = pathlib.Path(sys.argv[2]) / f'{c}-{g}.json'
            if f.exists(): ROWS[(c, g)] = json.loads(f.read_text())
else:
    cats = {int(k.split('/')[0]) for k in have}; since = (datetime.date.today() - datetime.timedelta(200)).isoformat()
    todo = [[c, str(g['groupId'])] for c in cats for g in json.loads(get(f'https://tcgcsv.com/tcgplayer/{c}/groups'))['results'] if g['publishedOn'][:10] > since and f"{c}/{g['groupId']}" not in have]
with cf.ThreadPoolExecutor(12) as ex: got = dict(ex.map(one, todo))
have.update({k: v for k, v in got.items() if v})
OUT.write_text(json.dumps(dict(sorted(have.items())), separators=(',', ':')))
print(len(todo), 'regardées,', sum(1 for v in got.values() if v), 'illustrées dont', sum(1 for v in got.values() if v < 0), 'boîtes entières')
