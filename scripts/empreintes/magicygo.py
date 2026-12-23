# Listes de Magic (Scryfall, une carte par illustration) et de Yu-Gi-Oh! (YGOPRODeck). Usage : python3 -I magicygo.py unique-artwork.jsonl.gz ygo.json
import gzip, json, sys
out = []
for l in gzip.open(sys.argv[1], 'rt'):
    l = l.strip().rstrip(',')
    if not l.startswith('{'): continue
    c = json.loads(l)
    if c.get('digital') or 'paper' not in c.get('games', []): continue
    if c['layout'] in ('token', 'double_faced_token', 'emblem', 'art_series', 'vanguard', 'planar', 'scheme') or c['set_type'] in ('memorabilia', 'token', 'minigame'): continue
    im = c.get('image_uris') or (c.get('card_faces') or [{}])[0].get('image_uris')
    if im and c.get('image_status') not in ('missing', 'placeholder'): out.append((c['id'], c['set'], c['name'], c['collector_number'], im['small']))
json.dump([{'id': x[0], 'url': x[4]} for x in out], open('magic.list.json', 'w')); json.dump([x[:4] for x in out], open('magic.meta.json', 'w'))
Y, M = [], []
for c in json.load(open(sys.argv[2]))['data']:
    if not c.get('card_sets'): continue
    for im in c['card_images'][:4]:
        Y.append({'id': str(im['id']), 'url': 'http://localhost:5192/photo/ygo/images/cards_small/%s.jpg' % im['id']}); M.append([str(im['id']), str(c['id']), c['name'], ''])
json.dump(Y, open('yugioh.list.json', 'w')); json.dump(M, open('yugioh.meta.json', 'w'))
