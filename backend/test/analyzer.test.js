import test from 'node:test';
import assert from 'node:assert/strict';
import { estimateCost, ruleAnalyze, validateSuggestionPayload } from '../src/analyzer.js';

const sample = {
  id: 't1',
  bbox: [0, 0, 0, 10, 10, 2],
  wallThickness: 0.8,
  minRadius: 0.2,
  draftAngle: 0,
  undercuts: 1,
  volumeCm3: 5
};

test('ruleAnalyze returns ranked suggestions schema', () => {
  const out = ruleAnalyze(sample, 'injection_molding');
  assert.equal(validateSuggestionPayload(out), true);
  assert.ok(out.suggestions[0].impact_score >= out.suggestions[1].impact_score);
});

test('estimateCost drops with higher quantity', () => {
  assert.ok(estimateCost(sample, 'cnc_milling', 1000) < estimateCost(sample, 'cnc_milling', 10));
});
