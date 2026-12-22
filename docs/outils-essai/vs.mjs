// node v.mjs <prefix> w:theme:path[:scroll] ...
import { createRequire } from 'module'; import fs from 'fs'
const { chromium } = createRequire('/Users/julianveluire/.npm/_npx/9833c18b2d85bc59/node_modules/')('playwright')
const S='/private/tmp/claude-501/s/694136684614/scratchpad/ia/', seed=fs.readFileSync(S+'small.json','utf8')
const b=await chromium.launch({channel:'chrome'}), [pre,...jobs]=process.argv.slice(2)
await Promise.all(jobs.map(async(j,i)=>{const [w,t,u,y=0,code]=j.split('~');const c=await b.newContext({viewport:{width:+w,height:+w<500?844:900},locale:'fr-FR',serviceWorkers:'block'})
 await c.addInitScript(([s,d,k])=>{localStorage.setItem('cardora-collection-v1',s);localStorage.setItem('cardora-guest','1');localStorage.setItem('cardora-decouvert','1');localStorage.setItem('cardora-langue','fr');localStorage.setItem('cardora-theme',d);sessionStorage.setItem('cardora-wish-check','1');if(k)sessionStorage.setItem('cardora-code-pending',JSON.stringify({email:'essai@exemple.fr',at:Date.now()}))},[seed,t,code])
 const p=await c.newPage();const er=[];p.on('pageerror',e=>er.push(e.message));await p.goto('http://localhost:5192'+u);await p.waitForTimeout(4000)
 await p.evaluate(y=>scrollTo(0,y),+y);await p.waitForTimeout(700);await p.screenshot({path:S+pre+i+'.jpg',type:'jpeg',quality:80,fullPage:!!process.env.FULL})
 console.log(j,await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth,document.documentElement.scrollHeight].join(' ')),er.join('|'))}))
await b.close()
