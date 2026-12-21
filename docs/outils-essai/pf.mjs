import { createRequire } from 'module'; import fs from 'fs'
const { chromium } = createRequire('/Users/julianveluire/.npm/_npx/9833c18b2d85bc59/node_modules/')('playwright')
const S='/private/tmp/claude-501/s/853427741889/scratchpad/', seed=fs.readFileSync(S+'seed.json','utf8')
const b=await chromium.launch({channel:'chrome'})
const user={id:'00000000-0000-4000-8000-000000000001',aud:'authenticated',email:'essai@example.com',created_at:'2026-03-02T10:00:00Z',app_metadata:{},user_metadata:{first:'Sam',pseudo:'SamCollec',country:'FR',games:['pokemon','lorcana','onepiece','magic']}}
const jwt=[{alg:'HS256',typ:'JWT'},{sub:user.id,exp:4102444800}].map(o=>Buffer.from(JSON.stringify(o)).toString('base64url')).join('.')+'.x'
await Promise.all([[1440,'light'],[390,'light'],[390,'dark']].map(async([w,t],i)=>{const c=await b.newContext({viewport:{width:w,height:w<500?844:900},isMobile:w<500,hasTouch:w<500,locale:'fr-FR',serviceWorkers:'block'})
 await c.route(/supabase\.co/,r=>r.request().url().includes('/auth/')?r.fulfill({json:{...user,user_metadata:{...user.user_metadata,...(r.request().postDataJSON()?.data??{})}}}):r.fulfill({status:200,json:r.request().method()==='GET'?[]:null,headers:{'access-control-allow-origin':'*'}}))
 await c.addInitScript(([s,d,ses])=>{if(!localStorage.getItem('cardora-collection-v1'))localStorage.setItem('cardora-collection-v1',s);localStorage.setItem('cardora-langue','fr');localStorage.setItem('cardora-theme',d);localStorage.setItem('sb-rjnodshmmhdkfskmqwbf-auth-token',ses);localStorage.setItem('cardora-decouvert','1')},[seed,t,JSON.stringify({access_token:jwt,refresh_token:'x',token_type:'bearer',expires_in:9e8,expires_at:4102444800,user})])
 const p=await c.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>console.log('ERR',e.message));await p.goto('http://localhost:5191/compte');await p.waitForSelector('.mo-top',{timeout:15000});await p.waitForTimeout(2200)
 await p.screenshot({path:S+`p${i}.jpg`,type:'jpeg',quality:80,fullPage:true});console.log(w,t,'débord',await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
 if(i===0){await p.locator('.mo-face').click();await p.locator('.ec-grid button').nth(4).click();await p.waitForTimeout(700);console.log('photo choisie, panneau fermé',await p.locator('.ec-grid').count()===0,'menu',await p.locator('.avatar.face').count())
 await p.getByRole('button',{name:'Modifier mon profil'}).click();await p.waitForTimeout(400);await p.screenshot({path:S+'p3.jpg',type:'jpeg',quality:80})}}))
await b.close()
