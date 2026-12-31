"""Le vrai motif des Reverse Pokéball et Masterball de Foudre Noire et Flamme Blanche, tiré des vraies photos.
La feuille brillante est la même partout, mais elle glisse d'une carte à l'autre : on recale les photos sur le motif,
puis on les superpose. Le texte et les couleurs, différents sur chaque carte, s'effacent ; seul le motif reste.
  python3 scripts/motifs.py <dossier avec l.json et <id>.jpg> Poke|Master <id de départ>  ->  public/motifs/{pokeball,masterball}.webp
l.json : [[« Poke » ou « Master », id TCGplayer, nom, type, extension]…]. Départ : 642706 (Poke), 642668 (Master).
Les places des Balls sont relevées à la main dans la grande image obtenue : si on change la photo de départ, les revoir."""
import json, sys
from PIL import Image, ImageChops, ImageFilter, ImageStat
src, kind, start = sys.argv[1], sys.argv[2], int(sys.argv[3])
W, H = 504, 704
BOX = (24, 356, 480, 592)  # le cadre des attaques : ni illustration, ni bordure
K = 4
bw, bh = BOX[2] - BOX[0], BOX[3] - BOX[1]

def flat(i):
    """Le cadre des attaques, en gris, sans les grandes zones de couleur (128 = rien)."""
    g = Image.open(f'{src}/{i}.jpg').convert('L')
    g = g.crop(g.point(lambda v: 255 * (v < 240)).filter(ImageFilter.MedianFilter(5)).getbbox()).resize((W, H), Image.LANCZOS).crop(BOX)
    b = g.filter(ImageFilter.GaussianBlur(26))
    # Le texte noir est ramené à rien : il ne doit pas guider le recalage
    return Image.frombytes('L', g.size, bytes(max(100, min(255, 128 + int(420 * (x - y) / (y + 40)))) for x, y in zip(g.tobytes(), b.tobytes())))

small = lambda x: x.filter(ImageFilter.GaussianBlur(3)).resize((bw // K, bh // K))
def place(ref, d):
    """Le glissement (en points) qui pose d sur ref, et sa note : ressemblance des deux motifs là où ils se recouvrent."""
    a, b, best = small(ref), small(d), (-1, 0, 0)
    w, h = a.size
    for y in range(-h // 2, h // 2 + 1):
        for x in range(-w // 3, w // 3 + 1):
            p = a.crop((max(0, x), max(0, y), min(w, w + x), min(h, h + y))); q = b.crop((max(0, -x), max(0, -y), min(w, w - x), min(h, h - y)))
            sp, sq = ImageStat.Stat(p), ImageStat.Stat(q)
            m = ImageStat.Stat(ImageChops.multiply(p, q)).mean[0] * 255
            c = (m - sp.mean[0] * sq.mean[0]) / ((sp.stddev[0] * sq.stddev[0]) or 1)
            if c > best[0]: best = (c, x * K, y * K)
    c, x0, y0 = best
    diff = lambda x, y: ImageStat.Stat(ImageChops.difference(ref.crop((max(0, x), max(0, y), min(bw, bw + x), min(bh, bh + y))), d.crop((max(0, -x), max(0, -y), min(bw, bw - x), min(bh, bh - y))))).mean[0]
    x, y = min(((x0 + i, y0 + j) for i in range(-3, 4) for j in range(-3, 4)), key=lambda q: diff(*q))
    return c, x, y

L = [i for k, i, n, t, s in json.load(open(f'{src}/l.json')) if k == kind and not t.startswith(('Trainer', 'Special')) and i != start]
ref = flat(start)
got = sorted(((*place(ref, d), i, d) for i, d in ((i, flat(i)) for i in L[:24])), key=lambda g: -g[0])
print(kind, [(round(c, 2), x, y, i) for c, x, y, i, _ in got])
good = [g for g in got if g[0] > .35] + [(1, 0, 0, start, ref)]
# Une grande toile : chaque photo à sa place
PX, PY = bw // 3 + 8, bh // 2 + 8
CW, CH = bw + 2 * PX, bh + 2 * PY
layers = []
for c, x, y, i, d in good:
    t = Image.new('L', (CW, CH), 0); t.paste(d, (PX + x, PY + y)); layers.append(t.tobytes())
med = bytearray(CW * CH)
for n, p in enumerate(zip(*layers)):
    v = sorted(q for q in p if q)
    med[n] = v[len(v) // 2] if len(v) > 2 else 0
Image.frombytes('L', (CW, CH), bytes(med)).save(f'{src}/{kind}.png')
print(len(good), 'photos recalées')

# Le motif se répète tous les 400 x 213 points : une tuile suffit (79,4 % de la largeur d'une carte, 30,3 % de sa hauteur).
# On prend la grande et la petite Ball les plus nettes, et on les pose aux places relevées sur la grande image.
X, Y = {'Poke': (118, 103), 'Master': (142, 157)}[kind]
BIG, SMALL, BIGS, SMALLS = {
    'Poke': ((271, 263), (169, 263), [(169, 157), (373, 157), (271, 263), (467, 263)], [(271, 157), (466, 157), (169, 263), (369, 263)]),
    'Master': ((398, 207), (296, 207), [(193, 207), (398, 207), (295, 314), (491, 314)], [(296, 207), (491, 207), (193, 314), (393, 314)]),
}[kind]
big = Image.open(f'{src}/{kind}.png').filter(ImageFilter.GaussianBlur(.6))
t = Image.new('L', (400, 213), 0)
v = sorted(big.crop((X, Y, X + 400, Y + 213)).tobytes()); lo, hi = v[len(v) // 2] + 14, v[int(len(v) * .97)]
cut = big.point(lambda q: max(0, min(255, int(255 * (q - lo) / (hi - lo)))))
for (sx, sy), r, at in ((BIG, 47, BIGS), (SMALL, 30, SMALLS)):
    for x, y in at:
        t.paste(cut.crop((sx - r, sy - r, sx + r, sy + r)), (x - X - r, y - Y - r))
im = Image.new('RGBA', t.size, (255, 255, 255, 0)); im.putalpha(t)
im.save(f"public/motifs/{'pokeball' if kind == 'Poke' else 'masterball'}.webp", quality=70, method=6)
