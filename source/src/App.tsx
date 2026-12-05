import { lazy, Suspense, useEffect, useMemo, useRef } from 'react';
import { LazyMotion, MotionConfig } from 'framer-motion';
import { BrowserRouter as Router, Routes, Route, useLocation, useParams } from 'react-router-dom';
import './styles/globals.css';
import Navigation from './components/Navigation';
import Footer from './components/Footer';
import MobileBar from './components/MobileBar';
import CommandPalette from './components/CommandPalette';
import { Toaster } from './components/ui/Toast';
import NotFound from './pages/NotFound';
import { content } from './content';
import type { Route as RouteSpec } from './content';
import { PAGES } from './engine/pages';
import { EXPAND_PARAM, enabledRoutes } from './engine/routing/table';
import { pageMeta } from './engine/routing/meta';
import { features, track } from './engine/react/instances';

// Dev-only style guide; the DEV branch is dead-code-eliminated from production bundles.
const Kit = import.meta.env.DEV ? lazy(() => import('./pages/Kit')) : null;

const ROUTES = enabledRoutes(content.engine.routes, features);

function setMeta(selector: string, attr: 'content' | 'href', value: string, create: () => HTMLElement) {
  let el = document.head.querySelector<HTMLElement>(selector);
  if (!el) {
    el = create();
    document.head.appendChild(el);
  }
  el.setAttribute(attr, value);
}

/** Title, description, canonical and robots from the route manifest, plus focus and an announcement on navigation. */
function RouteEffects() {
  const { pathname } = useLocation();
  // Previous pathname, not a boolean: StrictMode double-invokes effects, so a first-run flag misfires.
  const prev = useRef<string | null>(null);
  const live = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const meta = pageMeta(pathname, features);
    document.title = meta.title;
    setMeta('meta[name="description"]', 'content', meta.description, () => {
      const m = document.createElement('meta');
      m.name = 'description';
      return m;
    });
    setMeta('link[rel="canonical"]', 'href', meta.canonical, () => {
      const l = document.createElement('link');
      l.rel = 'canonical';
      return l;
    });
    setMeta('meta[name="robots"]', 'content', meta.noindex ? 'noindex' : 'index,follow', () => {
      const m = document.createElement('meta');
      m.name = 'robots';
      return m;
    });

    if (meta.route?.page === 'pricing') track('pricing-viewed');
    if (meta.route?.page === 'book') track('book-viewed');
    if (meta.route?.page === 'article') track('article-read');

    window.scrollTo(0, 0);
    const changed = prev.current !== null && prev.current !== pathname;
    prev.current = pathname;
    if (!changed) return;
    document.getElementById('main')?.focus({ preventScroll: true });
    if (live.current) live.current.textContent = `Navigated to ${meta.name}`;
  }, [pathname]);

  return (
    <>
      <div ref={live} role="status" aria-live="polite" className="sr-only" />
      {/* Keyed by route so the comet replays on each navigation. Decorative; honours reduced motion via the global rule. */}
      <div key={pathname} aria-hidden className="pointer-events-none fixed inset-x-0 top-14 z-40 h-0.5 overflow-hidden print:hidden">
        <div className="h-full w-48 animate-comet bg-gradient-to-r from-transparent to-accent" />
      </div>
    </>
  );
}

/** Renders a manifest route's page, or "not found" when its path parameter names nothing in the collection. */
function PageBoundary({ spec }: { spec: RouteSpec }) {
  const params = useParams();
  const Page = PAGES[spec.page];
  if (spec.expand) {
    const value = params[EXPAND_PARAM[spec.expand]] ?? '';
    if (!(content.collections[spec.expand] as readonly string[]).includes(value)) return <NotFound />;
  }
  return <Page />;
}

function PageFallback() {
  return (
    <div className="container-base min-h-[60vh] py-16" aria-busy="true">
      <div className="skeleton h-4 w-32" />
      <div className="skeleton mt-4 h-10 w-full max-w-xl" />
      <div className="skeleton mt-3 h-4 w-full max-w-md" />
    </div>
  );
}

function Shell() {
  const { pathname } = useLocation();
  const inConsole = pathname === '/crm' || pathname.startsWith('/crm/');
  const routes = useMemo(
    () => ROUTES.map((spec) => <Route key={spec.path} path={spec.path} element={<PageBoundary spec={spec} />} />),
    [],
  );

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <Navigation />
      <main id="main" tabIndex={-1} className={inConsole ? 'flex-grow focus:outline-none' : 'flex-grow pb-16 focus:outline-none md:pb-0'}>
        <Suspense fallback={<PageFallback />}>
          <Routes>
            {routes}
            {Kit && <Route path="/__kit" element={<Kit />} />}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      <Footer />
      {!inConsole && <MobileBar />}
      {features.palette && <CommandPalette />}
      <Toaster />
    </div>
  );
}

function App() {
  return (
    // reducedMotion="user": framer-motion drops transform/layout animation when the OS asks for less motion.
    <LazyMotion features={() => import('./lib/motionFeatures').then((mod) => mod.default)} strict>
      <MotionConfig reducedMotion="user">
        <Router basename={import.meta.env.BASE_URL.replace(/\/$/, '') || '/'}>
          <a
            href="#main"
            className="fixed left-4 top-4 z-50 -translate-y-20 rounded-sm bg-accent px-4 py-2.5 font-semibold text-on-accent no-underline focus:translate-y-0 print:hidden"
          >
            Skip to content
          </a>
          <RouteEffects />
          <Shell />
        </Router>
      </MotionConfig>
    </LazyMotion>
  );
}

export default App;
