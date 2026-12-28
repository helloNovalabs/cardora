# Japonais : la même carte (nom exact, et mêmes PV + attaques pour un Pokémon) vendue dans une autre extension japonaise. Un repère, jamais son prix.
import json,re,collections,os,urllib.request
from concurrent.futures import ThreadPoolExecutor
D=json.load(open('prix/pokemonjp.json')); JP=json.load(open('jp-ok.json'))
eur=lambda p:p['value']*(1 if p['currency']=='EUR' else .934)
RARE=re.compile(r'serial|sign|auto|staff|winner|champion|top ?\d|prize|judge$|trophy|error|jumbo|contest|competition|no\.? ?\d trainer|lucky stadium|tropical|birthday|campaign|movie|grade\)|photo|present|unknown|tournament|cup',re.I)
SET=re.compile(r'contest|competition|prize|placement|championship|fan club|elementary|became',re.I)
def base(n): return re.sub(r'\s+',' ',re.sub(r'\s*[\(\[][^)\]]*[\)\]]','',re.sub(r'\s+-\s+\S*\d\S*(?=\s*[\(\[]|\s*$)','',n.replace('&#39;',"'")))).strip().lower()
def g(s):
    f=f"jp/{s['id']}.json"
    if not os.path.exists(f): open(f,'wb').write(urllib.request.urlopen(urllib.request.Request(f"https://tcgcsv.com/tcgplayer/85/{s['id']}/products",headers={'User-Agent':'Cardora/1.0'}),timeout=60).read())
    return json.load(open(f))['results']
K={}
with ThreadPoolExecutor(6) as p:
    for l in p.map(g,[s for s in D if str(s['id']).isdigit()]):
        for x in l:
            e={y['name']:y['value'] for y in x['extendedData']}
            a=tuple(sorted(re.sub(r'[^a-z]','',re.split(r'\(|\n|\r|:',re.sub(r'<[^>]*>','',re.sub(r'<br\s*/?>','\n',re.sub(r'^\s*(<[^>]*>)*\s*(\[[^\]]*\]\s*)+','',v))))[0].lower()) for k,v in e.items() if k.startswith('Attack')))
            K[str(x['productId'])]=(base(x['name']),e.get('HP'),a)
low={}
for s in D:
    for k,num,n,ra,img,p in s.get('px') or []:
        i=k.split(':')[-1]
        if p and p.get('value') and p.get('est') in(None,'sale') and not p.get('thin') and i in K and '(' not in n:
            q=K[i]
            if q not in low or eur(p)<low[q][0]: low[q]=(eur(p),s['name'],n)
out={};st=collections.Counter();ex=[]
for s in D:
    if s['soon']: continue
    for c in s['no']:
        i=c['key'].split(':')[-1]; q=K.get(i)
        if i in JP: st['déjà relié']+=1; continue
        if RARE.search(c['name']) or SET.search(s['name']): st['rare']+=1; continue
        if not q or q[1] and not q[2]: st['pas de fiche']+=1; continue
        if q not in low: st['aucune']+=1; continue
        out[c['key']]=['s',round(low[q][0],2),'EUR']; st['pokemon' if q[1] else 'dresseur/énergie']+=1; ex.append((c['name'],s['name'],low[q]))
print(st); json.dump(out,open('jp-meme.json','w'))
ex.sort(key=lambda x:-x[2][0]); print(*ex[:22],*ex[::60],sep='\n')
