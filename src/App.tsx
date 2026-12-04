import { lazy, Suspense, useEffect, type ReactNode } from 'react'
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { IBag, IBinder, IBox, ICards, IChart, IHeart, IHome, IList, IPie, IPlus, IReceipt, IUser } from './components/Icons'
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

export default function App() {
  const { pathname, search } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  const col = useCollection()
  const acc = useAccount()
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
  const cardsN = Object.values(col.owned).reduce((n, o) => n + o.qty, 0)

  if (pathname === '/decouvrir') return <Suspense fallback={null}><Landing key={appLang} /></Suspense>

  return (
    <div className="shell">
      <aside className="side">
        <Link to="/" aria-label="Cardora"><Brand /></Link>
        <nav className="nav">
          {MENU.map((x, i) => <NavLink key={x.to} to={x.to} className={() => (i === active ? 'on' : '')} end={x.to === '/'}>{x.icon}{tr(x.label)}</NavLink>)}
          <NavLink to="/ajouter" className={({ isActive }) => 'add' + (isActive ? ' on' : '')}><IPlus />{tr('Ajouter une carte')}</NavLink>
        </nav>
        <div className="side-foot">
          {cardsN > 0 && (
            <Link to="/stats" className="wallet">
              <span className="tiny muted">{tr('Ma collection')}</span>
              <span className="num">{cardsN.toLocaleString('fr-FR')} <small className="muted">{tr(cardsN > 1 ? 'cartes' : 'carte')}</small></span>
              <span className="tiny muted">{tr('{n} classeurs suivis', { n: col.followed.length })}</span>
            </Link>
          )}
          <ThemeToggle withLabel />
          <NavLink to="/compte" className={({ isActive }) => 'me' + (isActive ? ' on' : '')}>
            <Avatar />
            <div className="grow">
              <div className="small ellipsis" style={{ fontWeight: 700 }}>{acc.email ?? tr('Se connecter')}</div>
              <div className="tiny muted">{acc.email ? (acc.status === 'error' ? tr('Pas synchronisé') : tr('Synchronisé sur tes appareils')) : tr('Pour retrouver tes cartes partout')}</div>
            </div>
          </NavLink>
        </div>
      </aside>

      <main className="main">
        <header className="mob-head">
          <Link to="/" aria-label="Cardora"><Brand /></Link>
          <span className="grow" />
          <ThemeToggle />
          <Link to="/compte" aria-label={tr('Mon compte')}><Avatar /></Link>
        </header>
        {pathname.startsWith('/investir') && <InvestTabs path={pathname} />}
        <Toaster />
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
          <Route path="*" element={<Home />} />
        </Routes>
        </Suspense>
      </main>

      <nav className="dock" aria-label="Menu">
        <div className="dock-bar">
          <span className="dock-pill" style={{ transform: `translateX(${Math.max(0, dockOn) * 100}%)`, opacity: dockOn < 0 ? 0 : 1 }} />
          {dock.map((x, i) => (
            <Link key={x.to} to={x.to} className={'tab' + (i === dockOn ? ' on' : '')} aria-current={i === dockOn ? 'page' : undefined}>{x.icon}{tr(x.short)}</Link>
          ))}
        </div>
        <NavLink to="/ajouter" className={({ isActive }) => 'fab' + (isActive ? ' on' : '')} aria-label={tr('Ajouter une carte')}><IPlus /></NavLink>
      </nav>
    </div>
  )
}
