import { readFileSync } from 'node:fs';
import { z } from 'zod';
import {
  articleSchema, assessmentSchema, catalogSchema, credentialSchema, crmSchema, engineSchema,
  experienceSchema, faqSchema, finderSchema, pricingSchema, processSchema, projectSchema,
  radarSchema, siteSchema, skillCategorySchema, taxonomySchema, trustSchema,
} from './schema';
import { GENERATED_PATHS } from '../components/iconPaths.generated';
import { LEGACY_PATHS } from '../components/iconPaths.legacy';
import { SIGNALS } from '../engine/runtime/signals';
import { FEATURE_KEYS_RUNTIME } from '../engine/runtime/featureKeys';
import { FEATURE_KEYS } from './schemas/engine';
import { collectionsOf, concreteRoutes, enabledRoutes, EXPAND_PARAM, resolveUrl } from '../engine/routing/table';
import { paramNames } from '../engine/routing/match';
import assessmentJson from './assessment.json';
import credentialsJson from './credentials.json';
import crmJson from './crm.json';
import engineJson from './engine.json';
import experienceJson from './experience.json';
import faqsJson from './faqs.json';
import finderJson from './finder.json';
import insightsJson from './insights.json';
import pricingJson from './pricing.json';
import processJson from './process.json';
import projectsJson from './projects.json';
import radarJson from './radar.json';
import servicesJson from './services.json';
import siteJson from './site.json';
import skillsJson from './skills.json';
import taxonomyJson from './taxonomy.json';
import trustJson from './trust.json';

/**
 * Full content validation. Deliberately kept out of index.ts: this module pulls in Zod, and is
 * loaded only by `npm run check:content`, which `npm run build` runs first. That gives real
 * validation in CI and during development while shipping zero validation bytes to the browser.
 */
function parse<T extends z.ZodType>(schema: T, data: unknown, label: string): z.infer<T> {
  const result = schema.safeParse(data);
  if (!result.success) {
    const issues = result.error.issues
      .map((i) => `  ${label}${i.path.length ? `.${i.path.join('.')}` : ''}: ${i.message}`)
      .join('\n');
    throw new Error(`Invalid content in ${label}.json:\n${issues}`);
  }
  return result.data;
}

const site = parse(siteSchema, siteJson, 'site');
const taxonomy = parse(taxonomySchema, taxonomyJson, 'taxonomy');
const experience = parse(z.array(experienceSchema).min(1), experienceJson, 'experience');
const projects = parse(z.array(projectSchema), projectsJson, 'projects');
const catalog = parse(catalogSchema, servicesJson, 'services');
const skills = parse(z.array(skillCategorySchema).min(1), skillsJson, 'skills');
const credentials = parse(z.array(credentialSchema), credentialsJson, 'credentials');
const faqs = parse(z.array(faqSchema), faqsJson, 'faqs');
const pricing = parse(pricingSchema, pricingJson, 'pricing');
const finder = parse(finderSchema, finderJson, 'finder');
const assessment = parse(assessmentSchema, assessmentJson, 'assessment');
const process = parse(processSchema, processJson, 'process');
const radar = parse(radarSchema, radarJson, 'radar');
const insights = parse(z.array(articleSchema).min(1), insightsJson, 'insights');
const trust = parse(trustSchema, trustJson, 'trust');
const engine = parse(engineSchema, engineJson, 'engine');
const crm = parse(crmSchema, crmJson, 'crm');

/** Cross-file checks the per-file schemas cannot express. */
const problems: string[] = [];
const problem = (msg: string) => problems.push(msg);

if ([...FEATURE_KEYS].sort().join() !== [...FEATURE_KEYS_RUNTIME].sort().join()) {
  problem('engine/runtime/featureKeys.ts and schemas/engine.ts FEATURE_KEYS list different feature flags');
}

const unique = (label: string, ids: readonly string[]) => {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) problem(`${label}: duplicate id "${id}"`);
    seen.add(id);
  }
};

const set = (ids: readonly string[]) => new Set(ids);

/* ---------------------------------------------------------------- taxonomy and practices */
const practiceIds = set(site.practices.map((p) => p.id));
const trackIds = set(catalog.tracks.map((t) => t.id));
const serviceIds = set(catalog.services.map((s) => s.id));

for (const p of projects) {
  if (!taxonomy.industry.includes(p.industry)) problem(`projects.${p.id}: industry "${p.industry}" is not in taxonomy.json`);
  if (!taxonomy.engagement.includes(p.engagement)) problem(`projects.${p.id}: engagement "${p.engagement}" is not in taxonomy.json`);
  for (const plat of p.platform) {
    if (!taxonomy.platform.includes(plat)) problem(`projects.${p.id}: platform "${plat}" is not in taxonomy.json`);
  }
  if (!practiceIds.has(p.practice)) problem(`projects.${p.id}: unknown practice "${p.practice}"`);
  for (const t of p.tracks) if (!trackIds.has(t)) problem(`projects.${p.id}: unknown track "${t}"`);
}

for (const [field, items] of [
  ['experience', experience], ['projects', projects], ['tracks', catalog.tracks], ['services', catalog.services],
  ['credentials', credentials], ['insights', insights],
] as const) unique(field, items.map((i) => i.id));

/* -------------------------------------------------------------------------- catalog */
for (const t of catalog.tracks) {
  if (!practiceIds.has(t.practice)) problem(`tracks.${t.id}: unknown practice "${t.practice}"`);
  if (!catalog.services.some((s) => s.track === t.id)) problem(`tracks.${t.id}: has no services`);
}
for (const s of catalog.services) {
  if (!trackIds.has(s.track)) problem(`services.${s.id}: unknown track "${s.track}"`);
}

/* --------------------------------------------------------------------------- pricing */
const packageIds = set(pricing.packages.map((p) => p.id));
const addOnIds = set(pricing.addOns.map((a) => a.id));
unique('pricing.packages', pricing.packages.map((p) => p.id));
unique('pricing.addOns', pricing.addOns.map((a) => a.id));
unique('pricing.clarity', pricing.clarity.map((c) => c.id));
unique('pricing.urgency', pricing.urgency.map((u) => u.id));
unique('pricing.payment', pricing.payment.map((p) => p.id));
unique('pricing.rates', pricing.rates.map((r) => r.id));

const hourly = pricing.rates.map((r) => r.hourly);
if (pricing.blendedRate < Math.min(...hourly) || pricing.blendedRate > Math.max(...hourly)) {
  problem('pricing.blendedRate: must lie within the rate card');
}
if (!pricing.clarity.some((c) => c.multiplier === 1)) problem('pricing.clarity: one level must have multiplier 1 (the baseline)');
if (!pricing.urgency.some((u) => u.priceFactor === 1 && u.durationFactor === 1)) problem('pricing.urgency: one level must be the baseline (factors of 1)');

for (const pkg of pricing.packages) {
  const where = `pricing.packages.${pkg.id}`;
  if (!serviceIds.has(pkg.serviceId)) problem(`${where}: unknown service "${pkg.serviceId}"`);
  for (const a of pkg.addOns) if (!addOnIds.has(a)) problem(`${where}: unknown add-on "${a}"`);
  if (pkg.kind === 'fixed' && pkg.weeks.min > pkg.weeks.max) problem(`${where}: weeks.min exceeds weeks.max`);
  if (pkg.kind === 'scoped') {
    unique(`${where}.drivers`, pkg.drivers.map((d) => d.id));
    for (const d of pkg.drivers) {
      if (d.type === 'count' && d.included > d.max) problem(`${where}.${d.id}: included exceeds max`);
      if (d.type === 'select') {
        unique(`${where}.${d.id}.options`, d.options.map((o) => o.id));
        if (!d.options.some((o) => o.price === 0)) problem(`${where}.${d.id}: needs a zero-price default option`);
      }
    }
  }
}
for (const s of catalog.services) {
  if (!pricing.packages.some((p) => p.serviceId === s.id)) problem(`services.${s.id}: no package in pricing.json`);
}
for (const b of pricing.bundles) {
  if (!packageIds.has(b.credit)) problem(`pricing.bundles.${b.id}: unknown credit package "${b.credit}"`);
  for (const w of b.with) if (!packageIds.has(w)) problem(`pricing.bundles.${b.id}: unknown package "${w}"`);
}
const termMonths = pricing.terms.map((t) => t.months);
if (termMonths.some((m, i) => i > 0 && m <= termMonths[i - 1])) problem('pricing.terms: months must be ascending');

/* ---------------------------------------------------------------------------- finder */
const clarityIds = set(pricing.clarity.map((c) => c.id));
const urgencyIds = set(pricing.urgency.map((u) => u.id));
if (!packageIds.has(finder.fallback)) problem(`finder.fallback: unknown package "${finder.fallback}"`);
unique('finder.questions', finder.questions.map((q) => q.id));
for (const q of finder.questions) {
  unique(`finder.${q.id}.options`, q.options.map((o) => o.id));
  for (const o of q.options) {
    for (const pkg of Object.keys(o.weights)) if (!packageIds.has(pkg)) problem(`finder.${q.id}.${o.id}: unknown package "${pkg}"`);
    if (o.sets.clarity && !clarityIds.has(o.sets.clarity)) problem(`finder.${q.id}.${o.id}: unknown clarity "${o.sets.clarity}"`);
    if (o.sets.urgency && !urgencyIds.has(o.sets.urgency)) problem(`finder.${q.id}.${o.id}: unknown urgency "${o.sets.urgency}"`);
  }
}
for (const pkg of pricing.packages) {
  const scored = finder.questions.some((q) => q.options.some((o) => (o.weights[pkg.id] ?? 0) > 0));
  if (!scored) problem(`finder: package "${pkg.id}" can never be recommended`);
}

/* ----------------------------------------------------------------------- assessment */
const dimensionIds = set(assessment.dimensions.map((d) => d.id));
unique('assessment.dimensions', assessment.dimensions.map((d) => d.id));
unique('assessment.questions', assessment.questions.map((q) => q.id));
for (const q of assessment.questions) {
  if (!dimensionIds.has(q.dimension)) problem(`assessment.${q.id}: unknown dimension "${q.dimension}"`);
}
for (const d of assessment.dimensions) {
  if (assessment.questions.filter((q) => q.dimension === d.id).length < 2) problem(`assessment.${d.id}: needs at least two questions`);
  if (!assessment.nextSteps.some((n) => n.dimension === d.id)) problem(`assessment.${d.id}: no next step`);
}
for (const n of assessment.nextSteps) {
  if (!dimensionIds.has(n.dimension)) problem(`assessment.nextSteps: unknown dimension "${n.dimension}"`);
  if (!packageIds.has(n.packageId)) problem(`assessment.nextSteps.${n.dimension}: unknown package "${n.packageId}"`);
}
const levelMins = assessment.levels.map((l) => l.min);
if (levelMins[0] !== 0) problem('assessment.levels: the first level must start at 0');
if (levelMins.some((m, i) => i > 0 && m <= levelMins[i - 1])) problem('assessment.levels: min must ascend');

/* ------------------------------------------------------------------------- process */
const weightSum = process.phases.reduce((n, p) => n + p.weight, 0);
if (Math.abs(weightSum - 1) > 0.001) problem(`process.phases: weights sum to ${weightSum.toFixed(3)}, expected 1`);
unique('process.phases', process.phases.map((p) => p.id));

/* ---------------------------------------------------------------------------- radar */
const ringIds = set(radar.rings.map((r) => r.id));
const quadrantIds = set(radar.quadrants.map((q) => q.id));
unique('radar.items', radar.items.map((i) => i.id));
for (const i of radar.items) {
  if (!ringIds.has(i.ring)) problem(`radar.${i.id}: unknown ring "${i.ring}"`);
  if (!quadrantIds.has(i.quadrant)) problem(`radar.${i.id}: unknown quadrant "${i.quadrant}"`);
}

/* -------------------------------------------------------------------------- insights */
for (const a of insights) {
  if (a.track && !trackIds.has(a.track)) problem(`insights.${a.id}: unknown track "${a.track}"`);
}

/* --------------------------------------------------------------------------- engine */
const iconNames = set([...Object.keys(LEGACY_PATHS), ...Object.keys(GENERATED_PATHS)]);
const checkIcon = (where: string, icon: string) => {
  if (!iconNames.has(icon)) problem(`${where}: unknown icon "${icon}"`);
};
for (const t of catalog.tracks) checkIcon(`tracks.${t.id}.icon`, t.icon);
for (const p of process.phases) checkIcon(`process.${p.id}.icon`, p.icon);
for (const c of trust.commitments) checkIcon(`trust.${c.id}.icon`, c.icon);
for (const q of finder.questions) for (const o of q.options) if (o.icon) checkIcon(`finder.${q.id}.${o.id}.icon`, o.icon);
for (const m of engine.nav.mobileBar) checkIcon(`engine.nav.mobileBar.${m.label}`, m.icon);

unique('engine.routes', engine.routes.map((r) => r.path));
const collections = collectionsOf(
  site.practices.filter((p) => !p.draft).map((p) => p.id),
  catalog.tracks.map((t) => t.id),
  insights.map((a) => a.id),
);
for (const r of engine.routes) {
  const names = paramNames(r.path);
  if (r.expand) {
    if (names.length !== 1 || names[0] !== EXPAND_PARAM[r.expand]) {
      problem(`engine.routes.${r.path}: expand "${r.expand}" needs exactly the parameter ":${EXPAND_PARAM[r.expand]}"`);
    }
  } else if (names.length) {
    problem(`engine.routes.${r.path}: parameterised routes must set "expand"`);
  }
  if (r.page === 'crm' && r.feature !== 'crm') problem(`engine.routes.${r.path}: the crm page must be gated by the "crm" feature`);
}
const live = enabledRoutes(engine.routes, engine.features);
const checkTarget = (where: string, to: string) => {
  if (!resolveUrl(to, live, collections)) problem(`${where}: "${to}" does not resolve to an enabled route`);
};
for (const item of engine.nav.primary) checkTarget(`engine.nav.primary.${item.label}`, item.to);
for (const group of engine.nav.footer) for (const l of group.links) checkTarget(`engine.nav.footer.${group.title}.${l.label}`, l.to);
for (const m of engine.nav.mobileBar) checkTarget(`engine.nav.mobileBar.${m.label}`, m.to);
checkTarget('engine.nav.cta', engine.nav.cta.to);
checkTarget('engine.nav.secondaryCta', engine.nav.secondaryCta.to);
for (const p of site.practices) checkTarget(`site.practices.${p.id}.cta`, p.cta.to);
if (concreteRoutes(live, collections).length === 0) problem('engine.routes: no concrete routes');

if (!engine.skins.presets.some((p) => p.id === engine.skins.default)) problem('engine.skins.default: not among presets');
const css = readFileSync(new URL('../styles/globals.css', import.meta.url), 'utf8');
for (const p of engine.skins.presets) {
  if (p.id !== engine.skins.default && !css.includes(`[data-skin='${p.id}']`)) {
    problem(`engine.skins.${p.id}: globals.css has no [data-skin='${p.id}'] block`);
  }
}
if (engine.scheduling.endHour <= engine.scheduling.startHour) problem('engine.scheduling: endHour must follow startHour');
if (engine.scheduling.provider === 'link' && !engine.scheduling.link) problem('engine.scheduling: provider "link" needs a link');
unique('engine.scheduling.meetingTypes', engine.scheduling.meetingTypes.map((m) => m.id));

/* ------------------------------------------------------------------------------ crm */
const sourceIds = set(crm.sources.map((s) => s.id));
unique('crm.stages', crm.stages.map((s) => s.id));
unique('crm.sources', crm.sources.map((s) => s.id));
if (!crm.stages.some((s) => s.kind === 'won')) problem('crm.stages: needs a won stage');
if (!crm.stages.some((s) => s.kind === 'lost')) problem('crm.stages: needs a lost stage');
if (crm.scoring.hot <= crm.scoring.warm) problem('crm.scoring: hot must exceed warm');
unique('crm.scoring.rules', crm.scoring.rules.map((r) => r.id));
for (const r of crm.scoring.rules) {
  const when = r.when;
  if (when.on === 'signal' && !(SIGNALS as readonly string[]).includes(when.signal)) {
    problem(`crm.scoring.${r.id}: unknown signal "${when.signal}"`);
  }
  if (when.on === 'field') {
    const question = engine.leads.qualifiers.find((q) => q.id === when.field);
    if (!question) problem(`crm.scoring.${r.id}: no engine.leads.qualifiers question "${when.field}"`);
    else if (!question.options.some((o) => o.id === when.equals)) {
      problem(`crm.scoring.${r.id}: "${when.equals}" is not an option of "${when.field}"`);
    }
  }
}

const seed = crm.seed;
const accountIds = set(seed.accounts.map((a) => a.id));
const contactById = new Map(seed.contacts.map((c) => [c.id, c]));
const dealById = new Map(seed.deals.map((d) => [d.id, d]));
unique('crm.seed.accounts', seed.accounts.map((a) => a.id));
unique('crm.seed.contacts', seed.contacts.map((c) => c.id));
unique('crm.seed.deals', seed.deals.map((d) => d.id));
for (const c of seed.contacts) if (!accountIds.has(c.accountId)) problem(`crm.seed.contacts.${c.id}: unknown account "${c.accountId}"`);
for (const d of seed.deals) {
  const where = `crm.seed.deals.${d.id}`;
  const stage = crm.stages.find((s) => s.id === d.stage);
  if (!stage) problem(`${where}: unknown stage "${d.stage}"`);
  if (!accountIds.has(d.accountId)) problem(`${where}: unknown account "${d.accountId}"`);
  const contact = contactById.get(d.contactId);
  if (!contact) problem(`${where}: unknown contact "${d.contactId}"`);
  else if (contact.accountId !== d.accountId) problem(`${where}: contact belongs to a different account`);
  if (!trackIds.has(d.track)) problem(`${where}: unknown track "${d.track}"`);
  if (!sourceIds.has(d.source)) problem(`${where}: unknown source "${d.source}"`);
  for (const pk of d.packageIds) if (!packageIds.has(pk)) problem(`${where}: unknown package "${pk}"`);
  if (stage?.kind === 'open' && d.closedDaysAgo !== undefined) problem(`${where}: open deals cannot have closedDaysAgo`);
  if (stage && stage.kind !== 'open' && d.closedDaysAgo === undefined) problem(`${where}: closed deals need closedDaysAgo`);
  if (stage?.kind === 'lost' && (!d.lostReason || !crm.lostReasons.includes(d.lostReason))) problem(`${where}: lost deals need a lostReason from crm.lostReasons`);
  if (d.closedDaysAgo !== undefined && d.closedDaysAgo > d.createdDaysAgo) problem(`${where}: closed before it was created`);
  if (d.touchedDaysAgo > d.createdDaysAgo) problem(`${where}: touched before it was created`);
}
for (const a of seed.activities) {
  const deal = dealById.get(a.dealId);
  if (!deal) problem(`crm.seed.activities: unknown deal "${a.dealId}"`);
  else if (a.daysAgo > deal.createdDaysAgo) problem(`crm.seed.activities.${a.dealId}: activity predates the deal`);
}
for (const t of seed.tasks) if (t.dealId && !dealById.has(t.dealId)) problem(`crm.seed.tasks: unknown deal "${t.dealId}"`);

if (problems.length) throw new Error(`Content problems:\n${problems.map((p) => `  ${p}`).join('\n')}`);

export const validated = {
  site, taxonomy, experience, projects, catalog, skills, credentials, faqs,
  pricing, finder, assessment, process, radar, insights, trust, engine, crm, collections,
};
