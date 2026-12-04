import { describe, expect, it } from 'vitest';
import { BRAND_PRIMARY, resolveBrandPrimary } from './brand';

describe('resolveBrandPrimary', () => {
  it.each([undefined, null, '', '   ', '#1B3A6B', ' #1b3a6b '])('uses the new primary for missing or legacy color %s', (value) => {
    expect(resolveBrandPrimary(value)).toBe(BRAND_PRIMARY);
  });

  it('preserves a custom admin color', () => {
    expect(resolveBrandPrimary('#065F46')).toBe('#065F46');
  });
});
