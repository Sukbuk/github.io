import type { Article, Assessment, Radar, RadarItem } from '../../content/schema';
import type { ReadinessAnswers, ReadinessResult } from '../recommend';
import type { Behavior } from '../runtime/behavior';
import type { Signal } from '../runtime/signals';

/**
 * Pure view logic for the toolkit and the insights pages: the shareable readiness URL, SVG chart
 * geometry, the deterministic technology radar layout and the article helpers. No React, no DOM.
 */

/* ------------------------------------------------------------------ readiness answers in a URL */

const UNANSWERED = '-';

/**
 * One character per question in assessment order: the chosen option index, or "-" for a question
 * left blank. Trailing blanks are trimmed, so a half-finished assessment stays short ("21-3").
 */
export function encodeAnswers(assessment: Assessment, answers: ReadinessAnswers): string {
  const chars = assessment.questions.map((q) => {
    const value = Object.hasOwn(answers, q.id) ? answers[q.id] : undefined;
    return value !== undefined && Number.isInteger(value) && value >= 0 && value < q.options.length
      ? String(value)
      : UNANSWERED;
  });
  return chars.join('').replace(/-+$/, '');
}

/** Tolerant inverse of `encodeAnswers`: unknown characters, out-of-range digits and extra length are ignored. */
export function decodeAnswers(assessment: Assessment, encoded: string | null | undefined): ReadinessAnswers {
  const answers: ReadinessAnswers = {};
  if (!encoded) return answers;
  assessment.questions.forEach((q, i) => {
    const char = encoded[i];
    if (char === undefined || !/^\d$/.test(char)) return;
    const value = Number(char);
    if (value < q.options.length) answers[q.id] = value;
  });
  return answers;
}

/** Index of the first unanswered question; equals the question count when every question is answered. */
export function firstUnanswered(assessment: Assessment, answers: ReadinessAnswers): number {
  const index = assessment.questions.findIndex((q) => !Object.hasOwn(answers, q.id));
  return index === -1 ? assessment.questions.length : index;
}

/** Rounded minutes to answer every question, never below one. */
export function estimateMinutes(questionCount: number, secondsPerQuestion = 20): number {
  return Math.max(1, Math.round((questionCount * secondsPerQuestion) / 60));
}

/** Plain-text report for the optional "email me this report" message. */
export function readinessSummaryText(result: ReadinessResult, opts: { encoded: string; url?: string }): string {
  const lines = [
    `Readiness self-assessment: ${result.level.label}, ${result.overall} out of 100 (${result.answered} of ${result.total} questions).`,
    '',
    ...result.dimensions.map((d) => `${d.label}: ${d.score}`),
  ];
  const weakest = result.dimensions.find((d) => d.id === result.weakest);
  if (weakest) lines.push('', `Weakest dimension: ${weakest.label}.`);
  if (result.nextStep) lines.push(`Suggested next step: ${result.nextStep.headline}`);
  lines.push('', `Answers: ${opts.encoded || UNANSWERED}`);
  if (opts.url) lines.push(`Link: ${opts.url}`);
  return lines.join('\n');
}

/** The meeting type that best fits "review my results", matched on its id or label. */
export function reviewMeetingType<T extends { id: string; label: string }>(types: readonly T[]): T | undefined {
  return types.find((t) => /review/i.test(t.id) || /review/i.test(t.label));
}

/* ------------------------------------------------------------------------- recently used labels */

const DAY_MS = 86_400_000;

/** Whole calendar-agnostic days between two instants, never negative. */
export function daysBetween(fromIso: string, now: Date): number {
  const from = Date.parse(fromIso);
  if (Number.isNaN(from)) return 0;
  return Math.max(0, Math.floor((now.getTime() - from) / DAY_MS));
}

export function relativeDays(days: number): string {
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return `${days} days ago`;
}

/** "today", "yesterday" or "3 days ago" for the last time a signal was recorded; null if never. */
export function lastUsedLabel(behavior: Behavior, signal: Signal | undefined, now: Date): string | null {
  const entry = signal ? behavior.signals[signal] : undefined;
  return entry ? relativeDays(daysBetween(entry.last, now)) : null;
}

/* ------------------------------------------------------------------------------ chart geometry */

export interface Point {
  x: number;
  y: number;
}

const round = (n: number) => Math.round(n * 100) / 100;

/** A point on a circle; 0 degrees is straight up and angles run clockwise. */
export function polarPoint(cx: number, cy: number, r: number, degrees: number): Point {
  const radians = (degrees * Math.PI) / 180;
  return { x: round(cx + r * Math.sin(radians)), y: round(cy - r * Math.cos(radians)) };
}

/** SVG arc path along a circle from `startDeg` to `endDeg` (clockwise, 0 = up). */
export function arcPath(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const from = polarPoint(cx, cy, r, startDeg);
  const to = polarPoint(cx, cy, r, endDeg);
  const large = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
  return `M ${from.x} ${from.y} A ${r} ${r} 0 ${large} 1 ${to.x} ${to.y}`;
}

export interface GaugeGeometry {
  track: string;
  value: string;
  start: number;
  end: number;
}

/** A gauge sweeping `sweep` degrees, centred on the bottom gap, filled to `value` (0 to 100). */
export function gaugeArcs(value: number, cx: number, cy: number, r: number, sweep = 270): GaugeGeometry {
  const start = 180 + (360 - sweep) / 2;
  const end = start + sweep;
  const clamped = Math.min(100, Math.max(0, value));
  const filled = start + (sweep * clamped) / 100;
  return {
    track: arcPath(cx, cy, r, start, end),
    // A zero-length arc renders nothing, which is what an empty gauge should look like.
    value: clamped === 0 ? '' : arcPath(cx, cy, r, start, Math.min(filled, end - 0.01)),
    start,
    end,
  };
}

/** Axis angles for a spider chart with `count` axes, starting at the top. */
export function axisAngles(count: number): number[] {
  return Array.from({ length: count }, (_, i) => (360 / count) * i);
}

/** Vertices of a spider chart polygon for values of 0 to 100. */
export function spiderPoints(values: readonly number[], cx: number, cy: number, radius: number): Point[] {
  const angles = axisAngles(values.length);
  return values.map((v, i) => polarPoint(cx, cy, (radius * Math.min(100, Math.max(0, v))) / 100, angles[i]));
}

export const pointsAttr = (points: readonly Point[]) => points.map((p) => `${p.x},${p.y}`).join(' ');

/* -------------------------------------------------------------------------------- tech radar */

export const RADAR_SIZE = 640;
export const RADAR_DOT_RADIUS = 13;
const RING_GAP = 4;

/** Quadrant index to the corner it occupies: 0 top right, 1 top left, 2 bottom left, 3 bottom right. */
const CORNERS: readonly { sx: 1 | -1; sy: 1 | -1 }[] = [
  { sx: 1, sy: -1 },
  { sx: -1, sy: -1 },
  { sx: -1, sy: 1 },
  { sx: 1, sy: 1 },
];

export const quadrantCorner = (quadrantIndex: number) => CORNERS[quadrantIndex % CORNERS.length];

/** FNV-1a, so a given id always seeds the same random stream. */
export function hashString(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32: a tiny seeded generator returning floats in [0, 1). */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface RadarPoint {
  id: string;
  /** 1-based number printed inside the dot and used in the list view. */
  number: number;
  x: number;
  y: number;
  quadrantIndex: number;
  ringIndex: number;
}

export interface RadarLayout {
  size: number;
  cx: number;
  cy: number;
  radius: number;
  dotRadius: number;
  /** Outer radius of each ring, innermost first. */
  ringRadii: number[];
  points: RadarPoint[];
  byId: ReadonlyMap<string, RadarPoint>;
}

/** Ring outer radii as fractions of the radar radius: inner rings get proportionally more room. */
export function ringRadii(ringCount: number, radius: number): number[] {
  return Array.from({ length: ringCount }, (_, i) => round(radius * ((i + 1) / ringCount) ** 0.75));
}

interface Attempt {
  /** Keep-out margin from ring borders and the axes. */
  margin: number;
  /** Extra clearance between dot edges. */
  gap: number;
}

/**
 * Where every item sits. A pure function of the data: items are placed sector by sector (a quadrant
 * and a ring), in id order, each from a stream seeded by its own id, choosing the best of several
 * candidates (the one farthest from its neighbours). Keep-out margins around ring borders and axes
 * mean dots in different sectors can never touch, so only a sector's own items need checking.
 */
export function layoutRadar(radar: Radar, opts: { size?: number; dotRadius?: number } = {}): RadarLayout {
  const size = opts.size ?? RADAR_SIZE;
  const dotRadius = opts.dotRadius ?? RADAR_DOT_RADIUS;
  const cx = size / 2;
  const cy = size / 2;
  const radius = size / 2 - 8;
  const radii = ringRadii(radar.rings.length, radius);

  const quadrantIndex = new Map(radar.quadrants.map((q, i) => [q.id, i]));
  const ringIndex = new Map(radar.rings.map((r, i) => [r.id, i]));

  const known = radar.items.filter((item) => quadrantIndex.has(item.quadrant) && ringIndex.has(item.ring));
  const numbered = [...known].sort(
    (a, b) =>
      quadrantIndex.get(a.quadrant)! - quadrantIndex.get(b.quadrant)! ||
      ringIndex.get(a.ring)! - ringIndex.get(b.ring)! ||
      a.label.localeCompare(b.label) ||
      a.id.localeCompare(b.id),
  );
  const numberOf = new Map(numbered.map((item, i) => [item.id, i + 1]));

  const attempts: Attempt[] = [
    { margin: dotRadius + RING_GAP, gap: RING_GAP },
    { margin: dotRadius + 2, gap: 2 },
    { margin: dotRadius, gap: 0 },
  ];

  const points: RadarPoint[] = [];
  const sectors = new Map<string, RadarItem[]>();
  for (const item of known) {
    const key = `${item.quadrant}|${item.ring}`;
    sectors.set(key, [...(sectors.get(key) ?? []), item]);
  }

  for (const items of sectors.values()) {
    const first = items[0];
    const qi = quadrantIndex.get(first.quadrant)!;
    const ri = ringIndex.get(first.ring)!;
    const inner = ri === 0 ? 0 : radii[ri - 1];
    const outer = radii[ri];
    const { sx, sy } = quadrantCorner(qi);
    const placed: Point[] = [];

    for (const item of [...items].sort((a, b) => a.id.localeCompare(b.id))) {
      const random = seededRandom(hashString(item.id));
      let chosen: Point | null = null;

      for (const attempt of attempts) {
        const lo = Math.max(inner + (ri === 0 ? 0 : attempt.margin), 0);
        const hi = outer - attempt.margin;
        if (hi <= lo) continue;
        const minGap = dotRadius * 2 + attempt.gap;
        let best: { point: Point; clearance: number } | null = null;
        let valid = 0;

        for (let tries = 0; tries < 400 && valid < 40; tries += 1) {
          const r = Math.sqrt(lo * lo + random() * (hi * hi - lo * lo));
          const theta = random() * (Math.PI / 2);
          const dx = r * Math.cos(theta);
          const dy = r * Math.sin(theta);
          if (dx < attempt.margin || dy < attempt.margin) continue;
          const clearance = placed.reduce((min, p) => Math.min(min, Math.hypot(p.x - dx, p.y - dy)), Infinity);
          if (clearance < minGap) continue;
          valid += 1;
          if (!best || clearance > best.clearance) best = { point: { x: dx, y: dy }, clearance };
        }
        if (best) {
          chosen = best.point;
          break;
        }
      }

      if (!chosen) {
        // The sector is too crowded for any margin: spread items along the ring's mid-line.
        const index = placed.length;
        const mid = (Math.max(inner, 0) + outer) / 2;
        const theta = (Math.PI / 2) * ((index + 1) / (items.length + 1));
        chosen = { x: mid * Math.cos(theta), y: mid * Math.sin(theta) };
      }
      placed.push(chosen);
      points.push({
        id: item.id,
        number: numberOf.get(item.id)!,
        x: round(cx + sx * chosen.x),
        y: round(cy + sy * chosen.y),
        quadrantIndex: qi,
        ringIndex: ri,
      });
    }
  }

  points.sort((a, b) => a.number - b.number);
  return { size, cx, cy, radius, dotRadius, ringRadii: radii, points, byId: new Map(points.map((p) => [p.id, p])) };
}

export interface RadarFilter {
  quadrant?: string | null;
  ring?: string | null;
  query?: string;
}

const terms = (query: string | undefined) => (query ?? '').toLowerCase().split(/\s+/).filter(Boolean);

/** Ids of the items that pass the quadrant, ring and text filters. Text matches label, note, ring and quadrant. */
export function filterRadar(radar: Radar, filter: RadarFilter): Set<string> {
  const ringLabel = new Map(radar.rings.map((r) => [r.id, r.label]));
  const quadrantLabel = new Map(radar.quadrants.map((q) => [q.id, q.label]));
  const wanted = terms(filter.query);
  const matches = new Set<string>();
  for (const item of radar.items) {
    if (filter.quadrant && item.quadrant !== filter.quadrant) continue;
    if (filter.ring && item.ring !== filter.ring) continue;
    const haystack = [item.label, item.note, ringLabel.get(item.ring), quadrantLabel.get(item.quadrant)]
      .join(' ')
      .toLowerCase();
    if (wanted.every((term) => haystack.includes(term))) matches.add(item.id);
  }
  return matches;
}

export interface RadarGroup {
  quadrantId: string;
  label: string;
  items: { item: RadarItem; number: number; ringLabel: string; matches: boolean }[];
}

/** The list view: items per quadrant ordered inner ring first, then by label, each with its dot number. */
export function groupRadar(radar: Radar, layout: RadarLayout, matches: ReadonlySet<string>): RadarGroup[] {
  const ringOrder = new Map(radar.rings.map((r, i) => [r.id, i]));
  const ringLabel = new Map(radar.rings.map((r) => [r.id, r.label]));
  return radar.quadrants.map((q) => ({
    quadrantId: q.id,
    label: q.label,
    items: radar.items
      .filter((item) => item.quadrant === q.id)
      .sort(
        (a, b) => (ringOrder.get(a.ring) ?? 0) - (ringOrder.get(b.ring) ?? 0) || a.label.localeCompare(b.label),
      )
      .map((item) => ({
        item,
        number: layout.byId.get(item.id)?.number ?? 0,
        ringLabel: ringLabel.get(item.ring) ?? item.ring,
        matches: matches.has(item.id),
      })),
  }));
}

/** The id `delta` places along `ids` from `current`, wrapping; the first id when nothing is current. */
export function stepId(ids: readonly string[], current: string | null, delta: number): string | null {
  if (ids.length === 0) return null;
  const at = current ? ids.indexOf(current) : -1;
  if (at === -1) return ids[delta < 0 ? ids.length - 1 : 0];
  return ids[(at + delta + ids.length) % ids.length];
}

/* ------------------------------------------------------------------------------------ articles */

export function slugifyHeading(text: string): string {
  return (
    text
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'section'
  );
}

export interface Heading {
  id: string;
  text: string;
  /** Index of the block in `article.body`. */
  block: number;
}

/** The h2 blocks with unique, stable element ids (prefixed so they cannot collide with page ids). */
export function articleHeadings(article: Article): Heading[] {
  const used = new Map<string, number>();
  const headings: Heading[] = [];
  article.body.forEach((block, index) => {
    if (block.type !== 'h2') return;
    const base = `sec-${slugifyHeading(block.text)}`;
    const seen = used.get(base) ?? 0;
    used.set(base, seen + 1);
    headings.push({ id: seen === 0 ? base : `${base}-${seen + 1}`, text: block.text, block: index });
  });
  return headings;
}

export const readingTimeLabel = (minutes: number) => `${minutes} min read`;

export function allTags(articles: readonly Article[]): { tag: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const article of articles) for (const tag of article.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  return [...counts]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

export function filterArticles(
  articles: readonly Article[],
  filter: { tag?: string | null; query?: string },
): Article[] {
  const wanted = terms(filter.query);
  return articles.filter((article) => {
    if (filter.tag && !article.tags.includes(filter.tag)) return false;
    const haystack = [article.title, article.summary, article.tags.join(' ')].join(' ').toLowerCase();
    return wanted.every((term) => haystack.includes(term));
  });
}

/** Other articles ranked by shared tags, with a bonus for the same track; newest first on ties. */
export function relatedArticles(articles: readonly Article[], current: Article, limit = 3): Article[] {
  return articles
    .filter((a) => a.id !== current.id)
    .map((a) => ({
      article: a,
      score: a.tags.filter((t) => current.tags.includes(t)).length + (a.track && a.track === current.track ? 2 : 0),
    }))
    .sort((x, y) => y.score - x.score || y.article.date.localeCompare(x.article.date))
    .slice(0, limit)
    .map((entry) => entry.article);
}

/** Neighbours in a newest-first list: the next newer and the next older article. */
export function adjacentArticles(
  articles: readonly Article[],
  id: string,
): { newer: Article | null; older: Article | null } {
  const index = articles.findIndex((a) => a.id === id);
  if (index === -1) return { newer: null, older: null };
  return { newer: articles[index - 1] ?? null, older: articles[index + 1] ?? null };
}

/** The heading the reader is in: the last one whose top has scrolled to or above `offset`. */
export function activeHeadingId(tops: readonly { id: string; top: number }[], offset: number): string | null {
  let active: string | null = tops[0]?.id ?? null;
  for (const entry of tops) if (entry.top - offset <= 0) active = entry.id;
  return active;
}
