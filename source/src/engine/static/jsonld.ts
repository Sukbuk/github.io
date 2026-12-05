import { content } from '../../content';
import type { PricingPackage } from '../../content';
import { pageMeta } from '../routing/meta';
import type { PageMeta } from '../routing/meta';

type Content = typeof content;
type Node = Record<string, unknown>;

const SCHEMA = 'https://schema.org';

const absolute = (c: Content, path: string): string => {
  const siteUrl = new URL(c.site.seo.url);
  const basePath = siteUrl.pathname.replace(/\/+$/, '');
  const routePath = path === '/' ? '/' : `/${path.replace(/^\/+/, '')}`;
  return new URL(`${basePath}${routePath}`, siteUrl.origin).toString();
};
const businessId = (c: Content): string => `${absolute(c, '/')}#business`;

function business(c: Content): Node {
  const { site } = c;
  return {
    '@context': SCHEMA,
    '@type': 'ProfessionalService',
    '@id': businessId(c),
    name: site.name,
    url: absolute(c, '/'),
    description: site.seo.description,
    email: site.email,
    knowsAbout: site.focus,
    founder: { '@type': 'Person', name: site.name, sameAs: Object.values(site.social) },
    sameAs: Object.values(site.social),
  };
}

/** The smallest price a package is quoted from, or undefined when it is quoted individually. */
function startingPrice(pkg: PricingPackage): number | undefined {
  if (pkg.kind === 'fixed') return pkg.price;
  if (pkg.kind === 'scoped') return pkg.base;
  if (pkg.kind === 'subscription') return pkg.monthly;
  return undefined;
}

/** Prices appear in structured data only once the pricing file says they are approved. */
function offer(c: Content, pkg: PricingPackage): Node {
  const price = c.pricing.status === 'approved' ? startingPrice(pkg) : undefined;
  return {
    '@type': 'Offer',
    itemOffered: { '@type': 'Service', name: pkg.label, description: pkg.summary },
    ...(price !== undefined && {
      priceSpecification: {
        '@type': 'PriceSpecification',
        priceCurrency: c.pricing.currency,
        [pkg.kind === 'fixed' ? 'price' : 'minPrice']: price,
      },
    }),
  };
}

function service(c: Content, name: string, description: string, url: string, packages: readonly PricingPackage[]): Node {
  return {
    '@context': SCHEMA,
    '@type': 'Service',
    name,
    description,
    url,
    provider: { '@id': businessId(c) },
    ...(packages.length > 0 && {
      hasOfferCatalog: { '@type': 'OfferCatalog', name, itemListElement: packages.map((p) => offer(c, p)) },
    }),
  };
}

/** Home, then every ancestor path that is itself a page, then this page. */
function breadcrumbs(c: Content, meta: PageMeta): Node | null {
  const basePath = new URL(c.site.seo.url).pathname.replace(/\/+$/, '');
  const pathname = new URL(meta.canonical).pathname.slice(basePath.length).replace(/\/$/, '');
  if (!pathname) return null;
  const segments = pathname.split('/').filter(Boolean);
  const crumbs: { name: string; url: string }[] = [{ name: 'Home', url: absolute(c, '/') }];
  segments.forEach((_, i) => {
    const path = `/${segments.slice(0, i + 1).join('/')}`;
    const m = pageMeta(path);
    if (m.route) crumbs.push({ name: m.name, url: m.canonical });
  });
  if (crumbs.length < 2) return null;
  return {
    '@context': SCHEMA,
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, i) => ({ '@type': 'ListItem', position: i + 1, name: crumb.name, item: crumb.url })),
  };
}

/**
 * Structured data for one URL. Every node describes something visible on that page, and prices
 * are left out until `pricing.status` is "approved", so search results never advertise a number
 * the business has not committed to.
 */
export function jsonLdFor(meta: PageMeta, c: Content = content): Node[] {
  const nodes: Node[] = [business(c)];
  const page = meta.route?.page;

  if (page === 'home') {
    nodes.push({ '@context': SCHEMA, '@type': 'WebSite', name: c.site.name, url: absolute(c, '/'), publisher: { '@id': businessId(c) } });
  }

  if (page === 'track') {
    const track = c.trackById(meta.params.track);
    if (track) nodes.push(service(c, track.label, track.summary, meta.canonical, c.packagesForTrack(track.id)));
  }

  if (page === 'practice') {
    const practice = c.practice(meta.params.practice as 'consulting' | 'coaching');
    const packages = c.tracksFor(practice.id).flatMap((t) => c.packagesForTrack(t.id));
    nodes.push(service(c, practice.label, practice.summary, meta.canonical, packages));
  }

  if (page === 'article') {
    const article = c.articleById(meta.params.slug);
    if (article) {
      nodes.push({
        '@context': SCHEMA,
        '@type': 'Article',
        headline: article.title,
        description: article.summary,
        datePublished: article.date,
        keywords: article.tags,
        mainEntityOfPage: meta.canonical,
        author: { '@type': 'Person', name: c.site.name },
        publisher: { '@id': businessId(c) },
      });
    }
  }

  if (page === 'trust') {
    nodes.push({
      '@context': SCHEMA,
      '@type': 'FAQPage',
      mainEntity: c.faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    });
  }

  const crumbs = breadcrumbs(c, meta);
  if (crumbs) nodes.push(crumbs);
  return nodes;
}
