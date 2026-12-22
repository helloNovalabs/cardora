// liste les cadres et boutons encore peu arrondis, par page
import { createRequire } from 'module'; import fs from 'fs'
const { chromium } = createRequire('/Users/julianveluire/.npm/_npx/9833c18b2d85bc59/node_modules/')('playwright')
const b=await chromium.launch({channel:'chrome'}),seed=fs.readFileSync('/private/tmp/claude-501/s/694136684614/scratchpad/ia/seed.json','utf8'),all={}
await Promise.all(['/','/classeurs','/collection','/envies','/stats','/amis','/echange','/vitrine','/jeux','/jeux/pokemon','/jeux/pokemon/sv03.5','/boutique','/boutique/rayons','/investir','/investir/positions','/investir/scelle','/investir/journal','/sorties','/ajouter','/compte','/carte/pokemon/sv03.5/sv03.5-199'].map(async u=>{
 const c=await b.newContext({viewport:{width:1280,height:900},locale:'fr-FR',serviceWorkers:'block'});await c.addInitScript(s=>{localStorage.setItem('cardora-collection-v1',s);for(const k of['guest','decouvert'])localStorage.setItem('cardora-'+k,'1');localStorage.setItem('cardora-langue','fr');localStorage.setItem('cardora-prices-at-2',String(Date.now()))},seed)
 const p=await c.newPage();await p.goto('http://localhost:5192'+u);await p.waitForTimeout(6000)
 const l=await p.evaluate(()=>{const o={};for(const e of document.querySelectorAll('.shell *')){const r=e.getBoundingClientRect(),s=getComputedStyle(e);if(r.width<34||r.height<26||e.closest('svg')||e.tagName==='IMG')continue;const bg=s.backgroundColor!=='rgba(0, 0, 0, 0)'||s.backgroundImage!=='none',bd=['Top','Right','Bottom','Left'].every(x=>parseFloat(s['border'+x+'Width'])>0);if(!bg&&!bd)continue;const rad=parseFloat(s.borderTopLeftRadius);if(rad>=16||(r.height<60&&rad>=12))continue;const k=e.tagName.toLowerCase()+'.'+[...e.classList].slice(0,2).join('.');(o[k]??=[0,rad,Math.round(r.width)+'x'+Math.round(r.height)])[0]++}return o})
 for(const k in l){(all[k]??={p:[],v:l[k]}).p.push(u)}await c.close()}))
for(const [k,x] of Object.entries(all).sort((a,b)=>b[1].p.length-a[1].p.length))console.log(k,'r='+x.v[1],x.v[2],'n='+x.v[0],x.p.slice(0,3).join(' '))
await b.close()
