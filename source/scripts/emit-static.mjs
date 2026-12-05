// Post-build step: turns dist/index.html into one shell per route, plus the 404 fallback, sitemap,
// robots.txt, manifest and llms.txt. All logic lives in src/engine/static (pure and unit-tested);
// this script only loads it through Vite and writes the files. Run after `vite build`.
// Run: npm run emit:static
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { createServer } from 'vite';

const dist = resolve(import.meta.dirname, '..', 'dist');
const template = await readFile(resolve(dist, 'index.html'), 'utf8');
if (template.includes('application/ld+json')) {
  console.error('dist/index.html is already a generated shell. Run `vite build` first, then this script once.');
  process.exit(1);
}

const server = await createServer({ server: { middlewareMode: true }, logLevel: 'silent' });
try {
  const { buildStaticSite } = await server.ssrLoadModule('/src/engine/static/site.ts');
  const files = buildStaticSite(template);
  for (const file of files) {
    const target = resolve(dist, file.path);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, file.contents);
  }
  const pages = files.filter((f) => f.path.endsWith('.html')).length;
  console.log(`Static site OK: ${pages} HTML shells and ${files.length - pages} support files written to dist/`);
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  await server.close();
}
