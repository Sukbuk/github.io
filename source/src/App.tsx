import { lazy, Suspense, useEffect, useRef } from 'react';
import { LazyMotion, MotionConfig } from 'framer-motion';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import './styles/globals.css';
import Navigation from './components/Navigation';
import Footer from './components/Footer';
import Home from './pages/Home';
import Resume from './pages/Resume';
import Portfolio from './pages/Portfolio';
import Contact from './pages/Contact';
import NotFound from './pages/NotFound';
import Practice from './pages/Practice';
import { content } from './content';

// Dev-only style guide; the DEV branch is dead-code-eliminated from production bundles.
const Kit = import.meta.env.DEV ? lazy(() => import('./pages/Kit')) : null;

const HOME_TITLE = content.site.seo.defaultTitle;
const PRACTICE_ROUTES = content.publishedPractices;

const TITLES: Record<string, string> = {
  ...Object.fromEntries(PRACTICE_ROUTES.map((p) => [`/${p.id}`, p.label])),
  '/resume': 'Resume',
  '/portfolio': 'Portfolio',
  '/contact': 'Contact',
  '/__kit': 'Kit',
};

/** Per-route title, scroll reset, and focus/announcement so keyboard and screen-reader users know the page changed. */
function RouteEffects() {
  const { pathname } = useLocation();
  // Previous pathname, not a boolean: StrictMode double-invokes effects, so a first-run flag misfires.
  const prev = useRef<string | null>(null);
  const live = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const name = pathname === '/' ? 'Home' : (TITLES[pathname] ?? 'Page not found');
    document.title = pathname === '/' ? HOME_TITLE : `${name} | ${content.site.name}`;
    window.scrollTo(0, 0);
    const changed = prev.current !== null && prev.current !== pathname;
    prev.current = pathname;
    if (!changed) return;
    document.getElementById('main')?.focus({ preventScroll: true });
    if (live.current) live.current.textContent = `Navigated to ${name}`;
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

function App() {
  return (
    // reducedMotion="user": framer-motion drops transform/layout animation when the OS asks for less motion.
    <LazyMotion features={() => import('./lib/motionFeatures').then((mod) => mod.default)} strict>
    <MotionConfig reducedMotion="user">
    <Router>
      <a
        href="#main"
        className="fixed left-4 top-4 z-50 -translate-y-20 print:hidden rounded-sm bg-accent px-4 py-2.5 font-semibold text-on-accent no-underline focus:translate-y-0"
      >
        Skip to content
      </a>
      <RouteEffects />
      <div className="flex min-h-screen flex-col bg-canvas text-ink">
        <Navigation />
        <main id="main" tabIndex={-1} className="flex-grow focus:outline-none">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/resume" element={<Resume />} />
            <Route path="/portfolio" element={<Portfolio />} />
            <Route path="/contact" element={<Contact />} />
            {/* The old combined services page is now one page per practice. */}
            <Route path="/services" element={<Navigate to="/consulting" replace />} />
            {PRACTICE_ROUTES.map((p) => (
              <Route key={p.id} path={`/${p.id}`} element={<Practice id={p.id} />} />
            ))}
            <Route path="*" element={<NotFound />} />
            {Kit && (
              <Route path="/__kit" element={<Suspense fallback={null}><Kit /></Suspense>} />
            )}
          </Routes>
        </main>
        <Footer />
      </div>
    </Router>
    </MotionConfig>
    </LazyMotion>
  );
}

export default App;
