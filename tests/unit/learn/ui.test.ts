import { content } from '../../../source/src/content';
import type { Article, Radar } from '../../../source/src/content/schema';
import {
  activeHeadingId,
  adjacentArticles,
  allTags,
  articleHeadings,
  arcPath,
  decodeAnswers,
  encodeAnswers,
  filterArticles,
  filterRadar,
  firstUnanswered,
  gaugeArcs,
  groupRadar,
  hashString,
  lastUsedLabel,
  layoutRadar,
  polarPoint,
  readinessSummaryText,
  relatedArticles,
  relativeDays,
  reviewMeetingType,
  seededRandom,
  slugifyHeading,
  spiderPoints,
  stepId,
} from '../../../source/src/engine/learn/ui';
import { scoreReadiness } from '../../../source/src/engine/recommend';

const { assessment, radar, insights } = content;

describe('readiness answers in the URL', () => {
  const ids = assessment.questions.map((q) => q.id);

  it('round-trips a full set of answers', () => {
    const answers = Object.fromEntries(ids.map((id, i) => [id, i % 4]));
    const encoded = encodeAnswers(assessment, answers);
    expect(encoded).toHaveLength(ids.length);
    expect(decodeAnswers(assessment, encoded)).toEqual(answers);
  });

  it('uses a dash for gaps and trims trailing blanks', () => {
    expect(encodeAnswers(assessment, { [ids[0]]: 2, [ids[2]]: 1 })).toBe('2-1');
    expect(decodeAnswers(assessment, '2-1')).toEqual({ [ids[0]]: 2, [ids[2]]: 1 });
    expect(encodeAnswers(assessment, {})).toBe('');
  });

  it('ignores junk, out-of-range digits and extra length instead of throwing', () => {
    expect(decodeAnswers(assessment, '9x3')).toEqual({ [ids[2]]: 3 });
    expect(decodeAnswers(assessment, null)).toEqual({});
    const long = decodeAnswers(assessment, '0'.repeat(ids.length + 10));
    expect(Object.keys(long)).toHaveLength(ids.length);
  });

  it('never encodes an answer that is not a valid option index', () => {
    expect(encodeAnswers(assessment, { [ids[0]]: 7, [ids[1]]: -1, [ids[2]]: 1.5 })).toBe('');
  });

  it('finds the first gap, or the total when complete', () => {
    expect(firstUnanswered(assessment, {})).toBe(0);
    expect(firstUnanswered(assessment, { [ids[0]]: 1, [ids[1]]: 1, [ids[3]]: 0 })).toBe(2);
    const all = Object.fromEntries(ids.map((id) => [id, 0]));
    expect(firstUnanswered(assessment, all)).toBe(ids.length);
  });

  it('writes a report that carries the score, weakest dimension and the encoded answers', () => {
    const answers = decodeAnswers(assessment, '0'.repeat(ids.length));
    const result = scoreReadiness(assessment, answers);
    const text = readinessSummaryText(result, { encoded: encodeAnswers(assessment, answers), url: 'https://x.test/?a=0' });
    expect(text).toContain(`${result.overall} out of 100`);
    expect(text).toContain('Weakest dimension');
    expect(text).toContain('Answers: ');
    expect(text).toContain('Link: https://x.test/?a=0');
  });

  it('picks the review meeting type when one exists', () => {
    expect(reviewMeetingType(content.engine.scheduling.meetingTypes)?.id).toBe('adoption-review');
    expect(reviewMeetingType([{ id: 'intro', label: 'Intro call' }])).toBeUndefined();
  });
});

describe('recently used labels', () => {
  const now = new Date('2027-01-10T12:00:00Z');
  const behavior = (last: string) => ({
    signals: { 'readiness-completed': { count: 1, first: last, last } },
    visits: 1,
    lastVisitDay: null,
  });

  it('describes the age of a signal in plain words', () => {
    expect(relativeDays(0)).toBe('today');
    expect(relativeDays(1)).toBe('yesterday');
    expect(relativeDays(5)).toBe('5 days ago');
    expect(lastUsedLabel(behavior('2027-01-10T09:00:00Z'), 'readiness-completed', now)).toBe('today');
    expect(lastUsedLabel(behavior('2027-01-08T09:00:00Z'), 'readiness-completed', now)).toBe('2 days ago');
  });

  it('is null when the signal was never recorded', () => {
    expect(lastUsedLabel(behavior('2027-01-10T09:00:00Z'), 'roi-calculated', now)).toBeNull();
    expect(lastUsedLabel(behavior('2027-01-10T09:00:00Z'), undefined, now)).toBeNull();
  });
});

describe('chart geometry', () => {
  it('measures angles clockwise from straight up', () => {
    expect(polarPoint(100, 100, 50, 0)).toEqual({ x: 100, y: 50 });
    expect(polarPoint(100, 100, 50, 90)).toEqual({ x: 150, y: 100 });
    expect(polarPoint(100, 100, 50, 180)).toEqual({ x: 100, y: 150 });
  });

  it('draws spider vertices proportionally to the score', () => {
    const points = spiderPoints([100, 50, 0, 100], 100, 100, 80);
    expect(points[0]).toEqual({ x: 100, y: 20 });
    expect(points[1]).toEqual({ x: 140, y: 100 });
    expect(points[2]).toEqual({ x: 100, y: 100 });
    expect(points[3]).toEqual({ x: 20, y: 100 });
  });

  it('flags long arcs and leaves an empty gauge blank', () => {
    expect(arcPath(0, 0, 10, 0, 270)).toContain(' 0 1 1 ');
    expect(arcPath(0, 0, 10, 0, 90)).toContain(' 0 0 1 ');
    expect(gaugeArcs(0, 60, 60, 50).value).toBe('');
    expect(gaugeArcs(60, 60, 60, 50).value).not.toBe('');
    expect(gaugeArcs(250, 60, 60, 50).value).toBe(gaugeArcs(100, 60, 60, 50).value);
  });
});

describe('seeded random', () => {
  it('repeats for the same seed and differs for another', () => {
    const a = seededRandom(hashString('typescript'));
    const b = seededRandom(hashString('typescript'));
    const c = seededRandom(hashString('python'));
    const first = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(first);
    expect([c(), c(), c()]).not.toEqual(first);
    expect(first.every((n) => n >= 0 && n < 1)).toBe(true);
  });
});

describe('radar layout', () => {
  const layout = layoutRadar(radar);
  const quadrantIndex = new Map(radar.quadrants.map((q, i) => [q.id, i]));
  const ringIndex = new Map(radar.rings.map((r, i) => [r.id, i]));

  it('places every item exactly once with numbers 1..n ordered by quadrant, ring, label', () => {
    expect(layout.points).toHaveLength(radar.items.length);
    expect(layout.points.map((p) => p.number)).toEqual(radar.items.map((_, i) => i + 1));
    const ordered = layout.points.map((p) => radar.items.find((i) => i.id === p.id)!);
    for (let i = 1; i < ordered.length; i += 1) {
      const [a, b] = [ordered[i - 1], ordered[i]];
      const key = (x: typeof a) => [quadrantIndex.get(x.quadrant)!, ringIndex.get(x.ring)!, x.label];
      const [ka, kb] = [key(a), key(b)];
      expect(ka[0] < kb[0] || (ka[0] === kb[0] && (ka[1] < kb[1] || (ka[1] === kb[1] && String(ka[2]).localeCompare(String(kb[2])) <= 0)))).toBe(true);
    }
  });

  it('is deterministic and does not move an item when other items change', () => {
    expect(layoutRadar(radar).points).toEqual(layout.points);
    const target = radar.items[0];
    const peers = radar.items.filter((i) => i.quadrant !== target.quadrant || i.ring !== target.ring);
    const trimmed: Radar = { ...radar, items: [target, ...peers.slice(0, 3)] };
    const before = layout.byId.get(target.id)!;
    const after = layoutRadar(trimmed).byId.get(target.id)!;
    expect([after.x, after.y]).toEqual([before.x, before.y]);
  });

  it('never lets two dots overlap', () => {
    const min = layout.dotRadius * 2;
    for (let i = 0; i < layout.points.length; i += 1) {
      for (let j = i + 1; j < layout.points.length; j += 1) {
        const a = layout.points[i];
        const b = layout.points[j];
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(min);
      }
    }
  });

  it('keeps each dot inside its own quadrant and ring, clear of the borders', () => {
    for (const p of layout.points) {
      const item = radar.items.find((i) => i.id === p.id)!;
      expect(p.quadrantIndex).toBe(quadrantIndex.get(item.quadrant));
      expect(p.ringIndex).toBe(ringIndex.get(item.ring));
      const dist = Math.hypot(p.x - layout.cx, p.y - layout.cy);
      const inner = p.ringIndex === 0 ? 0 : layout.ringRadii[p.ringIndex - 1];
      expect(dist - layout.dotRadius).toBeGreaterThanOrEqual(inner - 0.5);
      expect(dist + layout.dotRadius).toBeLessThanOrEqual(layout.ringRadii[p.ringIndex] + 0.5);
      const right = p.x > layout.cx;
      const top = p.y < layout.cy;
      const corner = [right && top, !right && top, !right && !top, right && !top][p.quadrantIndex];
      expect(corner).toBe(true);
      expect(Math.abs(p.x - layout.cx)).toBeGreaterThanOrEqual(layout.dotRadius);
      expect(Math.abs(p.y - layout.cy)).toBeGreaterThanOrEqual(layout.dotRadius);
    }
  });

  it('survives a crowded sector without overlapping where there is room', () => {
    const crowded: Radar = {
      ...radar,
      items: Array.from({ length: 14 }, (_, i) => ({
        id: `crowd-${i}`,
        label: `Crowd ${i}`,
        quadrant: radar.quadrants[0].id,
        ring: radar.rings[3].id,
        note: 'x',
      })),
    };
    const result = layoutRadar(crowded);
    expect(result.points).toHaveLength(14);
    const min = result.dotRadius * 2;
    for (let i = 0; i < result.points.length; i += 1) {
      for (let j = i + 1; j < result.points.length; j += 1) {
        expect(Math.hypot(result.points[i].x - result.points[j].x, result.points[i].y - result.points[j].y)).toBeGreaterThanOrEqual(min);
      }
    }
  });
});

describe('radar filters and list', () => {
  const first = radar.items[0];

  it('filters by quadrant, ring and text, all combined', () => {
    expect(filterRadar(radar, {}).size).toBe(radar.items.length);
    const byQuadrant = filterRadar(radar, { quadrant: first.quadrant });
    expect([...byQuadrant].every((id) => radar.items.find((i) => i.id === id)!.quadrant === first.quadrant)).toBe(true);
    const byRing = filterRadar(radar, { ring: first.ring });
    expect(byRing.has(first.id)).toBe(true);
    expect(filterRadar(radar, { query: first.label.toUpperCase() }).has(first.id)).toBe(true);
    expect(filterRadar(radar, { query: 'zzzz-no-such-thing' }).size).toBe(0);
    expect(filterRadar(radar, { quadrant: first.quadrant, ring: first.ring, query: first.label }).has(first.id)).toBe(true);
  });

  it('groups the list by quadrant, inner ring first, using the same numbers as the dots', () => {
    const layout = layoutRadar(radar);
    const groups = groupRadar(radar, layout, new Set([first.id]));
    expect(groups.map((g) => g.quadrantId)).toEqual(radar.quadrants.map((q) => q.id));
    expect(groups.flatMap((g) => g.items)).toHaveLength(radar.items.length);
    for (const group of groups) {
      const rings = group.items.map((i) => radar.rings.findIndex((r) => r.id === i.item.ring));
      expect(rings).toEqual([...rings].sort((a, b) => a - b));
      for (const entry of group.items) {
        expect(entry.number).toBe(layout.byId.get(entry.item.id)!.number);
        expect(entry.matches).toBe(entry.item.id === first.id);
      }
    }
  });

  it('steps through ids with wrap-around', () => {
    expect(stepId(['a', 'b', 'c'], 'c', 1)).toBe('a');
    expect(stepId(['a', 'b', 'c'], 'a', -1)).toBe('c');
    expect(stepId(['a', 'b', 'c'], null, 1)).toBe('a');
    expect(stepId(['a', 'b', 'c'], null, -1)).toBe('c');
    expect(stepId([], 'a', 1)).toBeNull();
  });
});

describe('article helpers', () => {
  const article = (over: Partial<Article> & { id: string }): Article => ({
    title: over.id,
    summary: 'summary',
    date: '2026-01-01',
    readingMinutes: 3,
    tags: ['x'],
    body: [
      { type: 'p', text: 'a' },
      { type: 'h2', text: 'Same Heading' },
      { type: 'h2', text: 'Same heading!' },
    ],
    ...over,
  });

  it('makes heading ids that are url-safe and unique', () => {
    expect(slugifyHeading('Why fixed price?')).toBe('why-fixed-price');
    expect(slugifyHeading('???')).toBe('section');
    const headings = articleHeadings(article({ id: 'a' }));
    expect(headings.map((h) => h.id)).toEqual(['sec-same-heading', 'sec-same-heading-2']);
    expect(headings.map((h) => h.block)).toEqual([1, 2]);
  });

  it('counts tags and filters by tag and text', () => {
    expect(allTags(insights)[0].count).toBeGreaterThanOrEqual(allTags(insights).at(-1)!.count);
    const tag = insights[0].tags[0];
    expect(filterArticles(insights, { tag }).every((a) => a.tags.includes(tag))).toBe(true);
    expect(filterArticles(insights, { query: insights[0].title.toLowerCase() })).toContain(insights[0]);
    expect(filterArticles(insights, { query: 'zzzz-no-such-thing' })).toEqual([]);
  });

  it('ranks related articles by shared tags and track, never including the current one', () => {
    const current = article({ id: 'cur', tags: ['a', 'b'], track: 'build', date: '2026-03-01' });
    const pool = [
      current,
      article({ id: 'none', tags: ['z'], date: '2026-05-01' }),
      article({ id: 'two-tags', tags: ['a', 'b'], date: '2026-02-01' }),
      article({ id: 'track-only', tags: ['z'], track: 'build', date: '2026-01-01' }),
      article({ id: 'one-tag', tags: ['a'], date: '2026-04-01' }),
    ];
    expect(relatedArticles(pool, current, 3).map((a) => a.id)).toEqual(['two-tags', 'track-only', 'one-tag']);
    expect(relatedArticles(pool, current, 10).map((a) => a.id)).not.toContain('cur');
  });

  it('finds newer and older neighbours in a newest-first list', () => {
    const list = [article({ id: 'c' }), article({ id: 'b' }), article({ id: 'a' })];
    expect(adjacentArticles(list, 'b')).toEqual({ newer: list[0], older: list[2] });
    expect(adjacentArticles(list, 'c').newer).toBeNull();
    expect(adjacentArticles(list, 'a').older).toBeNull();
    expect(adjacentArticles(list, 'missing')).toEqual({ newer: null, older: null });
  });

  it('chooses the heading the reader has scrolled into', () => {
    const tops = [
      { id: 'one', top: 120 },
      { id: 'two', top: 600 },
      { id: 'three', top: 1400 },
    ];
    expect(activeHeadingId(tops, 100)).toBe('one');
    expect(activeHeadingId([{ id: 'one', top: 50 }, { id: 'two', top: 600 }], 100)).toBe('one');
    expect(activeHeadingId([{ id: 'one', top: -300 }, { id: 'two', top: 90 }, { id: 'three', top: 400 }], 100)).toBe('two');
    expect(activeHeadingId([], 100)).toBeNull();
  });
});
