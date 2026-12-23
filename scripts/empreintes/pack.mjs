import fs from 'fs'; import { createHash } from 'crypto'; import { load, train, project } from './train.mjs'
const G=['pokemon','onepiece','dbfw','lorcana','swu','digimon','gundam','riftbound','unionarena','fab','dbs','yugioh','magic'],K=96,DIM=1056,O=new URL('../../public/empreintes/',import.meta.url).pathname
fs.mkdirSync(O,{recursive:true});const S=G.map(load),m=train(S,K),h=createHash('sha1'),n={}
const SC='./',rd=f=>new Map(JSON.parse(fs.readFileSync(f)).map(x=>[x.id??x[0],x])),fr=rd(SC+'fr.json'),en=rd(SC+'en.json')
G.forEach((g,a)=>{const s=S[a],meta=g==='pokemon'?null:rd(g+'.meta.json'),url=new Map(JSON.parse(fs.readFileSync(g+'.list.json')).map(x=>[x.id,x.url]))
 // rangées par extension : le fichier des noms reste petit
 const row=s.ids.map((id,i)=>{if(meta){const x=meta.get(id);return g==='yugioh'?{i,set:'',serie:'',c:x[1]}:g==='magic'?{i,set:x[1],serie:'',c:x[3]}:{i,set:x[1],serie:'',c:id}}const [, l,serie,set,num]=url.get(id).match(/net\/(\w+)\/([^/]+)\/([^/]+)\/([^/]+)\/low/);const x=fr.get(id)??en.get(id);return{i,set:id.slice(0,id.lastIndexOf('-')),serie:serie+'/'+set,c:`${id.slice(id.lastIndexOf('-')+1)}|${x.name}${l==='en'?'|en':''}`}})
 const sets=new Map();for(const r of row){const k=r.set+'~'+r.serie;if(!sets.has(k))sets.set(k,{id:r.set,...(r.serie?{at:r.serie}:{}),l:[]});sets.get(k).l.push(r)}
 const X=Buffer.alloc(row.length*K);let o=0;for(const t of sets.values())for(const r of t.l){const v=project(m,s.d,r.i*3*DIM);for(let k=0;k<K;k++)X.writeInt8(Math.max(-127,Math.min(127,Math.round(v[k]*127))),o++)}
 fs.writeFileSync(O+g+'.bin',X);h.update(X);fs.writeFileSync(O+g+'.json',JSON.stringify([...sets.values()].map(({l,...t})=>({...t,cards:l.map(r=>r.c)}))));n[g]=row.length})
const L=Buffer.concat([Buffer.from(m.mean.buffer),Buffer.from(m.W.buffer)]);fs.writeFileSync(O+'lens.bin',L);h.update(L)
fs.writeFileSync(O+'index.json',JSON.stringify({v:h.digest('hex').slice(0,10),K,games:n}));console.log(n)
