"""Cartes de sport sans photo : la photo du même joueur, dans la même collection (autre version) ou dans une autre du même sport.
Ajoute une 6e case aux lignes sans photo (« numéro de collection/photo » ; « * » devant : autre collection). Usage : python3 -I scripts/twins-sport.py"""
import json, glob, os, re, collections, unicodedata
D = 'src/data/albums/'
info = {}
for p in ('src/data/sportAlbums.ts', 'src/data/moreAlbums.ts', 'src/lib/sport.ts'):
    s = open(p).read()
    for l in s.splitlines():
        a = re.search(r'"?\bid"?:\s*["\']([^"\']+)', l); b = re.search(r'"?\bls"?:\s*(\d+)', l); g = re.search(r'"?\bgame"?:\s*["\'](\w+)', l); y = re.search(r'"?\bdate"?:\s*["\'](\d{4})', l)
        if a and b and g: info[a[1]] = (b[1], g[1], y[1] if y else '0')
    if p.endswith('sport.ts'):
        ls = re.search(r'const LS[^{]*\{(.*?)\}', s, re.S)[1]
        for k, v in re.findall(r"'?([\w-]+)'?:\s*(\d+)", ls): info.setdefault(k, (v, 'f1' if k in ('ta-2026', 'chrome-2025') else 'foot', '2025'))
norm = lambda s: re.sub(r'[^a-z0-9]+', ' ', unicodedata.normalize('NFD', s.lower()).encode('ascii', 'ignore').decode()).strip()
# « Héctor Fort19 », « Endrick5RC » : le tirage et RC collés au nom (même règle que sportName dans src/lib/sport.ts)
bare = lambda s: s if re.match(r'(Sticker|Card|Vignette)\b', s) else re.sub(r'(?<=[a-zà-öø-ÿ.)”"ćčšžńłęąśźżğışőěřůđ])(\d{1,5})?(RC)?$', '', s)
who = lambda s: norm(re.sub(r'\s*\([^)]*\)', '', bare(s)))
VAGUE = re.compile(r'^(sticker|card|vignette|checklist|check list|team|logo|badge|emblem|puzzle|trophy|mascot|stadium|header|title|official|intro)\b')
alb = {os.path.basename(f)[:-5]: json.load(open(f)) for f in glob.glob(D + '*.json')}
no = lambda r: len(r) > 4 and r[4] == '-'
same, other = {}, collections.defaultdict(list)
# « Gavi », « Pedri » : un nom seul ne suffit pas, il faut aussi le même club (« FC Barcelona » = « Barcelona FC »)
club = lambda t: ' '.join(sorted(x for x in norm(t).split() if x not in ('fc', 'cf', 'afc', 'ac', 'as', 'c')))
for k, rows in alb.items():
    if k not in info: print('inconnu', k); continue
    ls, game, year = info[k]
    for r in rows:
        w = who(r[1])
        if no(r) or not w or VAGUE.match(w): continue
        ph, base = (r[4] if len(r) > 4 and r[4] else r[0]), bool(re.match(r'(base|s\d\. base|$)', r[3], re.I))
        c = (base, f'{ls}/{ph}')
        if (k, w) not in same or (base and not same[k, w][0]): same[k, w] = c
        q = w if ' ' in w else w + '@' + club(r[2])
        if not q.endswith('@'): other[game, q].append((base, year, norm(r[2]), f'{ls}/{ph}', k))
n = collections.Counter()
for k, rows in alb.items():
    if k not in info: continue
    ls, game, year = info[k]; ch = False
    for r in rows:
        if not no(r): continue
        if len(r) > 5: del r[5:]; ch = True
        w = who(r[1])
        if not w or VAGUE.match(w): n['sans nom'] += 1; continue
        if (k, w) in same: r.append(same[k, w][1]); n['même collection'] += 1; ch = True; continue
        c = other.get((game, w if ' ' in w else w + '@' + club(r[2])))
        if c:
            t = norm(r[2]); r.append('*' + max(c, key=lambda x: (x[2] == t and t != '', x[0], x[1]))[3]); n['autre collection'] += 1; ch = True
        else: n['rien'] += 1
    if ch: json.dump(rows, open(D + k + '.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(n)
