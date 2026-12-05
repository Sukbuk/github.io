import type { Finder, FinderQuestion } from '../../content/schema';

/** Question id -> chosen option id. */
export type FinderAnswers = Record<string, string>;

export interface RankedPackage {
  packageId: string;
  score: number;
  /** This package's portion of the total positive score, 0 to 1. */
  share: number;
  /** Labels of the chosen options that moved this package's score. */
  reasons: string[];
}

export interface Recommendation {
  /** Null only when `packageIds` is empty. */
  primary: RankedPackage | null;
  alternatives: RankedPackage[];
  /** Quote-builder defaults implied by the answers; later questions override earlier ones. */
  defaults: { clarity?: string; urgency?: string };
  answered: number;
  total: number;
  complete: boolean;
}

/** Alternatives must reach this fraction of the primary score to be worth showing. */
const ALTERNATIVE_FLOOR = 0.4;
const MAX_ALTERNATIVES = 2;

/*
 * Content is cast from JSON rather than parsed in the browser, so optional-with-default fields
 * (`weights`, `sets`) can be absent at runtime even though the type says they are present.
 */
function chosenOption(question: FinderQuestion, answers: FinderAnswers) {
  const optionId = Object.hasOwn(answers, question.id) ? answers[question.id] : undefined;
  return optionId === undefined ? undefined : question.options.find((o) => o.id === optionId);
}

export function rankPackages(
  finder: Finder,
  answers: FinderAnswers,
  packageIds: readonly string[],
): RankedPackage[] {
  const order = [...new Set(packageIds)];
  const entries = new Map<string, { score: number; reasons: string[] }>(
    order.map((id) => [id, { score: 0, reasons: [] }]),
  );

  for (const question of finder.questions) {
    const option = chosenOption(question, answers);
    if (!option) continue;
    for (const [packageId, weight] of Object.entries(option.weights ?? {})) {
      const entry = entries.get(packageId);
      if (!entry || weight === 0) continue;
      entry.score += weight;
      entry.reasons.push(option.label);
    }
  }

  const positiveTotal = [...entries.values()].reduce((sum, e) => sum + Math.max(e.score, 0), 0);
  // Array.prototype.sort is stable, so equal scores keep the caller's package order.
  const ranked: RankedPackage[] = order
    .map((packageId) => {
      const { score, reasons } = entries.get(packageId)!;
      return { packageId, score, share: positiveTotal > 0 ? Math.max(score, 0) / positiveTotal : 0, reasons };
    })
    .sort((a, b) => b.score - a.score);

  // Nothing scored: lead with the fallback so the hero is never arbitrary.
  if (!ranked.some((r) => r.score > 0)) {
    const at = ranked.findIndex((r) => r.packageId === finder.fallback);
    if (at > 0) ranked.unshift(...ranked.splice(at, 1));
  }
  return ranked;
}

export function recommend(
  finder: Finder,
  answers: FinderAnswers,
  packageIds: readonly string[],
): Recommendation {
  const ranked = rankPackages(finder, answers, packageIds);
  const primary = ranked[0] ?? null;
  const alternatives = primary
    ? ranked
        .slice(1)
        .filter((r) => r.score > 0 && r.score >= primary.score * ALTERNATIVE_FLOOR)
        .slice(0, MAX_ALTERNATIVES)
    : [];

  const defaults: Recommendation['defaults'] = {};
  let answered = 0;
  for (const question of finder.questions) {
    const option = chosenOption(question, answers);
    if (!option) continue;
    answered += 1;
    if (option.sets?.clarity) defaults.clarity = option.sets.clarity;
    if (option.sets?.urgency) defaults.urgency = option.sets.urgency;
  }

  const total = finder.questions.length;
  return { primary, alternatives, defaults, answered, total, complete: answered === total };
}

/** The first question without a recognised answer, or null when every question is answered. */
export function nextQuestion(finder: Finder, answers: FinderAnswers): FinderQuestion | null {
  return finder.questions.find((q) => !chosenOption(q, answers)) ?? null;
}
