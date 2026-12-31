"""Dessine les reflets des Reverse (scripts/reverses/dessin.html) et les range dans public/reverses/.
  python3 scripts/reverses/faire.py [début du nom, pour n'en refaire que certaines : « jp- »]
symboles.json : les 11 symboles de type, tirés des dessins vectoriels de Poképédia (« Miniature Type … (flat) JCC.svg »)."""
import base64, io, json, pathlib, re, subprocess, sys, tempfile
from PIL import Image
ici = pathlib.Path(__file__).parent; to = ici.parents[1] / 'public/reverses'; to.mkdir(exist_ok=True)
page = (ici / 'dessin.html').read_text().replace('= SYMBOLES', '= ' + (ici / 'symboles.json').read_text(), 1)
with tempfile.TemporaryDirectory() as d:
    f = pathlib.Path(d) / 'p.html'; f.write_text(page)
    dom = subprocess.run(['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '--headless=new', '--disable-gpu', f'--user-data-dir={d}/u', '--dump-dom', f.as_uri()], capture_output=True, text=True, timeout=110).stdout
m = re.search(r'<pre id="out">(.*?)</pre>', dom, re.S)
imgs = json.loads(m[1]); n = 0
for k, u in imgs.items():
    if len(sys.argv) > 1 and not k.startswith(sys.argv[1]): continue
    # Le dessin est tout en transparence : c'est elle qu'on allège
    p = to / f'{k}.webp'; Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).save(p, quality=55, alpha_quality=45, method=6); n += p.stat().st_size
print(len(imgs), 'images,', n // 1024, 'Ko')
