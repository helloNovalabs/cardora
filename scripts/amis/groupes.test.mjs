import { PGlite } from '@electric-sql/pglite'; import fs from 'fs'
const db=new PGlite(), R='/Users/julianveluire/Downloads/cardora/supabase/'
await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid',true),'')::uuid $$; grant usage on schema auth to anon,authenticated; grant execute on function auth.uid() to anon,authenticated;
alter default privileges in schema public grant all on tables to anon,authenticated; alter default privileges in schema public grant execute on functions to anon,authenticated;`)
await db.exec(fs.readFileSync(R+'001_collections.sql','utf8')); const sql=fs.readFileSync(R+'007_amis.sql','utf8'); await db.exec(sql); const sql8=fs.readFileSync(R+'008_groupes.sql','utf8'); await db.exec(sql8); await db.exec(sql8)
const U=n=>`00000000-0000-4000-8000-00000000000${n}`; for(const n of [1,2,3,4,5]) await db.query('insert into auth.users values ($1)',[U(n)])
const as=async(n,q,p=[])=>{await db.exec('reset role');await db.query(`select set_config('app.uid',$1,false)`,[n?U(n):'']);await db.exec('set role '+(n?'authenticated':'anon'));try{const r=await db.query(q,p);return r.rows[0]?Object.values(r.rows[0])[0]:r.rows.length}catch(e){return 'ERR '+e.message}finally{await db.exec('reset role')}}
let bad=0;const is=(n,got,want)=>{const g=JSON.stringify(got),ok=want instanceof RegExp?want.test(g):g===JSON.stringify(want);if(!ok)bad++;console.log(ok?'ok ':'RATE',n,ok?'':g)}
const N=['','Ana','Bob','Cid','Dan','Eve'];for(const n of [1,2,3,4,5])await as(n,'select save_person($1)',[N[n]])
const link=async(a,b)=>{await as(a,'select ask_friend($1)',[N[b]]);await as(b,'select answer_friend($1,true)',[U(a)])}
await link(1,2);await link(1,3);await link(3,4)
const card=(k,n)=>({card:{key:k,name:n},qty:1,price:{value:5},buy:99}),col=(n,o,w)=>db.query('insert into collections(user_id,data) values ($1,$2)',[U(n),{owned:o,wish:w,budget:777}])
await col(1,{a:card('a','Dracaufeu')},{b:{card:{key:'b',name:'Pikachu'}}});await col(2,{b:card('b','Pikachu')},{a:{card:{key:'a'},target:888}});await col(3,{b:card('b','Pikachu'),c:card('c','Mew')},{});await col(4,{d:card('d','Pikachu')},{})
is('anonyme',await as(0,'select my_groups()'),/permission denied/);is('table fermée',await as(1,'select * from groups'),/permission denied/);is('outil fermé',await as(1,'select are_linked($1,$2)',[U(1),U(2)]),/permission denied/);is('outil ask fermé',await as(5,'select group_ask($1,$2,$3)',[U(1),U(5),[U(1)]]),/permission denied/)
is('nom court',await as(1,"select new_group(' a ')"),'nom')
is('créer, un inconnu ignoré',await as(1,'select new_group($1,$2)',['  Les   potes ',[U(2),U(3),U(5)]]),'ok')
const G=async n=>await as(n,'select my_groups()'),g=(await G(1)).groups[0];is('groupe',[g.name,g.boss,g.members,g.waiting],['Les potes',U(1),[U(1)],2])
is('inconnu pas invité',(await G(5)).asked,[]);is('invité sans la liste',(await G(2)).asked[0],/"by": ?"Ana"/);is('invité : pas de noms',(await G(2)).people,[])
is('invité ne voit pas la page',await as(2,'select group_page($1)',[g.id]),null);is('Bob pas lié à Cid',await as(2,'select friend_cards($1)',[U(3)]),null)
is('oui',await as(2,'select answer_group($1,true)',[g.id]),'ok');is('oui',await as(3,'select answer_group($1,true)',[g.id]),'ok');is('deux fois',await as(3,'select answer_group($1,true)',[g.id]),'fini')
is('étranger répond',await as(5,'select answer_group($1,true)',[g.id]),'fini')
is('Bob voit Cid par le groupe',(await as(2,'select friend_cards($1)',[U(3)])).cards.length,2)
is('un membre invite son ami',await as(3,'select invite_group($1,$2)',[g.id,[U(4)]]),true);is('étranger n’invite pas',await as(5,'select invite_group($1,$2)',[g.id,[U(4)]]),false)
is('Dan dit non',await as(4,'select answer_group($1,false)',[g.id]),'ok');await as(3,'select invite_group($1,$2)',[g.id,[U(4)]]);is('pas réinvité tout de suite',(await G(4)).asked,[])
await db.query("update group_members set joined_at=now()-interval '8 days' where user_id=$1",[U(4)]);await as(3,'select invite_group($1,$2)',[g.id,[U(4)]]);is('réinvité plus tard',(await G(4)).asked.length,1);await as(4,'select answer_group($1,true)',[g.id])
let p=await as(1,'select group_page($1)',[g.id]);is('qui a ce que je cherche',p.get.map(x=>x.who).sort(),[U(2),U(3)]);is('qui cherche ce que j’ai',p.give.map(x=>x.who),[U(2)]);is('rien de privé',JSON.stringify(p),/^(?!.*(99|777|888|target|buy|budget)).*$/)
is('étranger',await as(5,'select group_page($1)',[g.id]),null);is('chercher',(await as(1,"select group_find($1,'pika')",[g.id])).length,3);is('étranger cherche',await as(5,"select group_find($1,'pika')",[g.id]),[]);is('trop court',await as(1,"select group_find($1,'p')",[g.id]),[])
is('échange entre membres',await as(2,'select send_trade($1,$2)',[U(3),'#e=abcd']),'envoye');let t=(await as(3,'select my_friends()')).trades[0];is('reçu',t.who,U(2));is('pas encore montré',(await as(1,'select group_page($1)',[g.id])).trades,[])
is('accepté',await as(3,'select answer_trade($1,true)',[t.id]),true);is('le groupe le voit',(await as(1,'select group_page($1)',[g.id])).trades.map(x=>[x.from,x.to]),[[U(2),U(3)]])
await as(2,'select show_group($1,false)',[g.id]);is('caché par Bob',(await as(1,'select group_page($1)',[g.id])).trades,[]);await as(2,'select show_group($1,true)',[g.id])
is('Bob ne gère pas',[await as(2,"select edit_group($1,'Pirates')",[g.id]),await as(2,'select edit_group($1,null,$2)',[g.id,U(1)]),await as(2,'select edit_group($1,null,null,true)',[g.id])],[false,false,false])
is('Ana renomme',await as(1,"select edit_group($1,'Ligue')",[g.id]),true);is('Ana retire Dan',await as(1,'select edit_group($1,null,$2)',[g.id,U(4)]),true);is('Dan ne voit plus',await as(4,'select group_page($1)',[g.id]),null);is('Dan plus lié à Bob',await as(4,'select friend_cards($1)',[U(2)]),null)
await as(2,'select save_person(null,null,false)');is('Bob cache ses cartes',(await as(1,'select group_page($1)',[g.id])).get.map(x=>x.who),[U(3)]);is('recherche aussi',(await as(1,"select group_find($1,'pika')",[g.id])).length,1);await as(2,'select save_person(null,null,true)')
await as(3,'select remove_friend($1,true)',[U(2)]);is('bloqué dans le groupe',[await as(2,'select friend_cards($1)',[U(3)]),(await G(2)).groups[0].members.length,(await G(2)).people.map(x=>x.pseudo)],[null,2,['Ana']])
await as(1,'select leave_group($1)',[g.id]);is('Ana part : un autre gère',[U(2),U(3)].includes((await db.query('select group_boss($1) b',[g.id])).rows[0].b),true)
await db.query('delete from auth.users where id=any($1)',[[U(2),U(3)]]);is('vide : supprimé',(await db.query('select count(*)::int n from groups')).rows[0].n,0)
for(let i=0;i<20;i++)await as(1,'select new_group($1)',['Groupe '+i]);is('20 au plus',await as(1,"select new_group('Encore')"),'trop')
console.log(bad?bad+' RATÉS':'TOUT BON')
