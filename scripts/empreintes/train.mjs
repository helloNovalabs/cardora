// apprend quelles différences comptent (entre cartes) et lesquelles non (mauvais cadrage), puis réduit à K nombres par carte
import fs from 'fs'
const DIM=1056
export function load(name){const ids=JSON.parse(fs.readFileSync(name+'.json')),b=fs.readFileSync(name+'.f32');return{ids,d:new Int8Array(b.buffer,b.byteOffset,b.length)}}
export function train(sets,K,lam=.15){
 // Sw : écarts entre la vraie image et ses versions mal cadrées ; St : écarts entre cartes
 const Sw=new Float64Array(DIM*DIM),St=new Float64Array(DIM*DIM),mean=new Float64Array(DIM);let n=0
 const samp=[];for(const s of sets){const st=Math.max(1,Math.floor(s.ids.length/(6000/sets.length)));for(let i=0;i<s.ids.length;i+=st)samp.push([s.d,i])}
 for(const[d,i]of samp)for(let j=0;j<DIM;j++)mean[j]+=d[i*3*DIM+j]/samp.length
 const add=(M,v)=>{for(let a=0;a<DIM;a++){const x=v[a];if(!x)continue;const o=a*DIM;for(let c=0;c<=a;c++)M[o+c]+=x*v[c]}}
 const v=new Float64Array(DIM)
 for(const[d,i]of samp){const o=i*3*DIM;for(let j=0;j<DIM;j++)v[j]=d[o+j]-mean[j];add(St,v);for(let k=1;k<3;k++){for(let j=0;j<DIM;j++)v[j]=d[o+k*DIM+j]-d[o+j];add(Sw,v)}n++}
 let tr=0;for(let j=0;j<DIM;j++)tr+=Sw[j*DIM+j]/(2*n);tr/=DIM;let ts=0;for(let j=0;j<DIM;j++)ts+=St[j*DIM+j]/n;ts/=DIM
 console.log('bruit',tr.toFixed(1),'signal',ts.toFixed(1))
 // Cholesky de Sw régularisé
 const L=new Float64Array(DIM*DIM);for(let a=0;a<DIM;a++)for(let c=0;c<=a;c++){let s=Sw[a*DIM+c]/(2*n)+(a===c?tr*lam*4+ts*lam*.3:0);for(let k=0;k<c;k++)s-=L[a*DIM+k]*L[c*DIM+k];L[a*DIM+c]=a===c?Math.sqrt(s):s/L[c*DIM+c]}
 for(let a=0;a<DIM;a++)for(let c=0;c<=a;c++){St[a*DIM+c]/=n;St[c*DIM+a]=St[a*DIM+c]}
 // M = L^-1 St L^-T
 const inv=B=>{for(let col=0;col<DIM;col++)for(let a=0;a<DIM;a++){let s=B[a*DIM+col];for(let k=0;k<a;k++)s-=L[a*DIM+k]*B[k*DIM+col];B[a*DIM+col]=s/L[a*DIM+a]}}
 const T=()=>{for(let a=0;a<DIM;a++)for(let c=0;c<a;c++){const t=St[a*DIM+c];St[a*DIM+c]=St[c*DIM+a];St[c*DIM+a]=t}}
 inv(St);T();inv(St)
 let Q=Array.from({length:K+16},()=>Float64Array.from({length:DIM},()=>Math.random()-.5))
 const orth=()=>{for(let i=0;i<Q.length;i++){for(let j=0;j<i;j++){let s=0;for(let k=0;k<DIM;k++)s+=Q[i][k]*Q[j][k];for(let k=0;k<DIM;k++)Q[i][k]-=s*Q[j][k]}let s=0;for(let k=0;k<DIM;k++)s+=Q[i][k]**2;s=Math.sqrt(s);for(let k=0;k<DIM;k++)Q[i][k]/=s}}
 let ev=[];for(let t=0;t<30;t++){orth();Q=Q.map((q,i)=>{const o=new Float64Array(DIM);for(let a=0;a<DIM;a++){let s=0;const r=a*DIM;for(let k=0;k<DIM;k++)s+=St[r+k]*q[k];o[a]=s}ev[i]=Math.hypot(...o);return o})}
 orth();Q=Q.slice(0,K)
 // retour : w = L^-T q, réduit à une variance 1 (toutes les directions pèsent pareil, sauf les faibles)
 const W=new Float32Array(K*DIM);Q.forEach((q,i)=>{const w=new Float64Array(DIM);for(let a=DIM-1;a>=0;a--){let s=q[a];for(let k=a+1;k<DIM;k++)s-=L[k*DIM+a]*w[k];w[a]=s/L[a*DIM+a]}const sc=1/Math.sqrt(ev[i])*Math.sqrt(ev[i]/(ev[i]+1));for(let k=0;k<DIM;k++)W[i*DIM+k]=w[k]*sc})
 return{W,mean:Float32Array.from(mean),K}
}
export function project(m,d,o){const v=new Float32Array(m.K);let s=0;for(let k=0;k<m.K;k++){let x=0;const r=k*DIM;for(let j=0;j<DIM;j++)x+=m.W[r+j]*(d[o+j]-m.mean[j]);v[k]=x;s+=x*x}s=1/Math.sqrt(s);for(let k=0;k<m.K;k++)v[k]*=s;return v}
if(process.argv[1].endsWith("train.mjs")&&process.argv[2]){const s=load(process.argv[2]);for(const K of[64,96]){const t=Date.now(),m=train([s],K);fs.writeFileSync('model'+K+'.json',JSON.stringify({K,W:Buffer.from(m.W.buffer).toString('base64'),mean:Buffer.from(m.mean.buffer).toString('base64')}))
 const N=s.ids.length,X=new Float32Array(N*K);for(let i=0;i<N;i++)X.set(project(m,s.d,i*3*DIM),i*K);let ok=0,tot=0,g=[],w=[];for(let i=0;i<N;i+=Math.ceil(N/500)){const q=project(m,s.d,(i*3+1)*DIM);let b=-9,bi=-1,se=0;for(let j=0;j<N;j++){let x=0;for(let k=0;k<K;k++)x+=X[j*K+k]*q[k];if(j===i)se=x;else if(x>b){b=x;bi=j}}tot++;if(se>b)ok++;g.push(se);w.push(b)}
 g.sort((a,b)=>a-b);w.sort((a,b)=>a-b);console.log('K',K,'juste',ok+'/'+tot,'score bon p5',g[tot*.05|0].toFixed(2),'médian',g[tot>>1].toFixed(2),'| autre médian',w[tot>>1].toFixed(2),'p95',w[tot*.95|0].toFixed(2),Math.round((Date.now()-t)/1000)+'s')}}
