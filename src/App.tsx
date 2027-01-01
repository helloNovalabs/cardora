import { hasSession } from './lib/gateState'
import { usePlus } from './lib/plus'
import { lazy, Suspense, useEffect, useRef, type ReactNode } from 'react'
import { Gate } from './components/Gate'
import { useGate, useWelcome } from './lib/useGate'
import { Link, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { IBack, IBag, IBinder, IBox, ICards, IChart, IHeart, IHome, IList, IPie, IPlus, IReceipt, ISearch, IUser, IUsers } from './components/Icons'
import { ThemeToggle } from './components/ThemeToggle'
import { Brand } from './components/Brand'
import { snapshot, totals, useCollection } from './lib/store'
import { CardFace } from './components/CardFace'
import { useAccount } from './lib/sync'
import { KeepCards } from './components/KeepCards'
import { useUnread } from './lib/chat'
import { CallHost } from './components/CallHost'
import { pendingBand, pendingInvite, useFriendNews, useFriends } from './lib/friends'
import { t as tr, tn, useAppLang } from './lib/i18n'
import { useMode } from './lib/mode'
import { usePhone } from './lib/usePhone'
import Home from './pages/Home'
import NotFound from './pages/NotFound'
import { usePageTitle } from './lib/title'
import { Toaster } from './components/Toaster'
import { GamePick } from './components/GamePick'
import { NewYearOpening } from './components/NewYear'
import { Rescue } from './components/Crash'
const Explore = lazy(() => import('./pages/Explore'))
const Sets = lazy(() => import('./pages/Sets'))
const SetPage = lazy(() => import('./pages/SetPage'))
const CardPage = lazy(() => import('./pages/CardPage'))
const ProductPage = lazy(() => import('./pages/ProductPage'))
const Products = lazy(() => import('./pages/Products'))
const Search = lazy(() => import('./pages/Search'))
const Add = lazy(() => import('./pages/Add'))
const Account = lazy(() => import('./pages/Account'))
const Invest = lazy(() => import('./pages/Invest'))
const Positions = lazy(() => import('./pages/Positions'))
const SealedPage = lazy(() => import('./pages/SealedPage'))
const MySealed = lazy(() => import('./pages/MySealed'))
const Journal = lazy(() => import('./pages/Journal'))
const Wishes = lazy(() => import('./pages/Wishes'))
const Stats = lazy(() => import('./pages/Stats'))
const Landing = lazy(() => import('./pages/Landing'))
const Shop = lazy(() => import('./pages/Shop'))
const Collection = lazy(() => import('./pages/Collection'))
const Binders = lazy(() => import('./pages/Binders'))
const News = lazy(() => import('./pages/News'))
const Accessories = lazy(() => import('./pages/Accessories'))
const Boutique = lazy(() => import('./pages/Boutique'))
const Exchange = lazy(() => import('./pages/Exchange'))
const Vitrine = lazy(() => import('./pages/Vitrine'))
const Friends = lazy(() => import('./pages/Friends'))
const FriendPage = lazy(() => import('./pages/FriendPage'))
const GroupPage = lazy(() => import('./pages/GroupPage'))
const ChatPage = lazy(() => import('./pages/ChatPage'))
const Releases = lazy(() => import('./pages/Releases'))
const Privacy = lazy(() => import('./pages/Privacy'))
const Terms = lazy(() => import('./pages/Terms'))
const Formules = lazy(() => import('./pages/Formules'))

type Tab = { to: string; label: string; short: string; icon: ReactNode; match: (p: string) => boolean }
/** Le menu de l'appli (comme avant les deux espaces). L'investissement a une seule entrée, et ses onglets à lui. */
const MENU: Tab[] = [
  { to: '/', label: 'Accueil', short: 'Accueil', icon: <IHome />, match: p => p === '/' },
  { to: '/classeurs', label: 'Ma collection', short: 'Collection', icon: <IBinder />, match: p => ['/classeurs', '/collection', '/envies', '/stats', '/carte'].some(x => p.startsWith(x)) },
  { to: '/jeux', label: 'Catalogue', short: 'Catalogue', icon: <ICards />, match: p => p.startsWith('/jeux') || p.startsWith('/produit') },
  { to: '/boutique', label: 'Marché', short: 'Marché', icon: <IBag />, match: p => p.startsWith('/boutique') },
  { to: '/investir', label: 'Investissement', short: 'Investir', icon: <IChart />, match: p => p.startsWith('/investir') },
]
/** Les onglets de « Ma collection » : mes classeurs, toutes mes cartes, mon scellé, mes envies, mes statistiques. */
const COL_TABS: Tab[] = [
  { to: '/classeurs', label: 'Classeurs', short: 'Classeurs', icon: <IBinder />, match: p => p.startsWith('/classeurs') },
  { to: '/collection', label: 'Toutes mes cartes', short: 'Cartes', icon: <ICards />, match: p => p === '/collection' },
  { to: '/collection/scelle', label: 'Scellé', short: 'Scellé', icon: <IBox />, match: p => p.startsWith('/collection/scelle') },
  { to: '/envies', label: 'Envies', short: 'Envies', icon: <IHeart />, match: p => p.startsWith('/envies') },
  { to: '/stats', label: 'Statistiques', short: 'Stats', icon: <IPie />, match: p => p.startsWith('/stats') },
]
/** Les amis : une partie à elle, à côté du compte. */
const isFriends = (p: string) => ['/amis', '/echange', '/vitrine'].some(x => p.startsWith(x))
const FRIEND_TABS: Tab[] = [
  { to: '/amis', label: 'Mes amis', short: 'Amis', icon: <IUsers />, match: p => p.startsWith('/amis') },
  { to: '/echange', label: 'Échange', short: 'Échange', icon: <ICards />, match: p => p.startsWith('/echange') },
  { to: '/vitrine', label: 'Ma vitrine', short: 'Vitrine', icon: <IHeart />, match: p => p.startsWith('/vitrine') },
]
/** Les onglets du Catalogue : les cartes par extension, ou les produits fermés par catégorie. */
const CAT_TABS: Tab[] = [
  { to: '/jeux', label: 'Cartes', short: 'Cartes', icon: <ICards />, match: p => p === '/jeux' },
  { to: '/produits', label: 'Produits', short: 'Produits', icon: <IBox />, match: p => p.startsWith('/produits') },
]
/** Au téléphone : quatre parties et le + au milieu. Chaque chose n'a qu'une place (le scellé dans Collection, les statistiques dans Valeur). */
const EXP_TABS: Tab[] = [...CAT_TABS, { to: '/boutique', label: 'Acheter', short: 'Acheter', icon: <IBag />, match: p => p === '/boutique' }]
const PHONE_COL_TABS = COL_TABS.filter(x => x.to !== '/stats')
const VAL_TABS: Tab[] = [
  { to: '/investir', label: 'Portefeuille', short: 'Portefeuille', icon: <IChart />, match: p => p.startsWith('/investir') && !p.startsWith('/investir/journal') },
  { to: '/investir/journal', label: 'Ventes', short: 'Ventes', icon: <IReceipt />, match: p => p.startsWith('/investir/journal') },
  { to: '/stats', label: 'Statistiques', short: 'Stats', icon: <IPie />, match: p => p.startsWith('/stats') },
]
const PHONE_MENU: Tab[] = [
  MENU[0],
  { ...MENU[1], match: p => ['/classeurs', '/collection', '/envies'].some(x => p.startsWith(x)) },
  { to: '/jeux', label: 'Explorer', short: 'Explorer', icon: <ICards />, match: p => ['/jeux', '/produit', '/boutique', '/sorties'].some(x => p.startsWith(x)) },
  { to: '/investir', label: 'Valeur', short: 'Valeur', icon: <IChart />, match: p => p.startsWith('/investir') || p.startsWith('/stats') },
]
const COL_PATHS = ['/classeurs', '/collection', '/envies', '/stats']
const INV_TABS: Tab[] = [
  { to: '/investir', label: 'Portefeuille', short: 'Portefeuille', icon: <IChart />, match: p => p === '/investir' },
  { to: '/investir/positions', label: 'Mes objets', short: 'Objets', icon: <IList />, match: p => p.startsWith('/investir/positions') },
  { to: '/investir/scelle', label: 'Scellé', short: 'Scellé', icon: <IBox />, match: p => p.startsWith('/investir/scelle') },
  { to: '/investir/journal', label: 'Achats et ventes', short: 'Ventes', icon: <IReceipt />, match: p => p.startsWith('/investir/journal') },
]

/** La pastille : combien de choses attendent chez mes amis (demandes, échanges, réponses). */
function NewsDot({ at }: { at: string }) {
  const n = useFriendNews() + useUnread()
  return n > 0 && at === '/amis' ? <i className="new-n num" role="img" aria-label={tn(n, '{n} nouveauté chez tes amis', '{n} nouveautés chez tes amis')}>{n > 9 ? '9+' : n}</i> : null
}

/** Les onglets d'une partie (Ma collection, Investissement), en haut de ses pages. */
function SubTabs({ path, tabs, label }: { path: string; tabs: Tab[]; label: string }) {
  // Au téléphone, l'onglet ouvert se place tout seul dans la partie visible
  const nav = useRef<HTMLElement>(null), news = useFriendNews() + useUnread()
  useEffect(() => {
    const n = nav.current, on = n?.querySelector<HTMLElement>('.on')
    if (n && on) n.scrollTo({ left: on.offsetLeft - (n.clientWidth - on.offsetWidth) / 2 })
  }, [path, news])
  return (
    <nav ref={nav} className="inv-tabs" aria-label={tr(label)}>
      {tabs.map(x => <Link key={x.to} to={x.to} className={x.match(path) ? 'on' : ''} aria-current={x.match(path) ? 'page' : undefined}>{x.short === x.label ? tr(x.label) : <><span className="st-l">{tr(x.label)}</span><span className="st-s">{tr(x.short)}</span></>}<NewsDot at={x.to} /></Link>)}
    </nav>
  )
}

function Avatar() {
  const acc = useAccount(), photo = useFriends().me?.photo
  const face = useCollection().owned[acc.profile.face ?? '']?.card
  if (acc.email && photo) return <span className="avatar on real"><img src={photo} alt="" draggable={false} /></span>
  if (acc.email && face) return <span className="avatar on face"><CardFace card={face} /></span>
  return acc.email
    ? <span className="avatar on">{(acc.profile.first || acc.email)[0].toUpperCase()}</span>
    : <span className="avatar"><IUser /></span>
}

const buzz = () => { try { navigator.vibrate?.(6) } catch { /* rien */ } }

/** Les amis et les messages, à côté du compte, avec la pastille des nouveautés. */
function FriendsLink({ path }: { path: string }) {
  return <Link to="/amis" className={'tb-search tb-fr' + (isFriends(path) ? ' on' : '')} aria-label={tr('Mes amis')} title={tr('Mes amis')}><IUsers /><NewsDot at="/amis" /></Link>
}

/** Ordinateur : la barre de menu, fixée en haut de la page. */
function TopBar({ active, pathname }: { active: number; pathname: string }) {
  const acc = useAccount()
  usePlus(acc.email) // la formule, lue une fois à l'ouverture
  return (
    <header className="topbar">
      <div className="tb-in">
        <Link to="/" className="tb-brand" aria-label="Cardora"><Brand /></Link>
        <nav className="tb-nav">
          {MENU.map((x, i) => (
            <NavLink key={x.to} to={x.to} data-part={x.to.slice(1) || 'accueil'} className={() => 'tb-link' + (i === active ? ' on' : '')} end={x.to === '/'} title={tr(x.label)}>
              {x.icon}<span>{tr(x.short)}</span>
            </NavLink>
          ))}
        </nav>
        <div className="tb-end">
          <Link to="/ajouter?nom=1" className="tb-search" aria-label={tr('Chercher une carte')} title={tr('Chercher une carte')}><ISearch /></Link>
          <NavLink to="/ajouter" className={({ isActive }) => 'tb-add' + (isActive ? ' on' : '')}><IPlus /><span>{tr('Ajouter')}</span></NavLink>
          <ThemeToggle />
          <FriendsLink path={pathname} />
          <NavLink to="/compte" className="tb-me" aria-label={acc.email ?? tr('Se connecter')} title={acc.email ?? tr('Se connecter')}><Avatar /></NavLink>
        </div>
      </div>
    </header>
  )
}

/** Déjà connecté en ouvrant l'appli : /compte montre le profil, même si une invitation attend encore. */
let wasIn = hasSession()

export default function App() {
  const { pathname, search } = useLocation()
  const nav = useNavigate(), email = useAccount().email
  // Un lien d'invitation ouvert avant de se connecter : une fois dans l'appli, on y revient
  const before = useRef(email)
  useEffect(() => {
    if (before.current && !email) wasIn = false
    before.current = email
    if (email && !wasIn && pathname === '/compte' && (pendingInvite() || pendingBand())) nav('/amis', { replace: true })
    if (email) wasIn = true
  }, [email])
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  usePageTitle(pathname)
  const col = useCollection()
  const value = totals(col).total
  // Retient d'où l'on vient (collection ou investissement) : la page d'une carte s'adapte
  useMode(pathname, search)
  // Une photo de la valeur par jour, pour la courbe de la page Investir
  useEffect(() => { const id = window.setTimeout(snapshot, 1500); return () => window.clearTimeout(id) }, [value])
  // Le scellé suivi : tout de suite et sur toutes les pages, pour que le total soit le même partout
  useEffect(() => { import('./lib/refresh').then(m => m.refreshSealed()).catch(() => {}) }, [])
  // Les noms anglais passent en français, au démarrage et après chaque ajout de scellé ou chaque vente
  const nSealed = useCollection().sealed?.length ?? 0, nSales = useCollection().sales?.length ?? 0
  useEffect(() => { const id = window.setTimeout(() => { import('./lib/refresh').then(m => m.frenchNames()).catch(() => {}) }, 600); return () => window.clearTimeout(id) }, [nSealed, nSales])
  // Les prix de toutes les cartes, remis à jour une fois par jour
  useEffect(() => { const id = window.setTimeout(() => { import('./lib/refresh').then(m => m.refreshPrices()).catch(() => {}) }, 4000); return () => window.clearTimeout(id) }, [])
  // Les pages les plus ouvertes, chargées d'avance : elles s'affichent sans page blanche
  useEffect(() => { const id = window.setTimeout(() => { for (const f of [() => import('./pages/Collection'), () => import('./pages/Explore'), () => import('./pages/Sets'), () => import('./pages/SetPage'), () => import('./pages/Binders'), () => import('./pages/CardPage')]) f().catch(() => {}) }, 2000); return () => window.clearTimeout(id) }, [])
  const active = MENU.findIndex(x => x.match(pathname))
  const phone = usePhone()
  // La fiche d'une carte garde allumée la partie d'où l'on vient
  const part = useRef(1), here = PHONE_MENU.findIndex(x => x.match(pathname))
  const dockOn = pathname.startsWith('/carte') ? part.current : here
  useEffect(() => { if (here >= 0) part.current = here }, [here])
  const tab = (x: Tab, i: number) => <Link key={x.to} to={x.to} data-part={x.to.slice(1) || 'accueil'} onClick={() => buzz()} className={'tab' + (i === dockOn ? ' on' : '')} aria-current={i === dockOn ? 'page' : undefined}>{x.icon}{tr(x.short)}</Link>
  const appLang = useAppLang()

  const gate = useGate(pathname)
  const welcome = useWelcome(pathname)
  if (gate) return <Gate go={to => nav(to)} />

  if (welcome.show) return <><Suspense fallback={null}><Landing key={appLang} onPass={welcome.pass} /></Suspense><NewYearOpening go={to => { welcome.pass(); nav(to) }} /></>

  return (
    <div className="shell">
      <TopBar active={active} pathname={pathname} />

      <main className="main">
        <header className="mob-head">
          <Link to="/" aria-label="Cardora"><Brand /></Link>
          <span className="grow" />
          <Link to="/chercher" className={'tb-search' + (pathname === '/chercher' ? ' on' : '')} aria-label={tr('Chercher')}><ISearch /></Link>
          <FriendsLink path={pathname} />
          <Link to="/compte" aria-label={tr('Mon compte')}><Avatar /></Link>
        </header>
        {phone ? (pathname.startsWith('/investir') || pathname === '/stats') && <SubTabs path={pathname} tabs={VAL_TABS} label="Valeur" />
          : pathname.startsWith('/investir') && <SubTabs path={pathname} tabs={INV_TABS} label="Investissement" />}
        {phone && /^\/investir\/(positions|scelle)/.test(pathname) && <Link to="/investir" className="back ph-back"><IBack />{tr('Mon portefeuille')}</Link>}
        {((phone && pathname === '/boutique') || pathname === '/jeux' || /^\/produits(\/[^/]+)?$/.test(pathname)) && <SubTabs path={pathname} tabs={phone ? EXP_TABS : CAT_TABS} label="Catalogue" />}
        {COL_PATHS.some(x => pathname.startsWith(x)) && !(phone && pathname === '/stats') && <SubTabs path={pathname} tabs={phone ? PHONE_COL_TABS : COL_TABS} label="Ma collection" />}
        {(pathname === '/classeurs' || pathname.startsWith('/collection')) && <KeepCards />}
        {isFriends(pathname) && <SubTabs path={pathname} tabs={FRIEND_TABS} label="Amis" />}
        <Toaster />
        <GamePick />
        <div key={pathname.split('/').slice(0, 2).join('/')} className="page-in">
        <Rescue at={pathname}>
        <Suspense key={appLang} fallback={<div className="stack" style={{ gap: 16 }}><div className="skel" style={{ height: 60 }} /><div className="skel" style={{ height: 320 }} /></div>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/jeux" element={<Explore />} />
          <Route path="/jeux/:game" element={<Sets />} />
          <Route path="/jeux/:game/:setId" element={<SetPage />} />
          <Route path="/carte/:game/:setId/:id" element={<CardPage />} />
          <Route path="/produit/:game/:setId/:id" element={<ProductPage />} />
          <Route path="/produits" element={<Products />} />
          <Route path="/produits/:game" element={<Products />} />
          <Route path="/produits/:game/:cat" element={<Products />} />
          <Route path="/chercher" element={<Search />} />
          <Route path="/ajouter" element={<Add />} />
          <Route path="/classeurs" element={<Binders />} />
          <Route path="/collection" element={<Collection />} />
          <Route path="/collection/scelle" element={<MySealed />} />
          <Route path="/investir" element={<Invest />} />
          <Route path="/investir/positions" element={<Positions />} />
          <Route path="/investir/scelle" element={<SealedPage />} />
          <Route path="/investir/journal" element={<Journal />} />
          <Route path="/envies" element={<Wishes />} />
          <Route path="/stats" element={<Stats />} />
          <Route path="/boutique" element={<Shop />} />
          <Route path="/compte" element={<Account />} />
          <Route path="/nouveautes" element={<News />} />
          <Route path="/boutique/accessoires" element={<Accessories />} />
          <Route path="/boutique/rayons" element={<Boutique />} />
          <Route path="/echange" element={<Exchange />} />
          <Route path="/vitrine" element={<Vitrine />} />
          <Route path="/amis" element={<Friends />} />
          <Route path="/amis/groupe/:id" element={<GroupPage />} />
          <Route path="/amis/groupe/:id/discussion" element={<ChatPage key="g" group />} />
          <Route path="/amis/:id/discussion" element={<ChatPage key="a" />} />
          <Route path="/amis/:id" element={<FriendPage />} />
          <Route path="/sorties" element={<Releases />} />
          <Route path="/formules" element={<Formules />} />
          <Route path="/confidentialite" element={<Privacy />} />
          <Route path="/conditions" element={<Terms />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
        </Suspense>
        </Rescue>
        </div>
      </main>

      <CallHost />
      {!pathname.startsWith('/compte') && <NewYearOpening go={to => nav(to)} />}
      <nav className="dock" aria-label="Menu">
        <div className="dock-bar">
          {PHONE_MENU.slice(0, 2).map(tab)}
          <NavLink to="/ajouter" className={({ isActive }) => 'fab' + (isActive ? ' on' : '')} aria-label={tr('Ajouter une carte')}><IPlus /></NavLink>
          {PHONE_MENU.slice(2).map((x, i) => tab(x, i + 2))}
        </div>
      </nav>
    </div>
  )
}
