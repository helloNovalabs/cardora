"""L'image des liens partagés (WhatsApp, Instagram, Messages…) : public/partage.jpg, 1200 × 630.
python3 scripts/partage.py (demande Google Chrome). Tout l'important tient dans le carré du milieu : certaines applis coupent les côtés.
Les cartes viennent de public/etoiles : seulement des jeux proposés en français."""
import base64, os, subprocess, tempfile
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
uri = lambda p, t: f'data:{t};base64,' + base64.b64encode(open(os.path.join(ROOT, p), 'rb').read()).decode()
font = lambda n, p: "@font-face{font-family:%s;src:url(%s);font-weight:100 900}" % (n, uri(p, 'font/woff2'))
FAN = [('swu', -27), ('riftbound', 27), ('lorcana', -18), ('magic', 18), ('onepiece', -9), ('yugioh', 9), ('pokemon', 0)]
cards = ''.join(f'<img src="{uri(f"public/etoiles/{n}.webp", "image/webp")}" style="transform:rotate({a}deg)">' for n, a in FAN)
html = f'''<meta charset="utf-8"><style>
{font("Anton", "node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2")}
{font("Hanken", "node_modules/@fontsource-variable/hanken-grotesk/files/hanken-grotesk-latin-wght-normal.woff2")}
*{{margin:0;box-sizing:border-box}}body{{width:1200px;height:630px;overflow:hidden;background:#08080A;color:#fff;position:relative}}
.n{{position:absolute;top:44px;left:0;right:0;display:flex;justify-content:center;align-items:center;gap:20px;font:400 104px/1 Anton;letter-spacing:.04em}}
p{{position:absolute;top:172px;left:0;right:0;text-align:center;font:600 37px/1.2 Hanken;letter-spacing:-.01em;color:#D6D7DB}}
img{{position:absolute;left:465px;top:262px;width:270px;aspect-ratio:63/88;border-radius:4.8%/3.4%;transform-origin:50% 1250px;box-shadow:0 14px 44px #000c}}
</style><div class="n"><svg width="112" height="112" viewBox="0 0 32 32"><rect x="4.5" y="6" width="14" height="20" rx="3" transform="rotate(-14 11.5 16)" fill="none" stroke="#fff" stroke-width="1.8"/><rect x="12" y="5" width="14" height="20" rx="3" transform="rotate(9 19 15)" fill="#fff"/><path d="M19.4 10.6c.4 2.6 1.2 3.4 3.8 3.8-2.6.4-3.4 1.2-3.8 3.8-.4-2.6-1.2-3.4-3.8-3.8 2.6-.4 3.4-1.2 3.8-3.8Z" fill="#08080A" transform="rotate(9 19 15)"/></svg>CARDORA</div>
<p>Tes cartes, et leur prix chaque jour</p>{cards}'''
with tempfile.TemporaryDirectory() as d:
    open(d + '/p.html', 'w').write(html)
    subprocess.run([CHROME, '--headless', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=2', '--window-size=1200,630', f'--user-data-dir={d}/u', '--virtual-time-budget=3000', f'--screenshot={d}/p.png', f'file://{d}/p.html'], check=True, capture_output=True, timeout=60)
    im = Image.open(d + '/p.png').convert('RGB').resize((1200, 630), Image.LANCZOS)
im.save(os.path.join(ROOT, 'public/partage.jpg'), quality=86, optimize=True, progressive=True)
print(os.path.getsize(os.path.join(ROOT, 'public/partage.jpg')) // 1024, 'Ko')
