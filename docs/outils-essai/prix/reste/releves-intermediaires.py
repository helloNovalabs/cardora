import json,glob,os,re,subprocess,datetime,urllib.request,collections
from concurrent.futures import ThreadPoolExecutor
W=os.getcwd()
src=open(os.path.expanduser('~/Downloads/cardora/src/lib/games.ts')).read()
CAT={m[1]:int(m[2]) for m in re.finditer(r"^\s+T\('(\w+)', (?:'[^']*'|\"[^\"]*\"), (\d+),",src,re.M)}
need={}
for g,c in CAT.items():
    f=f'{W}/prix/{g}.json'
    if not os.path.exists(f): continue
    for s in json.load(open(f)):
        if s['soon']: continue
        for x in s['no']:
            i=re.sub(r'\D','',x['key'].split(':')[-1])
            if i: need[c,int(i)]=(g,x['key'],s['name'],x['name'])
cats={c for c,_ in need}; print(len(need),'cartes',len(cats),'jeux')
d0=datetime.date(2026,12,23); days=[str(d0-datetime.timedelta(days=15*k)) for k in range(69)]; days=[d for d in days if d>='2024-02-15']
def one(d):
    f=f'{W}/arch/{d}.7z'
    if not os.path.exists(f): return d,'absent',{}
    if False:
        try: b=urllib.request.urlopen(urllib.request.Request(f'https://tcgcsv.com/archive/tcgplayer/prices-{d}.ppmd.7z',headers={'User-Agent':'Cardora/1.0.0','Accept':'*/*'}),timeout=60).read(); open(f,'wb').write(b)
        except Exception as e: return d,str(e),{}
    if not os.path.isdir(f'{W}/arch/{d}'): subprocess.run(['bsdtar','-xf',f,'-C',W+'/arch',*[a for c in cats for a in('--include',f'{d}/{c}/*')]],capture_output=True)
    got={}
    for c in cats:
        for q in glob.glob(f'{W}/arch/{d}/{c}/*/prices'):
            for p in json.load(open(q))['results']:
                k=(c,p['productId'])
                if k in need:
                    m,l=p['marketPrice'],p['lowPrice']; m=m if m and not(l and l>5 and m<l/10) else None
                    a=got.setdefault(k,[None,None])
                    if m: a[0]=min(m,a[0] or 9e9)
                    if l: a[1]=min(l,a[1] or 9e9)
    return d,'ok',got
with ThreadPoolExecutor(4) as p: R=list(p.map(one,days))
print(collections.Counter(r[1] for r in R))
sale,ask={},{}
for d,_,g in R:
    for k,(m,l) in g.items():
        if m and k not in sale: sale[k]=(m,d)
        if l and k not in ask: ask[k]=(l,d)
out={}
for k,v in need.items():
    if k in sale: out[v[1]]=['v',sale[k][0],sale[k][1]]
    elif k in ask and ask[k][0]<20000: out[v[1]]=['a',ask[k][0],ask[k][1]]
json.dump(out,open('arch.json','w')); print(len(out),collections.Counter((k.split(':')[0],v[0]) for k,v in out.items()))
