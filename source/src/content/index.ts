import type {
  Credential, Experience, Faq, Practice, PracticeId, Project, Service, SkillCategory, Site,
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
 * The site's content layer. Every page imports from here and nothing imports the JSON directly,
 * so types and derived values live in exactly one place.
 *
 * The casts below are safe because `npm run build` runs `check:content` first, which parses every
 * file against the Zod schemas in schema.ts (see validate.ts). Keeping Zod out of this module is
 * what stops ~26 kB of validation code reaching the browser.
 */
const site = siteJson as Site;
const taxonomy = taxonomyJson as { industry: string[]; platform: string[]; engagement: string[] };
const experience = experienceJson as Experience[];
const projects = projectsJson as Project[];
const services = servicesJson as Service[];
const skills = skillsJson as SkillCategory[];
const credentials = credentialsJson as Credential[];
const faqs = faqsJson as Faq[];

// ---- Derived values, computed once so pages never recompute or disagree ----

const sortedExperience = [...experience].sort((a, b) => b.startDate.localeCompare(a.startDate));
const careerStart = experience.reduce((min, e) => (e.startDate < min ? e.startDate : min), experience[0].startDate);

/** Whole years since the earliest recorded role, so the figure cannot drift from the data. */
const yearsExperience = Math.floor(
  (Date.now() - new Date(`${careerStart}-01T00:00:00Z`).getTime()) / (365.25 * 24 * 3600 * 1000),
);

/** Practices ready to show. Draft ones stay out of the nav, routes and every section. */
const publishedPractices = site.practices.filter((p) => !p.draft);
const isPublished = (id: PracticeId) => publishedPractices.some((p) => p.id === id);

const servicesFor = (practice: PracticeId): Service[] =>
  services.filter((s) => s.practice === practice).sort((a, b) => a.tier - b.tier);
const projectsFor = (practice: PracticeId): Project[] => projects.filter((p) => p.practice === practice);
const practice = (id: PracticeId): Practice => {
  const found = site.practices.find((p) => p.id === id);
  if (!found) throw new Error(`No practice "${id}" in site.json`);
  return found;
};

export const content = {
  site,
  taxonomy,
  experience: sortedExperience,
  projects,
  services,
  skills,
  credentials,
  faqs,
  derived: {
    yearsExperience,
    currentRole: sortedExperience.find((e) => e.current) ?? sortedExperience[0],
    education: credentials.filter((c) => c.kind === 'education'),
    certifications: credentials.filter((c) => c.kind === 'certification'),
    platformCount: taxonomy.platform.length,
  },
  publishedPractices,
  isPublished,
  servicesFor,
  projectsFor,
  practice,
} as const;

export type { Credential, Experience, Faq, Practice, PracticeId, Project, Service, SkillCategory, SkillLevel, Site } from './schema';
