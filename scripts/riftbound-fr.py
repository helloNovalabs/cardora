"""Noms français des cartes Riftbound → public/data/riftbound-fr.json (nom anglais en minuscules → nom français).
Sources : la galerie officielle de Riot (playriftbound.com, noms anglais et codes), les fiches de riftatlas.com/fr (noms imprimés sur les cartes françaises)
et les titres officiels des champions de League of Legends (ddragon) pour les légendes que riftatlas n'a pas encore.
À relancer quand riftatlas a traduit une extension de plus (Vendetta et Radiance ne l'étaient pas le 24/12/2026) : python3 scripts/riftbound-fr.py"""
import concurrent.futures as cf, html, json, os, re, urllib.request

OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'data', 'riftbound-fr.json')
low = lambda s: s.lower().replace('’', "'").strip()

def get(url, until=None):
  r = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
  with urllib.request.urlopen(r, timeout=30) as f:
    if not until: return f.read().decode('utf8', 'replace')
    b = b''
    while until not in b and len(b) < 700000:
      k = f.read(8192)
      if not k: break
      b += k
    return b.decode('utf8', 'replace')

def gallery():
  d = json.loads(re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', get('https://playriftbound.com/fr-fr/card-gallery/'), re.S)[1])
  def walk(o):
    if isinstance(o, dict):
      if 'publicCode' in o and 'cardType' in o: yield o
      else:
        for v in o.values(): yield from walk(v)
    elif isinstance(o, list):
      for v in o: yield from walk(v)
  for x in walk(d):
    m = re.match(r'([A-Z]+-[A-Z]*\d+)(?:/|$)', x['publicCode'])
    if m: yield m[1], x['name'], x.get('subtitle'), 'egend' in json.dumps(x['cardType'])

def atlas(code):
  try: m = re.search(r'<title>([^<]*)', get(f'https://riftatlas.com/fr/card/{code}', b'</title>'))
  except Exception: return code, None
  return code, m and re.sub(rf'( - {code})?( \| RiftAtlas)$', '', html.unescape(m[1])).strip()

def main():
  dd = lambda l: json.loads(get(f'https://ddragon.leagueoflegends.com/cdn/{json.loads(get("https://ddragon.leagueoflegends.com/api/versions.json"))[0]}/data/{l}/champion.json'))['data']
  en, fr = dd('en_US'), dd('fr_FR')
  the = lambda s: re.sub(r'^the ', '', low(s))
  titles = {the(c['title']): (c['name'], c['title'], fr[k]['name'], fr[k]['title']) for k, c in en.items()}
  cards = {c: (n, s, leg) for c, n, s, leg in gallery()}
  with cf.ThreadPoolExecutor(5) as ex: names = dict(ex.map(atlas, cards))
  out, differ = {}, []
  for code, (n, sub, legend) in cards.items():
    t, f = titles.get(the(n)) if legend else None, names.get(code)
    full = f'{t[0]}, {n}' if t else f'{n}, {sub}' if sub else n
    if not f or low(f) == low(full) or low(f) == low(n) or re.search(r'\bv\d$', f):
      if not t: continue
      f = f'{t[2]}, {t[3]}' # la légende porte le titre du champion
    f = re.sub(r'^Déchainé', 'Déchaîné', f.replace('’', "'")).replace(', Déchainé', ', Déchaîné')
    if out.setdefault(low(full), f) != f: differ.append((full, out[low(full)], f))
  # Les jetons, que riftatlas nomme mal (« Recruit v3 ») : noms vus sur les cartes françaises
  out.update({'recruit': 'Recrue', 'gold': 'PO', 'bird': 'Oiseau', 'brush': 'Hautes herbes', 'sprite': 'Farfadet', 'baron pit': 'Antre du baron'})
  json.dump(dict(sorted(out.items())), open(OUT, 'w'), ensure_ascii=False, indent=0)
  print(len(out), 'noms ; à relire :', differ)

if __name__ == '__main__': main()
