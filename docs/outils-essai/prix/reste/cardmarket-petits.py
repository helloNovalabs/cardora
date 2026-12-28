import json,re,unicodedata,collections
W='/private/tmp/claude-501/s/858757668233/scratchpad/'
G={'wow':2,'forceofwill':7,'vanguard':8,'weiss':10,'dragoborne':11,'dbs':13,'dbfw':13,'swdestiny':15,'digimon':17,'battlespirits':20,'cyberpunk':23,'gundam':24,'sorcery':25}
def pl(s): return ''.join(c for c in unicodedata.normalize('NFKD',re.sub(r'&apos;|&#39;',"'",s).replace('&quot;','"').replace('&amp;','&')) if not unicodedata.combining(c))
def nm(s): return re.sub(r'[^a-z0-9]','',re.sub(r'\(.*?\)|\[.*?\]|\s+-\s+\S*\d\S*$','',pl(s)).lower())
VAR=re.compile(r'\((?!\d+\))|\[',re.I)
res={};tot=0
for g,cm in G.items():
    P=json.load(open(W+f'cm/s{cm}.json'))['products']; Q={x['idProduct']:x for x in json.load(open(W+f'cm/g{cm}.json'))['priceGuides']}
    if cm==13: P=[p for p in P if ('[Fusion World]' in p['name'])==(g=='dbfw')]
    E=collections.defaultdict(lambda:collections.defaultdict(list))
    for p in P: E[p['idExpansion']][nm(p['name'])].append(p)
    st=collections.Counter(); ex=[]
    for s in json.load(open(W+f'prix/{g}.json')):
        no={c['key'] for c in s['no']}
        if not no or s['soon']: continue
        T=collections.defaultdict(list)
        for k,num,n,ra,img,p in s['px']: T[nm(n)].append((k,num,n,ra,p))
        sc=sorted(((len(set(T)&set(e))/len(set(T)|set(e)),i) for i,e in E.items()),reverse=True)[:2]
        if not sc or sc[0][0]<.6 or (len(sc)>1 and sc[0][0]-sc[1][0]<.08): st['extension non reliee']+=len(no); continue
        e=E[sc[0][1]]
        # controle : ecart de prix des cartes communes
        for y,l in T.items():
            if not y: continue
            for k,num,n,ra,p in l:
                if k not in no: continue
                c=e.get(y,[])
                if not c: st['nom absent']+=1; continue
                if len(l)>1 or len(c)>1: st['versions']+=1; continue
                if VAR.search(n): st['version speciale']+=1; continue
                q=Q.get(c[0]['idProduct']) or {}
                v=[q.get(a) for a in('avg30','trend','avg','avg7','low')]; vf=[q.get(a+'-foil') for a in('avg30','trend','avg','avg7','low')]
                if not any(v) and not any(vf): st['sans prix CM']+=1; continue
                res[k]=(g,s['name'],n,ra,c[0]['name'],v,vf); st['ok']+=1; ex.append((n,ra,v))
    print(g,dict(st),ex[:3]); tot+=st['ok']
print(tot); json.dump(res,open(W+'cm-ok.json','w'),ensure_ascii=False)
