import { createRequire } from 'module'; import fs from 'fs'
const { chromium } = createRequire('/Users/julianveluire/.npm/_npx/9833c18b2d85bc59/node_modules/')('playwright')
const S='/private/tmp/claude-501/s/853427741889/scratchpad/', seed=fs.readFileSync(S+'seed.json','utf8'), b=await chromium.launch({channel:'chrome'})
await Promise.all([[1440,'light'],[390,'dark']].map(async([w,t],i)=>{const c=await b.newContext({viewport:{width:w,height:w<500?844:1000},isMobile:w<500,locale:'fr-FR',serviceWorkers:'block'})
 await c.addInitScript(([s,d])=>{localStorage.setItem('cardora-collection-v1',s);localStorage.setItem('cardora-guest','1');localStorage.setItem('cardora-decouvert','1');localStorage.setItem('cardora-langue','fr');localStorage.setItem('cardora-theme',d)},[seed,t])
 const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.goto((process.env.BASE||'http://localhost:5191')+'/');await p.waitForSelector('.up-next',{timeout:15000});await p.locator('.up-sec').scrollIntoViewIfNeeded();await p.waitForTimeout(5000);await p.evaluate(()=>{const e=document.querySelector('.up-sec');scrollTo(0,e.getBoundingClientRect().top+scrollY-90)});await p.waitForTimeout(1200)
 await p.screenshot({path:S+`u${i}.jpg`,type:'jpeg',quality:80});const tr=p.locator('.trust');await tr.scrollIntoViewIfNeeded();await p.waitForTimeout(1200);if(!i)await tr.screenshot({path:S+'u2.jpg',type:'jpeg',quality:85});console.log(w,'débord',await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth))}))
await b.close()
