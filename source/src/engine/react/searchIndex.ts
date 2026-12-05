import { content } from '../../content';
import type { PageId } from '../../content';
import type { FeatureMap } from '../runtime/flags';
import type { SearchItem } from '../runtime/search';
import { enabledRoutes } from '../routing/table';

const PAGE_ICON: Partial<Record<PageId, string>> = {
  home: 'compass',
  services: 'layers',
  pricing: 'dollar',
  quote: 'calculator',
  toolkit: 'wrench',
  roi: 'trending-up',
  readiness: 'gauge',
  radar: 'radar',
  portfolio: 'briefcase',
  insights: 'book-open',
  book: 'calendar',
  trust: 'shield-check',
  resume: 'user',
  contact: 'mail',
  crm: 'kanban',
};

const isStatic = (path: string) => !path.includes(':') && !path.includes('*');

/**
 * Everything the command palette can find, built from the same manifests that drive the routes, so a
 * disabled feature disappears from search along with its page. Actions carry an id the palette maps
 * to a handler; everything else is a destination.
 */
export function buildSearchIndex(features: FeatureMap): SearchItem[] {
  const items: SearchItem[] = [];
  const routes = enabledRoutes(content.engine.routes, features);

  for (const r of routes) {
    if (!isStatic(r.path) && r.page !== 'crm') continue;
    items.push({
      id: `page:${r.path}`,
      kind: r.path.startsWith('/toolkit/') ? 'tool' : 'page',
      title: r.title,
      subtitle: r.description,
      to: r.page === 'crm' ? '/crm' : r.path,
      icon: PAGE_ICON[r.page],
    });
  }

  for (const p of content.publishedPractices) {
    items.push({ id: `practice:${p.id}`, kind: 'page', title: p.label, subtitle: p.summary, to: `/${p.id}`, icon: p.id === 'coaching' ? 'graduation-cap' : 'compass' });
  }

  for (const t of content.tracks) {
    items.push({ id: `track:${t.id}`, kind: 'service', title: t.label, subtitle: t.tagline, to: `/services/${t.id}`, icon: t.icon, keywords: t.summary });
  }

  for (const s of content.services) {
    items.push({ id: `service:${s.id}`, kind: 'service', title: s.name, subtitle: s.summary, to: `/services/${s.track}`, icon: 'puzzle', keywords: s.outcome });
  }

  if (features.pricing) {
    for (const pkg of content.packages) {
      items.push({
        id: `package:${pkg.id}`,
        kind: 'package',
        title: pkg.label,
        subtitle: pkg.summary,
        to: `/services/${content.trackOfPackage(pkg).id}`,
        icon: 'package',
        keywords: 'price pricing cost package',
      });
    }
  }

  for (const p of content.projects) {
    items.push({ id: `project:${p.id}`, kind: 'project', title: p.title, subtitle: p.subtitle, to: '/portfolio', icon: 'briefcase' });
  }

  if (features.insights) {
    for (const a of content.insights) {
      items.push({ id: `article:${a.id}`, kind: 'article', title: a.title, subtitle: a.summary, to: `/insights/${a.id}`, icon: 'file-text' });
    }
  }

  if (features.radar) {
    for (const r of content.radar.items) {
      items.push({ id: `radar:${r.id}`, kind: 'radar', title: r.label, subtitle: r.note, to: '/toolkit/tech-radar', icon: 'radar', keywords: `${r.ring} ${r.quadrant}` });
    }
  }

  items.push({ id: 'action:theme', kind: 'action', title: 'Toggle light and dark theme', action: 'theme', icon: 'sun', keywords: 'dark light mode appearance' });
  if (features.skins) {
    for (const s of content.engine.skins.presets) {
      items.push({ id: `action:skin:${s.id}`, kind: 'action', title: `Colour skin: ${s.label}`, action: `skin:${s.id}`, icon: 'sparkles', keywords: 'theme colour color accent palette skin' });
    }
  }
  items.push({ id: 'action:email', kind: 'action', title: `Email ${content.site.name}`, subtitle: content.site.email, action: 'email', icon: 'mail', keywords: 'contact message' });

  return items;
}

/** Shown before the visitor types: the few places most people want. */
export const DEFAULT_PALETTE_IDS = ['page:/quote', 'page:/book', 'page:/pricing', 'page:/services', 'page:/toolkit/roi-calculator', 'page:/portfolio', 'action:theme'];
