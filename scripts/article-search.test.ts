import assert from 'node:assert/strict';
import test from 'node:test';
import { articleMatcher, guideTerms } from '../src/data/article-search.ts';

test('employer headcounts, full width digits and word order', () => {
  for (const n of [50, 100]) {
    for (const query of [n+'人',n+' 人',n+' 人 臨場服務','臨場健康服務 '+n+'人']) {
      assert.ok(articleMatcher(query)(guideTerms['workplace-health-'+n]), query);
    }
  }
  assert.ok(articleMatcher('５０　人')('員工 50 人'));
  assert.ok(!articleMatcher('50 人')('150 人'));
  assert.ok(articleMatcher('50人')('150 人、50 人'));
});
test('local, nursing and new company aliases', () => {
  for (const q of ['高雄臨場服務','屏東縣臨場健康服務','高雄市 臨廠服務','高雄 廠護']) {
    assert.ok(articleMatcher(q)(guideTerms['kaohsiung-pingtung-workplace-health']),q);
  }
  assert.ok(articleMatcher('已有廠護')(guideTerms['workplace-health-nurse']));
  assert.ok(articleMatcher('新公司')('新設立的公司'));
  assert.ok(!articleMatcher('屏東 100 人')('屏東 50 人'));
});
test('medical terms, literal punctuation and empty queries', () => {
  for (const q of ['glp1','GLP-1','Lp(a)','ldl','  ']) assert.ok(articleMatcher(q)('GLP-1 Lp(a) LDL-C'));
  assert.ok(!articleMatcher('.*')('無結果'));
});
