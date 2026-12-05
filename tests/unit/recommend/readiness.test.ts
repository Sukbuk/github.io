import { content } from '../../../source/src/content';
import type { Assessment } from '../../../source/src/content/schema';
import { scoreReadiness, type ReadinessAnswers } from '../../../source/src/engine/recommend';

const { assessment } = content;

const answerAll = (byDimension: Record<string, number>): ReadinessAnswers =>
  Object.fromEntries(assessment.questions.map((q) => [q.id, byDimension[q.dimension]]));

describe('scoreReadiness with the site content', () => {
  it('is empty and neutral before any answer', () => {
    const r = scoreReadiness(assessment, {});
    expect([r.complete, r.answered, r.total, r.overall]).toEqual([false, 0, 8, 0]);
    expect(r.level.id).toBe('starting');
    expect(r.weakest).toBeNull();
    expect(r.nextStep).toBeNull();
    expect(r.dimensions.map((d) => [d.id, d.score, d.answered, d.total])).toEqual([
      ['process', 0, 0, 2],
      ['data', 0, 0, 2],
      ['automation', 0, 0, 2],
      ['people', 0, 0, 2],
    ]);
  });

  it('scores the most mature answers at 100 and breaks the tie in manifest order', () => {
    const r = scoreReadiness(assessment, answerAll({ process: 3, data: 3, automation: 3, people: 3 }));
    expect([r.complete, r.overall, r.level.id]).toEqual([true, 100, 'optimising']);
    expect(r.weakest).toBe('process');
    expect(r.nextStep?.packageId).toBe('adoption-sprint');
  });

  it('scores the least mature answers at 0 as complete, not empty', () => {
    const r = scoreReadiness(assessment, answerAll({ process: 0, data: 0, automation: 0, people: 0 }));
    expect([r.complete, r.answered, r.overall, r.level.id]).toEqual([true, 8, 0, 'starting']);
    expect(r.weakest).toBe('process');
  });

  it('finds the weakest dimension and its next step', () => {
    const r = scoreReadiness(assessment, answerAll({ process: 3, data: 0, automation: 2, people: 1 }));
    expect(r.dimensions.map((d) => d.score)).toEqual([100, 0, 67, 33]);
    expect(r.overall).toBe(50);
    expect(r.level).toMatchObject({ id: 'developing', label: 'Developing' });
    expect(r.weakest).toBe('data');
    expect(r.nextStep).toEqual(assessment.nextSteps.find((s) => s.dimension === 'data'));
  });

  it('breaks weakest ties by manifest order', () => {
    const r = scoreReadiness(assessment, answerAll({ process: 3, data: 0, automation: 0, people: 3 }));
    expect(r.weakest).toBe('data');
  });

  it('scores only what has been answered', () => {
    const r = scoreReadiness(assessment, { 'automation-repeat': 1 });
    expect([r.complete, r.answered, r.overall]).toEqual([false, 1, 33]);
    expect(r.weakest).toBe('automation');
    expect(r.dimensions.find((d) => d.id === 'automation')).toMatchObject({ score: 33, answered: 1, total: 2 });
    expect(r.dimensions.find((d) => d.id === 'process')).toMatchObject({ score: 0, answered: 0 });
    expect(r.nextStep?.packageId).toBe('automation-integration');
  });

  it('rounds the mean of the option indexes', () => {
    expect(scoreReadiness(assessment, { 'data-connection': 1, 'data-trust': 2 }).dimensions[1].score).toBe(50);
    expect(scoreReadiness(assessment, { 'data-connection': 2 }).overall).toBe(67);
  });

  it('ignores unknown questions and out-of-range or non-integer answers', () => {
    const r = scoreReadiness(assessment, {
      'process-standards': 4,
      'process-friction': -1,
      'data-connection': 1.5,
      'data-trust': Number.NaN,
      'people-skills': '2' as unknown as number,
      'not-a-question': 3,
    });
    expect([r.answered, r.overall, r.weakest, r.nextStep]).toEqual([0, 0, null, null]);
  });

  it('has a next step for every dimension, each naming a real package', () => {
    const packageIds = new Set(content.packages.map((p) => p.id));
    for (const dimension of assessment.dimensions) {
      const step = assessment.nextSteps.find((s) => s.dimension === dimension.id);
      expect(step, dimension.id).toBeDefined();
      expect(packageIds.has(step!.packageId), step!.packageId).toBe(true);
    }
  });
});

describe('level thresholds', () => {
  // Ten questions in one dimension, so the answer sum maps straight to overall = round(sum / 30 * 100).
  const ladder: Assessment = {
    dimensions: [{ id: 'd', label: 'D', summary: 's' }],
    questions: Array.from({ length: 10 }, (_, i) => ({
      id: `q${i}`,
      dimension: 'd',
      prompt: 'p',
      options: ['a', 'b', 'c', 'd'],
    })),
    // Deliberately unsorted: the highest level whose min is reached must win regardless of order.
    levels: [
      { id: 'high', label: 'High', min: 80, summary: 'h' },
      { id: 'low', label: 'Low', min: 0, summary: 'l' },
      { id: 'top', label: 'Top', min: 95, summary: 't' },
      { id: 'mid', label: 'Mid', min: 55, summary: 'm' },
      { id: 'lower-mid', label: 'Lower mid', min: 30, summary: 'lm' },
    ],
    nextSteps: [],
  };

  const levelFor = (sum: number) => {
    const answers: ReadinessAnswers = {};
    let remaining = sum;
    for (const q of ladder.questions) {
      const value = Math.min(3, remaining);
      answers[q.id] = value;
      remaining -= value;
    }
    return scoreReadiness(ladder, answers);
  };

  it('picks the highest level whose minimum has been reached', () => {
    expect([levelFor(8).overall, levelFor(8).level.id]).toEqual([27, 'low']);
    expect([levelFor(9).overall, levelFor(9).level.id]).toEqual([30, 'lower-mid']);
    expect([levelFor(17).overall, levelFor(17).level.id]).toEqual([57, 'mid']);
    expect([levelFor(23).overall, levelFor(23).level.id]).toEqual([77, 'mid']);
    expect([levelFor(24).overall, levelFor(24).level.id]).toEqual([80, 'high']);
    expect([levelFor(30).overall, levelFor(30).level.id]).toEqual([100, 'top']);
  });

  it('returns no next step when the content has none for the weakest dimension', () => {
    const r = levelFor(12);
    expect(r.weakest).toBe('d');
    expect(r.nextStep).toBeNull();
  });
});
