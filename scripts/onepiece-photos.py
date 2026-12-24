"""Photos françaises One Piece → public/fr/op/*.webp et public/data/onepiece-photos.json (numéro de produit TCGplayer → photo).
Source : fr.onepiece-cardgame.com (liste officielle ; le mot « SAMPLE » est sur toutes ses photos, il n'existe pas de version française sans).
Une même carte a plusieurs versions (normale, illustration alternative, manga…) : on prend celle dont l'image ressemble à la photo américaine du produit.
À relancer à chaque nouvelle extension : python3 scripts/onepiece-photos.py (il faut Pillow ; environ 20 minutes)."""
import collections, concurrent.futures as cf, io, json, os, re, tempfile, time, urllib.request
from statistics import mean, pstdev
from PIL import Image

PUB = os.path.join(os.path.dirname(__file__), '..', 'public')
TMP = os.path.join(tempfile.gettempdir(), 'cardora-op')
FR, CSV = 'https://fr.onepiece-cardgame.com', 'https://tcgcsv.com/tcgplayer/68'

def get(url):
  for k in range(3):
    try: return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=30).read()
    except Exception as e:
      if '404' in str(e) or '403' in str(e) or k == 2: return b''
      time.sleep(2)

def photo(job):
  url, path, w = job
  if os.path.exists(path): return
  b = get(url)
  if b:
    a = Image.open(io.BytesIO(b)).convert('RGB')
    a.resize((w, round(w * a.height / a.width)), Image.LANCZOS).save(path, quality=60, method=6)

def art(path):
  """L'illustration seule, sans « SAMPLE » ni le texte, qui change de langue."""
  a = Image.open(path).convert('RGB').resize((24, 34), Image.BILINEAR).crop((2, 2, 22, 14)).tobytes()
  m, d = mean(a), pstdev(a) + 1e-6
  return [(x - m) / d for x in a]

def main():
  os.makedirs(TMP, exist_ok=True); os.makedirs(f'{PUB}/fr/op', exist_ok=True)
  series = re.findall(r'<option value="(622\d+)"', get(FR + '/cardlist/').decode())
  with cf.ThreadPoolExecutor(3) as ex: pages = list(ex.map(lambda s: get(f'{FR}/cardlist/?series={s}').decode(), series))
  ids = sorted({i for p in pages for i in re.findall(r'<dl class="modalCol" id="([^"]+)">', p)})
  by = collections.defaultdict(list)
  for i in ids: by[i.split('_')[0]].append(i)
  groups = json.loads(get(CSV + '/groups'))['results']
  with cf.ThreadPoolExecutor(4) as ex: lists = list(ex.map(lambda g: json.loads(get(f"{CSV}/{g['groupId']}/products"))['results'], groups))
  goods = {p['productId']: (p['name'], n) for l in lists for p in l for n in [next((e['value'] for e in p['extendedData'] if e['name'] == 'Number'), '')] if n in by}
  with cf.ThreadPoolExecutor(6) as ex:
    list(ex.map(photo, [(f'{FR}/images/cardlist/card/{i}.webp', f'{TMP}/{i}.webp', 300) for i in ids] + [(f'https://tcgplayer-cdn.tcgplayer.com/product/{p}_200w.jpg', f'{TMP}/{p}.webp', 100) for p in goods]))
  arts = {i: art(f'{TMP}/{i}.webp') for i in ids if os.path.exists(f'{TMP}/{i}.webp')}
  out = {}
  for p, (name, code) in goods.items():
    if not os.path.exists(f'{TMP}/{p}.webp'): continue
    x = art(f'{TMP}/{p}.webp')
    # À égalité, une carte sans mention entre parenthèses prend la version simple
    r = sorted((sum((a - b) ** 2 for a, b in zip(x, arts[i])) / len(x) + (.03 if '_' in i and '(' not in name else 0), i) for i in by[code] if i in arts)
    if r and r[0][0] < .3: out[str(p)] = r[0][1]
  for i in set(out.values()): os.replace(f'{TMP}/{i}.webp', f'{PUB}/fr/op/{i}.webp')
  json.dump(out, open(f'{PUB}/data/onepiece-photos.json', 'w'), separators=(',', ':'))
  print(len(out), 'cartes,', len(set(out.values())), 'photos')

if __name__ == '__main__': main()
