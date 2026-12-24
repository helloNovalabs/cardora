"""Noms français de Star Wars Unlimited et de Final Fantasy → public/data/autres-fr.json
et des cartes Yu-Gi-Oh! que YGOPRODeck n'a qu'en anglais → public/data/yugioh-fr.json (noms de la base officielle Konami, relevés par le projet yaml-yugi).
Sources : listes de J.P. Queille (jp.queill.free.fr, tenues d'après les cartes françaises) et la base officielle fftcg.square-enix-games.com.
À relancer à chaque nouvelle extension : python3 scripts/autres-fr.py (Flesh and Blood n'a plus de cartes françaises depuis 2023 : sa part, les noms lus sur les 427 cartes françaises du History Pack 1 (photos dans public/fr/fab, venues de storage.googleapis.com/fabmaster), est gardée telle quelle)."""
import html, json, os, re, urllib.request

OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'data', 'autres-fr.json')
UA = {'User-Agent': 'Cardora/1.0'}
BASE = 'http://jp.queill.free.fr/CCG/Listes/SWU/'
# extension chez TCGplayer : son nom français, sa page
SWU = {
  'Spark of Rebellion': ('Étincelle de Rébellion', 'SOR', 'L_SWU_ER'), 'Shadows of the Galaxy': ('Ombres de la Galaxie', 'SHD', 'L_SWU_OG'),
  'Twilight of the Republic': ('Crépuscule de la République', 'TWI', 'L_SWU_CR'), 'Jump to Lightspeed': ('Passage en Vitesse Lumière', 'JTL', 'L_SWU_PVL'),
  'Legends of the Force': ('Légendes de la Force', 'LOF', 'L_SWU_LF'), 'Secrets of Power': ('Secrets du Pouvoir', 'SEC', 'L_SWU_SP'),
  'Intro Battle: Hoth': ("Bataille d'Intro : Hoth", 'IBH', 'L_SWU_Hoth'), 'A Lawless Time': ('Sans Foi ni Loi', 'LAW', 'L_SWU_SFNL'),
  'Ashes of the Empire': ("Cendres de l'Empire", 'ASH', 'L_SWU_CE'), 'Twin Suns': ('Twin Suns 2026', 'TS26', 'L_SWU_TS'),
  'Homeworlds': ('Mondes Natals', 'HMW', 'L_SWU_MN'), 'Icons 2027 Edition': ('Icons 2027', 'IC27', 'L_SWU_IC27'),
}

def get(url, data=None):
  r = urllib.request.Request(url, data=data, headers={**UA, **({'Content-Type': 'application/json'} if data else {})})
  return urllib.request.urlopen(r, timeout=90).read()

def cells(page):
  for row in re.split(r'<TR[^>]*>', page, flags=re.I)[1:]:
    yield [re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', c))).strip() for c in re.findall(r'<TD[^>]*>(.*?)</TD>', row, re.S | re.I)]

def swu():
  sets, cards = {}, {}
  for en, (fr, code, page) in SWU.items():
    sets[en] = fr
    raw = get(BASE + page + '.html')
    try: text = raw.decode('utf-8')
    except UnicodeDecodeError: text = raw.decode('cp1252')
    n = 0
    for c in cells(text):
      m = re.match(r'^0*(\d+)(?:/T\d+)?$', c[0]) if len(c) >= 3 else None
      if not m: continue
      name = c[1]
      # Une base au verso d'un jeton ou d'un deck : seul le nom de la base compte
      if c[2].startswith('Base'): name = name.split(' / ')[0]
      name = re.sub(r'\s*\((sans|avec|verso|recto)[^)]*\)', '', name).replace('’', "'").strip()
      if name and f'{code}-{m[1]}' not in cards: cards[f'{code}-{m[1]}'] = name; n += 1
    print(code, fr, n)
  return {'sets': sets, 'cards': by_name(cards)}

def by_name(cards):
  """Nom anglais → nom français, pour toutes les versions d'une carte (hyperespace, prestige, promos)"""
  tcg = lambda u: json.loads(urllib.request.urlopen(urllib.request.Request('https://tcgcsv.com/tcgplayer/79/' + u, headers={'User-Agent': 'Cardora/1.0.0'}), timeout=60).read())['results']
  out, known = {}, {en: v[1] for en, v in SWU.items()}
  for g in tcg('groups'):
    code = known.get(g['name'])
    if not code: continue
    for x in tcg(f"{g['groupId']}/products"):
      n = next((e['value'] for e in x['extendedData'] if e['name'] == 'Number'), '')
      m = re.match(r'^0*(\d+)', n)
      fr = m and cards.get(f'{code}-{m[1]}')
      # Le même numéro sert aussi aux jetons : on ne garde que les cartes sans mention entre parenthèses
      if fr and not re.search(r'[([]', x['name']) and not re.match(r'^T', n): out.setdefault(x['name'].lower().replace('’', "'"), fr)
  print('swu', len(out), 'noms')
  return out

def fftcg():
  q = {'language': 'fr', 'text': '', 'multicard': '', 'ex_burst': '', 'code': '', 'special': '', 'exactmatch': 0, **{k: [] for k in ('type', 'element', 'cost', 'rarity', 'power', 'category_1', 'set')}}
  d = json.loads(get('https://fftcg.square-enix-games.com/en/get-cards', json.dumps(q).encode()))['cards']
  out = {}
  for c in d:
    fr, en = (html.unescape(c.get(k) or '').strip() for k in ('name_fr', 'name_en'))
    if fr and fr != en: out[re.sub(r'[A-Z]$', '', c['code'].split('/')[0])] = fr
  print('fftcg', len(d), 'cartes,', len(out), 'noms différents en français')
  return {'cards': out}

def yugioh():
  Y = 'https://db.ygoprodeck.com/api/v7/cardinfo.php'
  ua = {'User-Agent': 'Mozilla/5.0'}
  g = lambda u: json.loads(urllib.request.urlopen(urllib.request.Request(u, headers=ua), timeout=90).read())
  have = {x['id'] for x in g(Y + '?language=fr')['data']}
  names = {x['name']['en'].lower(): x['name']['fr'] for x in g('https://dawnbrandbots.github.io/yaml-yugi/cards.json') if x['name'].get('fr') and x['name'].get('en')}
  miss = [x['name'] for x in g(Y)['data'] if x['id'] not in have]
  out = {n.lower(): names[n.lower()] for n in miss if names.get(n.lower(), n) != n}
  json.dump(out, open(os.path.join(os.path.dirname(OUT), 'yugioh-fr.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
  print('yugioh', len(miss), 'sans nom français,', len(out), 'trouvés')

yugioh()
old = json.load(open(OUT)) if os.path.exists(OUT) else {}
json.dump({'swu': swu(), 'fftcg': fftcg(), 'fab': old.get('fab', {'cards': {}})}, open(OUT, 'w'), ensure_ascii=False, separators=(',', ':'))
print(os.path.getsize(OUT) // 1024, 'Ko')
