import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Gate, useGate, useWelcome } from './components/Gate'
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { IBag, IBinder, IBox, ICards, IChart, IHeart, IHome, IList, IPie, IPlus, IReceipt, ISearch, IUser } from './components/Icons'
import { ThemeToggle } from './components/ThemeToggle'
import { Brand } from './components/Brand'
import { snapshot, totals, useCollection } from './lib/store'
import { useAccount } from './lib/sync'
import { t as tr, useAppLang } from './lib/i18n'
import { useMode } from './lib/mode'
import Home from './pages/Home'
import { Toaster } from './components/Toaster'
const Explore = lazy(() => import('./pages/Explore'))
const Sets = lazy(() => import('./pages/Sets'))
const SetPage = lazy(() => import('./pages/SetPage'))
const CardPage = lazy(() => import('./pages/CardPage'))
const Add = lazy(() => import('./pages/Add'))
const Account = lazy(() => import('./pages/Account'))
const Invest = lazy(() => import('./pages/Invest'))
const Positions = lazy(() => import('./pages/Positions'))
const SealedPage = lazy(() => import('./pages/SealedPage'))
const Journal = lazy(() => import('./pages/Journal'))
const Wishes = lazy(() => import('./pages/Wishes'))
const Stats = lazy(() => import('./pages/Stats'))
const Landing = lazy(() => import('./pages/Landing'))
const Shop = lazy(() => import('./pages/Shop'))
const Collection = lazy(() => import('./pages/Collection'))
const News = lazy(() => import('./pages/News'))

type Tab = { to: string; label: string; short: string; icon: ReactNode; match: (p: string) => boolean }
/** Le menu de l'appli (comme avant les deux espaces). L'investissement a une seule entrée, et ses onglets à lui. */
const MENU: Tab[] = [
  { to: '/', label: 'Ma collection', short: 'Accueil', icon: <IHome />, match: p => p === '/' },
  { to: '/collection', label: 'Toutes mes cartes', short: 'Cartes', icon: <ICards />, match: p => p.startsWith('/collection') || p.startsWith('/carte') },
  { to: '/jeux', label: 'Classeurs', short: 'Classeurs', icon: <IBinder />, match: p => p.startsWith('/jeux') },
  { to: '/envies', label: 'Mes envies', short: 'Envies', icon: <IHeart />, match: p => p.startsWith('/envies') },
  { to: '/stats', label: 'Statistiques', short: 'Stats', icon: <IPie />, match: p => p.startsWith('/stats') },
  { to: '/boutique', label: 'Marché', short: 'Marché', icon: <IBag />, match: p => p.startsWith('/boutique') },
  { to: '/investir', label: 'Investissement', short: 'Investir', icon: <IChart />, match: p => p.startsWith('/investir') },
]
/** Au téléphone, 5 places dans la barre du bas. Envies et Stats s'ouvrent depuis « Toutes mes cartes ». */
const DOCK = ['/', '/collection', '/jeux', '/boutique', '/investir']
const INV_TABS: Tab[] = [
  { to: '/investir', label: 'Portefeuille', short: 'Portefeuille', icon: <IChart />, match: p => p === '/investir' },
  { to: '/investir/positions', label: 'Positions', short: 'Positions', icon: <IList />, match: p => p.startsWith('/investir/positions') },
  { to: '/investir/scelle', label: 'Scellé', short: 'Scellé', icon: <IBox />, match: p => p.startsWith('/investir/scelle') },
  { to: '/investir/journal', label: 'Achats et ventes', short: 'Journal', icon: <IReceipt />, match: p => p.startsWith('/investir/journal') },
]

/** Les onglets de la partie Investissement, en haut de ses pages. */
function InvestTabs({ path }: { path: string }) {
  return (
    <nav className="inv-tabs" aria-label={tr('Investissement')}>
      {INV_TABS.map(x => <Link key={x.to} to={x.to} className={x.match(path) ? 'on' : ''} aria-current={x.match(path) ? 'page' : undefined}>{x.icon}{tr(x.label)}</Link>)}
    </nav>
  )
}

function Avatar() {
  const acc = useAccount()
  return acc.email
    ? <span className="avatar on">{acc.email[0].toUpperCase()}</span>
    : <span className="avatar"><IUser /></span>
}

const buzz = () => { try { navigator.vibrate?.(6) } catch { /* rien */ } }

/** Ordinateur : la barre de menu qui flotte en haut. Une pastille glisse sous l'onglet ouvert. */
function TopBar({ active }: { active: number }) {
  const acc = useAccount()
  const nav = useRef<HTMLElement>(null)
  const [pill, setPill] = useState<{ x: number; w: number } | null>(null)
  const [hover, setHover] = useState<number | null>(null)
  const [scrolled, setScrolled] = useState(false)
  const at = hover ?? active
  useLayoutEffect(() => {
    const place = () => {
      const el = nav.current?.querySelectorAll<HTMLElement>('a.tb-link')[at]
      setPill(el ? { x: el.offsetLeft, w: el.offsetWidth } : null)
    }
    place()
    // Les polices arrivent après : on remesure quand la barre change de taille
    const ro = new ResizeObserver(place)
    if (nav.current) ro.observe(nav.current)
    document.fonts?.ready.then(place).catch(() => {})
    return () => ro.disconnect()
  }, [at])
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12)
    on(); window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  return (
    <header className={'topbar' + (scrolled ? ' scrolled' : '')}>
      <div className="tb-in">
        <Link to="/" className="tb-brand" aria-label="Cardora"><Brand /></Link>
        <nav className="tb-nav" ref={nav} onMouseLeave={() => setHover(null)}>
          {pill && <span className="tb-pill" style={{ transform: `translateX(${pill.x}px)`, width: pill.w, opacity: hover != null && hover !== active ? .55 : 1 }} />}
          {MENU.map((x, i) => (
            <NavLink key={x.to} to={x.to} className={() => 'tb-link' + (i === active ? ' on' : '')} end={x.to === '/'} onMouseEnter={() => setHover(i)} title={tr(x.label)}>
              {x.icon}<span>{tr(x.short === 'Accueil' ? 'Accueil' : x.short)}</span>
            </NavLink>
          ))}
        </nav>
        <div className="tb-end">
          <Link to="/ajouter" className="tb-search" aria-label={tr('Chercher une carte')} title={tr('Chercher une carte')}><ISearch /></Link>
          <NavLink to="/ajouter" className={({ isActive }) => 'tb-add' + (isActive ? ' on' : '')}><IPlus /><span>{tr('Ajouter')}</span></NavLink>
          <ThemeToggle />
          <NavLink to="/compte" className="tb-me" aria-label={acc.email ?? tr('Se connecter')} title={acc.email ?? tr('Se connecter')}><Avatar /></NavLink>
        </div>
      </div>
    </header>
  )
}

export default function App() {
  const { pathname, search } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  const col = useCollection()
  const value = totals(col).total
  // Retient d'où l'on vient (collection ou investissement) : la page d'une carte s'adapte
  useMode(pathname, search)
  // Une photo de la valeur par jour, pour la courbe de la page Investir
  useEffect(() => { const id = window.setTimeout(snapshot, 1500); return () => window.clearTimeout(id) }, [value])
  // Les prix de toutes les cartes, remis à jour une fois par jour
  useEffect(() => { const id = window.setTimeout(() => { import('./lib/refresh').then(m => m.refreshPrices()).catch(() => {}) }, 4000); return () => window.clearTimeout(id) }, [])
  const active = MENU.findIndex(x => x.match(pathname))
  const dock = MENU.filter(x => DOCK.includes(x.to))
  const dockOn = dock.findIndex(x => x.match(pathname))
  const appLang = useAppLang()

  const gate = useGate(pathname)
  const welcome = useWelcome(pathname)
  if (gate.show) return <Gate onPass={gate.pass} />

  if (welcome.show) return <Suspense fallback={null}><Landing key={appLang} onPass={welcome.pass} /></Suspense>

  return (
    <div className="shell">
      <TopBar active={active} />

      <main className="main">
        <header className="mob-head">
          <Link to="/" aria-label="Cardora"><Brand /></Link>
          <span className="grow" />
          <Link to="/ajouter" className="tb-search" aria-label={tr('Chercher une carte')}><ISearch /></Link>
          <ThemeToggle />
          <Link to="/compte" aria-label={tr('Mon compte')}><Avatar /></Link>
        </header>
        {pathname.startsWith('/investir') && <InvestTabs path={pathname} />}
        <Toaster />
        <div key={pathname.split('/').slice(0, 2).join('/')} className="page-in">
        <Suspense key={appLang} fallback={<div className="stack" style={{ gap: 16 }}><div className="skel" style={{ height: 60 }} /><div className="skel" style={{ height: 320 }} /></div>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/jeux" element={<Explore />} />
          <Route path="/jeux/:game" element={<Sets />} />
          <Route path="/jeux/:game/:setId" element={<SetPage />} />
          <Route path="/carte/:game/:setId/:id" element={<CardPage />} />
          <Route path="/ajouter" element={<Add />} />
          <Route path="/collection" element={<Collection />} />
          <Route path="/investir" element={<Invest />} />
          <Route path="/investir/positions" element={<Positions />} />
          <Route path="/investir/scelle" element={<SealedPage />} />
          <Route path="/investir/journal" element={<Journal />} />
          <Route path="/envies" element={<Wishes />} />
          <Route path="/stats" element={<Stats />} />
          <Route path="/boutique" element={<Shop />} />
          <Route path="/compte" element={<Account />} />
          <Route path="/nouveautes" element={<News />} />
          <Route path="*" element={<Home />} />
        </Routes>
        </Suspense>
        </div>
      </main>

      <nav className="dock" aria-label="Menu">
        <div className="dock-bar">
          <span className="dock-pill" style={{ transform: `translateX(${Math.max(0, dockOn) * 100}%)`, opacity: dockOn < 0 ? 0 : 1 }} />
          {dock.map((x, i) => (
            <Link key={x.to} to={x.to} onClick={() => buzz()} className={'tab' + (i === dockOn ? ' on' : '')} aria-current={i === dockOn ? 'page' : undefined}>{x.icon}{tr(x.short)}</Link>
          ))}
        </div>
        <NavLink to="/ajouter" className={({ isActive }) => 'fab' + (isActive ? ' on' : '')} aria-label={tr('Ajouter une carte')}><IPlus /></NavLink>
      </nav>
    </div>
  )
}
