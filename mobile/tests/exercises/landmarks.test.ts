import { landmarkConfidence } from '../../src/features/exercises/core/landmarks';

test('low presence cannot become a trusted tracking point', () => {
  expect(landmarkConfidence({ visibility: .95, presence: .05 })).toBe(.05);
});

test('low visibility cannot become a trusted tracking point', () => {
  expect(landmarkConfidence({ visibility: .1, presence: .95 })).toBe(.1);
});

test('supports detectors without optional presence and rejects missing visibility', () => {
  expect(landmarkConfidence({ visibility: .9 })).toBe(.9);
  expect(landmarkConfidence({ presence: .9 })).toBe(0);
});
