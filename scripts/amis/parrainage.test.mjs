// Essai de supabase/009_parrainage.sql sur une base jetable. À lancer depuis un dossier où @electric-sql/pglite est installé.
import { createRequire } from 'module'; import fs from 'fs'; import { pathToFileURL } from 'url'
const { PGlite } = await import(pathToFileURL(createRequire(process.cwd() + '/').resolve('@electric-sql/pglite')).href)
const db = new PGlite(), sql = f => fs.readFileSync(new URL('../../supabase/' + f, import.meta.url), 'utf8')
await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key, created_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid',true),'')::uuid $$; grant usage on schema auth to anon,authenticated; grant execute on function auth.uid() to anon,authenticated;
alter default privileges in schema public grant all on tables to anon,authenticated; alter default privileges in schema public grant execute on functions to anon,authenticated;`)
for (const f of ['001_collections.sql', '006_scans.sql', '007_amis.sql', '008_groupes.sql', '009_parrainage.sql', '009_parrainage.sql']) await db.exec(sql(f))
const U = n => `00000000-0000-4000-8000-0000000000${String(n).padStart(2, '0')}`, N = n => 'Per' + n
for (let n = 1; n < 40; n++) await db.query(`insert into auth.users values ($1, now() - ($2 || ' days')::interval)`, [U(n), n < 3 ? '90' : '1'])
const as = async (n, q, p = []) => {
  await db.query(`select set_config('app.uid',$1,false)`, [n ? U(n) : '']); await db.exec('set role ' + (n ? 'authenticated' : 'anon'))
  try { return Object.values((await db.query(q, p)).rows[0] ?? {})[0] } catch (e) { return 'ERR ' + e.message } finally { await db.exec('reset role') }
}
const root = async (q, p = []) => Object.values((await db.query(q, p)).rows[0] ?? {})[0]
let bad = 0
const is = (n, got, want) => { const ok = want instanceof RegExp ? want.test(String(got)) : JSON.stringify(got) === JSON.stringify(want); if (!ok) bad++; console.log(ok ? 'ok  ' : 'RATE', n, ok ? '' : JSON.stringify(got)) }
for (let n = 1; n < 40; n++) await as(n, 'select save_person($1)', [N(n)])
const code = n => root('select code from people where user_id=$1', [U(n)]), bonus = n => as(n, 'select my_bonus()')

// Parrainage
is('nouveau compte : demande envoyée', await as(3, 'select claim_invite($1)', [await code(1)]), 'envoye')
is('pas de cadeau avant d’être amis', (await bonus(1)).n, 0); is('un ami attend', (await bonus(1)).wait, 1)
await as(1, 'select answer_friend($1,true)', [U(3)])
is('parrain : 50', await bonus(1), { n: 50, mine: null, wait: 0, friends: 1 }); is('filleul : 50', await bonus(3), { n: 50, mine: 'done', wait: 0, friends: 0 })
await as(3, 'select remove_friend($1)', [U(1)]); await as(3, 'select claim_invite($1)', [await code(1)]); await as(1, 'select answer_friend($1,true)', [U(3)])
is('pas deux fois', (await bonus(1)).n, 50)
await as(3, 'select claim_invite($1)', [await code(4)]); await as(4, 'select answer_friend($1,true)', [U(3)]); is('un seul parrain', (await bonus(4)).n, 0)
is('vieux compte : ami mais pas filleul', await as(2, 'select claim_invite($1)', [await code(1)]), 'envoye'); await as(1, 'select answer_friend($1,true)', [U(2)]); is('… sans cadeau', [(await bonus(2)).n, (await bonus(1)).n], [0, 50])
is('soi-même', await as(5, 'select claim_invite($1)', [await code(5)]), 'moi'); is('lien inconnu', await as(5, 'select claim_invite($1)', [U(9)]), 'introuvable')
await as(5, 'select claim_invite($1)', [await code(6)]); is('refus', await as(6, 'select answer_friend($1,false)', [U(5)]) , ''); is('refusé : rien', (await bonus(5)).n, 0)
await as(6, 'select claim_invite($1)', [await code(5)]); is('pas de parrainage croisé', await root('select count(*)::int from referrals where invited=$1', [U(6)]), 0)
await as(7, 'select ask_friend($1)', [N(8)]); is('demande déjà reçue : amis tout de suite', await as(8, 'select claim_invite($1)', [await code(7)]), 'amis'); is('… et cadeau', [(await bonus(7)).n, (await bonus(8)).n], [50, 50])
for (let n = 10; n < 22; n++) { await as(n, 'select claim_invite($1)', [await code(1)]); await as(1, 'select answer_friend($1,true)', [U(n)]) }
is('parrain : 10 cadeaux au plus', [(await bonus(1)).n, (await bonus(1)).friends], [500, 13]); is('le 12e filleul a le sien', (await bonus(21)).n, 50)

// Scans
const take = n => root('select take_scan($1,3)', [U(n)])
is('3 du jour puis bonus', [await take(3), await take(3), await take(3), await take(3), await take(3)], [52, 51, 50, 49, 48])
await db.query('select give_back_scan($1)', [U(3)]); is('scan rendu', await take(3), 48)
is('sans bonus : limite', [await take(30), await take(30), await take(30), await take(30)], [2, 1, 0, null])
is('compteur fermé au public', await as(3, 'select take_scan($1,30)', [U(3)]), /ERR permission/)

// Groupes par lien
await as(1, "select new_group('Le club')"); const g = await root('select id from groups limit 1'), link = await as(1, 'select group_link($1)', [g])
is('lien pour un membre', link, /^[0-9a-f-]{36}$/); is('pas pour les autres', await as(30, 'select group_link($1)', [g]), null)
is('image', await as(1, 'select group_pic($1,$2)', [g, 'https://assets.tcgdex.net/a/high.webp']), true); is('image refusée', await as(1, 'select group_pic($1,$2)', [g, 'javascript:1']), false)
is('image : seulement celui qui gère', await as(30, 'select group_pic($1,$2)', [g, '']), false)
is('aperçu sans les noms', await as(30, 'select group_peek($1)', [link]), { n: 1, id: g, in: false, pic: 'https://assets.tcgdex.net/a/high.webp', name: 'Le club' })
is('rejoindre', await as(30, 'select join_group($1)', [link]), 'ok'); is('deux fois', await as(30, 'select join_group($1)', [link]), 'ok'); is('membre', (await as(30, 'select my_groups()')).groups[0].members.length, 2)
is('images de mes groupes', Object.keys(await as(30, 'select my_group_pics()')), [g])
is('nouveau lien : pas un simple membre', await as(30, 'select group_link($1,true)', [g]), null)
await as(1, 'select edit_group($1,null,$2)', [g, U(30)]); is('retiré : ancien lien mort', await as(30, 'select join_group($1)', [link]), 'introuvable')
const l2 = await as(1, 'select group_link($1)', [g]); is('le lien a changé', l2 !== link, true)
await as(31, 'select join_group($1)', [l2]); await as(31, 'select leave_group($1)', [g]); is('partir seul ne change pas le lien', await as(1, 'select group_link($1)', [g]), l2)
await as(1, 'select remove_friend($1,true)', [U(10)]); is('bloqué par celui qui gère', [await as(10, 'select join_group($1)', [l2]), await as(10, 'select group_peek($1)', [l2])], ['introuvable', null])
await db.query(`insert into group_members select $1, id, 'ok' from auth.users where id not in ($2,$3,$4) limit 29`, [g, U(1), U(10), U(39)]); is('30 au plus', await as(39, 'select join_group($1)', [l2]), 'plein')
is('supprimer le groupe', await as(1, 'select edit_group($1,null,null,true)', [g]), true)

// Fermé au public
for (const q of ['my_bonus()', `claim_invite('${U(1)}')`, `group_peek('${U(1)}')`, `join_group('${U(1)}')`, 'my_group_pics()']) is('sans compte : ' + q.split('(')[0], await as(0, 'select ' + q), /ERR permission/)
for (const t of ['referrals', 'scan_bonus']) is('table fermée : ' + t, await as(3, 'select * from ' + t), /ERR permission/)
await db.query('delete from auth.users where id=$1', [U(3)]); is('compte supprimé : tout part', await root('select count(*)::int from referrals where invited=$1', [U(3)]), 0)
console.log(bad ? bad + ' ratés' : 'tout est bon'); process.exit(bad ? 1 : 0)
