import { isSport } from '../lib/sport'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { t as tr } from '../lib/i18n'
import { mainCards, planSet, spares } from '../lib/coach'
import { fillPrices, loadSet, type SetData } from '../lib/games'
import { askAdvice } from '../lib/identify'
import { fmt, ownedInSet, toEur, toggleWish, unitValue, type State } from '../lib/store'
import { toast } from '../lib/toast'
import type { Price } from '../lib/types'
import { CardFace } from './CardFace'

const url = (c: { game: string; setId: string; id: string }) => `/carte/${c.game}/${encodeURIComponent(c.setId)}/${encodeURIComponent(c.id)}`

/** Ton plan : avec tel budget, jusqu'où tu peux aller dans un classeur, carte par carte. Et une question à l'IA sur ta collection. */
export function Coach({ s }: { s: State }) {
  // Les classeurs pas finis, le plus avancé d'abord ; foot et F1 n'ont pas de prix
  const sets = useMemo(() => s.followed.filter(f => !isSport(f.game) && f.total).map(f => ({ f, n: ownedInSet(s, f.game, f.setId).length }))
    .filter(x => x.n < x.f.total).sort((a, b) => b.n / b.f.total - a.n / a.f.total).slice(0, 6), [s])
  const [at, setAt] = useState(0)
  const [budget, setBudget] = useState(20)
  const [data, setData] = useState<Record<string, { d: SetData; prices: Record<string, Price>; busy: boolean }>>({})
  const [err, setErr] = useState(false)
  const cur = sets[Math.min(at, sets.length - 1)]
  if (!cur) return null
  const key = `${cur.f.game}:${cur.f.setId}`
  const got = data[key]
  const have = new Set(ownedInSet(s, cur.f.game, cur.f.setId).map(o => o.card.key))
  // Le classeur compte ses cartes numérotées : les secrètes, hors du total, ne sont pas dans le plan
  const main = got ? mainCards(got.d.cards, cur.f.total) : []
  const plan = got ? planSet(main, got.prices, have, cur.f.total, budget) : null
  const extra = spares(Object.values(s.owned))
  const pct = Math.min(100, (cur.n / cur.f.total) * 100)

  const load = async (k = key, f = cur.f) => {
    if (data[k]) return
    setErr(false)
    try {
      const d = await loadSet(f.game, f.setId)
      const put = (prices: Record<string, Price>, busy: boolean) => setData(x => ({ ...x, [k]: { d, prices, busy } }))
      const acc = { ...d.prices }
      put({ ...acc }, f.game === 'pokemon')
      if (f.game === 'pokemon') { await fillPrices(d.cards, acc, p => put(p, true)); put({ ...acc }, false) }
    } catch { setErr(true) }
  }
  const choose = (i: number) => { setAt(i); if (got) void load(`${sets[i].f.game}:${sets[i].f.setId}`, sets[i].f) }
  const wish = () => {
    const todo = (plan?.buy ?? []).filter(x => !s.wish?.[x.card.key]).slice(0, 40)
    for (const x of todo) toggleWish(x.card, got!.prices[x.card.key] ?? null)
    toast(todo.length ? tr(todo.length > 1 ? '{n} cartes ajoutées à tes envies' : '{n} carte ajoutée à tes envies', { n: todo.length }) : tr('Elles sont déjà dans tes envies'))
  }
  /** Ce que l'IA voit : des chiffres et des noms de cartes, jamais d'e-mail ni de nom. */
  const facts = () => {
    const owned = Object.values(s.owned)
    const eur = (v: number | null) => (v == null ? 'prix inconnu' : `${Math.round(v * 100) / 100} €`)
    return [
      `Cartes : ${owned.reduce((n, o) => n + o.qty, 0)}, valeur ${eur(owned.reduce((n, o) => n + (unitValue(o) ?? 0) * o.qty, 0))}.`,
      `Classeurs : ${s.followed.slice(0, 15).map(f => `${f.name} (${f.game}) ${ownedInSet(s, f.game, f.setId).length}/${f.total || '?'}`).join(' ; ')}.`,
      `Cartes les plus chères : ${[...owned].sort((a, b) => (unitValue(b) ?? 0) - (unitValue(a) ?? 0)).slice(0, 10).map(o => `${o.card.name} ${eur(unitValue(o))}`).join(' ; ')}.`,
      `Envies : ${Object.values(s.wish ?? {}).slice(0, 15).map(w => `${w.card.name} ${eur(toEur(w.price))}${w.target ? `, cible ${w.target} €` : ''}`).join(' ; ') || 'aucune'}.`,
      `Doubles à vendre : ${extra.n} cartes, ${eur(extra.eur)}${extra.list.length ? ` (${extra.list.slice(0, 6).map(x => `${x.o.card.name} x${x.n} ${eur(x.eur)}`).join(' ; ')})` : ''}.`,
      `Budget choisi : ${budget} €. ${plan ? `Avec ça, ${cur.f.name} passe de ${Math.floor(plan.from)} % à ${Math.floor(plan.to)} % en achetant ${plan.buy.length} cartes (${plan.buy.slice(-8).map(x => `${x.card.name} ${eur(x.eur)}`).join(' ; ')}). Finir le reste coûterait ${eur(plan.rest)}.` : ''}`,
    ].join('\n')
  }

  return (
    <section className="co" aria-labelledby="co-t">
      <div className="sec-h"><h2 id="co-t">{tr('Avance dans tes classeurs')}</h2></div>
      <div className="co-g">
        <div className="co-l">
          {sets.length > 1 && <div className="co-s" role="group" aria-label={tr('Choisir un classeur')}>{sets.map((x, i) => <button key={x.f.game + x.f.setId} type="button" className="chip-btn" aria-pressed={x === cur} onClick={() => choose(i)}>{x.f.name}</button>)}</div>}
          <label className="co-b"><span>{tr('Mon budget')}</span><b className="num">{fmt(budget)}</b>
            <input type="range" min={5} max={200} step={5} value={budget} onChange={e => setBudget(Number(e.target.value))} onPointerDown={() => void load()} onKeyDown={() => void load()} style={{ '--p': `${((budget - 5) / 195) * 100}%` } as React.CSSProperties} />
          </label>
          <div className="co-bar" role="img" aria-label={plan ? tr('De {a} % à {b} %', { a: Math.floor(plan.from), b: Math.floor(plan.to) }) : `${Math.floor(pct)} %`}>
            <i style={{ width: (plan?.to ?? pct) + '%' }} className="next" /><i style={{ width: pct + '%' }} />
          </div>
          {!got && !err && <><p>{tr('{s} est à {p} %. Bouge le budget pour voir jusqu’où tu peux aller.', { s: cur.f.name, p: Math.floor(pct) })}</p><button type="button" className="btn primary" onClick={() => void load()}>{tr('Voir mon plan')}</button></>}
          {err && <p className="down">{tr('Impossible de charger les prix de ce classeur. Réessaie dans un instant.')}</p>}
          {plan && (
            <>
              <p className="co-r">{plan.buy.length
                ? <>{tr('Pour {v}, tu ajoutes', { v: fmt(plan.spent) })} <b>{tr(plan.buy.length > 1 ? '{n} cartes' : '{n} carte', { n: plan.buy.length })}</b> {tr('et tu passes de')} <b>{Math.floor(plan.from)} %</b> {tr('à')} <b>{Math.floor(plan.to)} %</b>.</>
                : tr('Aucune carte manquante ne tient dans ce budget. Monte-le un peu.')}{got.busy && <span className="muted"> {tr('Je cherche encore des prix…')}</span>}</p>
              {plan.missing > 0 && plan.buy.length === plan.missing && <p className="muted small">{tr('Ça finit le classeur, sans les cartes secrètes.')}</p>}
              {plan.rest > 0 && <p className="muted small">{tr('Pour finir le classeur après ça : {v}.', { v: fmt(plan.rest) })}{plan.unpriced > 0 && !got.busy && ' ' + tr(plan.unpriced > 1 ? '{n} cartes n’ont pas de prix connu.' : '{n} carte n’a pas de prix connu.', { n: plan.unpriced })}</p>}
              {plan.buy.length > 0 && <button type="button" className="btn" onClick={wish}>{tr('Mettre ces cartes dans mes envies')}</button>}
            </>
          )}
          {extra.eur >= 1 && <p className="co-x"><Link to="/collection?voir=Doubles" className="link">{tr(extra.n > 1 ? 'Tes {n} doubles' : 'Ton double', { n: extra.n })}</Link> {tr(extra.n > 1 ? 'valent {v} : les vendre paierait une partie du plan.' : 'vaut {v} : le vendre paierait une partie du plan.', { v: fmt(extra.eur) })}</p>}
        </div>
        <div className="co-c">
          {plan && plan.buy.length > 0
            ? [...plan.buy].reverse().slice(0, 12).map(x => <Link key={x.card.key} to={url(x.card)} title={x.card.name} aria-label={`${x.card.name}, ${fmt(x.eur)}`}><CardFace card={x.card} /><small className="num">{fmt(x.eur)}</small></Link>)
            : Array.from({ length: 12 }, (_, i) => <span key={i} className="co-v" />)}
        </div>
      </div>
      <Ask facts={facts} />
    </section>
  )
}

const IDEAS = ['Par où je commence avec mon budget ?', 'Quels doubles vendre en premier ?', 'Quel classeur je peux finir le plus vite ?']
function Ask({ facts }: { facts: () => string }) {
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const [r, setR] = useState<{ q: string; text?: string; err?: string } | null>(null)
  const ask = async (question: string) => {
    if (!question.trim() || busy) return
    setBusy(true); setR(null)
    const a = await askAdvice(question, facts())
    setR({ q: question, text: a.advice, err: a.advice ? undefined : a.error ?? 'source' }); setBusy(false); setQ('')
  }
  return (
    <div className="co-a">
      <form onSubmit={e => { e.preventDefault(); void ask(q) }}>
        <input className="field" value={q} onChange={e => setQ(e.target.value)} maxLength={300} placeholder={tr('Demande un conseil sur ta collection')} aria-label={tr('Ta question')} />
        <button className="btn primary" disabled={busy || !q.trim()}>{busy ? tr('Je réfléchis…') : tr('Demander')}</button>
      </form>
      {!r && !busy && <div className="co-i">{IDEAS.map(x => <button key={x} type="button" className="chip-btn" onClick={() => void ask(tr(x))}>{tr(x)}</button>)}</div>}
      <div aria-live="polite">
        {r?.text && <div className="co-ans"><b>{r.q}</b>{r.text.split(/\n+/).map((p, i) => <p key={i}>{p.replace(/\*\*/g, '')}</p>)}</div>}
        {r?.err && <p className="small">{r.err === 'login' ? <>{tr('Il faut un compte pour utiliser l’IA : c’est gratuit.')} <Link to="/compte" className="link">{tr('Créer mon compte')}</Link></> : r.err === 'limit' ? tr('Tu as utilisé tes 30 lectures du jour. Reviens demain.') : tr('L’IA ne répond pas pour l’instant. Réessaie dans une minute.')}</p>}
      </div>
      <p className="muted tiny">{tr('L’IA (Gemini, de Google) reçoit ta question et les chiffres de ta collection, sans ton nom ni ton e-mail. Elle peut se tromper. Une question compte comme un scan.')}</p>
    </div>
  )
}
