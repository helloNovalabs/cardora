"""Les 15 cartes de l'écran de lancement (index.html) → public/lancement/*.webp : plusieurs jeux, pas seulement Pokémon.
Trois colonnes de cinq, dans cet ordre ; jamais deux cartes du même jeu à la suite. Textes en français quand la photo française existe sans « SAMPLE ».
À relancer après un changement : python3 scripts/lancement.py <dossier des photos d'origine>   (numéros 21 à 35 : un nouveau nom évite l'ancienne image gardée par le téléphone)"""
import os, sys
from PIL import Image
SRC = sys.argv[1]; PUB = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public')
CARDS = [
  'lancement/2.webp', 'op/450299.jpg', 'c/lor-8-220.png', 'c/magic00.png', 'c/ygo-DarkMagicianGirl-STAX-FR-C-1E.png',
  'c/rb3.png', 'lancement/12.webp', 'etoiles/swu.webp', 'c/lor-2-214.png', 'etoiles/onepiece.webp',
  'c/ygo-BlueEyesWhiteDragon-SBCB-FR-C-1E.png', 'c/magic12.png', 'lancement/11.webp', 'c/rb4.png', 'lancement/1.webp',
]
for i, f in enumerate(CARDS):
  p = os.path.join(PUB, f) if f.startswith(('etoiles', 'lancement')) else os.path.join(SRC, f)
  a = Image.open(p).convert('RGB').resize((400, 559), Image.LANCZOS)
  a.save(os.path.join(PUB, 'lancement', f'{i + 21}.webp'), quality=80, method=6)
