import type { CrmConfig, ScoringRule } from '../../content/schema';
import type { LeadBand, LeadInput, ScoreReason } from './types';
import { isBusinessEmail } from './validate';

export type ScoreInput = Pick<LeadInput, 'email' | 'phone' | 'fields' | 'signals' | 'estimate'>;

export interface LeadScore {
  score: number;
  band: LeadBand;
  reasons: ScoreReason[];
}

const matches = (rule: ScoringRule, input: ScoreInput): boolean => {
  const when = rule.when;
  switch (when.on) {
    case 'signal':
      return input.signals.includes(when.signal);
    case 'field':
      return Object.hasOwn(input.fields, when.field) && input.fields[when.field] === when.equals;
    case 'value':
      return input.estimate !== undefined && input.estimate.expected + input.estimate.mrr * 12 >= when.atLeast;
    case 'businessEmail':
      return isBusinessEmail(input.email);
    case 'phone':
      return (input.phone ?? '').trim() !== '';
  }
};

export function bandFor(scoring: CrmConfig['scoring'], score: number): LeadBand {
  if (score >= scoring.hot) return 'hot';
  if (score >= scoring.warm) return 'warm';
  return 'cold';
}

export function scoreLead(crm: CrmConfig, input: ScoreInput): LeadScore {
  const reasons: ScoreReason[] = [];
  let total = crm.scoring.base;
  for (const rule of crm.scoring.rules) {
    if (!matches(rule, input)) continue;
    total += rule.points;
    reasons.push({ id: rule.id, label: rule.label, points: rule.points });
  }
  const score = Math.min(100, Math.max(0, Math.round(total)));
  return { score, band: bandFor(crm.scoring, score), reasons };
}
