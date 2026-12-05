import type { Assessment } from '../../content/schema';

/** Question id -> chosen option index (0 = least mature). */
export type ReadinessAnswers = Record<string, number>;

export interface DimensionScore {
  id: string;
  label: string;
  /** 0 to 100; 0 when nothing in the dimension is answered. */
  score: number;
  answered: number;
  total: number;
}

export interface ReadinessResult {
  complete: boolean;
  answered: number;
  total: number;
  /** 0 to 100 across answered questions only; 0 when none are answered. */
  overall: number;
  dimensions: DimensionScore[];
  level: { id: string; label: string; summary: string };
  /** The lowest-scoring dimension that has at least one answer. */
  weakest: string | null;
  nextStep: { dimension: string; packageId: string; headline: string; body: string } | null;
}

const percent = (fraction: number) => Math.round(fraction * 100);

export function scoreReadiness(assessment: Assessment, answers: ReadinessAnswers): ReadinessResult {
  // Each answered question contributes its option index as a fraction of the highest index.
  const fractions = new Map<string, number>();
  for (const question of assessment.questions) {
    const value = Object.hasOwn(answers, question.id) ? answers[question.id] : undefined;
    if (value !== undefined && Number.isInteger(value) && value >= 0 && value < question.options.length) {
      fractions.set(question.id, value / (question.options.length - 1));
    }
  }

  const mean = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0);

  const dimensions: DimensionScore[] = assessment.dimensions.map((dimension) => {
    const questions = assessment.questions.filter((q) => q.dimension === dimension.id);
    const scored = questions.flatMap((q) => fractions.get(q.id) ?? []);
    return {
      id: dimension.id,
      label: dimension.label,
      score: percent(mean(scored)),
      answered: scored.length,
      total: questions.length,
    };
  });

  const overall = percent(mean([...fractions.values()]));

  const byMin = [...assessment.levels].sort((a, b) => a.min - b.min);
  const reached = byMin.filter((l) => l.min <= overall).pop() ?? byMin[0];

  let weakest: DimensionScore | null = null;
  for (const dimension of dimensions) {
    if (dimension.answered > 0 && (!weakest || dimension.score < weakest.score)) weakest = dimension;
  }
  const weakestId = weakest ? weakest.id : null;
  const step = weakestId ? assessment.nextSteps.find((s) => s.dimension === weakestId) : undefined;

  return {
    complete: fractions.size === assessment.questions.length,
    answered: fractions.size,
    total: assessment.questions.length,
    overall,
    dimensions,
    level: { id: reached.id, label: reached.label, summary: reached.summary },
    weakest: weakestId,
    nextStep: step
      ? { dimension: step.dimension, packageId: step.packageId, headline: step.headline, body: step.body }
      : null,
  };
}
