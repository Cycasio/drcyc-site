// The zone's apex-to-www redirect must be active before enabling this build
// on production. Pages routing matches paths, not hosts. Keep the existing
// middleware as fallback for obsolete and percent-encoded article slugs.
import { readdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export function pagesRoutes(files) {
  const exclude = files
    .filter(file => file.startsWith('blog/') && file.endsWith('/index.html'))
    .map(file => '/' + file.slice(0, -'index.html'.length))
    .sort();
  const include = ['/api/site-events', '/api/site-events/', '/api/workplace-inquiry', '/api/workplace-inquiry/', '/blog/*'];
  if (!exclude.includes('/blog/health-tools/tdee-calculator/') ||
      !exclude.includes('/blog/masld-mash-fatty-liver/')) {
    throw new Error('Expected TDEE and MASLD pages in the static build');
  }
  if (include.length + exclude.length > 100 ||
      exclude.some(path => !/^\/blog\/(?:[a-z0-9-]+\/)*$/.test(path) || path.length > 100)) {
    throw new Error('Review the Pages route count or URL before publishing');
  }
  return { version: 1, include, exclude };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const routes = pagesRoutes(await readdir('dist', { recursive: true }));
  await writeFile('dist/_routes.json', JSON.stringify(routes, null, 2) + '\n');
}
