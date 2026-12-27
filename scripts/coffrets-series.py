#!/usr/bin/env python3
"""Range les coffrets qui n'ont pas de collection à eux (Pokémon : « Cartes et produits divers » ; Magic, Yu-Gi-Oh!, Lorcana : groupes sans page)
et ajoute les coffrets sortis dans une seule langue. Écrit public/data/coffrets-series.json.

  python3 scripts/coffrets-series.py [dossier de travail]

Pokémon : les boosters que contient chaque coffret viennent des pages « merchandise » de Bulbapedia. Boosters connus : le coffret va dans
ces extensions. Sinon : dans les promos de son époque. Rien n'est deviné : sans source, il reste dans « divers ».
À relancer quand de nouveaux coffrets sortent, puis relire la liste affichée (surtout RESTE)."""
import json,re,sys,os,unicodedata,collections,zlib,urllib.request,urllib.parse
C=(sys.argv[1].rstrip('/') if len(sys.argv)>1 else '/tmp/coffrets-series')+'/'
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../public/data/coffrets-series.json')
def get(u): return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=60).read().decode()
def need(path,make):
    p=C+path
    if not os.path.exists(p):
        t=make(); os.makedirs(os.path.dirname(p),exist_ok=True); open(p,'w').write(t)
def bulba(n): need(f'bulba/{n} merchandise.txt',lambda:json.loads(get('https://bulbapedia.bulbagarden.net/w/api.php?format=json&formatversion=2&action=parse&prop=wikitext&page='+urllib.parse.quote(n+' merchandise')))['parse']['wikitext'])
def products(cat,g):
    """Les produits sans numéro de carte d'un groupe TCGplayer"""
    def make():
        out=[]
        for y in json.loads(get(f'https://tcgcsv.com/tcgplayer/{cat}/{g}/products'))['results']:
            e={x['name']:x['value'] for x in y.get('extendedData',[])}
            if 'Number' not in e: out.append({'id':y['productId'],'n':y['name'],'g':g,'e':e})
        return json.dumps(out)
    need(f'tcg/{cat}-{g}-products.json',make)
    return [y for y in json.load(open(C+f'tcg/{cat}-{g}-products.json')) if 'Rarity' not in y['e']]
need('ensets.json',lambda:get('https://api.tcgdex.net/v2/en/sets'))
products(3,2374)
for n in ['EX','Diamond & Pearl','Platinum','HeartGold & SoulSilver','Call of Legends','Black & White','XY','Sun & Moon','Sword & Shield','Scarlet & Violet','Mega Evolution']: bulba(n+' TCG Series')

# ---------- Lire les pages ----------
def norm(s):
    s=unicodedata.normalize('NFKD',s.replace('’',"'")).encode('ascii','ignore').decode().lower().replace("'s",'').replace("'",'').replace('&',' ')
    return [w[:-1] if len(w)>4 and w.endswith('s') and not w.endswith('ss') else w for w in re.sub(r'[^a-z0-9]+',' ',s).split()]
SER=[('EX','ex'),('Diamond & Pearl','dp'),('Platinum','pl'),('HeartGold & SoulSilver','hgss'),('Call of Legends','col'),('Black & White','bw'),('XY','xy'),('Sun & Moon','sm'),('Sword & Shield','swsh'),('Scarlet & Violet','sv'),('Mega Evolution','me')]
flat=lambda s:''.join(norm(s))
sets={flat(x['name']):x['id'] for x in json.load(open(C+'ensets.json')) if not re.search(r'^(tk-|\d{4}|P-A|A\d|B\d)',x['id'])}
secs=[]
for name,ser in SER:
    w=re.sub(r'<!--.*?-->','',open(C+f'bulba/{name} TCG Series merchandise.txt').read(),flags=re.S)
    parts=re.split(r'\n(?===+[^=\n]+==+)',w); par=''
    for p in parts[1:]:
        m=re.match(r'(=+)\s*(.*?)\s*=+',p); lv=len(m[1]); h=re.sub(r"\{\{.*?\}\}|'''?|\[\[(?:[^|\]]*\|)?|\]\]",' ',m[2]).strip() or m[2]
        if lv==2: par=h
        secs.append({'ser':ser,'h':h,'par':par if lv>2 else '','t':p[m.end():]})
def clean(t):
    t=t.split("'''Product image")[0]
    t=re.sub(r'\{\{(?:TCG|tcg)\|([^|}]*)(?:\|[^}]*)?\}\}',lambda m:'<<'+m[1]+'>>',t)
    t=re.sub(r'\[\[([^|\]]*?) \(TCG\)\|[^\]]*\]\]',lambda m:'<<'+m[1]+'>>',t)
    t=re.sub(r'\{\{TCG ID\|([^|}]*)\|([^|}]*)[^}]*\}\}',r'\2',t); t=re.sub(r'\{\{(?:wp|p|P|a|m|TT)\|([^|}]*)[^}]*\}\}',r'\1',t)
    return re.sub(r"'''?",'',re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]*)\]\]',r'\1',t))

# ---------- Les boosters nommés dans un texte ----------
NM={x['name']:x['id'] for x in json.load(open(C+'ensets.json')) if sets.get(flat(x['name']))==x['id'] and not re.search(r'promo|energy|gallery|collection\b|kit|mcdonald|^Jumbo|^POP',x['name'],re.I)}
NM.update({'Celebrations':'cel25'}); 
RX=re.compile(r'(?<![\w&])('+'|'.join(re.escape(n) for n in sorted(NM,key=len,reverse=True))+r')(?![\w])(?!(?: TCG)?(?: |[-—])(?:Series|Era|era|series|Build|Elite))(?!:)')
def names(s): return [NM[n] for n in RX.findall(re.sub(r'<<|>>','',re.sub(r'<<([^>]*)>>(?=[^.<]{0,2}\s*(?:TCG )?(?:Series|Era|era|series))',r'\1',s)))]
def boosters(t):
    out=[];tx=[]
    for s in re.split(r'(?<=[.)])\s+(?=[A-Z*])|\n',clean(t)):
        if not re.search(r'booster|pack selection|packs typically|typical pack',s,re.I) or s.startswith('*'): continue
        s=re.sub(r'(?i)energy booster|booster energy','',s); got=[]
        y=re.search(r'(?i:typical(?:ly)?|usual(?:ly)?|normally|comprised|consist\w*|either)\b(.*)',s)
        if y: 
            seg=re.split(r'\bfeaturing\b|\bfrom the .{3,40} expansion, a|Cosmos|Holofoil|Fun Pack|\), ',y[1],flags=re.I)[0]
            got+=names(seg)
        q=re.sub(r'<<|>>','',s)
        for m in re.finditer(r'(?:booster packs?|boosters|booster boxe?s?)\s*(\([^)]*\)|(?:each |one each )?(?:from|of|containing|comprising)[^.;]*|—[^.;]*|: [^.]*)',q,re.I):
            got+=names(re.split(r'as well as|along with|featuring|\bcard\b|\bcoin\b|promo|Cosmos|jumbo',m[1],flags=re.I)[0])
        n='(?:'+'|'.join(re.escape(x) for x in sorted(NM,key=len,reverse=True))+')'; num='(?:one|two|three|four|five|six|an?|\\d) '
        for m in re.finditer(r'(?:(?:'+num+r')?('+n+r')(?:,? (?:and|or) |, |/))*(?:'+num+r')?'+n+r'(?: expansion)? (?:mini )?booster packs?',q): got+=names(m[0])
        for i in got:
            if i not in out: out.append(i)
        if got or '<<' in s: tx.append(s)
    return out,tx

# ---------- Retrouver la page d'un produit ----------
GEN=set('pokemon tcg the of and a box collection tin pack deck set ex gx v vmax vstar with to in or version exclusive retail series display case new chest collector ball poke mini premium blister battle special'.split())
SYN={'bonds':'bond','pals':'pal','poke':'poke','evolutions':'evolution','two':'2','three':'3','four':'4','five':'5','vs':'and','stars':'star','legends':'legend','dragons':'dragon'}
def nk(s):
    s=re.sub(r"[Cc]ollector'?s'?",'Collector',s.replace('’',"'")); return [{'bond':'bond'}.get(SYN.get(w,w),SYN.get(w,w)) for w in [{'tins':'tin','boxes':'box','pins':'pin','packs':'pack'}.get(w,w) for w in norm(re.sub(r'(\d)-[Pp]ack',r'\1 pack',s))]]
P=[y for y in json.load(open(C+'tcg/3-2374-products.json')) if 'Rarity' not in y['e']]
for s in secs:
    s['c']=clean(s['t']); s['b']=boosters(s['t'])[0]; s['k']=set(nk(s['h'])); s['body']=set(nk(s['h']+' '+s['par']+' '+s['c']))
SHAPE=set('tin blister deck pack collection chest calendar toolkit showcase kit'.split())
def cut(n):
    br=' '.join(re.findall(r'[\[(]([^\])]*)[\])]?',n)); b=re.sub(r'\s*[\[(][^\])]*[\])]?','',n)
    b=re.sub(r'\b(Display|Case|Pokemon TCG|Pokemon)\b','',b); br=br.replace('/',' '); br=re.sub(r'Set of \d+|Bundle of \d|International\w*( Version| Edition)?|EU Excl\w*|JP.*|Live Code Card|Retail Exclusive|\d-tab|\d-Tab|Edition|.*Exclusive','',br)
    m=re.match(r'^\s*-?\s*Poke Ball Tin - (.*)$',b)
    if m: b,br='Poke Ball Tins',br+' '+m[1]
    return b,br
def find(n):
    b,br=cut(n); bk=set(nk(b)); rk=set(nk(br))-GEN-set('q1 q2 q3 q4'.split()); full=bk|rk; c=[]
    for s in secs:
        core=bk-GEN; h=s['k']
        # ce que dit le titre de la page doit être dans le nom, et inversement
        ex=(h-GEN)-full
        if ex and not (rk&h and (rk<=h) and len(ex)<=3 and 'deck' in h and 'deck' in bk): continue
        if not core<=s['body'] or (core and not core&h): continue
        if not core and not (bk&h-{'box','set','the'}): continue
        if ('5' in h)!=('5' in bk) and 'mini' in h: continue
        if len((bk&SHAPE)-s['body'])>0: continue
        inb=sum(w in s['body'] for w in rk)/len(rk) if rk else 1
        if inb<.75: continue
        jac=len(bk&h)/len(bk|h); c.append((jac+len(core&h)*.2+len(rk&h)*.2,bool(s['b']),s))
    c.sort(key=lambda t:(-t[0],-t[1])); return c

# ---------- Ranger ----------
ERA={'ex':'np','dp':'dpp','pl':'dpp','hgss':'hgssp','col':'hgssp','bw':'bwp','xy':'xyp','sm':'smp','swsh':'swshp','sv':'svp','me':'mep'}
def sec(ser,h):
    for s in secs:
        if s['ser']==ser and s['h'].startswith(h): return s
    raise KeyError((ser,h))
NAMED={k:sets[flat(v)] for k,v in {'Prismatic Evolutions':'Prismatic Evolutions','Paldean Fates':'Paldean Fates','Surging Sparks':'Surging Sparks','Ascended Heroes':'Ascended Heroes','Perfect Order':'Perfect Order','Evolving Skies':'Evolving Skies','Fusion Strike':'Fusion Strike','Crown Zenith':'Crown Zenith','Violet 151':'151','Shrouded Fable':'Shrouded Fable','Paldea Evolved':'Paldea Evolved','Destined Rivals':'Destined Rivals','Phantasmal Flames':'Phantasmal Flames','Hidden Fates':'Hidden Fates','Shining Fates':'Shining Fates','Shining Legends':'Shining Legends','Dragon Majesty':'Dragon Majesty','Journey Together':'Journey Together','Obsidian Flames':'Obsidian Flames','Celebrations':'Celebrations'}.items()}
# par numéro : (série, titre) sur Bulbapedia, ou (série, None) quand seule l'époque est sûre
K='Knock Out Collection'
FIX={181267:('sm','Poké Ball Tins Series 1'),198519:('sm',None),198522:('sm',None),210169:('swsh',None),245517:('swsh',None),210198:('ex',"EX Collector's Boxes"),210199:('ex',"EX Collector's Boxes"),484384:('sv','Ampharos & Lucario'),557327:('sv','Victini & Miraidon'),282004:('swsh','Deoxys VMAX'),
596517:('sv',None),596518:('sv',None),683004:None,701600:None,702637:None,
186977:('xy',None),186979:('xy',None),186984:('xy',None),186994:('xy',None),264416:('swsh',None),264422:('swsh',None),477475:('swsh','Sword & Shield Knock Out'),543172:('sm',None),603323:('sv','Scarlet & Violet Knock Out Collection: Iron'),628493:('sv','Scarlet & Violet Knock Out Collection: Alak'),628494:('sv','Scarlet & Violet Knock Out Collection: Alak'),670782:('me','Mega Evolution Knock Out'),670783:('me','Mega Evolution Knock Out'),
198526:('sm',None),198527:('sm',None),200283:('sm',None),200142:('sm',None),200567:('sm','XY Premium Checklane'),200568:('sm','XY Premium Checklane'),209322:('swsh',None),210200:('ex',None),451099:None,480208:None,210197:None,214271:('swsh',None),
226136:('swsh',None),232770:('swsh',None),190359:('sm',None),237105:('swsh',None),237106:('swsh',None),
248714:('swsh','Enhanced 2-Pack Blister: Snorlax'),634329:('swsh','Enhanced 2-Pack Blister: Tornadus'),251014:('swsh',None),256408:('swsh',None),257712:('sm','Poké Ball Tins Series 1'),257713:('sm',None),257714:('sm',None),257715:('swsh',None),257716:('swsh',None),257717:('swsh',None),257718:('swsh',None),265250:('swsh',None),516946:('sv','Poké Ball Tins Series 9'),564280:('sv','Poké Ball Tins Series 10'),516987:('sv','Poké Ball Tins Series 9'),
266001:('dp',None),266002:('dp',None),271999:None,272000:None,282250:('swsh',None),283135:('swsh',None),450103:('swsh',None),477288:('swsh',None),477289:('swsh',None),477178:('swsh',None),482320:('swsh',None),
456111:('swsh',None),456118:('swsh',None),489632:('swsh',None),517119:('swsh',None),517120:('swsh',None),650144:('swsh','Darkrai & Arceus Pin'),650148:('swsh','Darkrai & Arceus Pin'),668362:('sm','Alola Collector'),
497870:('sv','Summer 2023'),529698:('sv',None),598499:('sv','Enhanced 2-Pack Blister: Pawmot'),653625:('sv','Enhanced 2-Pack Blister: Pawmot'),587750:('sv',None),650885:('sv',None),654593:('me','Mega Evolution Collector Chest'),656995:('sv',"Enhanced 2-Pack Blister: Team Rocket's Articuno"),683264:('me','Enhanced 2-Pack Blister: Oddish'),
659947:('swsh',None),661998:('me',None),661999:('me',None),670267:('sv','Reshiram ex Box'),731226:('sv','Melmetal ex Box'),624518:None,625906:('bw',None),685924:None,686298:None,710570:None,713198:('me',None),713199:('me',None),713200:('me',None),636312:('swsh',None),
245518:('swsh',None),245519:('swsh',None),245520:('swsh',None),245521:('swsh',None),273611:('swsh','Back to School Pencil'),497851:('sv','2023 Back to School'),497853:('sv','2023 Back to School'),497856:('sv','2023 Back to School'),497966:('sv','2023 Back to School'),
198520:('sm',None),181268:('sm','Poké Ball Tins Series 1'),210170:('swsh',None),214268:('swsh',None),231292:('swsh',None),271585:('swsh',None)}
RULE=[(r'^Kanto Friends Mini Tin \[','sm','Kanto Friends Mini'),(r'^Kanto Power Mini Tin \[','sm','Kanto Power Mini'),(r'^Galar Pal Mini Tin \[','swsh','Galar Pals Mini Tins'),(r'^Galar Power Mini Tin \[','swsh','Galar Power Mini'),(r'^Sinnoh Star Mini Tin \[','swsh','Sinnoh Stars Mini Tins'),(r'^Paldea Friends Mini Tin \[','sv','Paldea Friends Mini Tins'),
(r'Stacking Tin.*(Water|Grass|Electric|\[Set of 6\]|\[Set of 3\]$)','swsh','Stacking Tins Series 1'),(r'Stacking Tin.*(Psychic|Metal|Dragon)','sv','Stacking Tins Series 3'),(r'Stacking Tin.*(Ruin|Paradox|Ogerpon)','sv','Stacking Tins Series 4'),
(r'V Battle Deck Bundle','swsh',None),(r'Back to School Eraser Blister \[','swsh','Back to School Eraser'),(r'Back to School .*2024','sv','2024 Back to School'),(r'Q4 2024','sv','Poké Ball Tins Series 10'),(r'Rival Battle Deck','sv','Rival Battle Deck')]
out={};why={};era={}
for y in P:
    i,n=y['id'],y['n']; ser=h=None; named=[v for k,v in NAMED.items() if k.lower() in n.lower()]
    if i in FIX:
        if FIX[i] is None: ser=None
        else: ser,h=FIX[i]
    else:
        r=next((x for x in RULE if re.search(x[0],n)),None)
        if r: ser,h=r[1:]
        else:
            c=find(n)
            if c and c[0][0]>=.5: ser,h=c[0][2]['ser'],c[0][2]
    if ser is None and not named: why[i]='inconnu'; continue
    b=boosters((sec(ser,h) if isinstance(h,str) else h)['t'])[0] if h else []
    t=(h if isinstance(h,str) else h['h']) if h else '(époque)'
    if re.search('Strong Bond|Sneak-Peek',t): b=[]
    l=list(dict.fromkeys(named+b))
    if not l and ser: l=[ERA[ser]]
    out[i]=l; why[i]=f'{ser} {t}'

# ---------- Coffrets sortis dans une seule langue ----------
BYID={x['id'] for x in json.load(open(C+'ensets.json'))}
PROMO={'XY Promo':'xyp','SM Promo':'smp','SWSH Promo':'swshp','SVP Promo':'svp','BW Promo':'bwp','MEP Promo':'mep'}
short=lambda s:re.sub(r'^0+','',re.sub(r'\D','',s))
def cards_of(s):
    need(f'sets/{s}.json',lambda:get('https://api.tcgdex.net/v2/en/sets/'+s))
    return [c['localId'] for c in json.load(open(C+f'sets/{s}.json'))['cards']]
def card(name,num):
    """« SM Promo », 29 : smp, SM29"""
    s=PROMO.get(name) or sets.get(flat(name))
    if not s: return None
    l=next((l for l in cards_of(s) if short(l)==short(num) and not re.match(r'(TG|GG|SV|RC)',l)),None)
    return (s,l) if l else None
MON={m:i+1 for i,m in enumerate('January February March April May June July August September October November December'.split())}
def date(t):
    m=re.search(r'\b('+'|'.join(MON)+r')\b(?: (\d+))?,? (20\d\d)',t)
    if m: return f'{m[3]}-{MON[m[1]]:02}'+(f'-{int(m[2]):02}' if m[2] else '')
    m=re.search(r'\b(20\d\d)\b',t); return m[1] if m else ''
def exclusives(lang,word,pages):
    out=[]
    for page in pages:
        bulba(page); w=re.sub(r'<!--.*?-->','',open(C+f'bulba/{page} merchandise.txt').read(),flags=re.S)
        for p in re.split(r'\n(?===[^=])',w)[1:]:
            body=p.split("'''Product image")[0]; h=re.match(r'==\s*(.*?)\s*==',p)[1]
            nat=re.search(word+r": *'+(.+?)''",body); lines=[l for l in body.split('\n') if l.startswith('*') and 'TCG ID' in l]
            if not nat or not lines: print('  sauté',page,h); continue
            k=re.search(r'\{\{TCG ID\|([^|}]*)\|([^|}]*)\|([^|}]*)',next((l for l in lines if 'Jumbo' in l),lines[0])); c=card(k[1],k[3])
            if not c: print('  carte ?',page,h,k.groups()); continue
            plain=re.sub(r'\{\{wp\|([^|}]*)[^}]*\}\}',r'\1',body); shops=re.search(r'sold exclusively at (.*?) in (?:France|Germany|Italy)',plain)
            e={'n':('Blister ' if 'Blister' in h else '')+nat[1].replace('Coleçãos','Coleções').replace('Coleçào','Coleção').strip(' )'),'s':list(dict.fromkeys([c[0]]+boosters(body)[0])),'c':f'{c[0]}-{c[1]}'}
            if date(plain): e['d']=date(plain)
            if shops: e['m']=shops[1].replace(' and ',', ')
            e['id']=900000000+zlib.crc32((lang+h).encode())%90000000; out.append(e)
    return out
EX={'fr':exclusives('fr','French',['XY French TCG Series','Sun & Moon French TCG Series','Sword & Shield French TCG Series','Scarlet & Violet German TCG Series']),
 'de':exclusives('de','German',['Scarlet & Violet German TCG Series']),'it':exclusives('it','Italian',['Black & White Italian TCG Series']),
 'pt':exclusives('pt','Portuguese',['Sword & Shield Portuguese TCG Series','Scarlet & Violet Portuguese TCG Series'])}
# Chinois traditionnel : decks et coffrets qui ont leur extension chez TCGdex (même nom)
ZH=[('SC1D','V起始牌組 劍&盾','2020-06-19'),('SC2D','V起始牌組 無極力量','2020-08-21'),('SCA','V起始牌組 搭檔',''),('SCB','V起始牌組 挑戰',''),('SCC','V起始牌組 進化',''),('SCD','V起始牌組 強大',''),('SH','寶可夢卡牌家庭組合',''),('SK','頂級訓練家收藏箱 VSTAR',''),
 ('SJ','特別牌組組合 蒼響・藏瑪然特VS無極汰那',''),('SI','初階牌組100',''),('SLL','起始組合VSTAR 路卡利歐',''),('SLD','起始組合VSTAR 達克萊伊',''),('SPZ','VSTAR&VMAX 高級牌組 捷拉奧拉',''),('SPD','VSTAR&VMAX 高級牌組 代歐奇希斯',''),('SP6','VSTAR特別組合','')]
EX['zh']=[{'n':n,'s':[s],**({'d':d} if d else {}),'id':900000000+zlib.crc32(('zh'+s).encode())%90000000} for s,n,d in ZH]

# ---------- Magic, Yu-Gi-Oh!, Lorcana : groupes sans page ----------
A='coffrets' # la page « Autres coffrets » du jeu
MTG={24877:'fra',24661:'sos',24465:'ecl',24376:'eoe',24267:'tdm',23930:'dft',23735:'dsk',23498:'otj',22922:'one',17666:'30a',2571:A,2562:'gn2',2444:'med',2386:'med',1490:['evg','dvd','gvl','jvc'],19:'mgb',
 3176:{'2021':'m21'},2307:{'2020':'m20'},2084:{'Ravnica':'rtr','Theros':'ths','Khans':'ktk','Zendikar':'bfz','Kaladesh':'kld','2017':'g17','2018':'g18','Revised':'3ed','Vanguard':'pvan'},
 2203:{'^Challenger Deck 2022':'q07','Pioneer Challenger Deck 2021':'q06'},1163:{r'\(M12\)':'m12',r'\(M13\)':'m13'}}
IOC='Invasion of Chaos'
YGO={22887:IOC,23056:IOC,253:"McDonald's Promotional Cards",254:"McDonald's Promotional Cards 2",22881:'Legend of Blue Eyes White Dragon',22882:'Metal Raiders',22905:'Spell Ruler',178:"Duel Master's Guide promotional cards",
 23984:'Legendary Dragon Decks',24506:{'Mega Pack':'Legendary Collection Kaiba Mega Pack','':'Legendary Collection Kaiba'},24352:'Retro Pack 2',23592:'Retro Pack',23579:'Light of Destruction',24012:'Realm of Light Structure Deck',23469:'Legendary Decks II',
 23648:'Saga of Blue-Eyes White Dragon Structure Deck',24189:"Yugi's Legendary Decks",22964:'Duelist Pack Collection Tin 2009'} # les autres ont déjà leur page « tcg-… »
LOR={23234:{'Heroines':'CC1','':None},17690:'D23'} # le reste a déjà sa page « tcg-… »
def side(cat,table):
    out=collections.defaultdict(list)
    for g,r in table.items():
        for y in products(cat,g):
            s=next((v for k,v in r.items() if re.search(k,y['n'])),A) if isinstance(r,dict) else r
            for x in s if isinstance(s,list) else [s] if s else []: out[x].append(f"{g}/{y['id']}")
    return dict(out)
poke=collections.defaultdict(list)
for i,l in out.items():
    for s in l: poke[s].append(f'2374/{i}')
bad=[s for s in poke if s not in BYID]
assert not bad,bad
res={'pokemon':dict(poke),'magic':side(1,MTG),'yugioh':side(2,YGO),'lorcana':side(71,LOR),'seuls':EX}
json.dump(res,open(OUT,'w'),ensure_ascii=False,separators=(',',':'))
print('Pokémon :',len(P),'produits,',len(out),'rangés'); print('RESTE',[(y['id'],y['n']) for y in P if y['id'] not in out])
for k in ('magic','yugioh','lorcana'): print(k,{s:len(l) for s,l in res[k].items()})
for l,v in EX.items():
    print(l,len(v))
    for x in v: print('  ',x)
