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
const schemaNodes = html => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  .flatMap(m => { const value = JSON.parse(m[1]); return value['@graph'] ?? [value]; });
const serviceNodes = schemaNodes(serviceHtml);
const clinic = serviceNodes.find(n => n['@id'] === 'https://www.drcyc.io/#edah-clinic');
assert.ok(clinic.openingHoursSpecification.length > 0);
assert.ok(clinic.openingHoursSpecification.every(h => h.dayOfWeek === 'Friday'), 'appointment-only checkups must not be general clinic opening hours');
const checkup = schemaNodes(read('/health-checkup/')).find(n => n['@id'] === 'https://www.drcyc.io/#edah-checkup-service');
assert.equal(checkup['@type'], 'Service');
assert.ok(checkup.description.includes('須由健診中心安排'));
assert.equal(checkup.availableChannel.serviceUrl, 'https://www.drcyc.io/health-checkup/#booking');
const eligibility = '僅限已在義大醫院完成高階健檢者，無法單獨預約';
assert.ok(checkup.description.includes(eligibility));
assert.ok(!checkup.name.includes('解說預約'));
const withoutScripts = html => html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
const checkupContent = withoutScripts(read('/health-checkup/'));
assert.ok(checkupContent.includes(eligibility) && checkupContent.includes('須由健診中心安排'));
assert.ok(checkupContent.includes('data-site-target="checkup_phone"') && checkupContent.includes('5708'));
assert.ok(serviceHtml.includes('href="/health-checkup/#booking"'));
for (const route of ['/', '/conditions/', '/services/', '/faq/', '/checkup-report/']) {
  assert.doesNotMatch(read(route), /高階健檢報告解說|預約陳醫師解說|週一、週二上午健檢報告解說|#edah-checkup-service/, route);
}
for (const file of ['llms.txt', 'llms-full.txt']) {
  const lines = readFileSync('dist/' + file, 'utf8').split('\n');
  const guide = lines.find(line => line.includes('](/health-checkup/)'));
  const followup = lines.find(line => line.includes('](/checkup-report/)'));
  assert.ok(guide?.includes(eligibility), file + ' must include the checkup prerequisite on the guide');
  assert.ok(followup?.includes('家醫科門診') && !followup.includes('解說'), file + ' follow-up only');
}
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

const report = withoutScripts(read('/checkup-report/'));
assert.doesNotMatch(report, /報告解說|轉 5708|data-site-target="checkup_phone"/);
const booking = report.match(/<section[^>]*aria-labelledby="booking"[^>]*>([\s\S]*?)<\/section>/)?.[1];
assert.ok(booking?.includes('週五上午家醫科') && report.includes('健檢報告有紅字'));
assert.deepEqual([...booking.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map(m => m[1]),
  ['https://webreg.edah.org.tw/Register/ChooseDoctorTime/2675'], 'Only family medicine registration belongs on the follow-up card');
for (const route of ['/health-checkup/', '/services/', '/blog/lpa-apob-health-checkup/', '/blog/hyperlipidemia-ldl-lower-better/', '/blog/health-tools/cardiovascular-risk-estimator/']) {
  assert.ok(read(route).includes('href="/checkup-report/"'), 'missing report link on ' + route);
}
assert.deepEqual([clinic.geo.latitude, clinic.geo.longitude], [22.7659067, 120.3643555]);
assert.equal(new URL(clinic.hasMap).searchParams.get('query'), '義大醫院,高雄市燕巢區義大路1號');
assert.ok(read('/weight-loss/').includes('義大減重中心醫師團隊與專長'));
assert.ok(read('/speaking/').includes('data-site-target="speaking_email"'));
assert.ok(read('/workplace-health/').includes('data-site-target="workplace_email"'));
assert.ok(read('/blog/health-tools/tdee-calculator/').includes('href="/weight-loss/" data-site-target="weight_clinic"'));

const hub = read('/workplace-health/');
const estimator = read('/workplace-health/estimator/');
assert.ok(estimator.includes('id="estimator"') && estimator.includes('id="frequency"'));
assert.ok(hub.includes('href="/workplace-planning.pdf"') && existsSync('dist/workplace-planning.pdf'));
const employerGuides = [...articleDates('src/content/blog').keys()].filter(route =>
  readFileSync('src/content' + route.slice(0,-1) + '.md', 'utf8').includes('企業實務指南'));
assert.ok(employerGuides.length >= 10);
for (const route of employerGuides) {
  const html = read(route);
  assert.ok(hub.includes('href="'+route+'"'), route + ' missing from employer index');
  assert.ok(html.includes('data-site-target="workplace_estimator"') &&
    html.includes('data-site-target="workplace_contact"'), route + ' lacks employer actions');
  assert.ok(html.includes('gov.tw/') && html.includes('id="faq"'), route + ' missing references or FAQ');
}
console.log('Employer services: calculator, worksheet and ' + employerGuides.length + ' linked guides.');

const workplacePosts = [...articleDates('src/content/blog').keys()].filter(route =>
  /^category: ["']?(職場健康|職業醫學)["']?$/m.test(readFileSync('src/content' + route.slice(0,-1) + '.md', 'utf8')));
assert.ok(workplacePosts.length >= 18);
// A batch of new workplace cases must stay discoverable without displacing
// the whole homepage or putting a sales prompt before the article.
const practicalCases = workplacePosts.filter(route =>
  readFileSync('src/content' + route.slice(0, -1) + '.md', 'utf8').split('\n---')[0].includes('職場實務'));
assert.ok(practicalCases.length >= 12);
const homepage = read('/');
const articleIndex = read('/blog/');
assert.ok(practicalCases.filter(route => homepage.includes('href="' + route + '"')).length <= 1);
for (const route of practicalCases) {
  const html = read(route);
  const article = html.match(/<article\b[\s\S]*?<\/article>/)?.[0] ?? '';
  assert.ok(articleIndex.includes('href="' + route + '"') && llms.includes(route), route);
  assert.ok(article.includes('參考資料') && article.includes('id="faq"'), route);
  assert.ok(article.includes('href="/workplace-health/#cooperation-process"'), route);
  assert.doesNotMatch(article, /aria-label="企業工具"|data-site-target="workplace_contact"/, route);
}
let emailCount = 0;
for (const route of workplacePosts) {
  const html = read(route);
  const header = html.match(/<header\b[^>]*>([\s\S]*?)<\/header>/)?.[1] ?? '';
  for (const target of ['workplace_contact', 'workplace_estimator']) {
    assert.equal(header.split('data-site-target="' + target + '"').length - 1, 2, route + ' desktop and mobile ' + target);
  }
  assert.ok(header.includes('企業合作洽詢') && !header.includes('ChooseDoctorTime'), route + ' header');
  assert.ok(html.includes('家庭醫學科專科醫師・具勞工健康服務醫師資格'), route + ' author');
  const content = html.split('class="article-content"')[1]?.split('<section')[0] ?? '';
  for (const [url, target] of [
    ['mailto:cyc@edfm.org', 'workplace_email'],
    ['/workplace-health/#contact', 'workplace_contact'],
    ['/workplace-health/estimator/', 'workplace_estimator'],
  ]) {
    for (const [tag] of content.matchAll(/<a\b[^>]+>/g)) {
      if (!tag.includes('href="'+url+'"')) continue;
      assert.ok(tag.includes('data-site-target="'+target+'"'), route + ' inline ' + target);
      if (target === 'workplace_email') emailCount++;
    }
  }
}
// Four articles retain a general email. Prevention guides do not advertise individual assignments.
for (const slug of ['workplace-health-guide','maternity-protection-plan','hearing-conservation-program','overwork-prevention-plan']) {
  assert.match(read('/blog/'+slug+'/'),/href="mailto:cyc@edfm\.org" data-site-target="workplace_email"/,slug+' general email');
}
assert.ok(!llms.includes('data-site-target='));
for (const route of ['/faq/', '/blog/workplace-health-guide/', '/blog/four-plans-occupational-health-overview/']) {
  for (const path of ['50','100','cost','nurse']) assert.ok(read(route).includes('href="/blog/workplace-health-'+path+'/"'), route + ' guide '+path);
  assert.ok(read(route).includes('href="/workplace-health/estimator/"'), route + ' estimator');
}
for (const source of [
  'https://www.edah.org.tw/Divisions/ED/1A', 'https://exdep.edah.org.tw/bmi/images/2021-09.pdf#page=19',
  'https://chs.kcg.gov.tw/cp.aspx?n=6948A4D16D2E6118', 'tel:+88676622588',
]) assert.ok(read('/weight-loss/').includes('href="' + source + '"'), source);
console.log('Workplace navigation verified on ' + workplacePosts.length + ' articles and ' + emailCount + ' inline inquiry emails.');

// Keep corporate requests separate from hospital appointment channels.
const domain = 'https://www.drcyc.io';
const overworkRoute = '/blog/health-tools/overwork-risk-calculator/';
for (const route of ['/services/', '/workplace-health/', '/workplace-health/estimator/', '/speaking/',overworkRoute,...workplacePosts]) {
  const html=read(route);
  const nodes=[...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .flatMap(m=>{const v=JSON.parse(m[1]);return v['@graph'] ?? [v]});
  for (const n of nodes.filter(n=>['MedicalClinic','MedicalBusiness'].includes(n['@type']))) {
    assert.ok(!JSON.stringify(n).includes('企業臨場健康服務'),route+' puts employer service in clinic');
  }
  const person=nodes.find(n=>n['@id']===domain+'/#person');
  const point=person.contactPoint.find(n=>n['@id']===domain+'/workplace-health/#inquiry-contact');
  assert.equal(point.email,'cyc@edfm.org');
  assert.equal(point.url,domain+'/workplace-health/#contact');
  assert.equal(point.telephone,undefined);
  if (route === overworkRoute || route.startsWith('/workplace-health/') || workplacePosts.includes(route)) {
    assert.equal(person.contactPoint.length,1,route);
    assert.equal(person.workLocation,undefined,route);
    assert.match(person.description,/家庭醫學科專科醫師.+勞工健康服務醫師資格.+職業醫學科訓練醫師.+尚未取得/,route);
    assert.doesNotMatch(JSON.stringify(nodes),/ChooseDoctorTime|MedicalClinic|MedicalBusiness|#edah-clinic|#qishan-clinic|"telephone":/,route);
    assert.ok(html.includes('陳昱彰醫師企業洽詢信箱'),route);
  } else {
    assert.ok(person.workLocation.length>0 && person.contactPoint.length===2,route);
  }
  if (route==='/services/' || route==='/workplace-health/') {
    const service=nodes.find(n=>n['@id']===domain+'/workplace-health/#service');
    assert.equal(service['@type'],'Service');
    assert.equal(service.provider, undefined);
    assert.equal(service.serviceType, '企業臨場健康服務洽詢');
    assert.equal(service.availableChannel.serviceUrl,point.url);
    assert.equal(service.availableChannel.servicePhone,undefined);
  }
}
for (const html of [hub,estimator,read('/'),read('/services/'),read('/conditions/'),read('/faq/')]) {
  assert.doesNotMatch(html,/續約|合約即將到期|更換合作醫師|contact-renewal/);
}
assert.ok(hub.includes('href="/blog/workplace-health-contract/"'));
assert.ok(read('/blog/workplace-health-contract/').includes('合約裡容易漏掉的交接事項'));
const arrangements = ['首次安排臨場健康服務','已有職護，希望安排醫師','希望同時安排醫師與職護','確認服務需求、次數與費用'];
for (const html of [hub,estimator]) {
  assert.doesNotMatch(html, /id="doctor"/);
  const inquiry=html.match(/<form [^>]*id="inquiry"[\s\S]*?<\/form>/)?.[0] ?? '';
  assert.deepEqual([...inquiry.matchAll(/<(?:input|textarea|select) [^>]*id="([^"]+)"[^>]*\brequired\b/g)].map(m=>m[1]),['message','reply']);
  assert.match(inquiry,/<textarea id="message"[^>]*maxlength="500"/);
  const options=html.match(/<select id="topic"[^>]*>([\s\S]*?)<\/select>/)?.[1] ?? '';
  assert.deepEqual([...options.matchAll(/<option[^>]*>([^<]*)<\/option>/g)].map(m=>m[1]),arrangements);
  assert.match(options,/<option selected[^>]*>確認服務需求、次數與費用<\/option>/);
}
for (const key of ['first','nurse','team','needs']) {
  assert.ok(hub.includes('id="contact-'+key+'"') && hub.includes('href="#contact-'+key+'"'),key+' onsite path');
}
for (const slug of ['four-plans-occupational-health-overview','ergonomic-hazard-prevention-plan','workplace-violence-prevention-plan']) {
  const html=read('/blog/'+slug+'/');
  const article=html.match(/<article\b[\s\S]*?<\/article>/)?.[0] ?? '';
  assert.ok(article.includes('href="/workplace-health/#cooperation-process"'),slug+' service explanation');
  assert.doesNotMatch(article,/data-site-target="workplace_(?:email|contact)"|href="mailto:cyc@edfm\.org"/,slug+' educational content');
}
for (const [slug,key] of [['workplace-health-contract','needs'],['workplace-health-nurse','nurse'],['new-factory-health-service','first'],['workplace-health-50','needs']]) {
  assert.ok(read('/blog/'+slug+'/').includes('href="/workplace-health/#contact-'+key+'"'),slug+' general inquiry');
}
for (const html of [hub,estimator,read('/'),read('/services/'),read('/conditions/'),read('/faq/'),...workplacePosts.map(read),
    ...['llms.txt','llms-full.txt'].map(file=>readFileSync('dist/'+file,'utf8'))]) {
  assert.doesNotMatch(html,/希望由陳昱彰醫師到場|若希望由陳醫師到場|若希望陳醫師本人到場/);
  assert.doesNotMatch(html,/#contact-(plans|ergonomics|violence|hazards|renewal)|年度續約或更換合作醫師|洽詢不法侵害|洽詢人因性危害|洽詢四大計畫|企業可提出健檢異常追蹤|可洽詢高雄、屏東企業健檢追蹤/);
}
assert.ok(hub.includes('0800-068-580') && hub.includes('已有職護') && hub.includes('正式特約'));

// A text extractor sees hidden copy too. The preview and public site share one build.
for (const html of [hub,estimator]) {
  assert.doesNotMatch(html,/預覽版可試填|不會寄信|開啟測試信件|本機試寄|模擬送出/);
  assert.ok(html.includes('id="inquiry-fields" disabled') && html.includes('id="send-inquiry"'));
}
assert.ok(estimator.includes('<title>臨場健康服務次數免費試算｜醫師和職護一年要來幾次？｜陳昱彰醫師</title>'));
assert.ok(estimator.includes('"isAccessibleForFree":true'));
const examplesPanel=estimator.split('id="intro"')[1]?.split('id="answer"')[0];
assert.ok(examplesPanel?.includes('data-example='));
assert.doesNotMatch(examplesPanel, /範例(?:只用來|僅用來|不會)|不會(?:改動|更動|帶入)|請選一個範例/, 'Keep the example choices free of redundant instructions');
assert.equal((estimator.match(/data-example="/g) ?? []).length,4);
const estimatorLabel='免費試算醫師、職護一年各要到廠幾次';
const hero=hub.split('<section class="hero"')[1]?.split('</section>')[0] ?? '';
assert.ok(hero.includes('href="#contact-nurse"') && hero.includes('href="mailto:cyc@edfm.org"') &&
  hero.includes('陳昱彰醫師') && hero.includes('公司和符合規定的機構簽約') && hero.includes(estimatorLabel));
assert.equal(hero.match(/href="\/blog\/([^/]+)\/"/)?.[1],'workplace-health-nurse');
for(const page of [...workplacePosts,'/faq/','/services/','/tools/']){
  const main=read(page).match(/<main\b[\s\S]*?<\/main>/)?.[0] ?? '';
  for(const anchor of main.matchAll(/<a\b[^>]*href="\/workplace-health\/estimator\/"[^>]*>(.*?)<\/a>/g)) assert.equal(anchor[1],estimatorLabel,page);
}
assert.ok(read('/blog/four-plans-occupational-health-overview/').includes('href="/blog/workplace-health-nurse/">公司已經有職護，還需要另外安排醫師嗎？</a>'));
for (const [slug,example] of [['workplace-health-50','乙公司有 8 人'],['new-factory-health-service','目前僱用 38 人']]) {
  const body=read('/blog/'+slug+'/').split('class="article-content"')[1];
  const paragraphs=body.split(example)[1]?.split('<h2')[0] ?? '';
  assert.match(paragraphs,/href="\/workplace-health\/estimator\/" data-site-target="workplace_estimator"/,slug);
  assert.ok(paragraphs.includes('data-site-target="workplace_estimator">'+estimatorLabel+'</a>'),slug);
  assert.match(paragraphs, /員工健檢(?:的週期另有規定|另有週期)/,slug);
  assert.doesNotMatch(paragraphs, /帶入洽詢表|選「65 人」|分別填入/,slug);
}
for (const slug of ['workplace-health-nurse','kaohsiung-pingtung-workplace-health']) {
  const article=read('/blog/'+slug+'/');
  const [byline,body]=article.split('class="article-content"');
  const start=body.split('<h2').slice(0,2).join('');
  const target=slug==='workplace-health-nurse'?'contact-nurse':'contact';
  assert.ok(start.includes('href="/workplace-health/#'+target+'" data-site-target="workplace_contact"'),slug);
  assert.doesNotMatch(start,/ChooseDoctorTime|陳醫師是家庭醫學科專科醫師/,slug);
  assert.ok(byline.includes('陳昱彰醫師') && byline.includes('勞工健康服務醫師資格') && byline.includes('職業醫學科訓練醫師'),slug);
}
assert.ok(estimator.includes('免登入') && estimator.includes('id="ask-only"'));
assert.ok(read('/about/').includes('href="/workplace-health/#contact"'));
assert.ok(hub.includes('https://exdep.edah.org.tw/bmi/') && hub.includes('實際派任人員由承辦機構確認'));
for (const slug of ['workplace-health-100','new-factory-health-service','workplace-health-cost','kaohsiung-pingtung-workplace-health']) {
  const guide=read('/blog/'+slug+'/');
  for (const key of ['team','nurse']) assert.ok(guide.includes('href="/workplace-health/#contact-'+key+'" data-site-target="workplace_contact"'),slug+' '+key);
}
for (const slug of ['workplace-health-contract','workplace-health-cost','workplace-health-nurse']) {
  assert.match(read('/blog/'+slug+'/'),/寫下問題，留下電子郵件或電話即可。[^<]*選填/,slug);
}
for (const file of ['llms.txt','llms-full.txt']) {
  assert.ok(readFileSync('dist/'+file,'utf8').includes('https://www.drcyc.io/workplace-health/estimator/'));
}
for (const page of ['', 'faq/', 'services/', 'speaking/']) {
  const main = readFileSync('dist/'+page+'index.html','utf8').match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1];
  assert.ok(main && !main.includes('data-cfemail'), page+' main');
  const unprotected = main.replace(/<!--email_off-->[\s\S]*?<!--\/email_off-->/g,'');
  assert.doesNotMatch(unprotected,/cyc@edfm\.org/i,page+' unprotected address');
}

// Keep the named contact next to the matching form, including on article landing pages.
for (const slug of ['kaohsiung-pingtung-workplace-health', 'new-factory-health-service',
  'workplace-health-50', 'workplace-health-100', 'workplace-health-cost',
  'workplace-health-contract', 'workplace-health-nurse']) {
  const tools = read('/blog/'+slug+'/').split('aria-label="企業工具"')[1]?.split('</aside>')[0] ?? '';
  assert.ok(tools.includes('陳昱彰醫師') && tools.includes('<!--email_off-->') &&
    tools.includes('href="mailto:cyc@edfm.org"') && tools.includes('由承辦機構確認'), slug);
  assert.ok(tools.includes('href="/workplace-health/#contact-'), slug);
}
assert.ok(estimator.split('</h1>')[1].split('<form')[0].includes('家庭醫學科專科醫師、具勞工健康服務醫師資格'));
for (const [slug, topic] of [['workplace-health-50','needs'], ['workplace-health-100','team'], ['new-factory-health-service','first']]) {
  const body=read('/blog/'+slug+'/').split('class="article-content"')[1].split('</article>')[0];
  assert.ok(body.includes('href="/workplace-health/#contact-'+topic+'"'),slug);
}
const overworkMain = read(overworkRoute).split('<main')[1].split('</main>')[0];
assert.ok(overworkMain.includes('href="/services/#booking"'));
assert.ok(overworkMain.includes('href="/workplace-health/#contact-nurse"'));
