import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { PageId } from '../content';
import Home from '../pages/Home';

type Page = ComponentType | LazyExoticComponent<ComponentType>;

/**
 * Every page the route manifest can name. Home is eager so the first paint needs no extra request;
 * the rest are separate chunks. Adding a page means adding a PageId in content/schemas/engine.ts, an entry
 * here, and a route in engine.json.
 */
export const PAGES: Record<PageId, Page> = {
  home: Home,
  services: lazy(() => import('../pages/Services')),
  track: lazy(() => import('../pages/Track')),
  practice: lazy(() => import('../pages/Practice')),
  pricing: lazy(() => import('../pages/Pricing')),
  quote: lazy(() => import('../pages/Quote')),
  toolkit: lazy(() => import('../pages/Toolkit')),
  roi: lazy(() => import('../pages/Roi')),
  readiness: lazy(() => import('../pages/Readiness')),
  radar: lazy(() => import('../pages/Radar')),
  portfolio: lazy(() => import('../pages/Portfolio')),
  insights: lazy(() => import('../pages/Insights')),
  article: lazy(() => import('../pages/Article')),
  book: lazy(() => import('../pages/Book')),
  trust: lazy(() => import('../pages/Trust')),
  resume: lazy(() => import('../pages/Resume')),
  contact: lazy(() => import('../pages/Contact')),
  crm: lazy(() => import('../pages/Crm')),
};
