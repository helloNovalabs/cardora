// Cherche les textes illisibles (contraste < 2.2) page par page
import { createRequire } from 'module'; import fs from 'fs'
const { chromium } = createRequire('/Users/julianveluire/.npm/_npx/9833c18b2d85bc59/node_modules/')('playwright')
const S='/private/tmp/claude-501/s/853427741889/scratchpad/', seed=fs.readFileSync(S+'seed.json','utf8')
const b=await chromium.launch({channel:'chrome'})
const pages=['/','/jeux','/jeux/basket','/jeux/velo','/jeux/rugby/ls-panini-rugby-top-14-2025-2026','/boutique','/boutique/rayons','/echange','/vitrine','/compte','/nouveautes']
const jobs=['light','dark'].flatMap(t=>pages.map(u=>[t,u]));let k=0
await Promise.all(Array.from({length:10},async()=>{while(k<jobs.length){const [t,u]=jobs[k++]
 const c=await b.newContext({viewport:{width:t==='dark'?390:1440,height:900},locale:'fr-FR',serviceWorkers:'block'})
 await c.addInitScript(([s,d])=>{localStorage.setItem('cardora-collection-v1',s);localStorage.setItem('cardora-guest','1');localStorage.setItem('cardora-decouvert','1');localStorage.setItem('cardora-langue','fr');localStorage.setItem('cardora-theme',d);sessionStorage.setItem('cardora-wish-check','1')},[seed,t])
 const p=await c.newPage();const er=[];p.on('pageerror',e=>er.push(e.message));await p.goto('http://localhost:5191'+u);await p.waitForTimeout(2500)
 const r=await p.evaluate(()=>{const P=s=>{const m=s.match(/[\d.]+/g)?.map(Number);return m&&s.startsWith('rgb')?[m[0],m[1],m[2],m[3]??1]:null}
  const L=c=>{const f=c.slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*f[0]+.7152*f[1]+.0722*f[2]};const out={}
  for(const e of document.querySelectorAll('body *')){const x=[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.data.trim()).join('');if(!x)continue;const cs=getComputedStyle(e),q=e.getBoundingClientRect();if(!q.width||cs.visibility==='hidden'||+cs.opacity<.4)continue
   let bg=null,n=e;while(n&&!bg){const g=getComputedStyle(n);if(g.backgroundImage!=='none'){bg='img';break}const c=P(g.backgroundColor);if(c&&c[3]>.6)bg=c;n=n.parentElement}if(!bg||bg==='img')continue
   const f=P(cs.color);if(!f||f[3]<.3)continue;const a=L(f.map((v,i)=>i<3?v*f[3]+bg[i]*(1-f[3]):v)),d=L(bg),k=(Math.max(a,d)+.05)/(Math.min(a,d)+.05);if(k<2.2)out[e.tagName+'.'+(typeof e.className==='string'?e.className:'')+' < '+(e.parentElement?.className??'')]=x.slice(0,30)+' '+k.toFixed(1)}
  return {w:document.documentElement.scrollWidth-innerWidth,out}})
 if(r.w>0||Object.keys(r.out).length||er.length)console.log(t,u,'débord',r.w,JSON.stringify(r.out),er.join('|'));else console.log(t,u,'ok');await c.close()}}))
await b.close()
