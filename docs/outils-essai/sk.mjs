import { createRequire } from 'module'
const { chromium } = createRequire('/Users/julianveluire/.npm/_npx/9833c18b2d85bc59/node_modules/')('playwright')
const S='/private/tmp/claude-501/s/524220752927/scratchpad/', B='http://localhost:5192'
const b=await chromium.launch({channel:'chrome'})
await Promise.all([['baseball/ls-topps-chrome-baseball-2026',1200,'light'],['rugby/ls-panini-rugby-top-14-2026-2027',390,'dark'],['nfl/ls-panini-donruss-nfl-2025',390,'light'],['hockey/ls-upper-deck-hockey-2025-2026',1200,'dark']].map(async([u,w,t],i)=>{
 const c=await b.newContext({viewport:{width:w,height:820},isMobile:w<500,hasTouch:w<500,locale:'fr-FR',serviceWorkers:'block',reducedMotion:'reduce'})
 await c.addInitScript(t=>{localStorage.setItem('cardora-guest','1');localStorage.setItem('cardora-langue','fr');localStorage.setItem('cardora-theme',t)},t)
 const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.goto(B+'/jeux/'+u);await p.waitForSelector('.slot .sc, .slot img',{timeout:20000});await p.evaluate(()=>{(document.querySelector('.slot .sk')??document.querySelector('.slot')).scrollIntoView();scrollBy(0,-150)});await p.waitForTimeout(3000)
 await p.screenshot({path:S+`k${i}.jpg`,type:'jpeg',quality:80});console.log(u,await p.locator('.slot .sk').count())}))
await b.close()
