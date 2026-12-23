import { createRequire } from 'module'; import fs from 'fs'
const { chromium } = createRequire(process.env.PW ?? import.meta.url)('playwright')
const G={pokemonjp:85,onepiece:68,dbfw:80,swu:79,digimon:63,gundam:86,riftbound:89,unionarena:81,fab:62,dbs:27}
const b=await chromium.launch({channel:'chrome'}),p=await b.newPage();await p.goto('http://localhost:5192/confidentialite')
for(const [g,cat] of Object.entries(G)){const L=await p.evaluate(async([g,cat])=>{const t=await import('/src/lib/tcg.ts');const s=await t.tcgSets(cat),o=[];let i=0
 await Promise.all([1,2,3,4,5,6].map(async()=>{while(i<s.length){const x=s[i++];const d=await t.tcgSet(g,cat,x.id).catch(()=>null);for(const c of d?.cards??[])if(c.image)o.push([c.id,x.id,c.name,c.number,c.image])}}));return o},[g,cat])
 const seen=new Set(),U=L.filter(x=>!seen.has(x[0])&&seen.add(x[0]));fs.writeFileSync(g+'.meta.json',JSON.stringify(U.map(x=>x.slice(0,4))));fs.writeFileSync(g+'.list.json',JSON.stringify(U.map(x=>({id:x[0],url:x[4].replace('_400w','_200w')}))));console.log(g,U.length)}
const lor=await p.evaluate(async()=>{const m=await import('/src/lib/games.ts');const s=await m.listSets('lorcana');return [s.length,Object.keys(m).filter(k=>/set/i.test(k))]});console.log(JSON.stringify(lor))
await b.close()
