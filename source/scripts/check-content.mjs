// Validates src/content/*.json against the Zod schemas in src/content/schema*.ts and runs the
// cross-file checks in validate.ts (references, icon names, route and nav resolution, skins,
// CRM seed integrity). Loaded through Vite so module resolution matches the app exactly.
// `npm run build` runs this first, which is what lets index.ts skip runtime validation and keep
// Zod out of the browser bundle.
// Run: npm run check:content
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true }, logLevel: 'silent' });
try {
  const { validated: v } = await server.ssrLoadModule('/src/content/validate.ts');
  const row = (label, value) => console.log(`  ${label.padEnd(13)}${value}`);
  console.log('Content OK');
  row('experience', v.experience.length);
  row('projects', v.projects.length);
  row('tracks', `${v.catalog.tracks.length} (${v.catalog.tracks.map((t) => t.id).join(', ')})`);
  row('services', v.catalog.services.length);
  row('packages', `${v.pricing.packages.length} (pricing ${v.pricing.status})`);
  row('add-ons', v.pricing.addOns.length);
  row('finder', `${v.finder.questions.length} questions`);
  row('assessment', `${v.assessment.questions.length} questions, ${v.assessment.dimensions.length} dimensions`);
  row('radar', `${v.radar.items.length} items`);
  row('insights', v.insights.length);
  row('skills', `${v.skills.length} categories`);
  row('credentials', v.credentials.length);
  row('faqs', v.faqs.length);
  row('practices', v.site.practices.map((p) => p.id + (p.draft ? ' (draft)' : '')).join(', '));
  const enabled = Object.entries(v.engine.features).filter(([, on]) => on).map(([k]) => k);
  row('features', `${enabled.length}/${Object.keys(v.engine.features).length} on`);
  row('routes', v.engine.routes.length);
  row('crm seed', `${v.crm.seed.deals.length} deals, ${v.crm.seed.accounts.length} accounts, ${v.crm.stages.length} stages`);
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  await server.close();
}
