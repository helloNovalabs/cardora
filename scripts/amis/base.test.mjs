import { PGlite } from '@electric-sql/pglite'; import fs from 'fs'
const db=new PGlite(), R='/Users/julianveluire/Downloads/cardora/supabase/'
await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid',true),'')::uuid $$; grant usage on schema auth to anon,authenticated; grant execute on function auth.uid() to anon,authenticated;
alter default privileges in schema public grant all on tables to anon,authenticated; alter default privileges in schema public grant execute on functions to anon,authenticated;`)
await db.exec(fs.readFileSync(R+'001_collections.sql','utf8')); const sql=fs.readFileSync(R+'007_amis.sql','utf8'); await db.exec(sql); await db.exec(sql)
const U=n=>`00000000-0000-4000-8000-00000000000${n}`; for(const n of [1,2,3]) await db.query('insert into auth.users values ($1)',[U(n)])
const as=async(n,q,p=[])=>{await db.exec('reset role');await db.query(`select set_config('app.uid',$1,false)`,[n?U(n):'']);await db.exec('set role '+(n?'authenticated':'anon'));try{const r=await db.query(q,p);return r.rows[0]?Object.values(r.rows[0])[0]:r.rows.length}catch(e){return 'ERR '+e.message}finally{await db.exec('reset role')}}
let bad=0;const is=(n,got,want)=>{const g=JSON.stringify(got),ok=want instanceof RegExp?want.test(g):g===JSON.stringify(want);if(!ok)bad++;console.log(ok?'ok ':'RATE',n,ok?'':g)}
is('anonyme',await as(0,'select my_friends()'),/permission denied/); is('table fermée',await as(1,'select * from people'),/permission denied/);is('outil fermé',await as(1,'select are_friends($1,$2)',[U(1),U(2)]),/permission denied/)
is('sans pseudo',await as(1,"select ask_friend('Lea')"),'pseudo')
is('photo seule',await as(1,"select save_person(null,'data:image/jpeg;base64,AAAA')"),'ok'); is('mauvaise photo',await as(1,"select save_person(null,'https://x.y/z.jpg')"),'photo')
is('pseudo court',await as(1,"select save_person('ab')"),'pseudo');is('pseudo',await as(1,"select save_person('Zoé_92')"),'ok');is('photo gardée',(await as(1,'select my_friends()')).me.photo,'data:image/jpeg;base64,AAAA')
is('pris',await as(2,"select save_person('zoé_92')"),'pris');await as(2,"select save_person('Lea')");await as(3,"select save_person('Max')")
await db.query('insert into collections(user_id,data) values ($1,$2)',[U(2),{owned:{k:{card:{key:'k',name:'Pika'},qty:2,price:{value:5},buy:99,sell:120,grade:{by:'PSA',g:'10',value:300}}},wish:{w:{card:{key:'w'},price:null,target:3}},budget:50,sales:[1]}])
is('pas amis : rien',await as(1,'select friend_cards($1)',[U(2)]),null);is('collection directe fermée',await as(1,'select * from collections where user_id=$1',[U(2)]),0)
is('moi',await as(1,"select ask_friend('ZOÉ_92')"),'moi');is('introuvable',await as(1,"select ask_friend('Xyz')"),'introuvable');is('demande',await as(1,"select ask_friend(' lea ')"),'envoye')
is('forcer',await as(1,'select answer_friend($1,true)',[U(2)]),/./);is('toujours pas ami',await as(1,'select friend_cards($1)',[U(2)]),null)
is('reçue',(await as(2,'select my_friends()')).asked.map(x=>x.pseudo),['Zoé_92']);await as(2,'select answer_friend($1,true)',[U(1)])
const c=await as(1,'select friend_cards($1)',[U(2)]);is('cartes',c.cards.length+'/'+c.wish.length,'1/1');is('rien de privé',JSON.stringify(c),/^(?!.*(99|120|300|target|budget|sales)).*$/)
is('troisième',await as(3,'select friend_cards($1)',[U(2)]),null);is('échange étranger',await as(3,'select send_trade($1,$2)',[U(2),'#e=abc']),'introuvable')
is('lien faux',await as(1,'select send_trade($1,$2)',[U(2),'#e=<b>']),'lien');is('échange',await as(1,'select send_trade($1,$2)',[U(2),'#e=abcd']),'envoye')
let t=(await as(1,'select my_friends()')).trades[0];is('accepter soi-même',await as(1,'select answer_trade($1,true)',[t.id]),false);is('étranger répond',await as(3,'select answer_trade($1,true)',[t.id]),false);is('accepter',await as(2,'select answer_trade($1,true)',[t.id]),true);is('statut',(await as(1,'select my_friends()')).trades[0].status,'yes')
await as(2,'select save_person(null,null,false)');is('collection cachée',await as(1,'select friend_cards($1)',[U(2)]),null)
const code=(await as(2,'select my_friends()')).me.code;is('lien',await as(3,'select ask_friend(null,$1)',[code]),'envoye');await as(2,'select answer_friend($1,false)',[U(3)]);is('refus discret',(await as(3,'select my_friends()')).sent.length,1)
await as(3,'select remove_friend($1)',[U(2)]);is('redemande muette',[await as(3,"select ask_friend('Lea')"),(await as(2,'select my_friends()')).asked.length],['envoye',0]);is('Lea change d’avis',await as(2,"select ask_friend('Max')"),'amis')
await as(2,'select remove_friend($1,true,true)',[U(1)]);is('bloqué',await as(1,"select ask_friend('Lea')"),'introuvable');is('plus d’échanges',(await as(1,'select my_friends()')).trades.length,0)
await db.query('delete from auth.users where id=$1',[U(2)]);is('compte supprimé',(await db.query('select (select count(*) from people)::int p,(select count(*) from friends)::int f,(select count(*) from blocks)::int b')).rows[0],{p:2,f:0,b:0})
console.log(bad?bad+' RATÉS':'TOUT BON')
