import test from 'node:test';
import assert from 'node:assert/strict';
import { pagesRoutes } from './pages-routes.mjs';
const files = ['blog/index.html', 'blog/health-tools/tdee-calculator/index.html', 'blog/masld-mash-fatty-liver/index.html'];
test('static pages bypass Pages Functions while analytics and legacy slugs stay routed', () => {
  const routes = pagesRoutes(files);
  assert.deepEqual(routes.include, ['/api/site-events','/api/site-events/', '/api/workplace-inquiry', '/api/workplace-inquiry/','/blog/*']);
  assert.deepEqual(routes.exclude, ['/blog/', '/blog/health-tools/tdee-calculator/', '/blog/masld-mash-fatty-liver/']);
});
test('incomplete or unsupported Pages route sets stop the build', () => {
  assert.throws(() => pagesRoutes([]));
  assert.throws(() => pagesRoutes([...files, ...Array.from({length:95}, (_,i)=>'blog/a'+i+'/index.html')]));
  assert.throws(() => pagesRoutes([...files, 'blog/'+'a'.repeat(100)+'/index.html']));
  assert.throws(() => pagesRoutes([...files, 'blog/*/index.html']));
});
