#!/usr/bin/env python3
"""Les vrais noms français et les photos des emballages français des produits Pokémon → public/data/noms-produits.json et public/produits/*.webp

  python3 scripts/noms-produits/faire.py <dossier de cache>     puis : node scripts/produits.mjs <cache> pokemon

relies.json : produit TCGplayer → page Poképédia, retrouvés tout seuls. main.txt : relu à la main (nom, page, produit identique), il passe avant.
Sans page française, la photo de TCGplayer reste. Rien n'est deviné."""
import json,os,re,sys,time,unicodedata,urllib.parse,urllib.request
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=HERE+'/../../'; C=sys.argv[1].rstrip('/')+'/'; os.makedirs(C+'img',exist_ok=True)
UA={'User-Agent':'Cardora/1.0'}
def get(u): return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=40).read()
def api(**q):
    for t in range(4):
        try: return json.loads(get('https://www.pokepedia.fr/api.php?'+urllib.parse.urlencode({'format':'json','action':'query',**q})))
        except Exception as e: err=e; time.sleep(3*(t+1))
    raise err
def memo(f,make):
    if not os.path.exists(C+f): json.dump(make(),open(C+f,'w'),ensure_ascii=False)
    return json.load(open(C+f))
def texts(ts):
    out={}
    for i in range(0,len(ts),40):
        r=api(prop='revisions',rvprop='content',rvslots='main',titles='|'.join(ts[i:i+40]),redirects=1)
        for p in r['query']['pages'].values():
            if 'revisions' in p: out[p['title']]=p['revisions'][0]['slots']['main']['*']
        time.sleep(.2)
    return out
field=lambda w,k:(re.search(r'\| *'+k+r' *=([^\n]*)',w) or [0,''])[1].strip()
flat=lambda s:re.sub('[^a-z0-9]','',unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode().lower())
FIX=[('Collection Spéciale','Collection spéciale'),('Pouvoirs Paradoxe-ex','Pouvoirs Paradoxe'),('Pouvoirs obscurs-ex','Pouvoirs obscurs'),('Duels au Sommets','Duels au Sommet'),('Éxaltés','Exaltés'),('Tempète','Tempête'),('Émergeants','Émergents'),('TURBO','Turbo'),('Majesté Des','Majesté des'),('Deck Emerald','Deck EX Émeraude'),('Deck Delta Species','Deck EX Espèces Delta'),('Deck Unseen Forces','Deck EX Forces Cachées'),('Deck Holon Phantoms','Deck EX Fantômes Holon'),('Deck FireRed et LeafGreen','Deck EX Rouge Feu et Vert Feuille'),('Deck Sandstorm','Deck EX Tempête de sable'),('Deck EX Ruby et Sapphire','Deck EX Rubis et Saphir'),('Deck Deoxys','Deck EX Deoxys'),('Deck Dragon –','Deck EX Dragon –'),('Deck Team Magma – Team Magma','Deck EX Team Magma vs Team Aqua – Team Magma'),('Deck Légendes Oubliées','Deck EX Légendes Oubliées'),('(Automne','(automne'),('(Printemps','(printemps'),('(Été','(été'),('des île ','des Îles ')]
def fix(s):
    for a,b in FIX: s=s.replace(a,b)
    return s
tidy=lambda s:re.sub(r'\s+',' ',s.replace("'",'’').replace('30e ','30ᵉ ')).strip()

rows={}
for r in json.load(open(ROOT+'public/data/produits/en/pokemon.json')): rows[r[0]]=r
frrows=json.load(open(C+'fr-avant.json')) if os.path.exists(C+'fr-avant.json') else json.load(open(ROOT+'public/data/produits/fr/pokemon.json'))
if not os.path.exists(C+'fr-avant.json'): json.dump(frrows,open(C+'fr-avant.json','w'),ensure_ascii=False)
fr={r[0]:r for r in frrows}
page={int(k):v for k,v in json.load(open(HERE+'/relies.json')).items()}; name={}; same={}
for l in open(HERE+'/main.txt'):
    if l[0]=='#' or not l.strip(): continue
    p=l.rstrip('\n').split('|')+['']*3; i=int(p[0])
    if p[1]=='-': page.pop(i,None)
    elif p[1]: page[i]=p[1]
    if p[2]: name[i]=p[2]
    if p[3]: same[i]=int(p[3][1:])

# Les decks à thème : la page de l'extension donne leurs noms français, leur page donne le nom anglais
SKIP=r'\d+\)$|Kit du|Kit Dress'
def exts():
    out=["L'Appel des Légendes",'Expedition','Fossile (JCC)','Jungle (JCC)','Team Rocket (JCC)','Soleil et Lune (JCC)','XY (JCC)','Platine (JCC)','Diamant & Perle (JCC)','Noir & Blanc (JCC)','Épée et Bouclier (JCC)']
    for pre in ['XY ','Noir & Blanc ','Soleil et Lune ','Épée et Bouclier ','Platine ','Diamant & Perle ','EX ','Neo ','Set de Base']: out+=[x['title'] for x in api(list='allpages',apprefix=pre,aplimit=500)['query']['allpages'] if not re.search(SKIP,x['title'])]
    return texts(sorted(set(out)))
E=memo('extensions.json',exts)
links=[x for w in E.values() for m in [re.search(r'\| *decks *=([^\n]*)',w)] if m for x in re.findall(r'\[\[([^\]|]+)',m[1])]
decks=memo('decks.json',lambda:texts(sorted(set(links))))
theme={}
for t,w in decks.items():
    if field(w,'nomen'): theme[flat(field(w,'nomen'))]=(t,field(w,'nom'))
for i,r in fr.items():
    m=re.search(r'Theme Deck',r[6])
    if not m: continue
    nick=re.search(r'"([^"]+)"|Theme Deck - ([^\[]+?)(?: \[|$)|(Lightning Loop|Battle Minds)',r[6]); k=next((x for x in nick.groups() if x),'') if nick else ''
    k=k or (re.search(r'\[(.+?)\]',r[6]) or [0,''])[1]
    hit=theme.get(flat(k)) or theme.get(flat(k.replace('EX ','')))
    if not hit and '--voir' in sys.argv: print('deck sans page :',i,r[6])
    if hit and i not in same:
        page.setdefault(i,hit[0]); name.setdefault(i,tidy('Deck '+re.split(r', "| - "| – ',re.sub(r'^Deck ','',r[2]))[0]+' – '+hit[1]))

need=sorted({p for p in page.values() if not p.startswith('Fichier:')}); W=memo('pages.json',lambda:texts(need)); miss=[p for p in need if p not in W]
if miss: W.update(texts(miss)); json.dump(W,open(C+'pages.json','w'),ensure_ascii=False)
# Le nom d'une page : « Coffret Dresseur d'élite Écarlate et Violet Faille Paradoxe » → sans la série devant l'extension
SETS=[s['name'] for s in memo('fr-sets.json',lambda:json.loads(get('https://api.tcgdex.net/v2/fr/sets')))]
SER=r'(?:Écarlate et Violet|Épée et Bouclier|Soleil et Lune|Méga-Évolution) (?='+'|'.join(re.escape(x) for x in SETS if len(x)>2)+')'
def dash(n):
    # « Collection avec pin’s Légendes Brillantes Pikachu » → « … Légendes Brillantes – Pikachu »
    if ' – ' in n: return n
    x=next((x for x in sorted({fix(tidy(q)) for q in SETS},key=len,reverse=True) if x in n),''); k=n.find(x+' ')
    if len(x)<6 or k<1 or x in('Tempête','Platine','Générations','Évolutions','Étincelles','Méga-Évolution','Dragon') or re.match(r'\(|avec |de |d’|et |Plus',n[k+len(x)+1:]): return n
    return n[:k+len(x)]+' –'+n[k+len(x):]
pagename=lambda i:dash(fix(pagename0(i)))
def pagename0(i):
    n=tidy(re.sub(SER,'',page[i])); old=re.search(r' – ([^–]+)$',fr[i][2]) if i in fr else None
    if old and not re.search(r'\d{4}',old[1]):
        # « Boîte Légendes Azur Dialga-ex » → « Boîte Légendes Azur – Dialga-ex »
        k=flat(old[1]); 
        for m in re.finditer(' ',n):
            if flat(n[m.end():]) in(k,k.replace('chromatique','')): return n[:m.start()]+' – '+n[m.end():]
        w=n.split(); a=flat(re.sub(r'^Shiny ','',old[1]))[:5]
        for j in range(2,len(w)):
            if flat(w[j]).startswith(a[:min(5,len(a))]) : return ' '.join(w[:j])+' – '+' '.join(w[j:])
    return n
CATS={'coffret','pokebox','etb','deck','kit','minitin'}
def files(p):
    if p.startswith('Fichier:'): return [p[8:]]
    w=W.get(p) or decks.get(p,''); inf=re.search(r'\{\{Infobox Produit JCC(.*?)\n\}\}',w,re.S)
    if re.search(r'\{\{ ?Infobox Deck',w): return ['Deck '+re.sub(r' \(deck\)$','',p).replace(' : ',' - ')+' Recto.png'] if 'Déluge' in p else ['Deck '+field(w,'nom').replace(' : ',' - ')+' Recto.png']
    return re.findall(r'(?:Fichier|File|Image):([^\]|\n}]+?\.(?:png|jpe?g|webp))',inf[1] if inf else w,re.I)[:1]
file={i:f[0] for i,p in page.items() if i in fr for f in [files(p)] if f}
# Boosters, lots, packs et boîtiers : le fichier porte le nom de l'extension
def allfiles():
    out=[]
    for pre in ['Booster','Lot de boosters','Boîtier','Pack Loisir']:
        c={}
        while c is not None:
            r=api(list='allimages',aiprefix=pre.replace(' ','_'),ailimit=500,**c); out+=[x['name'].replace('_',' ') for x in r['query']['allimages']]; c=r.get('continue')
    return out
BASES=['Écarlate et Violet','Épée et Bouclier','Soleil et Lune','Méga-Évolution','Noir et Blanc','Diamant et Perle','Platine','XY','EX','HS']
EX={'HeartGold et SoulSilver':'HeartGold SoulSilver','Triomphant':'Triomphe','Holon Phantoms':'Fantômes Holon','LÉGENDE Maker':'Créateurs de légendes','Delta Species':'Espèces Delta','Unseen Forces':'Forces Cachées','Emerald':'Émeraude','FireRed et LeafGreen':'Rouge Feu et Vert Feuille','Sandstorm':'Tempête de sable','Ruby et Sapphire':'Rubis et Saphir','Légendaire Treasures':'Trésors Légendaires','duels au sommet':'Duels au Sommet','Duels au sommet':'Duels au Sommet','Styles de Combat':'Styles de combat','VS Team Aqua':'vs Team Aqua',"L'Appel":"L'appel",'L’Appel':'L’appel'}
def eq(s):
    s=fix(tidy(s.replace('&','et')))
    for a,b in EX.items(): s=s.replace(a,b)
    return s
KNOWN=sorted({eq(x) for x in SETS}|{'Triomphe','Trésors Légendaires'},key=len,reverse=True)
def setof(n):
    n=eq(n); b=next((x for x in BASES if re.search(r'(^| )'+x+r'( |$|\.)',n)),None); m=n
    if b: m=n.replace(b,'',1)
    return next((x.replace('EX ','') for x in KNOWN if x not in BASES and re.search(r'(^| )'+re.escape(x.replace('EX ',''))+r'(?=$|[ .])',m)),b)
KIND=[('booster','Booster ',r'^Booster (?!promo|Collection Classique)'),('booster','Pack Loisir ',r'^Pack Loisir'),('lot','Lot de boosters ',r'^Lot de boosters'),('kit','Boîtier Stratégies et Combats ',r'(?!.*Stadium)^Kit d')]
bank={}
for x in sorted(memo('fichiers.json',allfiles)):
    if re.search(r'Verso|\(France\)|Pack Récompense|McDonald|[\u3040-\u9fff]|Échantillon|[Gg]rand|Mini',x): continue
    k=next((p for _,p,_ in KIND if x.startswith(p)),None)
    if k and setof(x[len(k):]): bank.setdefault((k,setof(x[len(k):])),x)
for i,r in fr.items():
    # Un mini-booster ou un booster promo a son propre emballage : jamais la photo du grand booster
    if i in file or re.search(r'Mini Pack|3-Card|Preview Pack|Special Promo',r[6]): continue
    n=eq(r[2]).replace('Bundle de boosters','Lot de boosters'); n=re.sub(r'^Booster (.+) (Fun|Sampling)$',r'Pack Loisir \1',n)
    for c,p,rx in KIND:
        if re.search(rx,n) and (c==r[3] or r[0] in name):
            z=bank.get((p,setof(re.sub(rx+r'\S*','',n) if c!='booster' or p!='Booster ' else n[8:])))
            if z: file[i]=z
            elif '--voir' in sys.argv: print('pas de photo :',i,n,'|',setof(n))
            break
json.dump({str(k):v for k,v in file.items()},open(C+'files.json','w'),ensure_ascii=False)
url=memo('url.json',dict); todo=[f for f in sorted(set(file.values())) if f not in url]
for i in range(0,len(todo),40):
    r=api(prop='imageinfo',iiprop='url|size',titles='|'.join('Fichier:'+f for f in todo[i:i+40])); norm={x['to']:x['from'] for x in r['query'].get('normalized',[])}
    for p in r['query']['pages'].values():
        t=norm.get(p['title'],p['title'])[8:]; ii=(p.get('imageinfo') or [{}])[0]; u=ii.get('url',''); url[t]=u if ii.get('width',0)<=1000 else u.replace('/images/','/images/thumb/')+'/1000px-'+u.split('/')[-1]
    json.dump(url,open(C+'url.json','w'),ensure_ascii=False); time.sleep(.2)
os.makedirs(ROOT+'public/produits',exist_ok=True); pic={}; made={}
def fetch(f):
    p=C+'img/'+flat(f)+'.img'
    if os.path.exists(p) or not url.get(f): return
    for u in (url[f],re.sub(r'/thumb(/.*)/1000px-[^/]+$',r'\1',url[f])):
        try: b=open(p,'rb').read() if os.path.exists(p) else get(u); open(p,'wb').write(b); return
        except Exception as e: err=e
    print('raté',f,err)
from concurrent.futures import ThreadPoolExecutor
with ThreadPoolExecutor(3) as ex: list(ex.map(fetch,sorted(set(file.values()))))
for i,f in file.items():
    if not url.get(f): print('photo introuvable :',i,f); continue
    p=C+'img/'+flat(f)+'.img'
    if not os.path.exists(p): continue
    if f not in made and os.path.exists(ROOT+f'public/produits/{i}.webp') and os.path.getmtime(ROOT+f'public/produits/{i}.webp')>os.path.getmtime(p): made[f]=f'{i}.webp'
    if f not in made:
        try: im=Image.open(p); im.load()
        except Exception as e: print('illisible',f,e); continue
        im=im.convert('RGBA'); bg=Image.new('RGBA',im.size,'white'); bg.alpha_composite(im); im=bg.convert('RGB')
        made[f]=f'{i}.webp'
        # La fiche montre la même photo en grand (public/produits/grand), quand le scan le permet : télécharger l'original ou sa vignette de 1000 points
        if max(im.size)>=560: os.makedirs(ROOT+'public/produits/grand',exist_ok=True); g=im.copy(); g.thumbnail((800,800)); g.save(ROOT+'public/produits/grand/'+made[f],quality=70,method=6)
        im.thumbnail((440,440)); im.save(ROOT+'public/produits/'+made[f],quality=80,method=6)
    pic[i]=made[f]
out={}
for i in sorted(set(fr)|set(same)|set(name)):
    j=same.get(i,i); n=name.get(j) or (pagename(j) if j in page and j in fr and fr[j][3] in CATS else None)
    if n is None and j!=i and j in fr: n=fr[j][2]
    if n is None and j not in pic: continue
    out[i]=[fix(dash(n)) if n else '',*([pic[j]] if j in pic else [])]
for i,j in same.items():
    if len(out.get(i,[]))<2 and j in fr and j not in pic: out[i]=[out[i][0],'='+str(j)]
open(ROOT+'public/data/noms-produits.json','w').write('{\n'+',\n'.join(f'"{k}":'+json.dumps(v,ensure_ascii=False,separators=(',',':')) for k,v in out.items())+'\n}\n')
keep=set(made.values())
for f in os.listdir(ROOT+'public/produits'):
    if f.endswith('.webp') and f not in keep: os.remove(ROOT+'public/produits/'+f)
print(len(out),'produits',len(pic),'avec photo française',len(keep),'images',sum(os.path.getsize(ROOT+'public/produits/'+f) for f in keep)//1024,'Ko')
