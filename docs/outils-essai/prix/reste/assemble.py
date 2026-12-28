# Assemble les prix trouvés le 27/12/2026 dans public/data/prix-reperes.json
# Ordre : vente Cardmarket (c), dernière vente connue (v), dernière annonce (a), repère « même carte » (s, japonais seulement)
import json,re,collections,statistics,os
S='/private/tmp/claude-501/s/858757668233/scratchpad/'; F=os.path.expanduser('~/Downloads/cardora/public/data/prix-reperes.json')
T=json.load(open(F)); CM=json.load(open(S+'cm-ok.json')); A=json.load(open(S+'arch.json')); JM=json.load(open(S+'jp-meme.json')); live={'pokemonjp:%d'%i for i in json.load(open(S+'jp-lies.json'))}
no={c['key']:(s['name'],c['name']) for g in os.listdir(S+'prix') if g.endswith('.json') and g!='pannes.json' for s in json.load(open(S+'prix/'+g)) if isinstance(s,dict) and not s.get('soon') for c in s.get('no',[])}
new={};why=collections.Counter()
for k,x in CM.items():
    f=x[5] if any(x[5][:4]) else x[6]; m=[v for v in f[:4] if v]; low=f[4] or 0
    if not m or max(m)>4*min(m) and max(m)>2: why['Cardmarket se contredit']+=1; continue
    v=statistics.median(m)
    if low>v: v=low if low<=2*v else (low*v)**.5
    new[k]=['c',round(v,2),'2026-12-27']+([1] if len(set(m))==1 and len(m)>2 and m[0]>=5 else [])
for k,x in A.items():
    if k in new or k in live: continue
    if x[0]=='a' and x[1]>=2000: why['annonce folle']+=1; continue
    new[k]=x
for k,x in JM.items():
    if k in new or k in live: continue
    # Au-delà de 60 €, une promo du même nom n'est plus un repère : c'est une autre carte
    if x[1]>60 and 'No Rarity' not in no[k][0]+no[k][1]: why['repère trop cher']+=1; continue
    new[k]=x
assert not set(new)-set(no), list(set(new)-set(no))[:3]
old={k for k in T if k in new}; print('déjà là',len(old))
T.update(new); json.dump(T,open(F,'w'),ensure_ascii=False,separators=(',',':'))
print(len(no),'sans prix ;',len(new),'nouveaux +',len(live),'japonaises en direct ;',why); print(collections.Counter(v[0] for v in new.values()))
left=collections.Counter(k.split(':')[0] for k in no if k not in new and k not in live); print('restent',sum(left.values()),left.most_common(45))
top=sorted(((v[1],v[0],no[k]) for k,v in new.items() if v[0] in 'vac'),reverse=True)[:14]; print(*top,sep='\n')
json.dump(sorted(new),open(S+'new.json','w'))
