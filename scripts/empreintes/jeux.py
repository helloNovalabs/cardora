"""Ajoute à l'œil des jeux entiers pris chez TCGplayer, avec la lentille déjà apprise. Sans navigateur, et sans appli à lancer.
  python3 -I scripts/empreintes/jeux.py <jeu>=<catégorie> …   (ex. pokemonjp=85 hololive=87)
  python3 -I scripts/empreintes/jeux.py --verif               compare à des empreintes existantes (doit dépasser 0,99)
Relancé sur un jeu déjà fait : seules les nouvelles cartes sont calculées. Aucune image n'est gardée."""
import concurrent.futures as cf, fcntl, hashlib, io, json, pathlib, re, sys, time, urllib.request, urllib.error
import numpy as np
np.seterr(all='ignore')
from PIL import Image

O = pathlib.Path(__file__).resolve().parents[2] / 'public/empreintes'
GW, GH, W, H = 16, 22, 128, 179; N = GW * GH; DIM = N * 3
idx = json.loads((O / 'index.json').read_text()); K = idx['K']
L = np.frombuffer((O / 'lens.bin').read_bytes(), '<f4'); MEAN, M = L[:DIM], L[DIM:].reshape(K, DIM)
def axis(g, size): return np.clip(np.floor(((np.arange(g)[:, None] + (np.arange(3) + .5) / 3) / g - .5) * size + size / 2 - .5 + .5), 0, size - 1).astype(int).ravel()
GX, GY = axis(GW, W), axis(GH, H)

def print_of(im):
    """La même empreinte que src/lib/eye.ts (cells puis print)."""
    a = np.asarray(im.convert('RGB').resize((W, H), Image.LANCZOS), 'f4')[GY][:, GX].reshape(GH, 3, GW, 3, 3).sum((1, 3))
    l = a @ np.array([.299, .587, .114], 'f4'); v = np.stack([l, a[..., 2] - l, a[..., 0] - l]).reshape(3, N)
    v = v - v.mean(1, keepdims=True); s = (v[0] ** 2 + .5 * (v[1] ** 2 + v[2] ** 2)).sum()
    e = M @ (v.ravel() / (np.sqrt(s / N) + 1e-3) * 32 - MEAN)
    return np.clip(np.rint(e / np.linalg.norm(e) * 127), -127, 127).astype('i1')

def get(url, name='Cardora/1.0'):
    for t in range(3):
        try: return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': name}), timeout=20).read()
        except urllib.error.HTTPError as e:
            if e.code in (403, 404): return None
        except Exception: pass
        time.sleep(1 + t)
    return None
def picture(url):
    b = get(url, 'Mozilla/5.0')
    try: im = Image.open(io.BytesIO(b)); im.load()
    except Exception: return None
    return None if im.width > im.height * 1.1 else im

if sys.argv[1] == '--verif':
    X = np.frombuffer((O / 'onepiece.bin').read_bytes(), 'i1').reshape(-1, K); ids = [c for s in json.loads((O / 'onepiece.json').read_text()) for c in s['cards']]
    for i in range(50, len(ids), len(ids) // 12):
        im = picture(f'https://tcgplayer-cdn.tcgplayer.com/product/{ids[i]}_200w.jpg')
        if im: e = print_of(im).astype('f4'); print(ids[i], round(float(e @ X[i] / np.linalg.norm(e) / np.linalg.norm(X[i].astype('f4'))), 4))
    sys.exit()

for arg in sys.argv[1:]:
    game, cat = arg.split('='); t0 = time.time()
    shelves = json.loads((O / f'{game}.json').read_text()) if (O / f'{game}.json').exists() else []
    old = (O / f'{game}.bin').read_bytes() if shelves else b''; have = {c for s in shelves for c in s['cards']}
    groups = json.loads(get(f'https://tcgcsv.com/tcgplayer/{cat}/groups'))['results']
    def cards(g):
        d = json.loads(get(f"https://tcgcsv.com/tcgplayer/{cat}/{g['groupId']}/products") or '{"results":[]}')['results']
        # Une carte a un numéro ou une rareté ; le reste est du scellé
        return [(str(g['groupId']), str(p['productId'])) for p in d if p['imageCount'] > 0 and any(e['name'] in ('Number', 'Rarity') for e in p['extendedData'])
                and not re.search(r'code card|booster (pack|box|display|case)', p['name'], re.I) and str(p['productId']) not in have]
    with cf.ThreadPoolExecutor(8) as ex: todo = list(dict.fromkeys(x for l in ex.map(cards, groups) for x in l))
    def one(x):
        im = picture(f'https://tcgplayer-cdn.tcgplayer.com/product/{x[1]}_200w.jpg')
        return (*x, print_of(im)) if im else None
    with cf.ThreadPoolExecutor(16) as ex: got = [r for r in ex.map(one, todo) if r]
    by = {}
    for g, c, e in got: by.setdefault(g, []).append((c, e))
    X = [old]
    for g, l in by.items(): shelves.append({'id': g, 'cards': [c for c, _ in l]}); X += [e.tobytes() for _, e in l]
    b = b''.join(X); total = sum(len(s['cards']) for s in shelves); assert len(b) == total * K
    if not total: print(game, 'rien'); continue
    (O / f'{game}.bin').write_bytes(b); (O / f'{game}.json').write_text(json.dumps(shelves, separators=(',', ':')))
    # Plusieurs lots peuvent tourner en même temps : la liste est relue juste avant d'être écrite
    with open(O / 'index.json', 'r+') as f:
        fcntl.flock(f, fcntl.LOCK_EX); idx = json.load(f)
        idx['games'][game] = total; idx['v'] = hashlib.sha1((idx['v'] + game).encode() + b).hexdigest()[:10]
        f.seek(0); f.truncate(); f.write(json.dumps(idx, separators=(',', ':')))
    print(game, 'ajoutées', len(got), 'sans photo', len(todo) - len(got), 'total', total, f'{time.time() - t0:.0f} s', flush=True)
