// Essai de supabase/010_messages.sql sur une base jetable. À lancer depuis un dossier où @electric-sql/pglite est installé.
import { createRequire } from 'module'; import fs from 'fs'; import { pathToFileURL } from 'url'
const { PGlite } = await import(pathToFileURL(createRequire(process.cwd() + '/').resolve('@electric-sql/pglite')).href)
const db = new PGlite(), sql = f => fs.readFileSync(new URL('../../supabase/' + f, import.meta.url), 'utf8')
await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key, created_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid',true),'')::uuid $$; grant usage on schema auth to anon,authenticated; grant execute on function auth.uid() to anon,authenticated;
create schema realtime; create table realtime.messages(id serial, topic text, extension text, payload jsonb, event text); create table realtime.out(n serial, topic text, event text, payload jsonb);
create function realtime.topic() returns text language sql stable as $$ select current_setting('app.topic',true) $$;
create function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language sql as $$ insert into realtime.out(topic,event,payload) values (topic,event,payload) $$;
alter default privileges in schema public grant all on tables to anon,authenticated; alter default privileges in schema public grant execute on functions to anon,authenticated;`)
for (const f of ['001_collections.sql', '006_scans.sql', '007_amis.sql', '008_groupes.sql', '009_parrainage.sql', '010_messages.sql', '010_messages.sql']) await db.exec(sql(f))
const U = n => `00000000-0000-4000-8000-0000000000${String(n).padStart(2, '0')}`
for (let n = 1; n < 9; n++) await db.query('insert into auth.users values ($1)', [U(n)])
const as = async (n, q, p = []) => {
  await db.query(`select set_config('app.uid',$1,false)`, [n ? U(n) : '']); await db.exec('set role ' + (n ? 'authenticated' : 'anon'))
  try { return Object.values((await db.query(q, p)).rows[0] ?? {})[0] } catch (e) { return 'ERR ' + e.message } finally { await db.exec('reset role') }
}
const root = async (q, p = []) => Object.values((await db.query(q, p)).rows[0] ?? {})[0]
let bad = 0
const is = (n, got, want) => { const ok = want instanceof RegExp ? want.test(String(got)) : JSON.stringify(got) === JSON.stringify(want); if (!ok) bad++; console.log(ok ? 'ok  ' : 'RATE', n, ok ? '' : JSON.stringify(got)) }
for (let n = 1; n < 9; n++) await as(n, 'select save_person($1)', ['Per' + n])
const pals = async (a, b) => { await as(a, 'select ask_friend($1)', ['Per' + b]); await as(b, 'select answer_friend($1,true)', [U(a)]) }
await pals(1, 2); await pals(1, 3)
const say = (n, to, body, g = false, kind = 'text', data = null) => as(n, 'select send_message($1,$2,$3,$4,$5)', [U(to).length && typeof to === 'number' ? U(to) : to, g, body, kind, data])
const page = (n, to, g = false, before = null) => as(n, 'select chat_page($1,$2,$3)', [typeof to === 'number' ? U(to) : to, g, before]), chats = n => as(n, 'select my_chats()')

const m1 = await say(1, 2, ' Salut ! '); is('message envoyé, espaces retirés', [m1.body, m1.mine, m1.kind], ['Salut !', true, 'text'])
is('prévenu sur son canal, sans le texte', await root('select jsonb_build_array(topic, event, payload) from realtime.out order by n desc limit 1'), ['moi:' + U(2), 'message', { room: U(1) }])
is('pas ami : fermé', await say(2, 3, 'coucou'), 'ferme'); is('pas ami : illisible', await page(2, 3), null); is('à soi : fermé', await say(1, 1, 'moi'), 'ferme')
is('un non lu', (await chats(2)).map(c => [c.room, c.new, c.last.body]), [[U(1), 1, 'Salut !']]); is('rien à lire pour moi', (await chats(1))[0].new, 0)
const p2 = await page(2, 1); is('Per2 le lit', p2.list.map(m => [m.body, m.mine]), [['Salut !', false]]); is('lu : plus de pastille', (await chats(2))[0].new, 0)
is('« vu » chez l’expéditeur', (await page(1, 2)).seen, m1.id)
is('vide', await say(1, 2, '   '), 'vide'); is('trop long', await say(1, 2, 'a'.repeat(1001)), 'vide'); is('carte sans carte', await say(1, 2, '', false, 'card'), 'vide'); is('type inconnu', await say(1, 2, 'x', false, 'virus'), 'vide')
is('carte', (await say(1, 2, '', false, 'card', { name: 'Pikachu' })).data, { name: 'Pikachu' }); is('carte trop lourde', await say(1, 2, '', false, 'card', { a: 'x'.repeat(3100) }), 'vide')
is('table fermée', await as(1, 'select count(*) from messages'), /ERR/); is('outils fermés', [await as(1, 'select ping_user($1,$2,$3)', [U(2), 'call', {}]), await as(1, 'select can_chat($1,$2,false)', [U(1), U(2)])].map(x => /ERR/.test(x)), [true, true])
is('sans compte', await as(0, 'select my_chats()'), /ERR/)

is('réaction', await as(2, 'select like_message($1,$2)', [m1.id, 'feu']), true); is('vue des deux côtés', [(await page(1, 2)).list[0].likes, (await page(2, 1)).list[0].likes], [[{ f: 'feu', mine: false }], [{ f: 'feu', mine: true }]])
is('réaction d’un inconnu', await as(3, 'select like_message($1,$2)', [m1.id, 'feu']), false); is('réaction inconnue', await as(2, 'select like_message($1,$2)', [m1.id, 'x']), false)
await as(2, 'select like_message($1,null)', [m1.id]); is('réaction retirée', (await page(1, 2)).list[0].likes, [])
is('signaler', await as(2, 'select report_message($1)', [m1.id]), true); is('signaler le sien', await as(1, 'select report_message($1)', [m1.id]), false); is('un inconnu ne signale pas', await as(3, 'select report_message($1)', [m1.id]), false)
is('effacer celui d’un autre', await as(2, 'select delete_message($1)', [m1.id]), false); is('effacer le mien', await as(1, 'select delete_message($1)', [m1.id]), true); is('copie gardée du signalement', await root('select body from message_reports'), 'Salut !')

// Groupe
await as(1, 'select new_group($1,$2)', ['Ligue', [U(2), U(3)]]); const G = (await as(1, 'select my_groups()')).groups[0].id
is('invité, pas encore membre', await say(2, G, 'coucou', true), 'ferme'); await as(2, 'select answer_group($1,true)', [G]); await as(3, 'select answer_group($1,true)', [G])
await db.exec('delete from realtime.out'); is('message au groupe', (await say(2, G, 'Qui échange ?', true)).body, 'Qui échange ?'); is('les deux autres prévenus', await root('select count(*)::int from realtime.out'), 2)
is('Per3 (pas ami de Per2) le lit', (await page(3, G, true)).list.map(m => m.body), ['Qui échange ?']); is('Per4 non', await page(4, G, true), null)
await as(3, 'select remove_friend($1,true)', [U(2)]); is('bloqué : ses messages ne se voient plus', (await page(3, G, true)).list, []); is('… ni dans la liste', (await chats(3)).filter(c => c.group), [])

// Appels
await db.exec('delete from realtime.out'); is('sonner un ami', await as(1, 'select call_signal($1,$2)', [U(2), { t: 'ring', from: U(5), sdp: 'x' }]), 'ok')
is('l’appelant est le vrai', await root(`select payload->>'from' from realtime.out`), U(1)); is('sonner un inconnu', await as(1, 'select call_signal($1,$2)', [U(4), { t: 'ring' }]), 'ferme'); is('signal inconnu', await as(1, 'select call_signal($1,$2)', [U(2), { t: 'x' }]), 'vide')
for (let i = 0; i < 19; i++) await as(1, 'select call_signal($1,$2)', [U(2), { t: 'ring' }]); is('20 appels par heure', await as(1, 'select call_signal($1,$2)', [U(2), { t: 'ring' }]), 'trop'); is('raccrocher marche toujours', await as(1, 'select call_signal($1,$2)', [U(2), { t: 'bye' }]), 'ok')

// Limites, pages, ménage
for (let i = 0; i < 60; i++) { await db.query('insert into messages(sender,receiver,body,created_at) values ($1,$2,$3,now() - interval \'2 hours\')', [U(3), U(1), 'n' + i]) }
const a = await page(1, 3), b2 = await page(1, 3, false, a.list[0].id); is('40 puis le reste, dans l’ordre', [a.list.length, a.list.at(-1).body, b2.list.length, b2.list[0].body], [40, 'n59', 20, 'n0'])
let last; for (let i = 0; i < 31; i++) last = await say(3, 1, 'v' + i); is('30 par minute', last, 'trop')
await db.query(`insert into messages(sender,receiver,body,created_at) values ($1,$2,'vieux',now() - interval '2 years')`, [U(2), U(1)]); await say(2, 1, 'neuf'); is('un an au plus', await root(`select count(*)::int from messages where body='vieux'`), 0)
await db.exec(`select set_config('app.topic','moi:${U(2)}',false); insert into realtime.messages(topic,extension) values ('x','broadcast'); grant usage on schema realtime to authenticated; grant all on realtime.messages to authenticated; alter table realtime.messages enable row level security`)
is('mon canal seulement', [await as(2, 'select count(*)::int from realtime.messages'), await as(1, 'select count(*)::int from realtime.messages')], [1, 0]); is('personne n’y parle directement', await as(2, `insert into realtime.messages(topic,extension) values ('moi:${U(1)}','broadcast')`), /ERR/)
await as(1, 'select remove_friend($1)', [U(2)]); is('plus amis : messages effacés', await root('select count(*)::int from messages where receiver is not null and $1 in (sender,receiver)', [U(2)]), 0); is('… et fermé', await say(1, 2, 'reviens'), 'ferme')
await db.query('delete from auth.users where id=$1', [U(3)]); is('compte supprimé : tout part', await root('select count(*)::int from messages where sender=$1 or receiver=$1', [U(3)]), 0)
console.log(bad ? bad + ' RATE' : 'tout bon'); process.exit(bad ? 1 : 0)
