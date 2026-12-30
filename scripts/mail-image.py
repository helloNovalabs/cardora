"""Les images des e-mails (python3 scripts/mail-image.py, demande Pillow) :
main.jpg, un éventail de cinq cartes devant un mur de cartes sombre ; bas.jpg, sept cartes qui dépassent du bas, sous le code.
Pas de Dragon Ball : ce jeu n'est pas proposé en français."""
import math
from PIL import Image, ImageDraw, ImageFilter
S, BG = 2, (8, 8, 10)
NAMES = ['pokemon', 'onepiece', 'lorcana', 'yugioh', 'magic', 'swu', 'riftbound']

def card(name, w):
    w, h = round(w), round(w * 88 / 63)
    c = Image.open(f'public/etoiles/{name}.webp').convert('RGB').resize((w, h), Image.LANCZOS)
    m = Image.new('L', (w, h), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, w - 1, h - 1), w * .047, fill=255)
    c.putalpha(m); return c

def fan(im, cards, w, top, R):
    """cards : (nom, angle), de l'arrière vers l'avant"""
    cx, cy = im.width / 2, top + w * 88 / 63 / 2 + R
    for name, a in cards:
        c = card(name, w).rotate(-a, Image.BICUBIC, expand=True); t = math.radians(a)
        x, y = round(cx + R * math.sin(t) - c.width / 2), round(cy - R * math.cos(t) - c.height / 2)
        sh = Image.new('L', im.size, 0); sh.paste(c.getchannel('A'), (x, y)); sh = sh.filter(ImageFilter.GaussianBlur(26 * S)).point(lambda v: int(v * .85))
        im.paste((0, 0, 0), (0, 0), sh); im.paste(c, (x, y), c)

def fade(im, rows):
    """rows : pour une hauteur de 0 à 1, combien de noir par-dessus"""
    f = Image.new('L', (1, im.height)); [f.putpixel((0, y), round(255 * min(1, max(0, rows(y / im.height))))) for y in range(im.height)]
    im.paste(BG, (0, 0), f.resize(im.size))

def save(im, name):
    im.resize((im.width // S, im.height // S), Image.LANCZOS).save(f'public/mail/{name}.jpg', quality=84, subsampling=0, optimize=True, progressive=True)

# Le haut : le mur, penché, puis l'éventail
W, H = 1120 * S, 760 * S
wall = Image.new('RGB', (round(W * 1.5), round(H * 2)), BG); cw, gap = 210 * S, 20 * S; ch = round(cw * 88 / 63)
for col in range(wall.width // (cw + gap) + 1):
    for row in range(-1, wall.height // (ch + gap) + 1):
        c = card(NAMES[(col * 3 + row * 5) % len(NAMES)], cw); wall.paste(c, (col * (cw + gap), row * (ch + gap) + (col % 2) * ch // 2), c)
wall = wall.rotate(12, Image.BICUBIC, fillcolor=BG); x, y = (wall.width - W) // 2, (wall.height - H) // 2
im = Image.blend(Image.new('RGB', (W, H), BG), wall.crop((x, y, x + W, y + H)), .34)
fade(im, lambda v: max(1 - v / .2, (v - .55) / .33))
fan(im, [('lorcana', -17), ('yugioh', 17), ('onepiece', -8.8), ('magic', 8.8), ('pokemon', 0)], 360 * S, 112 * S, 1560 * S)
fade(im, lambda v: ((v - .76) / .23) ** 1.3 if v > .76 else 0)
save(im, 'main')
# Le bas : une main de sept cartes qui dépasse
im = Image.new('RGB', (W, 300 * S), BG)
fan(im, [('magic', -24), ('riftbound', 24), ('swu', -16), ('lorcana', 16), ('onepiece', -8), ('yugioh', 8), ('pokemon', 0)], 250 * S, 44 * S, 1080 * S)
save(im, 'bas')
