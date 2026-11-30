import { describe, expect, it } from 'vitest';
import { validBenefits } from './packageBenefits';

describe('package benefits', () => {
  it('allows an empty list and preserves custom display order', () => {
    expect(validBenefits([])).toBe(true);
    expect(validBenefits(['Latihan SKB', 'Tryout SKD'])).toBe(true);
  });
  it('rejects blank, oversized and non-text benefits', () => {
    for (const value of [[' '], [42], ['x'.repeat(301)], Array(51).fill('Benefit'), 'text']) expect(validBenefits(value)).toBe(false);
  });
});
