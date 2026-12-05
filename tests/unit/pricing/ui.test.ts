import { content } from '../../../source/src/content';
import {
  ROI_EXAMPLE, buildTimeline, calcRoi, defaultSelection, encodeQuote, priceItem, priceQuote,
} from '../../../source/src/engine/pricing';
import {
  bandGeometry, bundleHintsFor, closestPackage, derivedPricingFaqs, explainLine, featuredPackageId, filterPackages,
  groupPackagesByTrack, kindCounts, monthTicks, niceTicks, parseBillingFilter, paybackLabel, phaseBars, pricingFaqs,
  quoteFromSearch, quoteSearch, roiChart, roiFromParams, roiSeries, roiSummary, roiToParams, signedDelta,
} from '../../../source/src/engine/pricing/ui';

const { pricing } = content;
const params = (search: string) => new URLSearchParams(search);
const sel = (id: string, overrides = {}) => defaultSelection(pricing, id, overrides);

describe('quote URL state', () => {
  it('loads a shared quote token and ignores pkg when both are present', () => {
    const items = [sel('launchpad', { clarity: 'unknowns' }), sel('care-growth', { term: 12 })];
    const load = quoteFromSearch(pricing, params(`pkg=discovery-sprint&q=${encodeQuote({ items })}`));
    expect(load).toMatchObject({ origin: 'shared', error: null });
    expect(load.items).toEqual(items);
  });

  it('preselects packages from pkg, leaving unknown ids out with a message', () => {
    const load = quoteFromSearch(pricing, params('pkg=discovery-sprint,nope,discovery-sprint,launchpad'));
    expect(load.origin).toBe('package');
    expect(load.items.map((i) => i.packageId)).toEqual(['discovery-sprint', 'launchpad']);
    expect(load.error).toMatch(/not available/);
  });

  it('reports an unreadable token and falls back to pkg, or to an empty quote', () => {
    expect(quoteFromSearch(pricing, params('q=q1.%%%'))).toMatchObject({ origin: 'empty', items: [] });
    expect(quoteFromSearch(pricing, params('q=garbage')).error).toMatch(/could not be read/);
    const mixed = quoteFromSearch(pricing, params('q=garbage&pkg=launchpad'));
    expect(mixed.origin).toBe('package');
    expect(mixed.error).toMatch(/could not be read/);
    expect(quoteFromSearch(pricing, params(''))).toEqual({ items: [], origin: 'empty', error: null });
  });

  it('writes the configuration as q, consumes pkg and keeps other parameters', () => {
    const items = [sel('launchpad', { drivers: { integrations: 3 } })];
    const next = quoteSearch(params('pkg=launchpad&off=crm'), items);
    expect(next.get('pkg')).toBeNull();
    expect(next.get('off')).toBe('crm');
    expect(quoteFromSearch(pricing, next).items).toEqual(items);
    expect(quoteSearch(next, []).has('q')).toBe(false);
  });
});

describe('package grouping', () => {
  const groups = groupPackagesByTrack(content.tracks, content.services, content.packages);

  it('places every package under its own track, in track order', () => {
    expect(groups.map((g) => g.track.id)).toEqual(content.tracks.map((t) => t.id));
    expect(groups.flatMap((g) => g.packages)).toHaveLength(content.packages.length);
    for (const g of groups) expect(g.packages.map((p) => p.id)).toEqual(content.packagesForTrack(g.track.id).map((p) => p.id));
  });

  it('features the first fixed package, else the middle tier of three or more, else nothing', () => {
    const featured = Object.fromEntries(groups.map((g) => [g.track.id, featuredPackageId(g.packages)]));
    expect(featured.advise).toBe('discovery-sprint');
    expect(featured.build).toBe('automation-integration');
    expect(featured.run).toBe('care-growth');
    expect(featured.embed).toBeUndefined();
    expect(featured.enable).toBe('adoption-sprint');
  });

  it('filters and counts by billing kind', () => {
    const counts = kindCounts(content.packages);
    expect(counts.all).toBe(content.packages.length);
    expect(counts.fixed + counts.scoped + counts.subscription + counts.custom).toBe(counts.all);
    expect(filterPackages(content.packages, 'fixed').every((p) => p.kind === 'fixed')).toBe(true);
    expect(filterPackages(content.packages, 'all')).toHaveLength(counts.all);
    expect(parseBillingFilter('subscription')).toBe('subscription');
    expect(parseBillingFilter('bogus')).toBe('all');
    expect(parseBillingFilter(null)).toBe('all');
  });
});

describe('bundleHintsFor', () => {
  it('is active when the credit package and a partner would both be quoted', () => {
    expect(bundleHintsFor(pricing, ['discovery-sprint'], 'launchpad')).toMatchObject([{ bundleId: 'discover-then-build', active: true }]);
    expect(bundleHintsFor(pricing, ['launchpad'], 'discovery-sprint')).toMatchObject([{ active: true }]);
  });

  it('is a pending hint when the other half is missing, and absent for unrelated packages', () => {
    expect(bundleHintsFor(pricing, [], 'launchpad')).toMatchObject([{ active: false }]);
    expect(bundleHintsFor(pricing, ['launchpad'], 'care-growth')).toEqual([]);
  });
});

describe('explainLine', () => {
  const item = priceItem(pricing, sel('launchpad', { clarity: 'exploratory', urgency: 'accelerated', payment: 'prepay' }));
  const selection = sel('launchpad', { clarity: 'exploratory', urgency: 'accelerated', payment: 'prepay' });
  const why = (id: string) => explainLine(pricing, item, selection, item.lines.find((l) => l.id === id)!);

  it('draws each explanation from the content behind the line', () => {
    expect(why('clarity')).toContain(pricing.clarity.find((c) => c.id === 'exploratory')!.hint);
    expect(why('clarity')).toMatch(/25%/);
    expect(why('urgency')).toMatch(/25% shorter/);
    expect(why('payment')).toBe(pricing.payment.find((p) => p.id === 'prepay')!.hint);
    expect(why('base')).toMatch(/starting price/);
  });

  it('explains add-ons and drivers by their hints', () => {
    const rich = priceItem(pricing, sel('launchpad', { addOns: ['ci-cd'], drivers: { integrations: 3 } }));
    const line = (id: string) => rich.lines.find((l) => l.id === id)!;
    expect(explainLine(pricing, rich, undefined, line('addon:ci-cd'))).toBe(pricing.addOns.find((a) => a.id === 'ci-cd')!.hint);
    expect(explainLine(pricing, rich, undefined, line('driver:integrations'))).toMatch(/External systems/);
  });
});

describe('quote visuals', () => {
  it('positions the band and the expected price on a zero-based axis', () => {
    const g = bandGeometry({ low: 13800, expected: 15000, high: 16200 });
    expect(g.hasRange).toBe(true);
    expect(g.lowPct).toBeLessThan(g.expectedPct);
    expect(g.expectedPct).toBeLessThan(g.highPct);
    expect(g.highPct).toBeLessThan(100);
    expect(bandGeometry({ low: 5000, expected: 5000, high: 5000 }).hasRange).toBe(false);
    expect(bandGeometry({ low: 0, expected: 0, high: 0 })).toMatchObject({ lowPct: 0, highPct: 0 });
  });

  it('turns the timeline into contiguous percentages of the whole', () => {
    const phases = buildTimeline(content.process, { min: 6, max: 8 }, '2027-01-11');
    const bars = phaseBars(phases);
    expect(bars).toHaveLength(content.process.phases.length);
    expect(bars[0].left).toBe(0);
    const end = bars.at(-1)!;
    expect(end.left + end.width).toBeCloseTo(100, 0);
    for (let i = 1; i < bars.length; i += 1) expect(bars[i].left).toBeGreaterThanOrEqual(bars[i - 1].left);
    expect(phaseBars([])).toEqual([]);
  });

  it('prices the same quote the page shows', () => {
    const q = priceQuote(pricing, { items: [sel('discovery-sprint'), sel('launchpad')] }, {
      now: new Date('2026-11-30T12:00:00Z'), nextStart: content.engine.capacity.nextStart, process: content.process,
    });
    expect(phaseBars(q.timeline)).toHaveLength(5);
  });
});

describe('ROI URL state', () => {
  it('omits defaults and round-trips changes, writing the share as a percent', () => {
    expect(roiToParams(ROI_EXAMPLE, ROI_EXAMPLE).toString()).toBe('');
    const changed = { ...ROI_EXAMPLE, runsPerWeek: 55, automationShare: 0.75, buildCost: 30000 };
    const query = roiToParams(changed, ROI_EXAMPLE, params('keep=1'));
    expect(query.get('share')).toBe('75');
    expect(query.get('keep')).toBe('1');
    expect(query.has('rate')).toBe(false);
    expect(roiFromParams(query, ROI_EXAMPLE)).toEqual(changed);
  });

  it('ignores junk and keeps the default for anything unusable', () => {
    const read = roiFromParams(params('runs=abc&min=-4&rate=&build=1e3&share=250&months=0.2'), ROI_EXAMPLE);
    expect(read.runsPerWeek).toBe(ROI_EXAMPLE.runsPerWeek);
    expect(read.minutesEach).toBe(ROI_EXAMPLE.minutesEach);
    expect(read.hourlyCost).toBe(ROI_EXAMPLE.hourlyCost);
    expect(read.buildCost).toBe(1000);
    expect(read.automationShare).toBe(1);
    expect(read.horizonMonths).toBe(1);
  });
});

describe('ROI presentation', () => {
  const result = calcRoi(ROI_EXAMPLE);

  it('splits cost and savings so their gap is the engine cumulative net', () => {
    const series = roiSeries(result);
    expect(series).toHaveLength(result.series.length);
    expect(series[0]).toEqual({ month: 0, savings: 0, cost: ROI_EXAMPLE.buildCost, net: -ROI_EXAMPLE.buildCost });
    for (const p of series) expect(p.savings - p.cost).toBe(p.net);
  });

  it('summarises payback in plain English for each outcome', () => {
    expect(paybackLabel(result.paybackMonths)).toBe('5.4 months');
    expect(paybackLabel(0)).toBe('Immediately');
    expect(paybackLabel(null)).toBe('Never');
    expect(roiSummary(ROI_EXAMPLE, result)).toMatch(/pays back in 5\.4 months/);
    const never = { ...ROI_EXAMPLE, yearlyUpkeep: 52000 };
    expect(roiSummary(never, calcRoi(never))).toMatch(/never pays back/);
    const late = { ...ROI_EXAMPLE, horizonMonths: 3 };
    expect(roiSummary(late, calcRoi(late))).toMatch(/beyond your 3-month horizon/);
    expect(roiSummary({ ...ROI_EXAMPLE, runsPerWeek: 0 }, calcRoi({ ...ROI_EXAMPLE, runsPerWeek: 0 }))).toMatch(/Enter how often/);
  });

  it('places the payback marker where the two lines cross', () => {
    const box = { width: 600, height: 300, margin: { top: 10, right: 10, bottom: 30, left: 50 } };
    const chart = roiChart(result, box);
    expect(chart.payback?.month).toBe(result.paybackMonths);
    expect(chart.payback!.x).toBeGreaterThan(chart.plot.left);
    expect(chart.payback!.x).toBeLessThan(chart.plot.right);
    expect(chart.gainArea).not.toBe('');
    expect(chart.lossArea).not.toBe('');
    expect(chart.xTicks[0].value).toBe(0);
    expect(chart.yTicks[0].value).toBe(0);
    expect(chart.yTicks.at(-1)!.y).toBeGreaterThanOrEqual(chart.plot.top);

    const never = calcRoi({ ...ROI_EXAMPLE, yearlyUpkeep: 52000 });
    const flat = roiChart(never, box);
    expect(flat.payback).toBeNull();
    expect(flat.gainArea).toBe('');
    expect(Number.isFinite(flat.x(10))).toBe(true);
  });

  it('builds friendly axes', () => {
    expect(niceTicks(125000)).toEqual([0, 50000, 100000, 150000]);
    expect(niceTicks(0)).toEqual([0]);
    expect(monthTicks(36)).toEqual([0, 6, 12, 18, 24, 30, 36]);
    expect(monthTicks(6)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it('suggests the package nearest the build cost, or none when nothing is close', () => {
    expect(closestPackage(pricing, ROI_EXAMPLE.buildCost)).toMatchObject({ packageId: 'automation-integration' });
    expect(closestPackage(pricing, 0)).toBeNull();
    expect(closestPackage(pricing, 5_000_000)).toBeNull();
  });
});

describe('pricing copy', () => {
  it('derives answers from the pricing data', () => {
    const faqs = derivedPricingFaqs(pricing);
    const text = faqs.map((f) => f.a).join(' ');
    expect(text).toContain(`${pricing.validDays} days`);
    expect(text).toMatch(/plus or minus 8%/);
    expect(text).toMatch(/plus or minus 25%/);
    expect(faqs.some((f) => /final price/.test(f.q))).toBe(pricing.status === 'proposed');
    expect(derivedPricingFaqs({ ...pricing, status: 'approved' }).some((f) => /final price/.test(f.q))).toBe(false);
  });

  it('prefers pricing-related content FAQs and falls back to all of them', () => {
    const general = [{ q: 'Where are you based?', a: 'Boston.' }];
    expect(pricingFaqs(general)).toEqual(general);
    const mixed = [...general, { q: 'How is pricing structured?', a: 'In packages.' }];
    expect(pricingFaqs(mixed)).toEqual([mixed[1]]);
  });

  it('describes a multiplier as a change', () => {
    expect(signedDelta(1.2)).toBe('+20%');
    expect(signedDelta(0.95)).toBe('-5%');
    expect(signedDelta(1)).toBe('No change');
  });
});
