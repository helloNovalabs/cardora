import json,re,os,unicodedata,collections,urllib.request
W='/private/tmp/claude-501/s/858757668233/scratchpad/'
C=os.path.expanduser('~/Downloads/cardora/')
def get(u,f):
    f=W+'jp/'+f
    if not os.path.exists(f): open(f,'wb').write(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Cardora/1.0'}),timeout=60).read())
    return json.load(open(f))
def pl(s): return ''.join(c for c in unicodedata.normalize('NFKD',s.replace('&#39;',"'").replace('&apos;',"'")) if not unicodedata.combining(c))
def base(s):
    s=re.sub(r'\[.*?\]|\(.*?\)','',pl(s)); s=re.sub(r' - \S*\d\S*\s*$','',s)
    return re.sub(r'[^a-z0-9]','',re.sub(r'\bLv\.? ?\w+','',s).lower())
def atk(x): return frozenset(re.sub(r'[^a-z]','',pl(a).lower()) for a in x if a.strip())
ids={int(a,36):int(b,36) for a,b in (x.split(':')[:2] for x in re.search(r"  pokemonjp: '(.*)'",open(C+'api/_cmIds.ts').read())[1].split(','))}
P=json.load(open(W+'cm/s6.json'))['products']; pid={p['idProduct']:p for p in P}
Q={x['idProduct']:x for x in json.load(open(W+'cm/g6.json'))['priceGuides']}
used=set(ids.values()); E=collections.defaultdict(list)
for p in P: E[p['idExpansion']].append(p)
VAR=re.compile(r'\((?!.*(delta|star))',re.I)
st=collections.Counter(); out={}
for s in json.load(open(W+'prix/pokemonjp.json')):
    if not s['no'] or s['soon']: continue
    g=str(s['id']); prods=get(f'https://tcgcsv.com/tcgplayer/85/{g}/products',g+'.json')['results']
    v=collections.Counter(pid[ids[p['productId']]]['idExpansion'] for p in prods if p['productId'] in ids and ids[p['productId']] in pid)
    no={c['id'].split('/')[-1] if 'id' in c else c['key'].split(':')[-1] for c in s['no']}; no={re.sub(r'\D','',str(x)) for x in no}
    if not v: st['extension non reliée']+=len(no); continue
    e,n=v.most_common(1)[0]
    if n<5 or n<.7*sum(v.values()): st['extension douteuse']+=len(no); continue
    def tk(p):
        a=[re.sub(r'<[^>]*>','',re.sub(r'<br\s*/?>','\n',x['value'])) for x in p['extendedData'] if x['name'].startswith('Attack')]
        return base(p['name']),atk([re.split(r'\(|\r|\n|:',re.sub(r'^\s*(\[[^\]]*\]\s*)+','',y))[0] for y in a])
    A,B=collections.defaultdict(list),collections.defaultdict(list)
    for p in prods: A[tk(p)].append(p)
    for p in E[e]:
        m=re.search(r'\[(.*)\]',pl(p['name'])); B[(base(p['name']),atk(m[1].split('|')) if m else frozenset())].append(p)
    for k,l in A.items():
        for p in l:
            if str(p['productId']) not in no: continue
            if not k[1]: st['sans attaque (énergie, dresseur)']+=1; continue
            # Cardmarket ajoute le talent et l'attaque GX : les attaques connues doivent toutes y être
            c=[y for kk,ll in B.items() if kk[0]==k[0] and k[1]<=kk[1] for y in ll]
            if not c: st['pas trouvée']+=1; continue
            big=next(kk for kk,ll in B.items() if c[0] in ll)
            rivals=[y for kk,ll in A.items() if kk[0]==k[0] and kk[1]<=big[1] for y in ll]
            if len(rivals)>1 or len(c)>1: st['plusieurs']+=1; continue
            if VAR.search(p['name']): st['version spéciale']+=1; continue
            if c[0]['idProduct'] in used: st['fiche déjà prise']+=1; continue
            q=Q.get(c[0]['idProduct'],{})
            f=[q.get(x) for x in('avg','avg30','trend','avg7','low','avg1')]
            if not any(f[:4]): st['sans prix']+=1; continue
            st['ok']+=1; out[p['productId']]=(c[0]['idProduct'],s['name'],p['name'],c[0]['name'],f)
print(st)
for x in list(out.values())[::max(1,len(out)//45)]: print(x)
json.dump(out,open(W+'jp-ok.json','w'),ensure_ascii=False)
