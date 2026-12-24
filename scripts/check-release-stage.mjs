import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cp, mkdtemp, readFile, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Match the restricted publisher: only dist/ and functions/ leave the source tree.
// This check is local-only and must not need an account or credentials.
const root = fileURLToPath(new URL('../', import.meta.url));
const stage = await mkdtemp(path.join(tmpdir(), 'drcyc-release-stage-'));
try {
  const log = path.join(stage, 'wrangler-null.log');
  await symlink('/dev/null', log);
  await cp(path.join(root, 'dist'), path.join(stage, 'dist'), { recursive: true });
  await cp(path.join(root, 'functions'), path.join(stage, 'functions'), { recursive: true });
  execFileSync(process.execPath, [
    path.join(root, 'node_modules/wrangler/bin/wrangler.js'),
    'pages', 'functions', 'build', 'functions',
    '--outfile', path.join(stage, 'worker.js'),
    '--output-config-path', path.join(stage, 'routes.json'),
  ], {
    cwd: stage,
    env: { PATH: process.env.PATH, LANG: 'en_US.UTF-8', WRANGLER_SEND_METRICS: 'false', WRANGLER_LOG_PATH: log, CI: 'true' },
    stdio: 'pipe',
    timeout: 60000,
  });
  const config = JSON.parse(await readFile(path.join(stage, 'routes.json'), 'utf8'));
  assert.deepEqual(config.routes.map((route) => route.routePath).sort(), ['/', '/api/site-events', '/api/workplace-inquiry']);

  const routes = JSON.parse(await readFile(path.join(stage,'dist/_routes.json'),'utf8'));
  assert.equal(routes.version, 1);
  function invokes(p) {
    const matches = pattern => pattern.endsWith('*') ? p.startsWith(pattern.slice(0,-1)) : p === pattern;
    return routes.include.some(matches) && !routes.exclude.some(matches);
  }
  const sitemap = await readFile(path.join(stage,'dist/sitemap-0.xml'),'utf8');
  const paths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => new URL(m[1]).pathname);
  assert.ok(paths.length >= 50 && paths.includes('/blog/health-tools/tdee-calculator/'));
  for (const p of [...paths, '/icon-512.png','/robots.txt','/sitemap-0.xml','/api/cvd-risk','/_astro/app.js']) {
    assert.equal(invokes(p),false,p);
  }
  for (const p of ['/api/site-events','/api/site-events/', '/api/workplace-inquiry', '/api/workplace-inquiry/', '/blog/masld-mash-fatty-linear/',
    '/blog/lpa-apob-health-health-checkup/',encodeURI('/blog/甲狀腺亢進與低下：症狀、抽血怎麼看、什麼時候該治療/')]) {
    assert.equal(invokes(p),true,p);
  }
  console.log('Static routes checked:', paths.length);
  const worker = await readFile(path.join(stage, 'worker.js'), 'utf8');
  assert.ok(worker.includes('lpa-apob-health-health-checkup'), 'redirect aliases must be bundled');
  assert.ok(worker.includes('INQUIRY_TURNSTILE_SECRET') && worker.includes('INQUIRY_EMAIL_TOKEN'), 'inquiry endpoint must be bundled');
  assert.ok(worker.includes('booking_click'), 'fixed event validation must be bundled');
  console.log('Isolated release stage: Functions bundle and exact routes passed.');
} finally {
  // Only remove the uniquely created temporary test directory.
  await rm(stage, { recursive: true, force: true });
}
