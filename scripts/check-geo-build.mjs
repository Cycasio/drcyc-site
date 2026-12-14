import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { articleDates, staticDates } from './sitemap-lastmod.mjs';

const read = (route) => readFileSync('dist' + route + 'index.html', 'utf8');
for (const slug of ['motivational-interviewing', 'sarcopenia-resistance-training', 'osteoporosis-screening-guide', 'weight-loss-comb-model', 'workplace-health-guide']) {
  const html = read('/blog/' + slug + '/');
  assert.equal((html.match(/<h2[^>]*>常見問題/g) ?? []).length, 1, slug + ' FAQ count');
  assert.equal((html.match(/"@type":"FAQPage"/g) ?? []).length, 1, slug + ' FAQ schema count');
  const scripts = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  const nodes = scripts.flatMap((m) => { const j = JSON.parse(m[1]); return j['@graph'] ?? [j]; });
  const faq = nodes.find((n) => n['@type'] === 'FAQPage');
  for (const q of faq.mainEntity) assert.ok(html.includes(q.name), slug + ' missing visible question');
}
assert.ok(read('/health-checkup/').includes('id="booking"'));
assert.ok(read('/health-checkup/').includes('id="next-step"'));
// Scheduled outpatient access and appointment-only checkups must not be mixed.
const serviceHtml = read('/services/');
const serviceNodes = [...serviceHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  .flatMap(m => { const value = JSON.parse(m[1]); return value['@graph'] ?? [value]; });
const clinic = serviceNodes.find(n => n['@id'] === 'https://www.drcyc.io/#edah-clinic');
assert.ok(clinic.openingHoursSpecification.length > 0);
assert.ok(clinic.openingHoursSpecification.every(h => h.dayOfWeek === 'Friday'), 'appointment-only checkups must not be general clinic opening hours');
const checkup = serviceNodes.find(n => n['@id'] === 'https://www.drcyc.io/#edah-checkup-service');
assert.equal(checkup['@type'], 'Service');
assert.ok(checkup.description.includes('須由健診中心安排'));
assert.equal(checkup.availableChannel.serviceUrl, 'https://www.drcyc.io/health-checkup/#booking');
assert.ok(serviceHtml.includes('不是直接掛一般門診'));
assert.ok(!read('/qishan-clinic/').includes('"@type":"FAQPage"'));
const entries = [...readFileSync('dist/sitemap-0.xml', 'utf8').matchAll(/<url>([\s\S]*?)<\/url>/g)].map((m) => m[1]);
const dates = new Map([...articleDates('src/content/blog'), ...staticDates]);
let verifiedDates = 0;
for (const entry of entries) {
  const route = new URL(entry.match(/<loc>(.*?)<\/loc>/)[1]).pathname;
  const date = dates.get(route);
  if (date) {
    assert.ok(entry.includes('<lastmod>' + new Date(date + 'T00:00:00+08:00').toISOString() + '</lastmod>'), route);
    verifiedDates++;
  } else assert.ok(!entry.includes('<lastmod>'), route + ' unverifiable date');
}
assert.ok(!entries.some((e) => /<loc>https:\/\/www.drcyc.io\/blog\/health-tools\/<\/loc>/.test(e)));
const llms = readFileSync('dist/llms-full.txt', 'utf8');
for (const [route] of articleDates('src/content/blog')) {
  assert.ok(llms.includes('> 原文：https://www.drcyc.io' + route), route + ' original attribution');
}
for (const route of ['/services/', '/qishan-clinic/', '/health-checkup/', '/blog/health-tools/cardiovascular-risk-estimator/', '/blog/masld-mash-fatty-liver/', '/blog/lpa-apob-health-checkup/', '/blog/thyroid-hyperthyroidism-hypothyroidism/']) {
  assert.ok(existsSync('dist' + route + 'index.html'), route);
}
console.log('GEO build checks passed: 5 consolidated FAQs, ' + verifiedDates + ' content dates, internal routes and article attribution.');

const glp1Route = '/blog/glp1-cancer-dementia-evidence/';
const glp1 = read(glp1Route);
const originalTitle = '減重藥不只幫助變瘦？也能降低癌症與失智症風險？';
assert.equal(glp1.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)?.[1].trim(), originalTitle, 'GLP-1 original title preserved');
assert.equal((glp1.match(/<h1\b/g) ?? []).length, 1, 'single article H1');
assert.ok(glp1.includes('data-mobile-toc'), 'mobile TOC rendered');
assert.ok(glp1.includes('class="evidence-summary"'), 'responsive research summary');
assert.ok(glp1.includes('門診用藥判斷：新研究會改變選藥嗎？'), 'clinical interpretation visible');
assert.ok(glp1.includes('id="references"'), 'stable references deep link');
const refsHeading = glp1.match(/<h2 id="([^"]+)">參考文獻（References）<\/h2>/)?.[1];
assert.ok(refsHeading, 'reference heading parsed as Markdown');
assert.equal((glp1.match(new RegExp(`href="#${refsHeading}"`, 'g')) ?? []).length, 2, 'references in desktop and mobile TOCs');
for (let i = 1; i <= 5; i++) {
  assert.ok(glp1.includes(`id="ref-${i}"`), `reference ${i}`);
  assert.ok(glp1.includes(`id="cite-${i}"`), `citation target ${i}`);
  assert.ok(glp1.includes(`href="#cite-${i}"`), `return link ${i}`);
}
for (const route of ['/blog/mounjaro-weight-loss/', '/blog/glp1-medications-comparison/', '/blog/exercise-glp1-weight-loss/', '/weight-loss/']) {
  assert.ok(read(route).includes(`href="${glp1Route}"`), route + ' contextual GLP-1 link');
}
console.log('GLP-1 checks passed: preserved title, both TOCs, five references/backlinks, summary, clinical guidance and four inbound links.');

const report = read('/checkup-report/');
for (const phrase of ['健檢報告有紅字', '週五上午家醫科', '須由健診中心安排', '轉 5708', 'data-site-target="checkup_phone"']) {
  assert.ok(report.includes(phrase), 'report guide must explain both appointment routes: ' + phrase);
}
for (const route of ['/health-checkup/', '/services/', '/blog/lpa-apob-health-checkup/', '/blog/hyperlipidemia-ldl-lower-better/', '/blog/health-tools/cardiovascular-risk-estimator/']) {
  assert.ok(read(route).includes('href="/checkup-report/"'), 'missing report link on ' + route);
}
assert.deepEqual([clinic.geo.latitude, clinic.geo.longitude], [22.7659067, 120.3643555]);
assert.equal(new URL(clinic.hasMap).searchParams.get('query'), '義大醫院,高雄市燕巢區義大路1號');
assert.ok(read('/weight-loss/').includes('義大減重中心醫師團隊與專長'));
assert.ok(read('/speaking/').includes('data-site-target="speaking_email"'));
assert.ok(read('/workplace-health/').includes('data-site-target="workplace_email"'));
assert.ok(read('/blog/health-tools/tdee-calculator/').includes('href="/weight-loss/" data-site-target="weight_clinic"'));
