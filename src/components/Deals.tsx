import { useEffect, useRef, useState, type DragEvent } from 'react'
import { Link } from 'react-router-dom'
import { t as tr } from '../lib/i18n'
import { adLinks, type Deal, type Verdict } from '../lib/deals'
import { judgeDeals, scanPhoto } from '../lib/identify'
import { fmt, toEur, type Wish } from '../lib/store'
import type { ScanReply } from '../lib/scanTypes'
import { CardFace } from './CardFace'

const WORD: Record<Verdict, string> = { super: 'Bonne affaire', bon: 'Bon prix', normal: 'Au prix du marché', cher: 'Trop cher', louche: 'Méfie-toi', inconnu: 'À vérifier' }
type Found = { list: Deal[]; left: number }
/** La dernière liste reste là quand on ouvre une carte et qu'on revient. */
let kept: Found | null = null

/** Marché : l'IA lit une capture d'annonces (Leboncoin, Vinted, eBay…) et range la liste, la meilleure affaire en premier. */
export function Deals({ wishes }: { wishes: Wish[] }) {
  const [q, setQ] = useState('')
  const [max, setMax] = useState('')
  const [found, setFound] = useState<Found | null>(kept)
  const [step, setStep] = useState<'read' | 'price' | null>(null)
  const [err, setErr] = useState<ScanReply['error'] | null>(null)
  const [over, setOver] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const run = async (f: Blob | null | undefined) => {
    if (!f || step) return
    setErr(null); setStep('read')
    const r = await scanPhoto(f, 'deals')
    if (!r.deals?.length) { setStep(null); setErr(r.error ?? 'unreadable'); return }
    setStep('price')
    const list = await judgeDeals(r.deals).catch(() => [])
    kept = { list, left: r.left }
    setFound(kept); setStep(null)
  }
  // Coller une capture (Cmd+V) marche partout sur la page, sauf dans un champ
  const go = useRef(run); go.current = run
  useEffect(() => {
    const paste = (e: ClipboardEvent) => { const f = [...(e.clipboardData?.files ?? [])].find(x => x.type.startsWith('image/')); if (f) { e.preventDefault(); void go.current(f) } }
    window.addEventListener('paste', paste)
    return () => window.removeEventListener('paste', paste)
  }, [])
  const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); void run([...e.dataTransfer.files].find(x => x.type.startsWith('image/'))) }
  const cap = Number(max.replace(',', '.')) || null
  const text = { login: tr('Il faut un compte pour utiliser l’IA : c’est gratuit.'), limit: tr('Tu as utilisé toutes tes lectures du jour. Reviens demain.'), unreadable: tr('Je n’ai trouvé aucune annonce avec un prix sur cette image. Prends la page de résultats, avec les titres et les prix visibles.'), source: tr('L’IA ne répond pas pour l’instant. Réessaie dans une minute.'), missing: tr('L’IA n’est pas encore branchée.') }
  const good = found?.list.filter(d => d.verdict === 'super' || d.verdict === 'bon').length ?? 0

  return (
    <section className="dl" aria-labelledby="dl-t">
      <div className="dl-h">
        <h2 id="dl-t">{tr('Repère les bonnes affaires')}</h2>
        <p>{tr('Ouvre une recherche chez les particuliers, fais une capture d’écran des annonces et donne-la à Cardora : l’IA lit chaque prix et le compare au marché.')}</p>
      </div>
      <div className="dl-two">
        <div className="dl-s">
          <h3>{tr('Cherche les annonces')}</h3>
          <div className="dl-f">
            <input className="field" value={q} onChange={e => setQ(e.target.value)} placeholder={tr('Dracaufeu ex, coffret 151…')} aria-label={tr('Ce que tu cherches')} />
            <input className="field" inputMode="decimal" value={max} onChange={e => setMax(e.target.value)} placeholder={tr('Prix max')} aria-label={tr('Prix maximum en euros')} />
          </div>
          {wishes.length > 0 && !q && (
            <div className="dl-w">
              {wishes.slice(0, 5).map(w => <button key={w.card.key} type="button" onClick={() => { setQ(`${w.card.name} ${w.card.number}`); const m = w.target ?? toEur(w.price); setMax(m ? String(Math.round(m)) : '') }} title={w.card.name}><CardFace card={w.card} /><span className="ellipsis">{w.card.name}</span></button>)}
            </div>
          )}
          <div className="dl-l">
            {adLinks(q || tr('carte pokemon'), cap).map(l => <a key={l.name} className="btn sm" href={l.url} target="_blank" rel="noreferrer">{l.name}</a>)}
          </div>
        </div>
        <button type="button" className={'dl-d' + (over ? ' over' : '') + (step ? ' busy' : '')} onClick={() => file.current?.click()} disabled={!!step}
          onDragOver={e => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={drop}>
          <span className="dl-ads" aria-hidden><i /><i /><i /></span>
          <b aria-live="polite">{step === 'read' ? tr('Je lis les annonces…') : step === 'price' ? tr('Je compare avec le marché…') : tr('Donne-moi ta capture d’écran')}</b>
          <span>{step ? tr('Ça prend quelques secondes.') : tr('Touche ici, glisse l’image ou colle-la.')}</span>
        </button>
        <input ref={file} type="file" accept="image/*" hidden onChange={e => { void run(e.target.files?.[0]); e.target.value = '' }} />
      </div>
      {err && <div className="dl-err" role="alert"><p>{text[err]}</p>{err === 'login' && <Link to="/compte" className="btn sm primary">{tr('Créer mon compte')}</Link>}</div>}
      {found && (
        <div className="stack" style={{ gap: 10 }}>
          <div className="sec-h"><h3>{tr(found.list.length > 1 ? '{n} annonces lues' : '{n} annonce lue', { n: found.list.length })}{good > 0 && <span className="up">{', '}{tr(good > 1 ? '{n} intéressantes' : '{n} intéressante', { n: good })}</span>}</h3><button type="button" className="link small" onClick={() => { kept = null; setFound(null) }}>{tr('Effacer')}</button></div>
          <ol className="dl-list">
            {found.list.map((d, i) => {
              const c = d.card
              const why = d.ad.lot ? tr('Lot : impossible de comparer juste avec une seule carte.')
                : d.ad.graded ? tr('Carte gradée {g} : compare avec les ventes gradées sur sa fiche.', { g: d.ad.graded })
                : d.verdict === 'louche' ? tr('Beaucoup trop bas pour être normal : demande des photos avant de payer.')
                : c && !d.sure ? tr('C’est peut-être cette carte : vérifie son numéro avant de comparer.')
                : d.market == null ? tr('Pas reconnue, ou pas de prix connu.')
                : d.price?.k && (d.verdict === 'super' || d.verdict === 'bon') ? tr('Carte ancienne : ce prix bas peut venir d’une carte usée. Demande des photos.')
                : null
              return (
                <li key={i} className={'dl-i ' + d.verdict}>
                  <span className="dl-p">{c ? <CardFace card={c} /> : d.image ? <img src={d.image} alt="" loading="lazy" /> : <i aria-hidden>?</i>}</span>
                  <span className="dl-n">
                    <b>{d.ad.title}</b>
                    {c ? <Link to={`/carte/${c.game}/${encodeURIComponent(c.setId)}/${encodeURIComponent(c.id)}`} className="link">{c.name}, {c.setName ?? c.setId.toUpperCase()}{c.number && `, n° ${c.number}`}</Link> : d.label && <small>{d.label}</small>}
                    {d.ad.condition && <small>{tr('État annoncé : {e}', { e: d.ad.condition })}</small>}
                    {why && <small>{why}</small>}
                  </span>
                  <span className="dl-m"><strong className="num">{fmt(d.ad.price)}</strong>{d.market != null && <small>{tr('marché {v}', { v: fmt(d.market) })}</small>}</span>
                  <span className={'dl-v ' + d.verdict}>{tr(WORD[d.verdict])}{d.off != null && Math.abs(d.off) >= 3 && <small>{d.off > 0 ? '+' : '−'}{Math.abs(d.off)} %</small>}</span>
                </li>
              )
            })}
          </ol>
          <p className="muted tiny">{tr('Le marché est le prix d’une carte en bon état, toutes langues, sans les frais de port. Il te reste {n} lectures aujourd’hui.', { n: found.left })}</p>
        </div>
      )}
    </section>
  )
}
