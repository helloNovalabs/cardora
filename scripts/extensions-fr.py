"""Les extensions sorties en français, et leur nom français : écrit public/data/sets-fr.json. À relancer quand une extension sort :
    python3 -I scripts/extensions-fr.py
magic : code → nom français ('' : sortie en français, nom inconnu), via MTGJSON.
yugioh : nom anglais → nom français, via la base officielle Konami. Une extension absente : on ne sait pas."""
import html, json, os, re, urllib.request
from concurrent.futures import ThreadPoolExecutor
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../public/data/sets-fr.json')
get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0 Cardora/1.0'}), timeout=90).read().decode('utf8', 'replace')
KON = 'https://www.db.yugioh-card.com/yugiohdb/card_list.action?request_locale='
with ThreadPoolExecutor(4) as p: mtg, kfr, ken, ygo = p.map(get, ['https://mtgjson.com/api/v5/SetList.json', KON + 'fr', KON + 'en', 'https://db.ygoprodeck.com/api/v7/cardsets.php'])

SMALL = set('a à au aux avec d dans de des du en et la le les l ou par pour sans sur un une vs'.split())
KEEP = {'OTS', 'GX', 'XYZ', 'VRAINS', 'ZEXAL', 'ARC-V', "5D'S", 'II', 'III', 'IV', 'TCG', 'LC01', 'V', 'VS'}
def title(s):
    """« LA LÉGENDE DU DRAGON BLANC » → « La Légende du Dragon Blanc »"""
    s = re.sub(r'\s+', ' ', s.replace("'", '’')).strip(' -')
    if sum(c.islower() for c in s) > sum(c.isupper() for c in s): return s
    out = []
    for i, w in enumerate(s.split(' ')):
        if w.strip('()') in KEEP or not w.isupper(): out.append(w); continue
        l = w.lower(); parts = re.split(r'([’-])', l)
        parts = [x if x in SMALL and (i or len(parts) > 1 and k == 0 and i) else x[:1].upper() + x[1:] for k, x in enumerate(parts)]
        w = ''.join(parts); out.append(re.sub(r'^\(?(\w)', lambda m: m[0].upper(), w) if l.strip('(') not in SMALL or not i else l)
    return ' '.join(out)
def konami(s):
    return {m[2]: html.unescape(m[1]).strip() for m in re.finditer(r'<p>([^<]+)</p>\s*<input type="hidden" class="link_value"[^>]*?pid=(\d+)', s)}
n = lambda s: re.sub(r'[^a-z0-9]', '', re.sub(r'(?i)yu-?gi-?oh!?|structure deck|starter deck|^the ', lambda m: 'sd' if 'eck' in m[0] else '', s).lower())
fr, en = konami(kfr), konami(ken)
# Même numéro dans les deux langues : même produit. Les vieux numéros changent avec la langue, sans correspondance sûre : laissés de côté
has = {n(v): title(fr[k]) for k, v in en.items() if k in fr}
y = {}
for s in json.loads(ygo):
    k = n(s['set_name'])
    if k in has and s['set_name'] not in y: y[s['set_name']] = has[k]
# Yu-Gi-Oh! jamais sorties en français : ni dans la base Konami, ni dans les listes françaises de Yugipedia
import urllib.parse
YP = 'https://yugipedia.com/api.php?'; lists, more = [], {}
while True:
    d = json.loads(get(YP + urllib.parse.urlencode({'action': 'query', 'format': 'json', 'list': 'categorymembers', 'cmtitle': 'Category:French Set Card Lists', 'cmlimit': 500, **more})))
    lists += [x['title'] for x in d['query']['categorymembers']]; more = d.get('continue')
    if not more: break
assert len(lists) > 700, len(lists)
z = lambda s: re.sub(r'[^a-z0-9]', '', re.sub(r'(?i)yu-?gi-?oh!?|structure deck|starter deck|\bthe\b|edition|1st|unlimited|\(tcg\)|\(\d{4}\)|pre-?release', '', html.unescape(s)).lower())
ok = {z(re.sub(r'^Set Card Lists:|\s*\(TCG-FR.*$', '', t)) for t in lists} | {z(k) for k in y} | {z(x) for x in ('Magic Ruler', 'War of the Giants: Round 2', '2020 Tin of Lost Memories Mega Pack')}
tcg = json.loads(urllib.request.urlopen(urllib.request.Request('https://tcgcsv.com/tcgplayer/2/groups', headers={'User-Agent': 'Cardora/1.0.0'}), timeout=60).read())['results']
today = __import__('datetime').date.today().isoformat()
no = sorted({html.unescape(a) for a, when in [(s['set_name'], s.get('tcg_date') or '') for s in json.loads(ygo)] + [(s['name'], s['publishedOn'][:10]) for s in tcg] if z(a) not in ok and when <= today})
m = {s['code'].lower(): (s.get('translations') or {}).get('French') or '' for s in json.loads(mtg)['data'] if 'French' in (s.get('languages') or [])}
assert len(m) > 200 and len(y) > 150, (len(m), len(y))
json.dump({'magic': m, 'yugioh': y, 'yugiohNo': no}, open(OUT, 'w'), ensure_ascii=False, separators=(',', ':'))
print('Magic', len(m), 'dont nom français', sum(map(bool, m.values())), '; Yu-Gi-Oh! jamais en français', len(no), '; Yu-Gi-Oh!', len(y), 'dont en français', sum(map(bool, y.values())))
