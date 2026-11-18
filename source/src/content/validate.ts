import { z } from 'zod';
import {
  credentialSchema, experienceSchema, faqSchema, projectSchema, serviceSchema,
  siteSchema, skillCategorySchema, taxonomySchema,
} from './schema';
import credentialsJson from './credentials.json';
import experienceJson from './experience.json';
import faqsJson from './faqs.json';
import projectsJson from './projects.json';
import servicesJson from './services.json';
import siteJson from './site.json';
import skillsJson from './skills.json';
import taxonomyJson from './taxonomy.json';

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
const services = parse(z.array(serviceSchema), servicesJson, 'services');
const skills = parse(z.array(skillCategorySchema).min(1), skillsJson, 'skills');
const credentials = parse(z.array(credentialSchema), credentialsJson, 'credentials');
const faqs = parse(z.array(faqSchema), faqsJson, 'faqs');

/** Cross-file checks the per-file schemas cannot express. */
const problems: string[] = [];

for (const p of projects) {
  if (!taxonomy.industry.includes(p.industry)) problems.push(`projects.${p.id}: industry "${p.industry}" is not in taxonomy.json`);
  if (!taxonomy.engagement.includes(p.engagement)) problems.push(`projects.${p.id}: engagement "${p.engagement}" is not in taxonomy.json`);
  for (const plat of p.platform) {
    if (!taxonomy.platform.includes(plat)) problems.push(`projects.${p.id}: platform "${plat}" is not in taxonomy.json`);
  }
}

const practiceIds = new Set(site.practices.map((p) => p.id));
for (const s of services) {
  if (!practiceIds.has(s.practice)) problems.push(`services.${s.id}: unknown practice "${s.practice}"`);
}
for (const p of projects) {
  if (!practiceIds.has(p.practice)) problems.push(`projects.${p.id}: unknown practice "${p.practice}"`);
}

for (const [field, items] of [['experience', experience], ['projects', projects], ['services', services], ['credentials', credentials]] as const) {
  const seen = new Set<string>();
  for (const item of items) {
    if (seen.has(item.id)) problems.push(`${field}: duplicate id "${item.id}"`);
    seen.add(item.id);
  }
}

// Tier is the display order within a practice, so a repeat would render "Tier 02" twice.
for (const practice of practiceIds) {
  const tiers = services.filter((s) => s.practice === practice).map((s) => s.tier);
  if (new Set(tiers).size !== tiers.length) problems.push(`services: duplicate tier within practice "${practice}"`);
}

if (problems.length) throw new Error(`Content problems:\n${problems.map((p) => `  ${p}`).join('\n')}`);


export const validated = { site, taxonomy, experience, projects, services, skills, credentials, faqs };
