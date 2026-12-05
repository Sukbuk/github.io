import { content } from '../../../source/src/content';
import type { Finder } from '../../../source/src/content/schema';
import { nextQuestion, rankPackages, recommend } from '../../../source/src/engine/recommend';

const { finder } = content;
const packageIds = content.packages.map((p) => p.id);

const fixture: Finder = {
  fallback: 'b',
  questions: [
    {
      id: 'goal',
      prompt: 'Goal',
      options: [
        { id: 'one', label: 'Option one', weights: { a: 4, b: 2, c: 1 }, sets: {} },
        { id: 'two', label: 'Option two', weights: { c: 5 }, sets: { clarity: 'unknowns' } },
        { id: 'tie', label: 'Option tie', weights: { a: 2, c: 2 }, sets: {} },
      ],
    },
    {
      id: 'stage',
      prompt: 'Stage',
      options: [
        { id: 'idea', label: 'Idea', weights: { b: 3 }, sets: { clarity: 'exploratory' } },
        { id: 'live', label: 'Live', weights: {}, sets: { clarity: 'defined' } },
      ],
    },
    {
      id: 'urgency',
      prompt: 'Urgency',
      options: [
        { id: 'asap', label: 'Soon', weights: {}, sets: { urgency: 'accelerated' } },
        { id: 'later', label: 'Later', weights: {}, sets: { urgency: 'flexible' } },
      ],
    },
  ],
};

const ids = (ranked: { packageId: string }[]) => ranked.map((r) => r.packageId);

describe('rankPackages', () => {
  it('sums chosen option weights and explains each contribution', () => {
    const ranked = rankPackages(fixture, { goal: 'one', stage: 'idea' }, ['a', 'b', 'c']);
    expect(ranked.map((r) => [r.packageId, r.score])).toEqual([['b', 5], ['a', 4], ['c', 1]]);
    expect(ranked[0].reasons).toEqual(['Option one', 'Idea']);
    expect(ranked[1].reasons).toEqual(['Option one']);
    expect(ranked[0].share).toBeCloseTo(0.5);
    expect(ranked.reduce((sum, r) => sum + r.share, 0)).toBeCloseTo(1);
  });

  it('breaks ties by the caller package order', () => {
    expect(ids(rankPackages(fixture, { goal: 'tie' }, ['c', 'a']))).toEqual(['c', 'a']);
    expect(ids(rankPackages(fixture, { goal: 'tie' }, ['a', 'c']))).toEqual(['a', 'c']);
    expect(ids(rankPackages(fixture, { goal: 'two' }, ['x', 'c', 'a', 'y']))).toEqual(['c', 'x', 'a', 'y']);
  });

  it('ignores unknown questions and options, and packages the caller did not list', () => {
    const ranked = rankPackages(fixture, { goal: 'nope', ghost: 'one', stage: 'idea' }, ['a', 'b']);
    expect(ranked.map((r) => [r.packageId, r.score])).toEqual([['b', 3], ['a', 0]]);
  });

  it('puts the fallback first when nothing scores, then the rest in order', () => {
    const ranked = rankPackages(fixture, {}, ['a', 'b', 'c']);
    expect(ids(ranked)).toEqual(['b', 'a', 'c']);
    expect(ranked.every((r) => r.score === 0 && r.share === 0 && r.reasons.length === 0)).toBe(true);
    expect(ids(rankPackages(fixture, { urgency: 'asap' }, ['a', 'b', 'c']))).toEqual(['b', 'a', 'c']);
  });

  it('does not treat inherited object keys as answers', () => {
    const inherited = Object.create({ goal: 'two' }) as Record<string, string>;
    expect(rankPackages(fixture, inherited, ['a', 'b', 'c'])).toEqual(rankPackages(fixture, {}, ['a', 'b', 'c']));
  });

  it('tolerates options without weights or sets, as raw JSON content has', () => {
    const bare = {
      fallback: 'b',
      questions: [{ id: 'goal', prompt: 'g', options: [{ id: 'one', label: 'One' }, { id: 'two', label: 'Two' }] }],
    } as unknown as Finder;
    expect(ids(rankPackages(bare, { goal: 'one' }, ['a', 'b']))).toEqual(['b', 'a']);
    expect(recommend(bare, { goal: 'one' }, ['a', 'b']).defaults).toEqual({});
  });
});

describe('recommend', () => {
  it('returns the primary, defaults and progress', () => {
    const rec = recommend(fixture, { goal: 'one', stage: 'idea', urgency: 'asap' }, ['a', 'b', 'c']);
    expect(rec.primary?.packageId).toBe('b');
    expect(rec.defaults).toEqual({ clarity: 'exploratory', urgency: 'accelerated' });
    expect([rec.answered, rec.total, rec.complete]).toEqual([3, 3, true]);
  });

  it('keeps up to two alternatives that score above zero and reach 40% of the primary', () => {
    const wide: Finder = {
      ...fixture,
      questions: [
        {
          id: 'goal',
          prompt: 'g',
          options: [
            { id: 'one', label: 'One', weights: { a: 10, b: 6, c: 4, d: 5, e: 3 }, sets: {} },
            { id: 'two', label: 'Two', weights: {}, sets: {} },
          ],
        },
        fixture.questions[1],
      ],
    };
    const rec = recommend(wide, { goal: 'one' }, ['a', 'b', 'c', 'd', 'e', 'f']);
    expect(rec.primary?.packageId).toBe('a');
    expect(ids(rec.alternatives)).toEqual(['b', 'd']);
    expect(ids(recommend(wide, { goal: 'one' }, ['a', 'c', 'e', 'f']).alternatives)).toEqual(['c']);
    expect(recommend(wide, {}, ['a', 'b']).alternatives).toEqual([]);
  });

  it('lets later questions override earlier defaults and reports partial progress', () => {
    expect(recommend(fixture, { goal: 'two' }, ['a', 'b', 'c']).defaults).toEqual({ clarity: 'unknowns' });
    const rec = recommend(fixture, { stage: 'live', goal: 'two' }, ['a', 'b', 'c']);
    expect(rec.defaults).toEqual({ clarity: 'defined' });
    expect([rec.answered, rec.complete]).toEqual([2, false]);
    expect(rec.primary?.packageId).toBe('c');
  });

  it('has no primary only when there are no packages', () => {
    const rec = recommend(fixture, {}, []);
    expect(rec.primary).toBeNull();
    expect(rec.alternatives).toEqual([]);
  });
});

describe('nextQuestion', () => {
  it('returns the first unanswered question and ends with null', () => {
    expect(nextQuestion(fixture, {})?.id).toBe('goal');
    expect(nextQuestion(fixture, { goal: 'one' })?.id).toBe('stage');
    expect(nextQuestion(fixture, { goal: 'one', urgency: 'later' })?.id).toBe('stage');
    expect(nextQuestion(fixture, { goal: 'bogus' })?.id).toBe('goal');
    expect(nextQuestion(fixture, { goal: 'one', stage: 'live', urgency: 'later' })).toBeNull();
  });
});

describe('with the site content', () => {
  it('only weights and falls back to packages that exist', () => {
    const known = new Set(packageIds);
    expect(known.has(finder.fallback)).toBe(true);
    const unknown = finder.questions.flatMap((q) =>
      q.options.flatMap((o) =>
        Object.keys(o.weights ?? {})
          .filter((id) => !known.has(id))
          .map((id) => `${q.id}/${o.id}: ${id}`),
      ),
    );
    expect(unknown).toEqual([]);
  });

  it('leads with the fallback before any answer', () => {
    expect(recommend(finder, {}, packageIds).primary?.packageId).toBe(finder.fallback);
  });

  it('recommends by answers and derives quote defaults', () => {
    const rec = recommend(finder, { goal: 'automate', stage: 'defined', scale: 'department', urgency: 'asap' }, packageIds);
    expect(rec.primary?.packageId).toBe('automation-integration');
    expect(rec.primary?.reasons).toContain('Automate manual work');
    expect(rec.defaults).toEqual({ clarity: 'defined', urgency: 'accelerated' });
    expect(rec.complete).toBe(true);

    const idea = recommend(finder, { goal: 'build-new', stage: 'idea' }, packageIds);
    expect(idea.primary?.packageId).toBe('discovery-sprint');
    expect(idea.defaults.clarity).toBe('exploratory');
  });
});
