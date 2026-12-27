import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calcBmr, calcTdee, calcWaistMetrics, calcWeightProgress, canEstimateDeficit,
  formatRatio, isWeightLossGoal,
} from '../src/scripts/tools/calculators.ts';

test('FIB-4 keeps the displayed score on the same side of both age-specific cutoffs', () => {
  assert.equal(formatRatio((50 * 38) / (244 * Math.sqrt(36)), [1.3, 2.67]), '< 1.30');
  assert.equal(formatRatio(1.3, [1.3, 2.67]), '1.30');
  assert.equal(formatRatio(1.9999, [2, 2.67]), '< 2.00');
  assert.equal(formatRatio(2.67, [2, 2.67]), '2.67');
  assert.equal(formatRatio(2.671, [2, 2.67]), '> 2.67');
});

test('underweight adults still get a maintenance estimate but no deficit plan', () => {
  assert.ok(calcTdee(calcBmr('male', 53, 175, 30), 1.55) > 1500);
  assert.equal(canEstimateDeficit(175, 53), false);
  assert.equal(canEstimateDeficit(200, 73.99), false);
  assert.equal(canEstimateDeficit(200, 74), true);
});

test('a weight gain is never a successful weight loss goal', () => {
  for (const target of [70, 75]) {
    assert.equal(isWeightLossGoal(70, target), false);
    assert.equal(calcWeightProgress(70, 72, target).reachedGoal, false);
    assert.equal(calcWeightProgress(70, 70, target).reachedGoal, false);
  }
  assert.equal(isWeightLossGoal(70, 65), true);
  assert.equal(calcWeightProgress(70, 72, 65).lostKg, -2);
  assert.equal(calcWeightProgress(70, 65, 65).reachedGoal, true);
});

test('waist ratios keep the original classification after display formatting', () => {
  const w = calcWaistMetrics(84.9, 170, 100, 'female');
  assert.equal(w.whtRRisk, 'low');
  assert.equal(formatRatio(w.whtR, [0.5, 0.6]), '< 0.50');
  assert.equal(formatRatio(w.whR!, [0.85]), '< 0.85');
  assert.equal(formatRatio(0.5, [0.5, 0.6]), '0.50');
  assert.equal(formatRatio(0.5999, [0.5, 0.6]), '< 0.60');
  assert.equal(formatRatio(0.8999, [0.9]), '< 0.90');
});
