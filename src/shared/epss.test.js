import { describe, expect, it } from 'vitest';
import { formatEpssPercentile, percentToFraction } from './epss';

describe('formatEpssPercentile', () => {
  it.each([
    [0, '0th'],
    [0.01, '1st'],
    [0.02, '2nd'],
    [0.03, '3rd'],
    [0.11, '11th'],
    [0.12, '12th'],
    [0.13, '13th'],
    [0.21, '21st'],
    [0.29, '29th'],
    [0.999, '99th'],
    [1, '100th'],
  ])('formats %s as %s', (percentile, expected) => {
    expect(formatEpssPercentile(percentile)).toBe(expected);
  });
});

describe('percentToFraction', () => {
  it.each([
    [null, null],
    [0, 0],
    [0.07, 0.0007],
    [0.57, 0.0057],
    [40, 0.4],
    [99.99, 0.9999],
    [100, 1],
  ])('converts %s to %s', (percent, expected) => {
    expect(String(percentToFraction(percent))).toBe(String(expected));
  });
});
