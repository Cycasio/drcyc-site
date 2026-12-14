import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import {
  atpIII, sbpPoints, combineRisk, workload, cvScore, parseHandoff, handoff,
} from '../src/scripts/tools/workplace-risk.ts';

const sample = { male:false, age:65, tc:240, hdl:45, sbp:150, treated:false, smoking:false, diabetes:false };
test('ATP III Tables B1/B2, each integer SBP 80–220, treated and untreated', () => {
  for (const [male,treated,points] of [
    [true,false,[0,0,1,1,2]], [true,true,[0,1,2,2,3]],
    [false,false,[0,1,2,3,4]], [false,true,[0,3,4,5,6]],
  ] as const) {
    for(let bp=80;bp<=220;bp++){
      const bin=[120,130,140,160].filter(c=>bp>=c).length;
      assert.equal(sbpPoints(bp,male,treated),points[bin]);
    }
  }
});

test('149 and 150 and 159 mmHg all give 19 points (8%), 160 gives 20 (11%)', () => {
  for(const sbp of [149,150,159,160]){
    const r=atpIII({...sample,sbp});
    assert.ok(r && r.kind==='estimate');
    assert.equal(r.points,sbp<160?19:20);
    assert.equal(r.display,sbp<160?'8%':'11%');
    assert.equal(parseHandoff(handoff(r)),sbp<160?0:1);
  }
  for (const male of [true,false]) {
    const low=atpIII({...sample,male,age:25,tc:120,hdl:65,sbp:115});
    assert.ok(low && low.kind==='estimate' && low.display==='< 1%');
  }
  for(const change of [{age:19},{age:80},{age:65.2},{sbp:NaN},{tc:501},{hdl:0}]){
    assert.equal(atpIII({...sample,...change}),null);
  }
});

test('diabetes requires review on both pages, with no percentage or diagnosis in the link', () => {
  const r=atpIII({...sample,male:true,age:45,tc:180,hdl:55,sbp:115,diabetes:true});
  assert.deepEqual(r,{kind:'review'});
  assert.equal(handoff(r!),'#review');
  assert.equal(parseHandoff(handoff(r!)),'review');
  for(const malformed of ['#rank=3','#rank=0&foo=2','#rank=','#rank=0junk','?cv=2','']) assert.equal(parseHandoff(malformed),null);
  const page=readFileSync(new URL('../src/pages/blog/health-tools/cv-risk-calculator.astro', import.meta.url),'utf8');
  assert.doesNotMatch(page,/\?cv=/);
});

test('no false low risk from empty fields, optional confirmation and out-of-bounds values', () => {
  for (const missing of [NaN,null,undefined,-1,101] as const) {
    assert.equal(workload(missing,0,0,0),null);
    assert.equal(workload(0,missing,0,0),null);
    assert.equal(cvScore(missing),null);
  }
  for(const invalid of [null,NaN,-1,301]) assert.equal(workload(0,0,invalid,0),null);
  for(const invalid of [null,NaN,-1,7,1.5]) assert.equal(workload(0,0,0,invalid),null);
  assert.equal(workload(0,0,0,0)?.level,0);
  assert.deepEqual([0,9.9,10,20,20.1,100].map(cvScore),[0,0,1,1,2,2]);
});

test('Taiwan OSHA Table 2 uses the maximum across four workload dimensions', () => {
  for (const [a,b,h,count,expected] of [[49,44,44,1,0],[50,0,0,0,1],[70,60,80,3,1],[71,0,0,0,2],[0,45,0,0,1],[0,60.1,0,0,2],[0,0,45,0,1],[0,0,80.5,0,2],[0,0,0,2,1],[0,0,0,4,2]]) {
    assert.equal(workload(a,b,h,count)?.level,expected);
  }
});

test('all nine OSHA Tables 4 and 5 combinations, including both one-point cases', () => {
  const expected = [
    ['low/none','medium/none','medium/suggest'],
    ['medium/none','medium/suggest','high/need'],
    ['medium/suggest','high/need','high/need'],
  ];
  for(const work of [0,1,2] as const) for(const cv of [0,1,2] as const) {
    const result=combineRisk(cv,work);
    assert.equal(result.total,cv+work);
    assert.equal(result.risk+'/'+result.interview,expected[work][cv]);
  }
});
