// Essai de supabase/016_progression.sql sur une base jetable. À lancer depuis un dossier où @electric-sql/pglite est installé.
import { createRequire } from 'module'; import fs from 'fs'; import { pathToFileURL } from 'url'
const { PGlite } = await import(pathToFileURL(createRequire(process.cwd() + '/').resolve('@electric-sql/pglite')).href)
const db = new PGlite(), sql = f => fs.readFileSync(new URL('../../supabase/' + f, import.meta.url), 'utf8')
await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key, created_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid',true),'')::uuid $$; grant usage on schema auth to anon,authenticated; grant execute on function auth.uid() to anon,authenticated;
alter default privileges in schema public grant all on tables to anon,authenticated; alter default privileges in schema public grant execute on functions to anon,authenticated;`)
for (const f of ['001_collections.sql', '007_amis.sql', '008_groupes.sql', '016_progression.sql', '016_progression.sql']) await db.exec(sql(f))
const U = n => `00000000-0000-4000-8000-00000000000${n}`
for (const n of [1, 2, 3, 4, 5]) await db.query('insert into auth.users values ($1)', [U(n)])
const as = async (n, q, p = []) => {
  await db.query(`select set_config('app.uid',$1,false)`, [n ? U(n) : '']); await db.exec('set role ' + (n ? 'authenticated' : 'anon'))
  try { return Object.values((await db.query(q, p)).rows[0] ?? {})[0] } catch (e) { return 'ERR ' + e.message } finally { await db.exec('reset role') }
}
let bad = 0
const is = (n, got, want) => { const ok = want instanceof RegExp ? want.test(String(JSON.stringify(got))) : JSON.stringify(got) === JSON.stringify(want); if (!ok) bad++; console.log(ok ? 'ok  ' : 'RATE', n, ok ? '' : JSON.stringify(got)) }
const N = ['', 'Ana', 'Bob', 'Cid', 'Dan', 'Eve']
for (const n of [1, 2, 3, 4, 5]) await as(n, 'select save_person($1)', [N[n]])
for (const n of [2, 3, 4]) { await as(1, 'select ask_friend($1)', [N[n]]); await as(n, 'select answer_friend($1,true)', [U(1)]) }
const c = (id, set, more = {}) => [`pokemon:${id}`, { card: { key: `pokemon:${id}`, game: 'pokemon', id, setId: set, setName: 'Nom ' + set, name: id }, qty: 1, price: { value: 5 }, buy: 99, notes: 'secret', ...more }]
const col = (n, l, extra = {}) => db.query('insert into collections(user_id,data) values ($1,$2)', [U(n), { owned: Object.fromEntries(l), wish: {}, budget: 777, ...extra }])
await col(2, [c('a', 's1', { qty: 3, copies: [{ v: 'normal', lang: 'fr', qty: 2, scanned: 1, cond: 'PO' }, { v: 'reverse', lang: 'en', qty: 1 }] }), c('b', 's1'), c('d', 's2', { copies: 'faux' }), ['cassé', { qty: 1 }]])
await col(3, [c('a', 's1')]); await col(4, [c('a', 's1'), c('b', 's1'), c('e', 's1')]); await col(5, [c('a', 's1')])

const f = await as(1, 'select friend_cards($1)', [U(2)]), by = id => f.cards.find(x => x.card?.id === id)
is('les versions arrivent', by('a').copies, [{ v: 'normal', qty: 2, lang: 'fr' }, { v: 'reverse', qty: 1, lang: 'en' }])
is('sans détail ou détail cassé : vide', [by('b').copies, by('d').copies, f.versions], [null, null, true])
is('rien de privé', f, /^(?!.*(99|777|secret|buy|cond|scanned|budget)).*$/)
is('pas ami', await as(5, 'select friend_cards($1)', [U(2)]), null); is('sans compte', await as(0, 'select friend_cards($1)', [U(2)]), /permission denied/)

await as(1, 'select new_group($1,$2)', ['Potes', [U(2), U(3), U(4)]]); const g = (await as(1, 'select my_groups()')).groups[0].id
const sets = async n => { const r = await as(n, 'select group_sets($1)', [g]); return Array.isArray(r) ? r.map(x => `${N[+x.who.slice(-1)]} ${x.game} ${x.set} ${x.name} ${x.n}`).sort() : r }
is('invités pas encore comptés', await sets(1), [])
for (const n of [2, 3, 4]) await as(n, 'select answer_group($1,true)', [g])
is('les nombres par extension', await sets(1), ['Bob pokemon s1 Nom s1 2', 'Bob pokemon s2 Nom s2 1', 'Cid pokemon s1 Nom s1 1', 'Dan pokemon s1 Nom s1 3'])
is('sans moi', (await sets(2)).some(x => x.startsWith('Bob')), false)
await as(4, 'select save_person(null,null,false)'); is('Dan cache ses cartes : pas classé', (await sets(1)).some(x => x.startsWith('Dan')), false)
await as(3, 'select remove_friend($1,true)', [U(2)]); is('bloqué : pas vu', (await sets(2)).some(x => x.startsWith('Cid')), false)
is('hors du groupe', await as(5, 'select group_sets($1)', [g]), null); is('sans compte', await as(0, 'select group_sets($1)', [g]), /permission denied/)
console.log(bad ? bad + ' RATÉS' : 'TOUT BON')
