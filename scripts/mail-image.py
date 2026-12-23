"""Refait public/mail/main.jpg : cinq cartes de cinq jeux en éventail sur le noir de l'e-mail (python3 scripts/mail-image.py, demande Pillow)."""
import math
from PIL import Image, ImageDraw, ImageFilter
W, H, S, BG = 1120, 600, 2, (8, 8, 10)
CW = 330 * S; CH = round(CW * 88 / 63)
im = Image.new('RGB', (W * S, H * S), BG)
def card(name):
    c = Image.open(f'public/etoiles/{name}.webp').convert('RGB').resize((CW, CH), Image.LANCZOS)
    m = Image.new('L', (CW, CH), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, CW - 1, CH - 1), CW * .047, fill=255)
    c.putalpha(m); return c
R = 1500 * S; cx, cy = W * S / 2, 48 * S + CH / 2 + R
for name, a in [('lorcana', -17), ('yugioh', 17), ('onepiece', -8.8), ('dbfw', 8.8), ('pokemon', 0)]:
    c = card(name).rotate(-a, Image.BICUBIC, expand=True); t = math.radians(a)
    x, y = round(cx + R * math.sin(t) - c.width / 2), round(cy - R * math.cos(t) - c.height / 2)
    sh = Image.new('L', im.size, 0); sh.paste(c.getchannel('A'), (x, y)); sh = sh.filter(ImageFilter.GaussianBlur(26 * S)).point(lambda v: int(v * .75))
    im.paste((0, 0, 0), (0, 0), sh); im.paste(c, (x, y), c)
im = im.resize((W, H), Image.LANCZOS)
# Le bas se fond dans le noir, juste au-dessus du titre
f = Image.new('L', (1, H)); [f.putpixel((0, y), round(255 * min(1, max(0, (y - H * .66) / (H * .32))) ** 1.3)) for y in range(H)]
im.paste(BG, (0, 0), f.resize((W, H)))
im.save('public/mail/main.jpg', quality=86, subsampling=0, optimize=True, progressive=True)
