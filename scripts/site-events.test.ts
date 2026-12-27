import { topicLinks } from '../functions/_shared/workplace-inquiry.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { handleSiteEvent } from '../functions/api/site-events.ts';
import { pageId, sourceClass, linkTarget, validEvent, SITE_ORIGIN } from '../functions/_shared/site-events.ts';
import { knownArticleRedirect } from '../functions/_shared/known-article-redirects.ts';
import { contentDate } from './sitemap-lastmod.mjs';

const sample = { event: 'booking_click', page: 'checkup', target: 'edah_booking', source: 'google' };
function request(body: unknown = sample, headers: Record<string, string> = {}, origin = SITE_ORIGIN) {
  return new Request(origin + '/api/site-events', {
    method: 'POST', headers: { Origin: SITE_ORIGIN, 'Content-Type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}
function mock() {
  const points: unknown[] = [];
  return { points, env: { SITE_EVENTS_ENABLED: 'true', SITE_EVENTS: { writeDataPoint: (p: unknown) => points.push(p) } } };
}
test('strict fixed schema and event/target relation', () => {
  assert.ok(validEvent(sample));
  for (const extra of ['url', 'referrer', 'ldl', 'age', 'result', 'email', 'ip', 'userId']) {
    assert.equal(validEvent({ ...sample, [extra]: 'private' }), false);
  }
  for (const invalid of [null, [], {}, { ...sample, page: '/private' }, { ...sample, event: 'phone_click' }]) assert.equal(validEvent(invalid), false);
});
test('only explicit pages, targets and referrer categories', () => {
  assert.equal(pageId('/health-checkup/'), 'checkup');
  assert.equal(pageId('/weight-loss/'), 'weight_loss');
  assert.equal(pageId('/osteoporosis/'), 'osteoporosis');
  assert.ok(validEvent({ ...sample, page: 'weight_loss' }));
  assert.ok(validEvent({ ...sample, page: 'osteoporosis' }));
  assert.equal(pageId('/blog/health-tools/cardiovascular-risk-estimator/'), undefined);
  assert.equal(pageId('/health-checkup/?ldl=123'), undefined);
  assert.equal(linkTarget('tel:+886-7-662-2588'), 'qishan_phone');
  assert.equal(linkTarget('https://evil.example/register'), undefined);
  assert.equal(sourceClass('https://chatgpt.com/c/private?x=secret'), 'chatgpt');
  assert.equal(sourceClass('https://chatgpt.com.evil.example/'), 'other');
  assert.equal(sourceClass('https://www.google.com.tw/search?q=secret'), 'google');
  assert.equal(sourceClass(SITE_ORIGIN + '/secret'), 'internal');
  assert.equal(sourceClass(''), 'direct_unknown');
});
test('valid request writes only fixed dimensions and count', async () => {
  const { points, env } = mock();
  const response = await handleSiteEvent(request(), env);
  assert.equal(response.status, 204);
  assert.deepEqual(points, [{ blobs: ['booking_click', 'checkup', 'edah_booking', 'google'], doubles: [1] }]);
  assert.equal(response.headers.get('cache-control'), 'no-store, private');
  assert.equal(response.headers.get('access-control-allow-origin'), null);
  assert.equal(response.headers.get('set-cookie'), null);
});
test('disabled, missing binding, preview and cross-origin cannot write', async () => {
  const { points, env } = mock();
  assert.equal((await handleSiteEvent(request(), {})).status, 503);
  assert.equal((await handleSiteEvent(request(), { ...env, SITE_EVENTS_ENABLED: 'false' })).status, 503);
  assert.equal((await handleSiteEvent(request(sample, {}, 'https://preview.pages.dev'), env)).status, 403);
  assert.equal((await handleSiteEvent(request(sample, { Origin: 'https://evil.example' }), env)).status, 403);
  assert.equal((await handleSiteEvent(new Request(SITE_ORIGIN + '/api/site-events'), env)).status, 405);
  assert.deepEqual(points, []);
});
test('DNT/GPC and malformed/oversized bodies do not write', async () => {
  const { points, env } = mock();
  for (const headers of [{ DNT: '1' }, { 'Sec-GPC': '1' }]) assert.equal((await handleSiteEvent(request(sample, headers), env)).status, 204);
  assert.equal((await handleSiteEvent(request(sample, { 'Content-Type': 'text/plain' }), env)).status, 415);
  assert.equal((await handleSiteEvent(request('{'), env)).status, 400);
  assert.equal((await handleSiteEvent(request({ ...sample, health: 'secret' }), env)).status, 400);
  assert.equal((await handleSiteEvent(request('x'.repeat(513)), env)).status, 413);
  assert.equal((await handleSiteEvent(request(sample, { 'Content-Length': '99999' }), env)).status, 413);
  assert.deepEqual(points, []);
});
test('precise redirects accept encoding and slash without broad matching', () => {
  const chinese = '/blog/甲狀腺亢進與低下：症狀、抽血怎麼看、什麼時候該治療';
  for (const path of [chinese, chinese + '/', encodeURI(chinese), encodeURI(chinese) + '/']) {
    assert.equal(knownArticleRedirect(path), '/blog/thyroid-hyperthyroidism-hypothyroidism/');
  }
  assert.equal(knownArticleRedirect('/blog/lpa-apob-health-health-checkup/'), '/blog/lpa-apob-health-checkup/');
  assert.equal(knownArticleRedirect('/blog/masld-mash-fatty-linear/'), '/blog/masld-mash-fatty-liver/');
  for (const path of ['/blog/unknown/', '/blog/lpa-apob-health-checkup/', '/blog/%broken', '/api/prevent']) assert.equal(knownArticleRedirect(path), undefined);
});
test('binding failure does not report a successful collection', async () => {
  const env = { SITE_EVENTS_ENABLED: 'true', SITE_EVENTS: { writeDataPoint() { throw new Error('unavailable'); } } };
  assert.equal((await handleSiteEvent(request(), env)).status, 503);
});
test('lastmod uses content dates, not build dates', () => {
  assert.equal(contentDate('---\npubDate: 2025-01-01\nupdatedDate: 2025-03-02\n---\n'), '2025-03-02');
  assert.equal(contentDate('---\npubDate: 2025-01-01\n---\n'), '2025-01-01');
  assert.throws(() => contentDate('---\npubDate: 2025-02-31\n---\n'));
  assert.throws(() => contentDate('---\npubDate: 2099-01-01\n---\n'));
});

test('follow-up visits retain booking clicks but not checkup center calls', () => {
  const page = pageId('/checkup-report/');
  assert.equal(page, 'checkup_report');
  assert.equal(linkTarget('https://webreg.edah.org.tw/Register/ChooseDoctorTime/2675', undefined, page), 'edah_booking');
  assert.equal(linkTarget('tel:+88676150011', 'checkup_phone', page), undefined);
  assert.equal(validEvent({ ...sample, page, target: 'checkup_phone', event: 'checkup_call_click' }), false);
});

test('new sources and explicit action markers stay scoped and anonymous', async () => {
  for (const [host, category] of [['gemini.google.com','gemini'], ['claude.ai','claude'],
    ['copilot.microsoft.com','copilot'], ['copilot.com','copilot'], ['bing.com','other'], ['claude.ai.example','other']]) {
    assert.equal(sourceClass('https://' + host + '/private?never-send'), category);
  }
  const { points, env } = mock();
  for (const [route, href, target, event] of [
    ['/health-checkup/', 'tel:+88676150011', 'checkup_phone', 'checkup_call_click'],
    ['/speaking/', 'mailto:cyc@edfm.org?subject=private', 'speaking_email', 'inquiry_click'],
    ['/workplace-health/', 'https://www.facebook.com/lazydr', 'workplace_social', 'inquiry_click'],
    ['/tools/dashboard/', SITE_ORIGIN + '/weight-loss/', 'weight_clinic', 'clinic_link_click'],
  ]) {
    const page = pageId(route);
    assert.equal(linkTarget(href, target, page), target);
    assert.equal(linkTarget(href, target, 'home'), undefined);
    assert.equal(linkTarget('https://example.org', target, page), undefined);
    const item = { page, event, target, source: 'gemini' };
    assert.equal((await handleSiteEvent(request(item), env)).status, 204);
    assert.equal((await handleSiteEvent(request({ ...item, page: 'home' }), env)).status, 400);
    assert.equal(validEvent({ ...item, event: 'booking_click' }), false);
  }
  assert.equal(points.length, 4);
  assert.ok(!JSON.stringify(points).includes('private'));
  assert.equal(validEvent({ ...sample, target: '__proto__' }), false);
});

test('employer actions use fixed page IDs and never accept company inputs', async () => {
  const {env,points} = mock();
  for (const [path,href,target,event] of [
    ['/workplace-health/estimator/', 'mailto:cyc@edfm.org?body=private', 'workplace_email', 'inquiry_click'],
    ['/workplace-health/','/workplace-planning.pdf','workplace_checklist','checklist_click'],
    ['/blog/workplace-health-50/','/workplace-health/estimator/','workplace_estimator','estimator_link_click'],
    ['/blog/four-plans-occupational-health-overview/','/workplace-health/#contact','workplace_contact','inquiry_link_click'],
  ]) {
    const page = pageId(path);
    const item = {event,page,target,source:'internal'};
    assert.equal(linkTarget(new URL(href,SITE_ORIGIN).href,target,page),target);
    assert.equal(linkTarget('mailto:someone@example.com',target,page),undefined);
    assert.equal((await handleSiteEvent(request(item),env)).status,204);
    for(const extra of [{page:'home'},{workers:80},{email:'private'},{letter:'private'}]) {
      assert.equal((await handleSiteEvent(request({...item,...extra}),env)).status,400);
    }
  }
  assert.equal(validEvent({event:'inquiry_click',page:'wh_estimate',target:'workplace_draft',source:'internal'}),false);
  assert.equal(points.length,4);
  assert.ok(!JSON.stringify(points).includes('private'));
});

test('employer inline actions and FAQs are scoped to the correct routes and anchors', async () => {
  const { env, points } = mock();
  for (const [slug, id] of [
    ['four-plans-occupational-health-overview', 'wh_plans'], ['workplace-health-guide', 'wh_guide'],
    ['maternity-protection-plan', 'wh_maternity'], ['overwork-prevention-plan', 'wh_overwork'],
    ['hearing-conservation-program', 'hearing'], ['ergonomic-hazard-prevention-plan', 'ergonomics'],
    ['workplace-violence-prevention-plan', 'violence'],
  ]) {
    assert.equal(pageId('/blog/' + slug + '/'), id);
    assert.equal(linkTarget('mailto:cyc@edfm.org?subject=private', 'workplace_email', id), 'workplace_email');
    const item = { page: id, target: 'workplace_email', event: 'inquiry_click', source: 'internal' };
    assert.equal((await handleSiteEvent(request(item), env)).status, 204);
    assert.equal(validEvent({ ...item, query: 'secret' }), false);
  }
  assert.equal(points.length, 7);
  assert.equal(pageId('/faq/'), 'faq');
  const contact = SITE_ORIGIN + '/workplace-health/#contact';
  const transfer = SITE_ORIGIN + '/workplace-health/estimator/#contact';
  for (const id of ['wh_local','wh_nurse','workplace','faq']) {
    assert.equal(linkTarget(contact,'workplace_contact',id),'workplace_contact');
    assert.equal(linkTarget(transfer,'workplace_contact',id),undefined);
    if (id !== 'workplace') assert.equal(linkTarget('mailto:cyc@edfm.org','workplace_email',id),undefined);
  }
  assert.equal(linkTarget(transfer,'workplace_contact','wh_estimate'),'workplace_contact');
  assert.equal(linkTarget(contact,'workplace_contact','wh_estimate'),undefined);
  assert.equal(linkTarget(SITE_ORIGIN+'/workplace-health/estimator/','workplace_estimator','faq'),'workplace_estimator');
  assert.equal(pageId('/blog/'),undefined);
});

test('only known employer topic anchors can use the existing inquiry event',()=>{
  const target=SITE_ORIGIN+'/workplace-health/#contact-';
  for (const key of Object.keys(topicLinks)) {
    assert.equal(linkTarget(target+key,'workplace_contact','workplace'),'workplace_contact');
  }
  for (const bad of ['','renewal','plans','ergonomics','violence','hazards','plans@invalid','team?a=1','other']) {
    assert.equal(linkTarget(target+bad,'workplace_contact','workplace'),undefined);
  }
  assert.equal(linkTarget(target+'needs','workplace_contact','wh_estimate'),undefined);
});

test('services contact links count as clicks; browser event endpoint cannot claim a delivery',async()=>{
  assert.equal(linkTarget(SITE_ORIGIN+'/workplace-health/#contact','workplace_contact','services'),'workplace_contact');
  const payload={event:'inquiry_result',page:'workplace',target:'delivered',source:'server'};
  assert.equal(validEvent(payload),false);
  const points:unknown[]=[];
  const res=await handleSiteEvent(request(payload),{SITE_EVENTS_ENABLED:'true',SITE_EVENTS:{writeDataPoint:(point:unknown)=>points.push(point)}});
  assert.equal(res.status,400);assert.deepEqual(points,[]);
});
