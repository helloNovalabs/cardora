import { createRequire } from 'module'; import fs from 'fs'
const { chromium } = createRequire(process.env.PW ?? import.meta.url)('playwright')
const b=await chromium.launch({channel:'chrome'}),p=await b.newPage();await p.goto('http://localhost:5192/confidentialite');await p.waitForTimeout(3000)
const L=await p.evaluate(async()=>{const t=await import('/src/lib/tcg.ts');const s=await t.tcgSets(71),o=[];for(const x of s){const d=await t.tcgSet('lorcana',71,x.id).catch(()=>null);for(const c of d?.cards??[])if(c.image)o.push([c.name,c.number,c.image])}return o})
const n=s=>s.toLowerCase().normalize('NFD').replace(/\([^)]*\)/g,'').replace(/[^a-z0-9]/g,''),num=x=>String(x).split('/')[0].replace(/^0+/,'').toLowerCase()
const I=new Map(L.map(x=>[n(x[0])+'#'+num(x[1]),x[2]])),M=JSON.parse(fs.readFileSync('lorcana.meta.json')),out=M.flatMap(m=>{const u=I.get(n(m[2])+'#'+num(m[3]));return u?[{id:m[0],url:u.replace('_400w','_200w')}]:[]})
fs.writeFileSync('lorcana.list.json',JSON.stringify(out));console.log(L.length,'chez TCGplayer,',out.length,'/',M.length,'retrouvées');await b.close()
