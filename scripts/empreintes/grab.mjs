// calcule la grille de chaque image (la vraie, plus 2 mal cadrées) ; rien d'autre n'est gardé
import { createRequire } from 'module'; import fs from 'fs'
const { chromium } = createRequire(process.env.PW ?? import.meta.url)('playwright')
const [,,listF,outF]=process.argv, list=JSON.parse(fs.readFileSync(listF)) // [{id,url}]
const b=await chromium.launch({channel:'chrome'}); const out=fs.openSync(outF+'.f32','w'),ids=[];let bad=0,t0=Date.now()
const P=await Promise.all([0,1,2,3].map(async()=>{const p=await b.newPage();await p.goto('http://localhost:5192/confidentialite');return p}))
const chunks=[];for(let i=0;i<list.length;i+=80)chunks.push(list.slice(i,i+80))
await Promise.all(P.map(async p=>{while(chunks.length){const c=chunks.shift()
 const r=await p.evaluate(async c=>{const {cells,DIM}=await import('/src/lib/eye.ts');const W=128,H=179,res=[];let i=0
  await Promise.all([1,2,3,4,5,6,7,8].map(async()=>{while(i<c.length){const x=c[i++];try{let q;for(let k=0;k<3&&!q;k++){const r=await fetch(x.url).catch(()=>null);if(r?.ok)q=await createImageBitmap(await r.blob()).catch(()=>null);else if(r?.status===404||r?.status===403)break;else await new Promise(z=>setTimeout(z,500))}
   if(!q){res.push([x.id,null]);continue}
   if(q.width>q.height*1.1){res.push([x.id,null]);continue}
   const cv=new OffscreenCanvas(W,H),g=cv.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';g.fillStyle='#777';g.fillRect(0,0,W,H);g.drawImage(q,0,0,W,H);const d=g.getImageData(0,0,W,H).data
   const R=()=>Math.random()*2-1,a=[cells(d,W,H,{cx:W/2,cy:H/2,w:W,h:H,a:0})];const light=()=>{const o=new Float32Array(d.length),gm=.6+Math.random()*.9,lo=Math.random()*50,ga=[1+R()*.18,1+R()*.1,1+R()*.22],gx=Math.random()*W,gy=Math.random()*H,gr=20+Math.random()*50,gs=Math.random()<.6?Math.random()*220:0,ph=Math.random()*6,fx=R()*.06,fy=R()*.06,fs=Math.random()<.5?Math.random()*45:0
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,gl=gs*Math.exp(-((x-gx)**2+(y-gy)**2)/(gr*gr)),t=x*fx+y*fy+ph;for(let c=0;c<3;c++){let v=lo+(255-lo)*Math.pow(d[i+c]/255,gm)*ga[c]+gl+fs*(Math.sin(t+c*2.1)+.6);o[i+c]=v>255?255:v}}return o}
   for(let k=0;k<2;k++)a.push(cells(light(),W,H,{cx:W/2+R()*W*.03,cy:H/2+R()*H*.03,w:W*(1+R()*.045),h:H*(1+R()*.045),a:R()*.035}))
   const f=new Int8Array(DIM*3);a.forEach((v,k)=>{for(let j=0;j<DIM;j++)f[k*DIM+j]=Math.max(-127,Math.min(127,Math.round(v[j]*32)))})
   let s='';for(let j=0;j<f.length;j+=8192)s+=String.fromCharCode(...new Uint8Array(f.buffer,j,Math.min(8192,f.length-j)));res.push([x.id,btoa(s)])}catch(e){res.push([x.id,null])}}}));return res},c)
 for(const [id,s] of r){if(!s){bad++;continue}fs.writeSync(out,Buffer.from(s,'base64'));ids.push(id)}
 if(chunks.length%200===0)console.log(ids.length,'ok',bad,'sans image',Math.round((Date.now()-t0)/1000)+'s')}}))
fs.writeFileSync(outF+'.json',JSON.stringify(ids));console.log('FIN',ids.length,bad,Math.round((Date.now()-t0)/1000)+'s');await b.close()
