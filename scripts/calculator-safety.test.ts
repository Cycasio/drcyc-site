import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as tools from '../src/scripts/tools/calculators.ts';
import { createMetricsStore } from '../src/scripts/tools/metrics-store.ts';

const read = (file:string) => readFileSync(new URL('../src/' + file, import.meta.url), 'utf8');

test('bounded measurements reject wrong units, also on reload, without breaking valid edits', () => {
  let raw = '';
  const fresh = () => createMetricsStore({getItem: () => raw, setItem: (_,v) => {raw=v;}, removeItem: () => {raw='';}});
  const store = fresh();
  store.save({heightCm:170, age:45, weightKg:78});
  store.remember(true);
  const original = JSON.parse(raw);
  assert.equal(store.save({heightCm:1.7}).heightCm, null);
  assert.equal(store.save({weightKg:301}).weightKg, null);
  assert.equal(store.save({heightCm:170.5}).heightCm, 170.5);
  assert.equal(store.save({age:18.5}).age, null);
  original.metrics.heightCm=1.7;
  raw=JSON.stringify(original);
  assert.equal(fresh().load().heightCm, null);
});

test('adult screens require age and valid measurements, no eligibility claim for a child', () => {
  for (const age of [null,10,17,121,18.4,NaN]) assert.equal(tools.isAdult(age),false);
  assert.ok(tools.isAdult(18));
  assert.ok(tools.isAdult(80));
  for (const age of [null,10,17]) assert.equal(tools.evalGlp1Eligibility(30.61,tools.EMPTY_COMORBIDITIES,age),null);
  assert.equal(tools.evalGlp1Eligibility(27,tools.EMPTY_COMORBIDITIES,18)?.eligible,false);
  assert.equal(tools.evalGlp1Eligibility(27,{...tools.EMPTY_COMORBIDITIES,htn:true},18)?.eligible,true);
  assert.equal(tools.evalGlp1Eligibility(30,tools.EMPTY_COMORBIDITIES,45)?.eligible,true);
  assert.equal(tools.evalGlp1Eligibility(NaN,tools.EMPTY_COMORBIDITIES,45),null);
});

test('BMI display stays on the same side of each cutoff as the classification', () => {
  assert.equal(tools.formatBmi(tools.calcBmi(170,78)),'26.99');
  for (const cut of [18.5,24,27,30,35]) {
    assert.notEqual(tools.formatBmi(cut-0.001),cut.toFixed(1));
    assert.equal(tools.formatBmi(cut),cut.toFixed(1));
  }
  assert.equal(tools.calcBmi(160,76.8),30);
});

test('energy gap follows adjusted intake, including when no deficit is possible', () => {
  for (const goal of [0.5,1] as const) {
    const p=tools.calcDeficit(1947,'male',goal);
    assert.equal(p.safeTargetKcal,1500);
    assert.equal(p.deficitKcal,447);
    assert.equal(tools.calcDeficit(1120,'female',goal).deficitKcal,0);
  }
  assert.equal(tools.calcDeficit(3000,'male',1).deficitKcal,1100);
  assert.doesNotMatch(read('components/tools/TdeeWidget.astro'), /每月約減/);
});

test('patient-facing schedule and research match the verified sources', () => {
  for(const page of ['index','services','weight-loss','conditions','faq']) assert.match(read('pages/'+page+'.astro'),/內科減重/);
  const article=read('content/blog/lpa-apob-health-checkup.md');
  assert.match(article,/10\.1056\/NEJMoa2610159/);
  assert.match(article,/12\.3%.*12\.1%.*1\.02.*0\.90.*1\.15/);
  assert.doesNotMatch(article,/仍待後續發表/);
});
