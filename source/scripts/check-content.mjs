// Validates src/content/*.json against the Zod schemas in src/content/schema.ts.
// Loaded through Vite so module resolution matches the app exactly. validate.ts throws on any
// schema, taxonomy, duplicate-id or tier problem. `npm run build` runs this first, which is what
// lets index.ts skip runtime validation and keep Zod out of the browser bundle.
// Run: npm run check:content
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true }, logLevel: 'silent' });
try {
  const { validated: v } = await server.ssrLoadModule('/src/content/validate.ts');
  console.log('Content OK');
  console.log(`  experience   ${v.experience.length}`);
  console.log(`  projects     ${v.projects.length}`);
  console.log(`  services     ${v.services.length}`);
  console.log(`  skills       ${v.skills.length} categories`);
  console.log(`  credentials  ${v.credentials.length}`);
  console.log(`  faqs         ${v.faqs.length}`);
  console.log(`  practices    ${v.site.practices.map((p) => p.id + (p.draft ? ' (draft)' : '')).join(', ')}`);
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  await server.close();
}
