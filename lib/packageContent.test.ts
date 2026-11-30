import { describe, expect, it } from 'vitest';
import { summarizePackageContent } from './packageContent';

describe('summarizePackageContent', () => {
  it('leaves packages without tryouts unclassified', () => {
    expect(summarizePackageContent([])).toEqual({ types: [], positions: [], hasUnassignedPosition: false });
  });

  it('treats legacy tryouts as SKD', () => {
    expect(summarizePackageContent([{}]).types).toEqual(['SKD']);
  });

  it('classifies mixed packages and deduplicates SKB positions', () => {
    expect(summarizePackageContent([
      { type: 'SKB', positionId: 2, positionName: 'Perawat' },
      { type: 'SKD' },
      { type: 'SKB', positionId: 2, positionName: 'Perawat' },
      { type: 'SKB', positionId: 1, positionName: 'Analis' },
    ])).toEqual({ types: ['SKD', 'SKB'], positions: [{ id: 1, name: 'Analis' }, { id: 2, name: 'Perawat' }], hasUnassignedPosition: false });
  });

  it('marks missing SKB positions without labeling the package SKD', () => {
    expect(summarizePackageContent([{ type: 'SKB', positionId: null }])).toEqual({ types: ['SKB'], positions: [], hasUnassignedPosition: true });
  });
});
