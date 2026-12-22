import { createRequire } from 'module'; import fs from 'fs'
const { chromium } = createRequire('/Users/julianveluire/.npm/_npx/9833c18b2d85bc59/node_modules/')('playwright')
const S='/private/tmp/claude-501/s/694136684614/scratchpad/ia/', b=await chromium.launch({channel:'chrome'})
for (const base of process.argv.slice(2)) for (const f of ['small.json','seed.json']) { const c=await b.newContext({viewport:{width:1280,height:900},locale:'fr-FR',serviceWorkers:'block'})
 await c.addInitScript(s=>{localStorage.setItem('cardora-collection-v1',s);localStorage.setItem('cardora-guest','1');localStorage.setItem('cardora-decouvert','1');localStorage.setItem('cardora-langue','fr');for(const k of['cardora-prices-at','cardora-prices-at-2'])localStorage.setItem(k,String(Date.now()))},fs.readFileSync(S+f,'utf8'))
 const p=await c.newPage();let n=0,kb=0;p.on('response',async r=>{n++;try{kb+=(await r.body()).length/1024}catch{}})
 await p.goto(base+'/');await p.waitForTimeout(3500);const a=n,k=kb;await p.evaluate(()=>scrollTo(0,700));await p.waitForTimeout(250);const op=await p.evaluate(()=>[...document.querySelectorAll('.hm > section, .rail > *, .hm-binders > *')].filter(e=>{const r=e.getBoundingClientRect();return r.top<innerHeight&&r.bottom>0&&r.left<innerWidth&&+getComputedStyle(e).opacity<.98}).length)
 console.log(base,f,'demandes',a,'Mo',(k/1024).toFixed(1),'blocs encore transparents',op);await c.close()}
await b.close()
