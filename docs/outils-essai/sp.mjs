import { createRequire } from 'module'; import fs from 'fs'
const { chromium } = createRequire('/Users/julianveluire/.npm/_npx/9833c18b2d85bc59/node_modules/')('playwright')
const S='/private/tmp/claude-501/s/853427741889/scratchpad/', seed=fs.readFileSync(S+'seed.json','utf8'), b=await chromium.launch({channel:'chrome'}), B=process.env.BASE||'http://localhost:5191'
const run=async(w,t,l,list)=>{const c=await b.newContext({viewport:{width:w,height:w<500?844:1000},isMobile:w<500,locale:'fr-FR',serviceWorkers:'block'})
 await c.addInitScript(([s,d,l])=>{if(!localStorage.getItem('cardora-collection-v1'))localStorage.setItem('cardora-collection-v1',s);localStorage.setItem('cardora-guest','1');localStorage.setItem('cardora-decouvert','1');localStorage.setItem('cardora-langue',l);localStorage.setItem('cardora-theme',d)},[seed,t,l])
 const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',w,l,e.message))
 for(const [url,name,fn] of list){await p.goto(B+url);await p.waitForTimeout(3500);if(fn)await fn(p);await p.waitForTimeout(1500);await p.screenshot({path:S+name+'.jpg',type:'jpeg',quality:80});console.log(name,w,'débord',await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),await p.evaluate(()=>document.querySelector('.gm-facts')?.innerText??''))}
 await c.close()}
const toSport=p=>p.evaluate(()=>{const e=document.querySelector('.gt-grid.five');scrollTo(0,e.getBoundingClientRect().top+scrollY-130)})
await Promise.all([run(1440,'light','fr',[['/jeux','s0',toSport],['/jeux/basket','s1'],['/jeux/rugby/ls-panini-rugby-top-14-2025-2026','s2']]),run(1440,'dark','en',[['/jeux','s3',toSport],['/jeux/basket','s4'],['/jeux/basket/ls-topps-chrome-basketball-2025-2026','s5']]),run(390,'light','fr',[['/jeux','s6',toSport],['/jeux/velo','s7'],['/jeux/hockey/ls-topps-nhl-2025-2026','s8']])])
await b.close()
