import { content } from '../../source/src/content';
import { compilePattern, fillPattern, matchPath, paramNames, specificity } from '../../source/src/engine/routing/match';
import { concreteRoutes, enabledRoutes, resolveUrl } from '../../source/src/engine/routing/table';

const { engine, collections } = content;

describe('path patterns', () => {
  it('matches params and splats, ignoring a trailing slash', () => {
    expect(matchPath('/services/:track', '/services/build')?.params).toEqual({ track: 'build' });
    expect(matchPath('/services/:track', '/services/build/')?.params).toEqual({ track: 'build' });
    expect(matchPath('/services/:track', '/services')).toBeNull();
    expect(matchPath('/crm/*', '/crm')).not.toBeNull();
    expect(matchPath('/crm/*', '/crm/deals/d1')).not.toBeNull();
    expect(matchPath('/', '/')).not.toBeNull();
  });

  it('escapes regex characters in static segments', () => {
    expect(compilePattern('/a.b').test('/aXb')).toBe(false);
  });

  it('lists and fills params, and refuses a missing one', () => {
    expect(paramNames('/a/:x/b/:y')).toEqual(['x', 'y']);
    expect(fillPattern('/a/:x', { x: 'two words' })).toBe('/a/two%20words');
    expect(() => fillPattern('/a/:x', {})).toThrow(/x/);
  });

  it('ranks static paths above parameterised ones', () => {
    expect(specificity('/pricing')).toBeGreaterThan(specificity('/:practice'));
    expect(specificity('/toolkit/roi-calculator')).toBeGreaterThan(specificity('/toolkit'));
  });
});

describe('route table', () => {
  const routes = enabledRoutes(engine.routes, engine.features);

  it('resolves a static route before the practice catch-all', () => {
    expect(resolveUrl('/pricing', routes, collections)?.route.page).toBe('pricing');
    expect(resolveUrl('/consulting', routes, collections)?.params).toEqual({ practice: 'consulting' });
  });

  it('rejects parameter values that are not in the collection', () => {
    expect(resolveUrl('/nonsense', routes, collections)).toBeNull();
    expect(resolveUrl('/services/nonsense', routes, collections)).toBeNull();
    expect(resolveUrl('/insights/not-an-article', routes, collections)).toBeNull();
  });

  it('drops routes whose feature flag is off', () => {
    const off = enabledRoutes(engine.routes, { ...engine.features, pricing: false });
    expect(off.some((r) => r.page === 'pricing')).toBe(false);
    expect(off.some((r) => r.page === 'home')).toBe(true);
  });

  it('expands collection routes into one URL per value', () => {
    const urls = concreteRoutes(routes, collections).map((c) => c.url);
    for (const id of collections.tracks) expect(urls).toContain(`/services/${id}`);
    for (const id of collections.articles) expect(urls).toContain(`/insights/${id}`);
    expect(new Set(urls).size).toBe(urls.length);
  });
});
