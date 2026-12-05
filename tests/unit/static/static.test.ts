import { readFileSync } from 'node:fs';
import { content } from '../../../source/src/content';
import { pageMeta } from '../../../source/src/engine/routing/meta';
import { concreteRoutes, enabledRoutes } from '../../../source/src/engine/routing/table';
import { renderShell } from '../../../source/src/engine/static/html';
import { jsonLdFor } from '../../../source/src/engine/static/jsonld';
import { buildStaticSite, robotsTxt, sitemapXml } from '../../../source/src/engine/static/site';

const template = readFileSync(new URL('../../../source/index.html', import.meta.url), 'utf8');
const files = buildStaticSite(template);
const byPath = (p: string) => files.find((f) => f.path === p)?.contents ?? '';
const shellPath = (url: string) => (url === '/' ? 'index.html' : `${url.slice(1)}/index.html`);

const ldNodes = (html: string): Record<string, unknown>[] =>
  [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));

describe('renderShell', () => {
  const meta = { ...pageMeta('/pricing'), title: 'A "quoted" <title>', description: 'Fish & chips' };

  it('swaps the head tags and escapes attribute text', () => {
    const html = renderShell(template, meta, { jsonLd: [], noscript: '<p>hi</p>' });
    expect(html).toContain('<title>A &quot;quoted&quot; &lt;title&gt;</title>');
    expect(html).toContain('content="Fish &amp; chips"');
    expect(html).toContain(`<link rel="canonical" href="${meta.canonical}" />`);
    expect(html).toContain('<noscript><p>hi</p></noscript>');
  });

  it('cannot be broken out of by structured data', () => {
    const html = renderShell(template, meta, { jsonLd: [{ name: '</script><script>alert(1)</script>' }], noscript: '' });
    expect(html.match(/<script type="application\/ld\+json">/g)).toHaveLength(1);
    expect(ldNodes(html)[0].name).toBe('</script><script>alert(1)</script>');
  });

  it('fails loudly when the template loses a tag it must rewrite', () => {
    expect(() => renderShell(template.replace(/<link rel="canonical"[^>]*>/, ''), meta, { jsonLd: [], noscript: '' })).toThrow(/canonical/);
  });
});

describe('buildStaticSite', () => {
  const routes = concreteRoutes(enabledRoutes(content.engine.routes, content.engine.features), content.collections);

  it('emits one shell per route plus the fallback and support files', () => {
    const paths = files.map((f) => f.path);
    expect(paths).toEqual(expect.arrayContaining(['index.html', '404.html', 'sitemap.xml', 'robots.txt', 'manifest.webmanifest', 'llms.txt']));
    expect(paths.filter((p) => p.endsWith('index.html'))).toHaveLength(routes.length);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it('gives every shell its own canonical, with no duplicate tags inside a page', () => {
    for (const { url } of routes) {
      const html = byPath(shellPath(url));
      expect(html).toContain(`<link rel="canonical" href="${pageMeta(url).canonical}" />`);
      expect(html.match(/<title>/g)).toHaveLength(1);
      expect(html.match(/rel="canonical"/g)).toHaveLength(1);
      expect(html.match(/name="description"/g)).toHaveLength(1);
    }
  });

  it('leaves feature-gated routes out', () => {
    const off = { ...content, engine: { ...content.engine, features: { ...content.engine.features, pricing: false } } };
    const built = buildStaticSite(template, off);
    expect(built.map((f) => f.path)).not.toContain('pricing/index.html');
    expect(built.find((f) => f.path === 'sitemap.xml')?.contents).not.toContain('/pricing/');
  });

  it('marks the CRM noindex and hides it from crawlers', () => {
    expect(byPath('crm/index.html')).toContain('name="robots" content="noindex, nofollow"');
    expect(byPath('index.html')).not.toContain('noindex');
    expect(sitemapXml()).not.toContain('/github.io/crm');
    expect(robotsTxt()).toContain('Allow: /github.io/');
    expect(robotsTxt()).toContain('Disallow: /github.io/crm');
    expect(robotsTxt()).toContain(`Sitemap: ${content.site.seo.url}/sitemap.xml`);
  });

  it('lists indexable routes in the sitemap with trailing-slash URLs and article dates', () => {
    const xml = sitemapXml();
    const locs = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
    expect(locs).toContain(`${content.site.seo.url}/`);
    expect(locs.every((l) => l.startsWith(content.site.seo.url) && l.endsWith('/'))).toBe(true);
    const first = content.insights[0];
    expect(xml).toContain(`/insights/${first.id}/</loc>\n    <lastmod>${first.date}</lastmod>`);
  });

  it('serves the not-found shell as the 404 page', () => {
    expect(byPath('404.html')).toContain('<title>Page not found');
    expect(byPath('404.html')).toContain('noindex');
  });

  it('keeps canonical URLs and the web manifest under the project-site path', () => {
    expect(pageMeta('/services').canonical).toBe(`${content.site.seo.url}/services/`);
    expect(byPath('manifest.webmanifest')).toContain('"start_url": "/github.io/"');
    expect(byPath('manifest.webmanifest')).toContain('"src": "/github.io/favicon.svg"');
    expect(byPath('index.html')).toContain('href="/github.io/contact"');
  });
});

describe('structured data', () => {
  const types = (url: string) => ldNodes(byPath(shellPath(url))).map((n) => n['@type']);

  it('is valid JSON on every shell and always names the business', () => {
    for (const f of files.filter((x) => x.path.endsWith('.html') && x.path !== '404.html')) {
      expect(ldNodes(f.contents)[0]['@type']).toBe('ProfessionalService');
    }
  });

  it('adds nodes that match what each page shows', () => {
    expect(types('/')).toContain('WebSite');
    expect(types('/trust')).toContain('FAQPage');
    expect(types(`/insights/${content.insights[0].id}`)).toContain('Article');
    expect(types(`/services/${content.tracks[0].id}`)).toEqual(expect.arrayContaining(['Service', 'BreadcrumbList']));
    expect(types('/')).not.toContain('BreadcrumbList');
  });

  it('builds breadcrumbs through real parent pages only', () => {
    const track = content.tracks[0];
    const crumbs = ldNodes(byPath(shellPath(`/services/${track.id}`))).find((n) => n['@type'] === 'BreadcrumbList') as {
      itemListElement: { name: string; position: number }[];
    };
    expect(crumbs.itemListElement.map((c) => c.name)).toEqual(['Home', 'Services', track.label]);
    expect(crumbs.itemListElement.map((c) => c.position)).toEqual([1, 2, 3]);
  });

  it('withholds prices until pricing is approved', () => {
    const meta = pageMeta(`/services/${content.tracks[0].id}`);
    const priced = (c: typeof content) => JSON.stringify(jsonLdFor(meta, c));
    expect(content.pricing.status).toBe('proposed');
    expect(priced(content)).not.toContain('priceSpecification');
    expect(priced({ ...content, pricing: { ...content.pricing, status: 'approved' } })).toContain('priceSpecification');
  });
});
