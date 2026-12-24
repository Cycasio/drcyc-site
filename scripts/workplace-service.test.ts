import test from 'node:test';
import assert from 'node:assert/strict';
import { estimate, type Workplace } from '../src/data/workplace.ts';

const base: Workplace = { workers: 65, exposed: 8, group: '1', site: 'single' };
function check(change: Partial<Workplace>) { return estimate({ ...base, ...change }); }

test('Health Protection Rules art. 4 table IV, independently specified visits per year', () => {
  for (const workers of [50,65,99]) {
    for (const exposed of [1,8,49]) {
      const result = check({workers, exposed, group:'unknown'});
      assert.equal(result.kind,'schedule');
      if (result.kind === 'schedule') assert.deepEqual([result.doctor, result.nurse], [1,12]);
    }
  }
  for (const group of ['1','2','3'] as const) {
    for (const workers of [100,199,200,299]) {
      const result = check({group,workers,exposed:0});
      assert.equal(result.kind,'schedule');
      if (result.kind === 'schedule') assert.deepEqual([result.doctor,result.nurse],
        (workers < 200 ? [[4,48],[3,36],[2,24]] : [[6,72],[4,48],[3,36]])[Number(group)-1]);
    }
  }
});
test('No forced staffing is not a general exemption', () => {
  for (const [workers, exposed] of [[1,0],[49,49],[50,0],[99,0]]) assert.equal(check({workers, exposed}).kind,'support');
});
test('Specialists, complex sites and unknown inputs do not get a normal quote', () => {
  for (const data of [{exposed:null},{exposed:50},{workers:250,exposed:70},{workers:300},{workers:100,group:'unknown' as const},{site:'other' as const},{workers:120,group:'2' as const,site:'other' as const,exposed:0}]) {
    assert.equal(check(data).kind,'review');
  }
});
test('Reject invalid and contradictory headcounts', () => {
  for(const workers of [0,-1,1.5,NaN,Infinity,1e17]) assert.equal(check({workers,exposed:0}).kind,'invalid');
  for(const exposed of [-1,1.5,NaN,Infinity,66]) assert.equal(check({exposed}).kind,'invalid');
});
